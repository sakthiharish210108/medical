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
        $latestAptBy = [];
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
            $apts = DB::table('appointments as a')
                ->leftJoin('users as d', 'd.id', '=', 'a.doctor_id')
                ->whereIn('a.patient_id', $ids)
                ->orderByDesc('a.apt_date')
                ->orderByDesc('a.created_at')
                ->select('a.id', 'a.patient_id', 'a.token_number', 'a.apt_date', 'a.disease_type', 'a.symptoms', 'a.vitals_bp', 'a.vitals_sugar', 'd.name as doctor_name', 'd.room as doctor_room')
                ->get();
            foreach ($apts as $a) {
                if (!isset($latestAptBy[$a->patient_id])) {
                    $latestAptBy[$a->patient_id] = $a;
                }
            }
        }

        return response()->json([
            'patients' => $rows->map(function ($p) use ($reportsBy, $latestAptBy) {
                $la = $latestAptBy[$p->id] ?? null;
                return [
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
                    'lastDoctorName' => (string) ($p->last_doctor_name ?? ($la->doctor_name ?? '')),
                    'latestAppointmentId' => $la ? (string) $la->id : null,
                    'latestTokenNumber' => $la ? (string) $la->token_number : '',
                    'diseaseType' => (string) (($la->disease_type ?? '') ?: ($p->disease_type ?? '')),
                    'symptoms' => (string) (($la->symptoms ?? '') ?: ($p->latest_symptoms ?? '')),
                    'bloodPressure' => (string) (($la->vitals_bp ?? '') ?: ($p->latest_bp ?? '')),
                    'bloodSugar' => (string) (($la->vitals_sugar ?? '') ?: ($p->vitals_sugar ?? '')),
                    'doctorRoom' => $la ? (string) ($la->doctor_room ?? '') : '',
                    'labReports' => $reportsBy[$p->id] ?? [],
                ];
            })->values(),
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
        $address = trim((string) $request->input('address', ''));
        $symptoms = trim((string) ($request->input('symptoms') ?? $request->input('latestSymptoms') ?? ''));
        $diseaseType = trim((string) ($request->input('diseaseType') ?? $request->input('disease_type') ?? ''));
        $bloodPressure = trim((string) ($request->input('bloodPressure') ?? $request->input('latestBp') ?? ''));
        $bpSys = trim((string) $request->input('bpSystolic', ''));
        $bpDia = trim((string) $request->input('bpDiastolic', ''));
        if ($bloodPressure === '' && ($bpSys !== '' || $bpDia !== '')) {
            $bloodPressure = "{$bpSys}/{$bpDia} mmHg";
        }
        $bloodSugar = trim((string) ($request->input('bloodSugar') ?? $request->input('vitalsSugar') ?? ''));
        $temperature = trim((string) ($request->input('temperature') ?? $request->input('vitalsTemperature') ?? ''));
        $pulse = trim((string) ($request->input('pulse') ?? $request->input('vitalsPulse') ?? ''));
        $weight = trim((string) ($request->input('weight') ?? $request->input('vitalsWeight') ?? ''));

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
            'address' => $address ?: null,
            'latest_symptoms' => $symptoms ?: null,
            'disease_type' => $diseaseType ?: null,
            'latest_bp' => $bloodPressure ?: null,
            'vitals_sugar' => $bloodSugar ?: null,
            'vitals_temperature' => $temperature ?: null,
            'vitals_pulse' => $pulse ?: null,
            'vitals_weight' => $weight ?: null,
            'visit_count' => 0,
        ]);

        return response()->json([
            'patient' => [
                'id' => $id,
                'uhid' => $uhid,
                'patientIdCode' => $uhid,
                'phone' => $phone,
                'relationship' => $relationship,
                'name' => $name,
                'age' => $age,
                'gender' => $gender,
                'bloodGroup' => $bloodGroup,
                'allergies' => $allergies,
                'address' => $address,
                'symptoms' => $symptoms,
                'diseaseType' => $diseaseType,
                'bloodPressure' => $bloodPressure,
                'bloodSugar' => $bloodSugar,
                'temperature' => $temperature,
                'pulse' => $pulse,
                'weight' => $weight,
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
        if ($request->has('latestBp') || $request->has('bloodPressure')) $update['latest_bp'] = (string) ($request->input('bloodPressure') ?? $request->input('latestBp', ''));
        if ($request->has('vitalsSugar') || $request->has('bloodSugar')) $update['vitals_sugar'] = (string) ($request->input('bloodSugar') ?? $request->input('vitalsSugar', ''));
        if ($request->has('vitalsWeight') || $request->has('weight')) $update['vitals_weight'] = (string) ($request->input('weight') ?? $request->input('vitalsWeight', ''));
        if ($request->has('vitalsTemperature') || $request->has('temperature')) $update['vitals_temperature'] = (string) ($request->input('temperature') ?? $request->input('vitalsTemperature', ''));
        if ($request->has('vitalsPulse') || $request->has('pulse')) $update['vitals_pulse'] = (string) ($request->input('pulse') ?? $request->input('vitalsPulse', ''));
        if ($request->has('address')) $update['address'] = (string) $request->input('address', '');
        if ($request->has('symptoms') || $request->has('latestSymptoms')) $update['latest_symptoms'] = (string) ($request->input('symptoms') ?? $request->input('latestSymptoms', ''));
        if ($request->has('diseaseType')) $update['disease_type'] = (string) $request->input('diseaseType', '');

        if (!empty($update)) {
            DB::table('patients')->where('id', $id)->update($update);
        }
        return response()->json(['ok' => true]);
    }

    public function idCard(Request $request, string $id)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) return response()->json(['error' => 'Unauthorized.'], 401);

        $pat = DB::table('patients')->where('id', $id)->orWhere('uhid', strtoupper($id))->first();
        if (!$pat) return response()->json(['error' => 'Patient not found.'], 404);
        if ($session['role'] === 'PATIENT' && (string) ($pat->user_id ?? '') !== $session['userId']) {
            return response()->json(['error' => 'Forbidden.'], 403);
        }

        // Latest appointment (prefer active or most recent)
        $aptId = $request->query('appointmentId');
        $aptQuery = DB::table('appointments as a')
            ->join('users as d', 'd.id', '=', 'a.doctor_id')
            ->where('a.patient_id', $pat->id)
            ->select('a.*', 'd.name as doctor_name', 'd.specialty as doctor_specialty', 'd.room as doctor_room');
        if ($aptId) {
            $aptQuery->where('a.id', $aptId);
        } else {
            $aptQuery->orderByDesc('a.apt_date')->orderByDesc('a.created_at');
        }
        $apt = $aptQuery->first();

        $symptoms = trim((string) (($apt->symptoms ?? '') ?: ($pat->latest_symptoms ?? '')));
        $diseaseType = trim((string) (($apt->disease_type ?? '') ?: ($pat->disease_type ?? '')));
        $bp = trim((string) (($apt->vitals_bp ?? '') ?: ($pat->latest_bp ?? '')));
        $sugar = trim((string) (($apt->vitals_sugar ?? '') ?: ($pat->vitals_sugar ?? '')));
        $temp = trim((string) (($apt->vitals_temp ?? '') ?: ($pat->vitals_temperature ?? '')));
        $pulse = trim((string) (($apt->vitals_pulse ?? '') ?: ($pat->vitals_pulse ?? '')));
        $weight = trim((string) (($apt->vitals_weight ?? '') ?: ($pat->vitals_weight ?? '')));
        $tokenNo = (string) ($apt->token_number ?? '');
        $doctorName = (string) ($apt->doctor_name ?? '');
        $doctorRoom = (string) ($apt->doctor_room ?? '');
        $visitDate = (string) ($apt->apt_date ?? ClinicService::today());

        $qrLines = [
            'AURACARE AI PATIENT ID',
            'ID: ' . $pat->uhid,
            $tokenNo ? 'Token: ' . $tokenNo : null,
            'Name: ' . $pat->name,
            'Phone: ' . $pat->phone,
            $diseaseType ? 'Disease: ' . $diseaseType : null,
            $symptoms ? 'Symptoms: ' . $symptoms : null,
            $bp ? 'BP: ' . $bp : null,
            $sugar ? 'Sugar: ' . $sugar : null,
            $doctorName ? "Doctor: {$doctorName}" . ($doctorRoom ? " ({$doctorRoom})" : '') : null,
            'Date: ' . $visitDate,
        ];
        $qrPayload = implode("\n", array_filter($qrLines));

        return response()->json([
            'idCard' => [
                'patientId' => (string) $pat->id,
                'patientIdCode' => (string) $pat->uhid,
                'tokenNo' => $tokenNo,
                'name' => (string) $pat->name,
                'age' => (int) $pat->age,
                'gender' => (string) $pat->gender,
                'bloodGroup' => (string) ($pat->blood_group ?? ''),
                'phone' => (string) $pat->phone,
                'address' => (string) ($pat->address ?? ''),
                'allergies' => ClinicService::parseStringArray($pat->allergies),
                'symptoms' => $symptoms,
                'diseaseType' => $diseaseType,
                'bloodPressure' => $bp,
                'bloodSugar' => $sugar,
                'temperature' => $temp,
                'pulse' => $pulse,
                'weight' => $weight,
                'doctorName' => $doctorName,
                'doctorSpecialty' => (string) ($apt->doctor_specialty ?? ''),
                'doctorRoom' => $doctorRoom,
                'visitDate' => $visitDate,
                'timeSlot' => (string) ($apt->time_slot ?? ''),
                'mode' => (string) ($apt->mode ?? 'IN_CLINIC'),
                'clinicName' => ClinicService::CLINIC_NAME,
                'clinicHelplines' => ['7904081930', '6382724913', '9442705665', '9489858455'],
                'qrPayload' => $qrPayload,
            ],
        ]);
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
