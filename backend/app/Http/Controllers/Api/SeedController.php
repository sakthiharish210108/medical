<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Medicine;
use App\Models\Nurse;
use App\Models\NurseLeave;
use App\Models\NurseShift;
use App\Models\StockMovement;
use App\Models\Supplier;
use App\Models\SupplierBill;
use App\Models\SupplierPayment;
use App\Services\ClinicService;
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
        $nursePass = password_hash('Nurse@123', PASSWORD_BCRYPT);

        $doctors = [
            [
                'username' => 'dr_priya',
                'name' => 'Dr. Priya Nair',
                'email' => 'priya.nair@auracare.ai',
                'specialty' => 'General Physician',
                'qualification' => 'MBBS, MD (Internal Medicine)',
                'registration_no' => 'TNMC-2014-48219',
                'experience_years' => 12,
                'languages' => ['English', 'Tamil', 'Malayalam', 'Hindi'],
                'room' => 'Suite 104',
                'consultation_fee' => 400,
                'available_days' => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
                'available_time_slots' => ['09:00 AM – 01:00 PM', '02:00 PM – 05:00 PM'],
                'avg_consult_minutes' => 8,
                'availability_status' => 'AVAILABLE',
                'phone' => '6382724913',
                'bio' => 'Senior internal medicine physician specializing in acute infections, fever management, diabetes, hypertension, and preventive adult care.',
            ],
            [
                'username' => 'dr_elena',
                'name' => 'Dr. Elena Vance',
                'email' => 'elena.vance@auracare.ai',
                'specialty' => 'Cardiology',
                'qualification' => 'MBBS, MD, DM (Cardiology)',
                'registration_no' => 'TNMC-2011-31904',
                'experience_years' => 15,
                'languages' => ['English', 'Tamil'],
                'room' => 'Suite 202',
                'consultation_fee' => 650,
                'available_days' => ['Mon', 'Tue', 'Thu', 'Fri', 'Sat'],
                'available_time_slots' => ['09:30 AM – 12:30 PM', '02:30 PM – 05:00 PM'],
                'avg_consult_minutes' => 12,
                'availability_status' => 'IN_CONSULTATION',
                'phone' => '9489858455',
                'bio' => 'Consultant cardiologist experienced in ECG interpretation, resistant hypertension, chest pain evaluation, and non-invasive cardiac follow-up.',
            ],
            [
                'username' => 'dr_marcus',
                'name' => 'Dr. Marcus Chen',
                'email' => 'marcus.chen@auracare.ai',
                'specialty' => 'Pediatrics',
                'qualification' => 'MBBS, DCH, MD (Pediatrics)',
                'registration_no' => 'TNMC-2017-60482',
                'experience_years' => 9,
                'languages' => ['English', 'Tamil', 'Hindi'],
                'room' => 'Suite 108',
                'consultation_fee' => 450,
                'available_days' => ['Mon', 'Wed', 'Thu', 'Fri', 'Sat'],
                'available_time_slots' => ['09:00 AM – 12:30 PM', '03:00 PM – 05:00 PM'],
                'avg_consult_minutes' => 9,
                'availability_status' => 'AVAILABLE',
                'phone' => '9442705665',
                'bio' => 'Child health specialist covering pediatric respiratory infections, immunization guidance, growth monitoring, and telemedicine consultations.',
            ],
            [
                'username' => 'dr_simon',
                'name' => 'Dr. Simon Kapoor',
                'email' => 'simon.kapoor@auracare.ai',
                'specialty' => 'Neurology',
                'qualification' => 'MBBS, MD, DM (Neurology)',
                'registration_no' => 'TNMC-2015-55172',
                'experience_years' => 11,
                'languages' => ['English', 'Hindi', 'Tamil'],
                'room' => 'Suite 305',
                'consultation_fee' => 700,
                'available_days' => ['Tue', 'Wed', 'Fri', 'Sat'],
                'available_time_slots' => ['10:00 AM – 01:00 PM', '02:00 PM – 04:30 PM'],
                'avg_consult_minutes' => 14,
                'availability_status' => 'AVAILABLE',
                'phone' => '9489858455',
                'bio' => 'Clinical neurologist focusing on migraine, neuropathy, dizziness, seizure management, and post-stroke outpatient rehabilitation.',
            ],
        ];

        $docIds = [];
        foreach ($doctors as $d) {
            $row = DB::table('users')->where('username', $d['username'])->orWhere('email', $d['email'])->first();
            $richFields = [
                'registration_no' => $d['registration_no'],
                'languages' => json_encode($d['languages']),
                'available_days' => json_encode($d['available_days']),
                'available_time_slots' => json_encode($d['available_time_slots']),
                'avg_consult_minutes' => $d['avg_consult_minutes'],
                'bio' => $d['bio'],
            ];
            if ($row) {
                DB::table('users')->where('id', $row->id)->update($richFields);
                $docIds[] = (string) $row->id;
                continue;
            }
            $id = (string) Str::uuid();
            DB::table('users')->insert(array_merge([
                'id' => $id,
                'name' => $d['name'],
                'username' => $d['username'],
                'email' => $d['email'],
                'password_hash' => $docPass,
                'role' => 'DOCTOR',
                'specialty' => $d['specialty'],
                'qualification' => $d['qualification'],
                'experience_years' => $d['experience_years'],
                'room' => $d['room'],
                'consultation_fee' => $d['consultation_fee'],
                'availability_status' => $d['availability_status'],
                'phone' => $d['phone'],
            ], $richFields));
            $docIds[] = $id;
        }

        if (!DB::table('users')->where('username', 'reception01')->exists()) {
            DB::table('users')->insert([
                'id' => (string) Str::uuid(), 'name' => 'Meera Krishnan', 'username' => 'reception01',
                'email' => 'reception@auracare.ai', 'password_hash' => $recPass, 'role' => 'RECEPTIONIST',
                'room' => 'Front Desk 01', 'phone' => '6382724913',
            ]);
        }

        // Seed dedicated NURSE login account (linked to NR-007 Kavya Nair)
        $nurseUser = DB::table('users')->where('username', 'nurse_kavya')->first();
        if ($nurseUser) {
            $nurseUserId = (string) $nurseUser->id;
        } else {
            $nurseUserId = (string) Str::uuid();
            DB::table('users')->insert([
                'id' => $nurseUserId,
                'name' => 'Kavya Nair',
                'username' => 'nurse_kavya',
                'email' => 'kavya.nurse@auracare.ai',
                'password_hash' => $nursePass,
                'role' => 'NURSE',
                'specialty' => 'General',
                'qualification' => 'B.Sc Nursing',
                'room' => 'Suite 104',
                'phone' => '9442705665',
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
            ['AC-2026-101', '7904081930', $patUserId, 'Self', 'Arjun Mehta', 42, 'MALE', 'O+', ['Penicillin', 'NSAIDs'], 4, 'Anna Salai, Chennai', 'General Fever', 'Mild fever and dry cough for 2 days', '122/80 mmHg', '96 mg/dL', '100.4°F', '82 bpm'],
            ['AC-2026-102', '7904081930', $patUserId, 'Spouse', 'Kavya Mehta', 38, 'FEMALE', 'B+', ['Sulfa'], 2, 'Anna Salai, Chennai', 'Cardiac', 'Intermittent chest tightness and elevated BP', '142/90 mmHg', '108 mg/dL', '98.6°F', '88 bpm'],
            ['AC-2026-103', '7904081930', $patUserId, 'Son', 'Rohan Mehta', 9, 'MALE', 'O+', [], 3, 'Anna Salai, Chennai', 'Pediatric', 'Mild seasonal cough and runny nose', '106/70 mmHg', '88 mg/dL', '98.8°F', '94 bpm'],
            ['AC-2026-104', '9442705665', null, 'Self', 'Divya Subramanian', 29, 'FEMALE', 'A+', ['Aspirin'], 1, 'T. Nagar, Chennai', 'Respiratory', 'Persistent cough and mild wheezing', '118/76 mmHg', '94 mg/dL', '99.8°F', '86 bpm'],
        ];
        $patIds = [];
        foreach ($patSeeds as [$uhid, $ph, $uid, $rel, $name, $age, $gen, $bg, $all, $vc, $addr, $dt, $sym, $bp, $sug, $tmp, $pls]) {
            $row = DB::table('patients')->where('uhid', $uhid)->first();
            if ($row) {
                $fill = [];
                if (empty($row->address)) $fill['address'] = $addr;
                if (empty($row->disease_type)) $fill['disease_type'] = $dt;
                if (empty($row->latest_symptoms)) $fill['latest_symptoms'] = $sym;
                if (empty($row->latest_bp)) $fill['latest_bp'] = $bp;
                if (empty($row->vitals_sugar)) $fill['vitals_sugar'] = $sug;
                if (empty($row->vitals_temperature)) $fill['vitals_temperature'] = $tmp;
                if (empty($row->vitals_pulse)) $fill['vitals_pulse'] = $pls;
                if (!empty($fill)) DB::table('patients')->where('id', $row->id)->update($fill);
                $patIds[] = (string) $row->id;
                continue;
            }
            $id = (string) Str::uuid();
            DB::table('patients')->insert([
                'id' => $id, 'uhid' => $uhid, 'phone' => $ph, 'user_id' => $uid, 'relationship' => $rel,
                'name' => $name, 'age' => $age, 'gender' => $gen, 'blood_group' => $bg,
                'allergies' => json_encode($all), 'visit_count' => $vc,
                'address' => $addr, 'disease_type' => $dt, 'latest_symptoms' => $sym,
                'latest_bp' => $bp, 'vitals_sugar' => $sug, 'vitals_temperature' => $tmp, 'vitals_pulse' => $pls,
            ]);
            $patIds[] = $id;
        }

        // Seed today's appointments if none exist
        $seededAppointments = 0;
        if (DB::table('appointments')->where('apt_date', $today)->count() === 0) {
            $items = [
                [1, $patIds[0], $docIds[0], '09:30 AM', 'IN_CLINIC', 'COMPLETED', 'PAID', 'UPI', 400, 'Mild fever and dry cough for 2 days', 'General Fever', 'MODERATE', '122/80', '100.4°F', '98%'],
                [2, $patIds[1], $docIds[1], '10:00 AM', 'IN_CLINIC', 'IN_CONSULTATION', 'PAID', 'CARD', 650, 'Intermittent chest tightness and elevated BP reading', 'Cardiac', 'HIGH', '148/94', '98.6°F', '97%'],
                [3, $patIds[3], $docIds[0], '10:15 AM', 'IN_CLINIC', 'CHECKED_IN', 'PENDING', 'NONE', null, 'Persistent cough and seasonal wheezing for 3 days', 'Respiratory', 'MODERATE', '118/76', '99.8°F', '96%'],
                [4, $patIds[2], $docIds[0], '11:00 AM', 'TELEMEDICINE', 'CHECKED_IN', 'PAID', 'UPI', 400, 'Seasonal cough follow-up and mild sore throat', 'Pediatric', 'LOW', '106/70', '98.8°F', '99%'],
            ];
            foreach ($items as [$seq, $pid, $did, $slot, $mode, $status, $pay, $pm, $pa, $sym, $dt, $urg, $bp, $temp, $spo2]) {
                $aid = (string) Str::uuid();
                DB::table('appointments')->insert([
                    'id' => $aid, 'token_number' => ClinicService::formatTokenNumber($seq), 'token_sequence' => $seq,
                    'patient_id' => $pid, 'doctor_id' => $did, 'apt_date' => $today, 'time_slot' => $slot,
                    'active_slot_flag' => 1, 'mode' => $mode, 'patient_type' => $seq <= 2 ? 'RETURNING' : 'NEW',
                    'status' => $status, 'priority' => 'NORMAL', 'payment_status' => $pay, 'payment_mode' => $pm,
                    'paid_amount' => $pa, 'visit_source' => $seq === 3 ? 'WALK_IN' : 'PRE_BOOKED',
                    'symptoms' => $sym, 'disease_type' => $dt, 'ai_triage_summary' => $sym, 'ai_triage_urgency' => $urg,
                    'vitals_bp' => $bp, 'vitals_temp' => $temp, 'vitals_spo2' => $spo2,
                ]);
                $seededAppointments++;
            }
        }

        // Feature 1: Seed Demo Nurses (strictly using the 4 clinic phone numbers)
        $nurseSeeds = [
            ['NR-001', 'Ananya Sundaram', '6382724913', 'B.Sc Nursing', 'General', 'Suite 104', $docIds[0] ?? null, 'MORNING', 'ON_DUTY', null],
            ['NR-002', 'Lakshmi Narayanan', '7904081930', 'M.Sc Nursing', 'Emergency', 'Triage Bay 01', $docIds[1] ?? null, 'MORNING', 'ON_DUTY', null],
            ['NR-003', 'Keerthi Venkatesh', '9442705665', 'B.Sc Nursing', 'Pediatrics', 'Suite 108', $docIds[2] ?? null, 'AFTERNOON', 'ON_DUTY', null],
            ['NR-004', 'Revathi Balasubramanian', '9489858455', 'GNM', 'General', 'Suite 104', $docIds[0] ?? null, 'AFTERNOON', 'OFF_SHIFT', null],
            ['NR-005', 'Divya Rajendran', '6382724913', 'B.Sc Nursing', 'Emergency', 'Triage Bay 02', $docIds[3] ?? null, 'EVENING', 'ON_DUTY', null],
            ['NR-006', 'Nithya Selvam', '9442705665', 'GNM', 'Tele-triage', 'Tele Desk 01', $docIds[0] ?? null, 'EVENING', 'OFF_SHIFT', null],
            ['NR-007', 'Kavya Nair', '9442705665', 'B.Sc Nursing', 'General', 'Suite 104', $docIds[0] ?? null, 'MORNING', 'ON_DUTY', $nurseUserId],
        ];

        $nurseIds = [];
        foreach ($nurseSeeds as [$code, $name, $phone, $qual, $spec, $room, $docId, $shift, $status, $linkedUserId]) {
            $existing = Nurse::where('nurse_code', $code)->first();
            if ($existing) {
                if ($linkedUserId && empty($existing->user_id)) {
                    $existing->user_id = $linkedUserId;
                    $existing->save();
                }
                $nurseIds[$code] = $existing->id;
                continue;
            }
            $id = (string) Str::uuid();
            Nurse::create([
                'id' => $id,
                'user_id' => $linkedUserId,
                'nurse_code' => $code,
                'name' => $name,
                'phone' => $phone,
                'qualification' => $qual,
                'specialization' => $spec,
                'assigned_room' => $room,
                'assigned_doctor_id' => $docId,
                'default_shift' => $shift,
                'status' => $status,
            ]);
            $nurseIds[$code] = $id;
        }

        // Ensure nurse_kavya (NR-007) has shifts on Mon/Wed/Fri/Sat even if timetable already existed
        if (isset($nurseIds['NR-007']) && NurseShift::where('nurse_id', $nurseIds['NR-007'])->count() === 0) {
            foreach (['Mon', 'Wed', 'Fri', 'Sat'] as $d) {
                NurseShift::create([
                    'id' => (string) Str::uuid(),
                    'nurse_id' => $nurseIds['NR-007'],
                    'day_of_week' => $d,
                    'shift_date' => null,
                    'shift_type' => 'MORNING',
                    'assigned_room' => 'Suite 104',
                    'is_cover' => false,
                    'replaced_nurse_id' => null,
                ]);
            }
        }

        // Seed full weekly Mon–Sun Timetable if empty
        $seededShifts = 0;
        if (NurseShift::count() === 0) {
            $weeklyPlan = [
                'Mon' => [['NR-001', 'MORNING', 'Suite 104'], ['NR-002', 'MORNING', 'Triage Bay 01'], ['NR-003', 'AFTERNOON', 'Suite 108'], ['NR-005', 'EVENING', 'Triage Bay 02']],
                'Tue' => [['NR-001', 'MORNING', 'Suite 104'], ['NR-002', 'MORNING', 'Triage Bay 01'], ['NR-004', 'AFTERNOON', 'Suite 104'], ['NR-006', 'EVENING', 'Tele Desk 01']],
                'Wed' => [['NR-001', 'MORNING', 'Suite 104'], ['NR-003', 'AFTERNOON', 'Suite 108'], ['NR-004', 'AFTERNOON', 'Suite 104'], ['NR-005', 'EVENING', 'Triage Bay 02']],
                'Thu' => [['NR-002', 'MORNING', 'Triage Bay 01'], ['NR-003', 'AFTERNOON', 'Suite 108'], ['NR-005', 'EVENING', 'Triage Bay 02'], ['NR-006', 'EVENING', 'Tele Desk 01']],
                'Fri' => [['NR-001', 'MORNING', 'Suite 104'], ['NR-002', 'MORNING', 'Triage Bay 01'], ['NR-004', 'AFTERNOON', 'Suite 104'], ['NR-005', 'EVENING', 'Triage Bay 02']],
                'Sat' => [['NR-001', 'MORNING', 'Suite 104'], ['NR-003', 'AFTERNOON', 'Suite 108'], ['NR-006', 'EVENING', 'Tele Desk 01']],
                'Sun' => [['NR-002', 'MORNING', 'Triage Bay 01'], ['NR-005', 'EVENING', 'Triage Bay 02']],
            ];

            foreach ($weeklyPlan as $day => $entries) {
                foreach ($entries as [$code, $shiftType, $room]) {
                    if (!isset($nurseIds[$code])) continue;
                    NurseShift::create([
                        'id' => (string) Str::uuid(),
                        'nurse_id' => $nurseIds[$code],
                        'day_of_week' => $day,
                        'shift_date' => null,
                        'shift_type' => $shiftType,
                        'assigned_room' => $room,
                        'is_cover' => false,
                        'replaced_nurse_id' => null,
                    ]);
                    $seededShifts++;
                }
            }
        }

        // Seed realistic Nurse Leave Requests if empty
        $seededLeaves = 0;
        if (NurseLeave::count() === 0 && isset($nurseIds['NR-001'], $nurseIds['NR-003'], $nurseIds['NR-006'])) {
            $tomorrow = date('Y-m-d', strtotime('+1 day'));
            $inTwoDays = date('Y-m-d', strtotime('+2 days'));
            $lastWeek = date('Y-m-d', strtotime('-4 days'));

            NurseLeave::create([
                'id' => (string) Str::uuid(),
                'nurse_id' => $nurseIds['NR-001'],
                'start_date' => $tomorrow,
                'end_date' => $inTwoDays,
                'shift_type' => 'MORNING',
                'reason' => 'Family medical appointment — requesting morning shift cover.',
                'leave_type' => 'CASUAL',
                'status' => 'PENDING',
            ]);
            NurseLeave::create([
                'id' => (string) Str::uuid(),
                'nurse_id' => $nurseIds['NR-002'],
                'start_date' => date('Y-m-d', strtotime('+4 days')),
                'end_date' => date('Y-m-d', strtotime('+4 days')),
                'shift_type' => 'MORNING',
                'reason' => 'Viral fever recovery rest day.',
                'leave_type' => 'SICK',
                'status' => 'PENDING',
            ]);
            NurseLeave::create([
                'id' => (string) Str::uuid(),
                'nurse_id' => $nurseIds['NR-006'],
                'start_date' => $lastWeek,
                'end_date' => $lastWeek,
                'shift_type' => 'EVENING',
                'reason' => 'Urgent personal travel completed.',
                'leave_type' => 'CASUAL',
                'status' => 'APPROVED',
                'replacement_nurse_id' => $nurseIds['NR-005'] ?? null,
                'reviewed_by' => 'Meera Krishnan',
            ]);
            $seededLeaves = 3;
        }

        // Seed Pharmacy Suppliers, Essential Tablets, Stock Movements & Bills (idempotent)
        $supSeeds = [
            ['SUP-001', 'Apollo MedSupply Chennai', 'Ramesh Kumar', '6382724913', 'orders@apollomedsupply.in', 'Guindy Industrial Estate, Chennai', '33AAACA1234F1Z5', 'TN-DL-2024-0841', ['Micro Labs', 'Cipla', 'GSK']],
            ['SUP-002', 'Cauvery Pharma Distributors', 'Senthil Murugan', '7904081930', 'billing@cauverypharma.in', 'Royapettah High Rd, Chennai', '33AABCC5678G1Z2', 'TN-DL-2023-1129', ['Sun Pharma', 'Alkem', 'Glenmark']],
            ['SUP-003', 'Deccan HealthCare Logistics', 'Anitha Raman', '9442705665', 'supply@deccanhealthcare.in', 'Adyar Main Rd, Chennai', '33AADCD9012H1Z9', 'TN-DL-2024-0512', ['Dr. Reddy\'s', 'Abbott', 'Lupin']],
            ['SUP-004', 'Kaveri Surgical & Rx Depot', 'Prakash Rao', '9489858455', 'accounts@kaverirx.in', 'T. Nagar, Chennai', '33AAECK3456J1Z4', 'TN-DL-2022-0933', ['Torrent', 'USV', 'Sanofi']],
        ];
        $supIds = [];
        foreach ($supSeeds as [$code, $name, $contact, $phone, $email, $addr, $gstin, $dl, $brands]) {
            $row = Supplier::where('supplier_code', $code)->first();
            if ($row) {
                $supIds[$code] = $row->id;
                continue;
            }
            $id = (string) Str::uuid();
            Supplier::create([
                'id' => $id,
                'supplier_code' => $code,
                'company_name' => $name,
                'contact_person' => $contact,
                'phone' => $phone,
                'email' => $email,
                'address' => $addr,
                'gstin' => $gstin,
                'drug_license_no' => $dl,
                'supplied_brands' => json_encode($brands),
                'status' => 'ACTIVE',
            ]);
            $supIds[$code] = $id;
        }

        $medSeeds = [
            ['MED-1001', 'Dolo 650', 'Paracetamol', 'Tablets', '650 mg', 'DL26-A104', 'Micro Labs', 'SUP-001', 22.00, 34.00, 30, 145, 'Strips', date('Y-m-d', strtotime('+240 days'))],
            ['MED-1002', 'Augmentin 625 Duo', 'Amoxicillin + Clavulanic Acid', 'Tablets', '625 mg', 'AG26-B088', 'GSK', 'SUP-001', 155.00, 204.00, 15, 12, 'Strips', date('Y-m-d', strtotime('+190 days'))],
            ['MED-1003', 'Azithral 500', 'Azithromycin', 'Tablets', '500 mg', 'AZ26-C219', 'Alembic', 'SUP-002', 88.00, 119.50, 20, 62, 'Strips', date('Y-m-d', strtotime('+18 days'))],
            ['MED-1004', 'Pan-D', 'Pantoprazole + Domperidone', 'Capsules', '40mg/30mg', 'PD26-D041', 'Alkem', 'SUP-002', 112.00, 199.00, 25, 88, 'Strips', date('Y-m-d', strtotime('+320 days'))],
            ['MED-1005', 'Montair LC', 'Montelukast + Levocetirizine', 'Tablets', '10mg/5mg', 'ML26-E115', 'Cipla', 'SUP-001', 142.00, 215.00, 20, 0, 'Strips', date('Y-m-d', strtotime('+160 days'))],
            ['MED-1006', 'Telma 40', 'Telmisartan', 'Tablets', '40 mg', 'TL26-F302', 'Glenmark', 'SUP-002', 136.00, 224.00, 20, 48, 'Strips', date('Y-m-d', strtotime('+48 days'))],
            ['MED-1007', 'Glycomet 500 SR', 'Metformin SR', 'Tablets', '500 mg', 'GC26-G409', 'USV', 'SUP-004', 28.00, 45.00, 30, 110, 'Strips', date('Y-m-d', strtotime('+280 days'))],
            ['MED-1008', 'Ecosprin 75', 'Aspirin Gastro-Resistant', 'Tablets', '75 mg', 'EC25-H901', 'USV', 'SUP-004', 3.50, 5.80, 40, 24, 'Strips', date('Y-m-d', strtotime('-12 days'))],
            ['MED-1009', 'Allegra 120', 'Fexofenadine', 'Tablets', '120 mg', 'AL26-J118', 'Sanofi', 'SUP-004', 168.00, 238.00, 15, 32, 'Strips', date('Y-m-d', strtotime('+25 days'))],
            ['MED-1010', 'Shelcal 500', 'Calcium + Vitamin D3', 'Tablets', '500mg/250IU', 'SC26-K207', 'Torrent', 'SUP-004', 96.00, 144.00, 20, 14, 'Strips', date('Y-m-d', strtotime('+210 days'))],
            ['MED-1011', 'Benadryl Cough Syrup', 'Diphenhydramine', 'Syrups', '100 ml', 'BN26-S054', 'Johnson & Johnson', 'SUP-003', 82.00, 128.00, 15, 38, 'Bottles', date('Y-m-d', strtotime('+52 days'))],
            ['MED-1012', 'Betadine Ointment', 'Povidone Iodine', 'Ointments', '5% w/w 20g', 'BT26-O019', 'Abbott', 'SUP-003', 64.00, 99.00, 15, 29, 'Tubes', date('Y-m-d', strtotime('+300 days'))],
        ];

        $seededMeds = 0;
        $medIds = [];
        foreach ($medSeeds as [$sku, $brand, $gen, $cat, $str, $batch, $mfr, $supCode, $buy, $mrp, $reorder, $qty, $unit, $exp]) {
            $row = Medicine::where('sku', $sku)->first();
            if ($row) {
                $medIds[$sku] = $row->id;
                continue;
            }
            $id = (string) Str::uuid();
            Medicine::create([
                'id' => $id,
                'sku' => $sku,
                'brand_name' => $brand,
                'generic_name' => $gen,
                'category' => $cat,
                'strength' => $str,
                'batch_number' => $batch,
                'manufacturer' => $mfr,
                'supplier_id' => $supIds[$supCode] ?? null,
                'purchase_price' => $buy,
                'mrp' => $mrp,
                'gst_applicable' => true,
                'reorder_level' => $reorder,
                'stock_qty' => $qty,
                'unit' => $unit,
                'expiry_date' => $exp,
            ]);
            $medIds[$sku] = $id;
            $seededMeds++;

            if ($qty > 0) {
                StockMovement::create([
                    'id' => (string) Str::uuid(),
                    'medicine_id' => $id,
                    'supplier_id' => $supIds[$supCode] ?? null,
                    'movement_type' => 'STOCK_IN',
                    'quantity' => $qty,
                    'previous_stock' => 0,
                    'new_stock' => $qty,
                    'unit_price' => $buy,
                    'reference_no' => 'SEED-' . $batch,
                    'notes' => 'Initial pharmacy stock batch received',
                    'performed_by' => 'Meera Krishnan',
                ]);
            }
        }

        // Seed Supplier Bills & Payment History (idempotent)
        $seededBills = 0;
        if (SupplierBill::count() === 0 && isset($supIds['SUP-001'], $supIds['SUP-002'], $supIds['SUP-003'], $supIds['SUP-004'])) {
            $billSeeds = [
                ['INV-2026-801', 'SUP-001', 'Dolo 650 (145 strips), Augmentin 625 (40 strips)', date('Y-m-d', strtotime('-14 days')), date('Y-m-d', strtotime('+1 days')), 9390.00, 9859.50, 'UPI', 'PAID'],
                ['INV-2026-802', 'SUP-002', 'Azithral 500 (62 strips), Pan-D (88 strips), Telma 40 (48 strips)', date('Y-m-d', strtotime('-9 days')), date('Y-m-d', strtotime('+6 days')), 21840.00, 12000.00, 'BANK_TRANSFER', 'PARTIAL'],
                ['INV-2026-803', 'SUP-003', 'Benadryl Syrup (38 btl), Betadine Ointment (29 tubes)', date('Y-m-d', strtotime('-4 days')), date('Y-m-d', strtotime('+11 days')), 4972.00, 0.00, 'NONE', 'PENDING'],
                ['INV-2026-804', 'SUP-004', 'Glycomet 500 SR (110 strips), Allegra 120 (32 strips), Shelcal 500 (30 strips)', date('Y-m-d', strtotime('-18 days')), date('Y-m-d', strtotime('-3 days')), 11336.00, 5000.00, 'CHEQUE', 'PARTIAL'],
            ];
            foreach ($billSeeds as [$inv, $supCode, $summary, $bDate, $dDate, $sub, $paid, $mode, $status]) {
                $gst = round($sub * 0.05, 2);
                $total = round($sub + $gst, 2);
                $actualPaid = min($paid, $total);
                $bal = max(0, round($total - $actualPaid, 2));
                $billId = (string) Str::uuid();
                SupplierBill::create([
                    'id' => $billId,
                    'invoice_no' => $inv,
                    'supplier_id' => $supIds[$supCode],
                    'items_summary' => $summary,
                    'bill_date' => $bDate,
                    'due_date' => $dDate,
                    'subtotal' => $sub,
                    'gst_amount' => $gst,
                    'total_amount' => $total,
                    'paid_amount' => $actualPaid,
                    'balance_due' => $bal,
                    'payment_mode' => $mode,
                    'status' => $bal <= 0.01 ? 'PAID' : ($actualPaid > 0 ? 'PARTIAL' : 'PENDING'),
                    'notes' => '5% GST pharmacy supply invoice',
                ]);
                $seededBills++;

                if ($actualPaid > 0) {
                    SupplierPayment::create([
                        'id' => (string) Str::uuid(),
                        'bill_id' => $billId,
                        'supplier_id' => $supIds[$supCode],
                        'amount' => $actualPaid,
                        'payment_mode' => $mode === 'NONE' ? 'UPI' : $mode,
                        'payment_date' => date('Y-m-d', strtotime($bDate . ' +2 days')),
                        'reference_note' => 'REF-' . substr($inv, -3) . '-TXN',
                        'recorded_by' => 'Meera Krishnan',
                    ]);
                }
            }
        }

        return response()->json([
            'ok' => true,
            'database' => 'medicine (Laravel + XAMPP MySQL)',
            'seededAppointmentsToday' => $seededAppointments,
            'seededNurses' => count($nurseIds),
            'seededShifts' => $seededShifts,
            'seededLeaves' => $seededLeaves,
            'seededSuppliers' => count($supIds),
            'seededMedicines' => $seededMeds,
            'seededBills' => $seededBills,
            'accounts' => [
                ['role' => 'DOCTOR', 'username' => 'dr_priya', 'password' => 'Doctor@123'],
                ['role' => 'RECEPTIONIST', 'username' => 'reception01', 'password' => 'Reception@123'],
                ['role' => 'NURSE', 'username' => 'nurse_kavya', 'password' => 'Nurse@123'],
                ['role' => 'PATIENT', 'username' => 'patient_arjun', 'password' => 'Patient@123'],
            ],
        ]);
    }
}
