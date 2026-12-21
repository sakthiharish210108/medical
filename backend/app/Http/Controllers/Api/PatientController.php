<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ClinicService;
use App\Services\TokenAuthService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PatientController extends Controller
{
    public function index(Request $request)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) return response()->json(['error' => 'Unauthorized.'], 401);

        if ($session['role'] === 'PATIENT') {
            $rows = DB::table('patients')->where('user_id', $session['userId'])->orderBy('created_at')->get();
        } else {
            $q = trim((string) $request->query('q', ''));
            $builder = DB::table('patients');
            if ($q !== '') {
                $like = "%{$q}%";
                $digits = preg_replace('/\D/', '', $q) ?: $q;
                $builder->where(function ($sub) use ($like, $digits) {
                    $sub->where('name', 'like', $like)
                        ->orWhere('uhid', 'like', $like)
                        ->orWhere('phone', 'like', "%{$digits}%");
                });
            }
            $rows = $builder->orderByDesc('updated_at')->limit(50)->get();
        }

        $ids = $rows->pluck('id')->all();
        $reportsBy = [];
        if (!empty($ids)) {
            $reps = DB::table('lab_reports')->whereIn('patient_id', $ids)->orderByDesc('uploaded_at')->get();
            foreach ($reps as $r) {
                $reportsBy[$r->patient_id][] = [
                    'id' => (string) $r->id,
                    'title' => (string) $r->title,
                    'fileUrl' => (string) $r->file_url,
                    'publicId' => (string) $r->public_id,
                    'uploadedAt' => $r->uploaded_at,
                ];
            }
        }

        return response()->json([
            'patients' => $rows->map(fn ($p) => [
                'id' => (string) $p->id,
                'uhid' => (string) $p->uhid,
                'phone' => (string) $p->phone,
                'relationship' => (string) ($p->relationship ?: 'Self'),
                'name' => (string) $p->name,
                'age' => (int) $p->age,
                'gender' => (string) $p->gender,
                'bloodGroup' => (string) ($p->blood_group ?? ''),
                'allergies' => ClinicService::parseStringArray($p->allergies),
                'visitCount' => (int) ($p->visit_count ?? 0),
                'lastVisitDate' => $p->last_visit_date,
                'lastDoctorName' => (string) ($p->last_doctor_name ?? ''),
                'labReports' => $reportsBy[$p->id] ?? [],
            ])->values(),
        ]);
    }

    public function lookup(Request $request)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!in_array($session['role'], ['RECEPTIONIST', 'DOCTOR'], true)) {
            return response()->json(['error' => 'Forbidden.'], 403);
        }

        $q = trim((string) $request->query('q', ''));
        if ($q === '') return response()->json(['error' => 'Enter a mobile number or UHID.'], 400);

        if (preg_match('/^ac-/i', $q)) {
            $matches = DB::table('patients')->whereRaw('UPPER(uhid) = ?', [strtoupper($q)])->get();
        } else {
            $norm = ClinicService::normalizePhone($q);
            $lastDigits = substr((string) preg_replace('/\D/', '', $norm), -10);
            if (strlen($lastDigits) < 4) {
                $like = "%{$q}%";
                $matches = DB::table('patients')->where('uhid', 'like', $like)->orWhere('name', 'like', $like)->limit(15)->get();
            } else {
                $matches = DB::table('patients')
                    ->where('phone', $norm)
                    ->orWhere('phone', 'like', "%{$lastDigits}")
                    ->orWhereRaw('UPPER(uhid) = ?', [strtoupper($q)])
                    ->orderBy('created_at')
                    ->get();
            }
        }

        $out = [];
        foreach ($matches as $p) {
            $last = DB::table('appointments as a')
                ->join('users as u', 'u.id', '=', 'a.doctor_id')
                ->where('a.patient_id', $p->id)
                ->where('a.status', 'COMPLETED')
                ->orderByDesc('a.apt_date')
                ->select('a.apt_date', 'u.name as doctor_name')
                ->first();
            $reps = DB::table('lab_reports')->where('patient_id', $p->id)->orderByDesc('uploaded_at')->get();
            $out[] = [
                'id' => (string) $p->id,
                'uhid' => (string) $p->uhid,
                'phone' => (string) $p->phone,
                'name' => (string) $p->name,
                'relationship' => (string) ($p->relationship ?: 'Self'),
                'age' => (int) $p->age,
                'gender' => (string) $p->gender,
                'bloodGroup' => (string) ($p->blood_group ?? ''),
                'allergies' => ClinicService::parseStringArray($p->allergies),
                'visitCount' => (int) ($p->visit_count ?? 0),
                'lastVisitDate' => $p->last_visit_date ?: ($last->apt_date ?? null),
                'lastDoctorName' => (string) ($p->last_doctor_name ?: ($last->doctor_name ?? '')),
                'labReports' => $reps->map(fn ($r) => [
                    'id' => (string) $r->id,
                    'title' => (string) $r->title,
                    'fileUrl' => (string) $r->file_url,
                    'publicId' => (string) $r->public_id,
                    'uploadedAt' => $r->uploaded_at,
                ])->values(),
            ];
        }

        return response()->json([
            'found' => count($out) > 0,
            'patientType' => count($out) > 0 ? 'RETURNING' : 'NEW',
            'patients' => $out,
        ]);
    }

    public function store(Request $request)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) return response()->json(['error' => 'Unauthorized.'], 401);

        $name = trim((string) $request->input('name', ''));
        $phone = ClinicService::normalizePhone((string) $request->input('phone', ''));
        $age = (int) $request->input('age', 0);
        $gender = strtoupper((string) $request->input('gender', 'MALE'));
        if (strlen($name) < 2 || strlen($phone) < 7) {
            return response()->json(['error' => 'Name and valid mobile number are required.'], 400);
        }
        if (!in_array($gender, ['MALE', 'FEMALE', 'OTHER'], true)) $gender = 'OTHER';

        $id = (string) Str::uuid();
        $uhid = ClinicService::generateUhid(DB::table('patients')->count() + 101);
        while (DB::table('patients')->where('uhid', $uhid)->exists()) {
            $uhid = ClinicService::generateUhid();
        }
        $allergies = ClinicService::parseStringArray($request->input('allergies', ''));
        $relationship = trim((string) $request->input('relationship', 'Self')) ?: 'Self';
        $bloodGroup = strtoupper(trim((string) $request->input('bloodGroup', '')));

        DB::table('patients')->insert([
            'id' => $id,
            'uhid' => $uhid,
            'phone' => $phone,
            'user_id' => $session['role'] === 'PATIENT' ? $session['userId'] : null,
            'relationship' => $relationship,
            'name' => $name,
            'age' => $age,
            'gender' => $gender,
            'blood_group' => $bloodGroup,
            'allergies' => json_encode($allergies),
            'visit_count' => 0,
        ]);

        return response()->json([
            'patient' => [
                'id' => $id,
                'uhid' => $uhid,
                'phone' => $phone,
                'relationship' => $relationship,
                'name' => $name,
                'age' => $age,
                'gender' => $gender,
                'bloodGroup' => $bloodGroup,
                'allergies' => $allergies,
                'visitCount' => 0,
                'labReports' => [],
            ],
        ], 201);
    }

    public function update(Request $request, string $id)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) return response()->json(['error' => 'Unauthorized.'], 401);

        $pat = DB::table('patients')->where('id', $id)->first();
        if (!$pat) return response()->json(['error' => 'Patient not found.'], 404);
        if ($session['role'] === 'PATIENT' && (string) ($pat->user_id ?? '') !== $session['userId']) {
            return response()->json(['error' => 'Forbidden.'], 403);
        }

        $update = [];
        if ($request->has('whatsappFollowupReminder')) $update['whatsapp_followup_reminder'] = $request->boolean('whatsappFollowupReminder') ? 1 : 0;
        if ($request->has('whatsappMedicineReminder')) $update['whatsapp_medicine_reminder'] = $request->boolean('whatsappMedicineReminder') ? 1 : 0;
        if ($request->has('chronicConditions')) $update['chronic_conditions'] = json_encode(ClinicService::parseStringArray($request->input('chronicConditions')));
        if ($request->has('latestBp')) $update['latest_bp'] = (string) $request->input('latestBp', '');
        if ($request->has('vitalsSugar')) $update['vitals_sugar'] = (string) $request->input('vitalsSugar', '');
        if ($request->has('vitalsWeight')) $update['vitals_weight'] = (string) $request->input('vitalsWeight', '');

        if (!empty($update)) {
            DB::table('patients')->where('id', $id)->update($update);
        }
        return response()->json(['ok' => true]);
    }

    public function attachLabReport(Request $request)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) return response()->json(['error' => 'Unauthorized.'], 401);

        $patientId = (string) $request->input('patientId', '');
        $pat = DB::table('patients')->where('id', $patientId)->first();
        if (!$pat) return response()->json(['error' => 'Patient not found.'], 404);
        if ($session['role'] === 'PATIENT' && (string) ($pat->user_id ?? '') !== $session['userId']) {
            return response()->json(['error' => 'Forbidden.'], 403);
        }

        DB::table('lab_reports')->insert([
            'id' => (string) Str::uuid(),
            'patient_id' => $patientId,
            'title' => trim((string) $request->input('title', 'Lab Report')),
            'file_url' => (string) $request->input('fileUrl', ''),
            'public_id' => (string) $request->input('publicId', ''),
            'mime_type' => (string) $request->input('mimeType', ''),
        ]);

        return response()->json(['ok' => true]);
    }
}
