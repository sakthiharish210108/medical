<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ClinicService;
use App\Services\TokenAuthService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $rawId = strtolower(trim((string) (
            $request->input('identifier')
            ?? $request->input('username')
            ?? $request->input('email')
            ?? ''
        )));
        $password = (string) $request->input('password', '');

        if ($rawId === '' || $password === '') {
            return response()->json(['error' => 'Username/email and password are required.'], 400);
        }

        $user = DB::table('users')
            ->whereRaw('LOWER(username) = ? OR LOWER(email) = ?', [$rawId, $rawId])
            ->first();

        if (!$user) {
            if (DB::table('users')->count() === 0) {
                return response()->json(['error' => 'Database is empty. Click Seed Now or call /api/seed once.'], 404);
            }
            return response()->json(['error' => 'Invalid username/email or password.'], 401);
        }

        if (!password_verify($password, (string) $user->password_hash)) {
            return response()->json(['error' => 'Invalid username/email or password.'], 401);
        }

        $token = TokenAuthService::sign([
            'userId' => (string) $user->id,
            'username' => (string) $user->username,
            'email' => (string) $user->email,
            'name' => (string) $user->name,
            'role' => (string) $user->role,
            'avatarUrl' => (string) ($user->avatar_url ?? ''),
        ]);

        return response()->json([
            'user' => [
                'id' => (string) $user->id,
                'username' => (string) $user->username,
                'name' => (string) $user->name,
                'email' => (string) $user->email,
                'role' => (string) $user->role,
                'avatarUrl' => (string) ($user->avatar_url ?? ''),
                'specialty' => (string) ($user->specialty ?? ''),
                'qualification' => (string) ($user->qualification ?? ''),
                'room' => (string) ($user->room ?? ''),
                'nurseProfile' => $user->role === 'NURSE' ? $this->getNurseProfile($user) : null,
            ],
            'redirectTo' => TokenAuthService::roleHomePath((string) $user->role),
        ])->withCookie(TokenAuthService::makeCookie($token));
    }

    private function getNurseProfile(object $user): ?array
    {
        $nurse = DB::table('nurses')->where('user_id', $user->id)->first();
        if (!$nurse) {
            $nurse = DB::table('nurses')->where('name', $user->name)->first();
        }
        if (!$nurse) {
            return null;
        }
        return [
            'id' => (string) $nurse->id,
            'nurseCode' => (string) $nurse->nurse_code,
            'name' => (string) $nurse->name,
            'phone' => (string) $nurse->phone,
            'qualification' => (string) $nurse->qualification,
            'specialization' => (string) $nurse->specialization,
            'assignedRoom' => (string) $nurse->assigned_room,
            'defaultShift' => (string) $nurse->default_shift,
            'status' => (string) $nurse->status,
        ];
    }

    public function register(Request $request)
    {
        $name = trim((string) $request->input('name', ''));
        $email = strtolower(trim((string) $request->input('email', '')));
        $password = (string) $request->input('password', '');
        $phone = ClinicService::normalizePhone((string) $request->input('phone', ''));
        $age = (int) $request->input('age', 0);
        $gender = strtoupper((string) $request->input('gender', 'MALE'));
        $bloodGroup = strtoupper(trim((string) $request->input('bloodGroup', '')));
        $allergiesRaw = (string) $request->input('allergies', '');

        if (strlen($name) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 6 || strlen($phone) < 7) {
            return response()->json(['error' => 'Please fill all required fields accurately (password min 6 chars).'], 400);
        }
        if (!in_array($gender, ['MALE', 'FEMALE', 'OTHER'], true)) {
            $gender = 'OTHER';
        }

        $username = strtolower(trim((string) $request->input('username', '')));
        if ($username === '') {
            $prefix = preg_replace('/[^a-z0-9_]/', '', explode('@', $email)[0]);
            $username = 'pat_' . ($prefix ?: 'user') . '_' . random_int(10, 99);
        }

        $exists = DB::table('users')
            ->whereRaw('LOWER(email) = ? OR LOWER(username) = ?', [$email, $username])
            ->exists();
        if ($exists) {
            return response()->json(['error' => 'An account with this email or username already exists.'], 409);
        }

        $userId = (string) Str::uuid();
        $patientId = (string) Str::uuid();
        $count = DB::table('patients')->count();
        $uhid = ClinicService::generateUhid($count + 101);
        while (DB::table('patients')->where('uhid', $uhid)->exists()) {
            $uhid = ClinicService::generateUhid();
        }

        $allergies = ClinicService::parseStringArray($allergiesRaw);

        DB::table('users')->insert([
            'id' => $userId,
            'name' => $name,
            'username' => $username,
            'email' => $email,
            'password_hash' => password_hash($password, PASSWORD_BCRYPT),
            'role' => 'PATIENT',
            'phone' => $phone,
        ]);

        DB::table('patients')->insert([
            'id' => $patientId,
            'uhid' => $uhid,
            'phone' => $phone,
            'user_id' => $userId,
            'relationship' => 'Self',
            'name' => $name,
            'age' => $age,
            'gender' => $gender,
            'blood_group' => $bloodGroup,
            'allergies' => json_encode($allergies),
            'visit_count' => 0,
        ]);

        $token = TokenAuthService::sign([
            'userId' => $userId,
            'username' => $username,
            'email' => $email,
            'name' => $name,
            'role' => 'PATIENT',
            'avatarUrl' => '',
        ]);

        return response()->json([
            'user' => ['id' => $userId, 'username' => $username, 'name' => $name, 'email' => $email, 'role' => 'PATIENT'],
            'patient' => ['id' => $patientId, 'uhid' => $uhid, 'name' => $name, 'phone' => $phone],
            'redirectTo' => '/patient/dashboard',
        ], 201)->withCookie(TokenAuthService::makeCookie($token));
    }

    public function logout()
    {
        return response()->json(['ok' => true])->withCookie(TokenAuthService::clearCookie());
    }

    public function session(Request $request)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) {
            return response()->json(['user' => null], 401);
        }

        $u = DB::table('users')->where('id', $session['userId'])->first();
        if (!$u) {
            return response()->json(['user' => null], 401);
        }

        $profiles = [];
        if ($u->role === 'PATIENT') {
            $patRows = DB::table('patients')
                ->where('user_id', $u->id)
                ->orderByRaw("CASE WHEN LOWER(relationship) = 'self' THEN 0 ELSE 1 END, uhid ASC")
                ->get();

            $patIds = $patRows->pluck('id')->all();
            $reportsByPatient = [];
            if (!empty($patIds)) {
                $reps = DB::table('lab_reports')
                    ->whereIn('patient_id', $patIds)
                    ->orderByDesc('uploaded_at')
                    ->get();
                foreach ($reps as $r) {
                    $reportsByPatient[$r->patient_id][] = [
                        '_id' => (string) $r->id,
                        'id' => (string) $r->id,
                        'title' => (string) $r->title,
                        'fileUrl' => (string) $r->file_url,
                        'publicId' => (string) $r->public_id,
                        'mimeType' => (string) ($r->mime_type ?? ''),
                        'uploadedAt' => $r->uploaded_at,
                    ];
                }
            }

            foreach ($patRows as $p) {
                $profiles[] = [
                    '_id' => (string) $p->id,
                    'id' => (string) $p->id,
                    'uhid' => (string) $p->uhid,
                    'phone' => (string) $p->phone,
                    'relationship' => (string) ($p->relationship ?: 'Self'),
                    'name' => (string) $p->name,
                    'age' => (int) $p->age,
                    'gender' => (string) $p->gender,
                    'bloodGroup' => (string) ($p->blood_group ?? ''),
                    'allergies' => ClinicService::parseStringArray($p->allergies),
                    'chronicConditions' => ClinicService::parseStringArray($p->chronic_conditions ?? ''),
                    'latestBp' => (string) ($p->latest_bp ?? ''),
                    'vitalsSugar' => (string) ($p->vitals_sugar ?? ''),
                    'vitalsWeight' => (string) ($p->vitals_weight ?? ''),
                    'whatsappFollowupReminder' => (bool) ($p->whatsapp_followup_reminder ?? 1),
                    'whatsappMedicineReminder' => (bool) ($p->whatsapp_medicine_reminder ?? 1),
                    'visitCount' => (int) ($p->visit_count ?? 0),
                    'lastVisitDate' => $p->last_visit_date,
                    'lastDoctorName' => (string) ($p->last_doctor_name ?? ''),
                    'labReports' => $reportsByPatient[$p->id] ?? [],
                ];
            }
        }

        return response()->json([
            'user' => [
                'id' => (string) $u->id,
                'username' => (string) $u->username,
                'name' => (string) $u->name,
                'email' => (string) $u->email,
                'role' => (string) $u->role,
                'avatarUrl' => (string) ($u->avatar_url ?? ''),
                'specialty' => (string) ($u->specialty ?? ''),
                'qualification' => (string) ($u->qualification ?? ''),
                'experienceYears' => (int) ($u->experience_years ?? 0),
                'room' => (string) ($u->room ?? ''),
                'consultationFee' => (float) ($u->consultation_fee ?? 0),
                'availabilityStatus' => (string) ($u->availability_status ?? 'AVAILABLE'),
                'phone' => (string) ($u->phone ?? ''),
                'nurseProfile' => $u->role === 'NURSE' ? $this->getNurseProfile($u) : null,
            ],
            'profiles' => $profiles,
        ]);
    }
}
