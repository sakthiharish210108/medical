<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ClinicService;
use App\Services\GstService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SeedController extends Controller
{
    public function run()
    {
        $today = ClinicService::today();
        $docPass = password_hash('Doctor@123', PASSWORD_BCRYPT);
        $recPass = password_hash('Reception@123', PASSWORD_BCRYPT);
        $patPass = password_hash('Patient@123', PASSWORD_BCRYPT);

        $doctors = [
            ['dr_priya', 'Dr. Priya Nair', 'priya.nair@auracare.ai', 'General Physician', 'MBBS, MD (Internal Medicine)', 12, 'Suite 104', 400, 'AVAILABLE', '6382724913'],
            ['dr_elena', 'Dr. Elena Vance', 'elena.vance@auracare.ai', 'Cardiology', 'MBBS, MD, DM (Cardiology)', 15, 'Suite 202', 650, 'IN_CONSULTATION', '9489858455'],
            ['dr_marcus', 'Dr. Marcus Chen', 'marcus.chen@auracare.ai', 'Pediatrics', 'MBBS, DCH, MD (Pediatrics)', 9, 'Suite 108', 450, 'AVAILABLE', '9442705665'],
            ['dr_simon', 'Dr. Simon Kapoor', 'simon.kapoor@auracare.ai', 'Neurology', 'MBBS, MD, DM (Neurology)', 11, 'Suite 305', 700, 'AVAILABLE', '9489858455'],
        ];

        $docIds = [];
        foreach ($doctors as [$u, $n, $e, $spec, $qual, $exp, $room, $fee, $avail, $ph]) {
            $row = DB::table('users')->where('username', $u)->orWhere('email', $e)->first();
            if ($row) { $docIds[] = (string) $row->id; continue; }
            $id = (string) Str::uuid();
            DB::table('users')->insert([
                'id' => $id, 'name' => $n, 'username' => $u, 'email' => $e, 'password_hash' => $docPass,
                'role' => 'DOCTOR', 'specialty' => $spec, 'qualification' => $qual, 'experience_years' => $exp,
                'room' => $room, 'consultation_fee' => $fee, 'availability_status' => $avail, 'phone' => $ph,
            ]);
            $docIds[] = $id;
        }

        if (!DB::table('users')->where('username', 'reception01')->exists()) {
            DB::table('users')->insert([
                'id' => (string) Str::uuid(), 'name' => 'Meera Krishnan', 'username' => 'reception01',
                'email' => 'reception@auracare.ai', 'password_hash' => $recPass, 'role' => 'RECEPTIONIST',
                'room' => 'Front Desk 01', 'phone' => '6382724913',
            ]);
        }

        $patUser = DB::table('users')->where('username', 'patient_arjun')->first();
        if ($patUser) {
            $patUserId = (string) $patUser->id;
        } else {
            $patUserId = (string) Str::uuid();
            DB::table('users')->insert([
                'id' => $patUserId, 'name' => 'Arjun Mehta', 'username' => 'patient_arjun',
                'email' => 'arjun.mehta@auracare.ai', 'password_hash' => $patPass, 'role' => 'PATIENT', 'phone' => '7904081930',
            ]);
        }

        $patSeeds = [
            ['AC-2026-101', '7904081930', $patUserId, 'Self', 'Arjun Mehta', 42, 'MALE', 'O+', ['Penicillin', 'NSAIDs'], 4],
            ['AC-2026-102', '7904081930', $patUserId, 'Spouse', 'Kavya Mehta', 38, 'FEMALE', 'B+', ['Sulfa'], 2],
            ['AC-2026-103', '7904081930', $patUserId, 'Son', 'Rohan Mehta', 9, 'MALE', 'O+', [], 3],
            ['AC-2026-104', '9442705665', null, 'Self', 'Divya Subramanian', 29, 'FEMALE', 'A+', ['Aspirin'], 1],
        ];
        $patIds = [];
        foreach ($patSeeds as [$uhid, $ph, $uid, $rel, $name, $age, $gen, $bg, $all, $vc]) {
            $row = DB::table('patients')->where('uhid', $uhid)->first();
            if ($row) { $patIds[] = (string) $row->id; continue; }
            $id = (string) Str::uuid();
            DB::table('patients')->insert([
                'id' => $id, 'uhid' => $uhid, 'phone' => $ph, 'user_id' => $uid, 'relationship' => $rel,
                'name' => $name, 'age' => $age, 'gender' => $gen, 'blood_group' => $bg,
                'allergies' => json_encode($all), 'visit_count' => $vc,
            ]);
            $patIds[] = $id;
        }

        $seeded = 0;
        if (DB::table('appointments')->where('apt_date', $today)->count() === 0) {
            $items = [
                [1, $patIds[0], $docIds[0], '09:30 AM', 'IN_CLINIC', 'COMPLETED', 'PAID', 'UPI', 400, 'Mild fever and dry cough for 2 days', 'MODERATE', '122/80', '100.4°F', '98%'],
                [2, $patIds[1], $docIds[1], '10:00 AM', 'IN_CLINIC', 'IN_CONSULTATION', 'PAID', 'CARD', 650, 'Intermittent chest tightness and elevated BP reading', 'HIGH', '148/94', '98.6°F', '97%'],
                [3, $patIds[3], $docIds[0], '10:15 AM', 'IN_CLINIC', 'CHECKED_IN', 'PENDING', 'NONE', null, 'Persistent cough and seasonal wheezing for 3 days', 'MODERATE', '118/76', '99.8°F', '96%'],
                [4, $patIds[2], $docIds[0], '11:00 AM', 'TELEMEDICINE', 'CHECKED_IN', 'PAID', 'UPI', 400, 'Seasonal cough follow-up and mild sore throat', 'LOW', '106/70', '98.8°F', '99%'],
            ];
            foreach ($items as [$seq, $pid, $did, $slot, $mode, $status, $pay, $pm, $pa, $sym, $urg, $bp, $temp, $spo2]) {
                $aid = (string) Str::uuid();
                DB::table('appointments')->insert([
                    'id' => $aid, 'token_number' => ClinicService::formatTokenNumber($seq), 'token_sequence' => $seq,
                    'patient_id' => $pid, 'doctor_id' => $did, 'apt_date' => $today, 'time_slot' => $slot,
                    'active_slot_flag' => 1, 'mode' => $mode, 'patient_type' => $seq <= 2 ? 'RETURNING' : 'NEW',
                    'status' => $status, 'priority' => 'NORMAL', 'payment_status' => $pay, 'payment_mode' => $pm,
                    'paid_amount' => $pa, 'visit_source' => $seq === 3 ? 'WALK_IN' : 'PRE_BOOKED',
                    'symptoms' => $sym, 'ai_triage_summary' => $sym, 'ai_triage_urgency' => $urg,
                    'vitals_bp' => $bp, 'vitals_temp' => $temp, 'vitals_spo2' => $spo2,
                ]);
                $seeded++;
            }
        }

        return response()->json([
            'ok' => true,
            'database' => 'medicine (Laravel + XAMPP MySQL)',
            'seededAppointmentsToday' => $seeded,
            'accounts' => [
                ['role' => 'DOCTOR', 'username' => 'dr_priya', 'password' => 'Doctor@123'],
                ['role' => 'RECEPTIONIST', 'username' => 'reception01', 'password' => 'Reception@123'],
                ['role' => 'PATIENT', 'username' => 'patient_arjun', 'password' => 'Patient@123'],
            ],
        ]);
    }
}
