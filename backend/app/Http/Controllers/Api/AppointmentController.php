<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ClinicService;
use App\Services\TokenAuthService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AppointmentController extends Controller
{
    public function index(Request $request)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) return response()->json(['error' => 'Unauthorized.'], 401);

        $date = (string) $request->query('date', ClinicService::today());
        $doctorIdParam = $request->query('doctorId');
        $slotsOnly = $request->query('slotsOnly') === 'true';

        if ($slotsOnly && $doctorIdParam) {
            $booked = DB::table('appointments')
                ->where('doctor_id', $doctorIdParam)
                ->where('apt_date', $date)
                ->where('status', '!=', 'CANCELLED')
                ->pluck('time_slot')
                ->all();
            return response()->json(['date' => $date, 'doctorId' => $doctorIdParam, 'bookedSlots' => $booked]);
        }

        $q = DB::table('appointments as a')
            ->join('users as d', 'd.id', '=', 'a.doctor_id')
            ->join('patients as p', 'p.id', '=', 'a.patient_id')
            ->select(
                'a.*',
                'd.name as d_name', 'd.avatar_url as d_avatar_url', 'd.specialty as d_specialty',
                'd.qualification as d_qualification', 'd.experience_years as d_experience_years',
                'd.room as d_room', 'd.consultation_fee as d_consultation_fee',
                'd.availability_status as d_availability_status',
                'p.uhid as p_uhid', 'p.name as p_name', 'p.phone as p_phone', 'p.age as p_age',
                'p.gender as p_gender', 'p.blood_group as p_blood_group', 'p.allergies as p_allergies',
                'p.visit_count as p_visit_count', 'p.last_visit_date as p_last_visit_date',
                'p.last_doctor_name as p_last_doctor_name', 'p.relationship as p_relationship',
                DB::raw("(SELECT COUNT(*) FROM appointments prev WHERE prev.patient_id = a.patient_id AND prev.status = 'COMPLETED' AND prev.id != a.id) as prior_completed_visits")
            );

        if ($date !== 'all') $q->where('a.apt_date', $date);
        if ($session['role'] === 'PATIENT') $q->where('p.user_id', $session['userId']);
        elseif ($session['role'] === 'DOCTOR') $q->where('a.doctor_id', $session['userId']);
        elseif ($doctorIdParam) $q->where('a.doctor_id', $doctorIdParam);

        $rows = $q->orderByRaw("FIELD(a.priority, 'EMERGENCY', 'NORMAL'), a.token_sequence ASC")->get();

        // Queue forecast
        $qDate = $date === 'all' ? ClinicService::today() : $date;
        $fq = DB::table('appointments')->where('apt_date', $qDate)->whereIn('status', ['BOOKED', 'CHECKED_IN', 'IN_CONSULTATION']);
        if ($session['role'] === 'DOCTOR') $fq->where('doctor_id', $session['userId']);
        elseif ($doctorIdParam) $fq->where('doctor_id', $doctorIdParam);
        $qRows = $fq->orderByRaw("FIELD(priority, 'EMERGENCY', 'NORMAL'), token_sequence ASC")->get();

        $nowServing = $qRows->firstWhere('status', 'IN_CONSULTATION');
        $waiting = $qRows->whereIn('status', ['CHECKED_IN', 'BOOKED'])->values();
        $activeDocs = ($session['role'] === 'DOCTOR' || $doctorIdParam)
            ? 1
            : max(1, DB::table('users')->where('role', 'DOCTOR')->whereIn('availability_status', ['AVAILABLE', 'IN_CONSULTATION'])->count());

        $appointments = $rows->map(function ($r) {
            $prior = (int) ($r->prior_completed_visits ?? 0);
            $bp = trim((string) ($r->vitals_bp ?? ''));
            $temp = trim((string) ($r->vitals_temp ?? ''));
            $spo2 = trim((string) ($r->vitals_spo2 ?? ''));
            return [
                'id' => (string) $r->id,
                'tokenNumber' => (string) $r->token_number,
                'tokenSequence' => (int) $r->token_sequence,
                'date' => (string) $r->apt_date,
                'timeSlot' => (string) $r->time_slot,
                'mode' => (string) $r->mode,
                'patientType' => $prior > 0 ? 'RETURNING' : 'NEW',
                'status' => (string) $r->status,
                'priority' => (string) $r->priority,
                'paymentStatus' => (string) $r->payment_status,
                'paymentMode' => (string) ($r->payment_mode ?? 'NONE'),
                'paidAmount' => $r->paid_amount !== null ? (float) $r->paid_amount : null,
                'visitSource' => (string) ($r->visit_source ?? 'PRE_BOOKED'),
                'smsAlertSent' => (bool) ($r->sms_alert_sent ?? 0),
                'symptoms' => (string) ($r->symptoms ?? ''),
                'diseaseType' => (string) ($r->disease_type ?? ''),
                'aiTriageSummary' => (string) ($r->ai_triage_summary ?? ''),
                'aiTriageUrgency' => (string) ($r->ai_triage_urgency ?? ''),
                'vitals' => ($bp || $temp || $spo2) ? [
                    'bp' => $bp,
                    'temp' => $temp,
                    'spo2' => $spo2,
                    'sugar' => (string) ($r->vitals_sugar ?? ''),
                    'pulse' => (string) ($r->vitals_pulse ?? ''),
                    'weight' => (string) ($r->vitals_weight ?? ''),
                ] : null,
                'prescriptionId' => $r->prescription_id ? (string) $r->prescription_id : null,
                'doctor' => [
                    'id' => (string) $r->doctor_id,
                    'name' => (string) $r->d_name,
                    'avatarUrl' => (string) ($r->d_avatar_url ?? ''),
                    'specialty' => (string) ($r->d_specialty ?: 'General Physician'),
                    'qualification' => (string) ($r->d_qualification ?: 'MBBS'),
                    'experienceYears' => (int) ($r->d_experience_years ?? 0),
                    'room' => (string) ($r->d_room ?? ''),
                    'consultationFee' => (float) ($r->d_consultation_fee ?? 400),
                    'availabilityStatus' => (string) ($r->d_availability_status ?: 'AVAILABLE'),
                ],
                'patient' => [
                    'id' => (string) $r->patient_id,
                    'uhid' => (string) $r->p_uhid,
                    'name' => (string) $r->p_name,
                    'phone' => (string) $r->p_phone,
                    'age' => (int) $r->p_age,
                    'gender' => (string) $r->p_gender,
                    'bloodGroup' => (string) ($r->p_blood_group ?? ''),
                    'allergies' => ClinicService::parseStringArray($r->p_allergies),
                    'visitCount' => (int) ($r->p_visit_count ?? 0),
                    'priorCompletedVisits' => $prior,
                    'lastVisitDate' => $r->p_last_visit_date,
                    'lastDoctorName' => (string) ($r->p_last_doctor_name ?? ''),
                    'relationship' => (string) ($r->p_relationship ?: 'Self'),
                ],
            ];
        })->values();

        return response()->json([
            'date' => $date,
            'appointments' => $appointments,
            'queueStats' => [
                'nowServingToken' => $nowServing ? (string) $nowServing->token_number : '—',
                'nextToken' => $waiting->isNotEmpty() ? (string) $waiting[0]->token_number : '—',
                'inQueueCount' => $waiting->count(),
                'emergencyCount' => $waiting->where('priority', 'EMERGENCY')->count(),
                'forecast' => ClinicService::predictWaitTime($waiting->count(), $waiting->where('priority', 'EMERGENCY')->count(), $nowServing ? 1 : 0, $activeDocs),
            ],
        ]);
    }

    public function store(Request $request)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) return response()->json(['error' => 'Unauthorized.'], 401);

        $patient = DB::table('patients')->where('id', $request->input('patientId'))->first();
        if (!$patient) return response()->json(['error' => 'Patient profile not found.'], 404);
        if ($session['role'] === 'PATIENT' && (string) ($patient->user_id ?? '') !== $session['userId']) {
            return response()->json(['error' => 'Forbidden.'], 403);
        }

        $doctor = DB::table('users')->where('id', $request->input('doctorId'))->where('role', 'DOCTOR')->first();
        if (!$doctor) return response()->json(['error' => 'Doctor not found.'], 404);

        $date = (string) $request->input('date', ClinicService::today());
        $timeSlot = (string) $request->input('timeSlot', '');
        if ($timeSlot === '') return response()->json(['error' => 'Time slot is required.'], 400);

        $taken = DB::table('appointments')
            ->where('doctor_id', $doctor->id)
            ->where('apt_date', $date)
            ->where('time_slot', $timeSlot)
            ->where('status', '!=', 'CANCELLED')
            ->exists();
        if ($taken) {
            return response()->json(['error' => 'This doctor slot is already booked. Please choose another slot.'], 409);
        }

        $maxSeq = (int) DB::table('appointments')->where('apt_date', $date)->max('token_sequence');
        $seq = $maxSeq + 1;
        $tokenNumber = ClinicService::formatTokenNumber($seq);
        $isReturning = (int) ($patient->visit_count ?? 0) > 0;
        $initialStatus = ($session['role'] === 'RECEPTIONIST' && $request->input('status') === 'CHECKED_IN') ? 'CHECKED_IN' : 'BOOKED';
        $priority = in_array($session['role'], ['RECEPTIONIST', 'DOCTOR'], true) ? (string) $request->input('priority', 'NORMAL') : 'NORMAL';
        $paymentStatus = $session['role'] === 'RECEPTIONIST' ? (string) $request->input('paymentStatus', 'PENDING') : 'PENDING';
        $paymentMode = $paymentStatus === 'PAID' ? (string) ($request->input('paymentMode') ?: 'CASH') : 'NONE';
        $paidAmount = $paymentStatus === 'PAID' ? (float) ($request->input('paidAmount') ?? $doctor->consultation_fee) : null;
        $visitSource = (string) ($request->input('visitSource') ?: ($session['role'] === 'RECEPTIONIST' ? 'WALK_IN' : 'PRE_BOOKED'));
        $id = (string) Str::uuid();

        DB::table('appointments')->insert([
            'id' => $id,
            'token_number' => $tokenNumber,
            'token_sequence' => $seq,
            'patient_id' => $patient->id,
            'doctor_id' => $doctor->id,
            'apt_date' => $date,
            'time_slot' => $timeSlot,
            'active_slot_flag' => 1,
            'mode' => (string) $request->input('mode', 'IN_CLINIC'),
            'patient_type' => $isReturning ? 'RETURNING' : 'NEW',
            'status' => $initialStatus,
            'priority' => $priority,
            'payment_status' => $paymentStatus,
            'payment_mode' => $paymentMode,
            'paid_amount' => $paidAmount,
            'visit_source' => $visitSource,
            'sms_alert_sent' => $request->boolean('smsAlertSent') ? 1 : 0,
            'symptoms' => (string) $request->input('symptoms', ''),
            'disease_type' => trim((string) $request->input('diseaseType', '')) ?: null,
            'vitals_bp' => trim((string) $request->input('bloodPressure', '')) ?: null,
            'vitals_sugar' => trim((string) $request->input('bloodSugar', '')) ?: null,
            'vitals_temp' => trim((string) $request->input('temperature', '')) ?: null,
            'vitals_pulse' => trim((string) $request->input('pulse', '')) ?: null,
            'vitals_weight' => trim((string) $request->input('weight', '')) ?: null,
            'ai_triage_summary' => (string) $request->input('aiTriageSummary', ''),
            'ai_triage_urgency' => (string) $request->input('aiTriageUrgency', ''),
            'checked_in_at' => $initialStatus === 'CHECKED_IN' ? now() : null,
        ]);

        // Keep patient card summary fields updated if provided during intake/check-in
        $patSync = [];
        if ($request->filled('symptoms')) $patSync['latest_symptoms'] = trim((string) $request->input('symptoms'));
        if ($request->filled('diseaseType')) $patSync['disease_type'] = trim((string) $request->input('diseaseType'));
        if ($request->filled('bloodPressure')) $patSync['latest_bp'] = trim((string) $request->input('bloodPressure'));
        if ($request->filled('bloodSugar')) $patSync['vitals_sugar'] = trim((string) $request->input('bloodSugar'));
        if ($request->filled('temperature')) $patSync['vitals_temperature'] = trim((string) $request->input('temperature'));
        if ($request->filled('pulse')) $patSync['vitals_pulse'] = trim((string) $request->input('pulse'));
        if ($request->filled('weight')) $patSync['vitals_weight'] = trim((string) $request->input('weight'));
        if (!empty($patSync)) {
            DB::table('patients')->where('id', $patient->id)->update($patSync);
        }

        return response()->json([
            'appointment' => [
                'id' => $id,
                'tokenNumber' => $tokenNumber,
                'date' => $date,
                'timeSlot' => $timeSlot,
                'mode' => (string) $request->input('mode', 'IN_CLINIC'),
                'patientType' => $isReturning ? 'RETURNING' : 'NEW',
                'status' => $initialStatus,
                'priority' => $priority,
                'paymentStatus' => $paymentStatus,
                'doctor' => [
                    'id' => (string) $doctor->id,
                    'name' => (string) $doctor->name,
                    'specialty' => (string) ($doctor->specialty ?: 'General Physician'),
                    'qualification' => (string) ($doctor->qualification ?: 'MBBS'),
                    'experienceYears' => (int) ($doctor->experience_years ?? 0),
                    'room' => (string) ($doctor->room ?? ''),
                    'consultationFee' => (float) ($doctor->consultation_fee ?? 400),
                    'availabilityStatus' => (string) ($doctor->availability_status ?: 'AVAILABLE'),
                    'avatarUrl' => (string) ($doctor->avatar_url ?? ''),
                ],
                'patient' => ['id' => (string) $patient->id, 'uhid' => (string) $patient->uhid, 'name' => (string) $patient->name],
            ],
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) return response()->json(['error' => 'Unauthorized.'], 401);

        $apt = DB::table('appointments as a')
            ->join('users as d', 'd.id', '=', 'a.doctor_id')
            ->join('patients as p', 'p.id', '=', 'a.patient_id')
            ->where('a.id', $id)
            ->select(
                'a.*', 'd.name as d_name', 'd.specialty as d_specialty', 'd.qualification as d_qualification',
                'd.experience_years as d_experience_years', 'd.room as d_room', 'd.consultation_fee as d_consultation_fee',
                'd.availability_status as d_availability_status', 'd.avatar_url as d_avatar_url',
                'p.uhid as p_uhid', 'p.name as p_name', 'p.phone as p_phone', 'p.user_id as p_user_id',
                'p.age as p_age', 'p.gender as p_gender', 'p.blood_group as p_blood_group',
                'p.allergies as p_allergies', 'p.visit_count as p_visit_count', 'p.last_visit_date as p_last_visit_date',
                'p.last_doctor_name as p_last_doctor_name', 'p.relationship as p_relationship'
            )->first();

        if (!$apt) return response()->json(['error' => 'Appointment not found.'], 404);
        if ($session['role'] === 'PATIENT' && (string) ($apt->p_user_id ?? '') !== $session['userId']) {
            return response()->json(['error' => 'Forbidden.'], 403);
        }
        if ($session['role'] === 'DOCTOR' && (string) $apt->doctor_id !== $session['userId']) {
            return response()->json(['error' => 'Forbidden.'], 403);
        }

        $reps = DB::table('lab_reports')->where('patient_id', $apt->patient_id)->orderByDesc('uploaded_at')->get();

        return response()->json([
            'appointment' => [
                'id' => (string) $apt->id,
                'tokenNumber' => (string) $apt->token_number,
                'date' => (string) $apt->apt_date,
                'timeSlot' => (string) $apt->time_slot,
                'mode' => (string) $apt->mode,
                'patientType' => (string) $apt->patient_type,
                'status' => (string) $apt->status,
                'priority' => (string) $apt->priority,
                'paymentStatus' => (string) $apt->payment_status,
                'symptoms' => (string) ($apt->symptoms ?? ''),
                'aiTriageSummary' => (string) ($apt->ai_triage_summary ?? ''),
                'prescriptionId' => $apt->prescription_id ? (string) $apt->prescription_id : null,
                'doctor' => [
                    'id' => (string) $apt->doctor_id,
                    'name' => (string) $apt->d_name,
                    'specialty' => (string) $apt->d_specialty,
                    'qualification' => (string) $apt->d_qualification,
                    'experienceYears' => (int) $apt->d_experience_years,
                    'room' => (string) $apt->d_room,
                    'consultationFee' => (float) $apt->d_consultation_fee,
                    'availabilityStatus' => (string) $apt->d_availability_status,
                    'avatarUrl' => (string) ($apt->d_avatar_url ?? ''),
                ],
                'patient' => [
                    'id' => (string) $apt->patient_id,
                    'uhid' => (string) $apt->p_uhid,
                    'name' => (string) $apt->p_name,
                    'phone' => (string) $apt->p_phone,
                    'age' => (int) $apt->p_age,
                    'gender' => (string) $apt->p_gender,
                    'bloodGroup' => (string) ($apt->p_blood_group ?? ''),
                    'allergies' => ClinicService::parseStringArray($apt->p_allergies),
                    'visitCount' => (int) $apt->p_visit_count,
                    'lastVisitDate' => $apt->p_last_visit_date,
                    'lastDoctorName' => (string) ($apt->p_last_doctor_name ?? ''),
                    'labReports' => $reps->map(fn ($r) => ['title' => (string) $r->title, 'fileUrl' => (string) $r->file_url, 'uploadedAt' => $r->uploaded_at])->values(),
                    'relationship' => (string) ($apt->p_relationship ?: 'Self'),
                ],
            ],
        ]);
    }

    public function update(Request $request, string $id)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) return response()->json(['error' => 'Unauthorized.'], 401);

        $apt = DB::table('appointments as a')
            ->join('patients as p', 'p.id', '=', 'a.patient_id')
            ->join('users as d', 'd.id', '=', 'a.doctor_id')
            ->where('a.id', $id)
            ->select('a.*', 'p.user_id as p_user_id', 'd.name as d_name', 'd.consultation_fee as d_fee')
            ->first();
        if (!$apt) return response()->json(['error' => 'Appointment not found.'], 404);

        $nextStatus = (string) $apt->status;
        $nextPriority = (string) $apt->priority;
        $nextPay = (string) $apt->payment_status;
        $nextPayMode = (string) ($apt->payment_mode ?? 'NONE');
        $nextPaidAmt = $apt->paid_amount;
        $nextDate = (string) $apt->apt_date;
        $nextSlot = (string) $apt->time_slot;

        if ($session['role'] === 'PATIENT') {
            if ((string) ($apt->p_user_id ?? '') !== $session['userId']) return response()->json(['error' => 'Forbidden.'], 403);
            if ($request->input('status') === 'CANCELLED') $nextStatus = 'CANCELLED';
            if ($request->filled('date')) $nextDate = (string) $request->input('date');
            if ($request->filled('timeSlot')) $nextSlot = (string) $request->input('timeSlot');
            if ($request->input('paymentStatus') === 'PAID') {
                $nextPay = 'PAID';
                $nextPayMode = (string) ($request->input('paymentMode') ?: 'UPI');
                $nextPaidAmt = (float) ($request->input('paidAmount') ?? $apt->d_fee ?? 400);
            }
        } elseif ($session['role'] === 'DOCTOR') {
            if ((string) $apt->doctor_id !== $session['userId']) return response()->json(['error' => 'Forbidden.'], 403);
            if ($request->filled('status')) $nextStatus = (string) $request->input('status');
            if ($request->filled('priority')) $nextPriority = (string) $request->input('priority');
        } elseif ($session['role'] === 'RECEPTIONIST') {
            if ($request->filled('status')) $nextStatus = (string) $request->input('status');
            if ($request->filled('priority')) $nextPriority = (string) $request->input('priority');
            if ($request->filled('paymentStatus')) $nextPay = (string) $request->input('paymentStatus');
            if ($request->filled('paymentMode')) $nextPayMode = (string) $request->input('paymentMode');
            if ($request->has('paidAmount')) $nextPaidAmt = (float) $request->input('paidAmount');
            elseif ($request->input('paymentStatus') === 'PAID' && $nextPaidAmt === null) $nextPaidAmt = (float) ($apt->d_fee ?? 400);
            elseif ($request->input('paymentStatus') === 'PENDING') { $nextPayMode = 'NONE'; $nextPaidAmt = null; }
        }

        if (($nextDate !== (string) $apt->apt_date || $nextSlot !== (string) $apt->time_slot) && $nextStatus !== 'CANCELLED') {
            $conflict = DB::table('appointments')
                ->where('doctor_id', $apt->doctor_id)
                ->where('apt_date', $nextDate)
                ->where('time_slot', $nextSlot)
                ->where('status', '!=', 'CANCELLED')
                ->where('id', '!=', $id)
                ->exists();
            if ($conflict) return response()->json(['error' => 'That slot is already booked.'], 409);
        }

        $upd = [
            'status' => $nextStatus,
            'priority' => $nextPriority,
            'payment_status' => $nextPay,
            'payment_mode' => $nextPayMode,
            'paid_amount' => $nextPaidAmt,
            'apt_date' => $nextDate,
            'time_slot' => $nextSlot,
            'active_slot_flag' => $nextStatus === 'CANCELLED' ? null : 1,
        ];
        if ($nextStatus === 'CHECKED_IN' && !$apt->checked_in_at) $upd['checked_in_at'] = now();
        if ($nextStatus === 'IN_CONSULTATION') {
            $upd['called_at'] = now();
            DB::table('users')->where('id', $apt->doctor_id)->update(['availability_status' => 'IN_CONSULTATION']);
        }
        if ($nextStatus === 'COMPLETED') {
            $upd['completed_at'] = now();
            DB::table('patients')->where('id', $apt->patient_id)->update([
                'visit_count' => DB::raw('visit_count + 1'),
                'last_visit_date' => now(),
                'last_doctor_name' => (string) $apt->d_name,
            ]);
            DB::table('users')->where('id', $apt->doctor_id)->update(['availability_status' => 'AVAILABLE']);
        }

        DB::table('appointments')->where('id', $id)->update($upd);
        return response()->json(['appointment' => ['id' => $id, 'tokenNumber' => (string) $apt->token_number, 'status' => $nextStatus, 'priority' => $nextPriority, 'paymentStatus' => $nextPay]]);
    }
}
