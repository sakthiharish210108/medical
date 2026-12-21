<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ClinicService;
use App\Services\GstService;
use App\Services\TokenAuthService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PrescriptionController extends Controller
{
    public function index(Request $request)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) return response()->json(['error' => 'Unauthorized.'], 401);

        $q = DB::table('prescriptions as rx')
            ->join('users as d', 'd.id', '=', 'rx.doctor_id')
            ->join('patients as p', 'p.id', '=', 'rx.patient_id')
            ->join('appointments as a', 'a.id', '=', 'rx.appointment_id')
            ->select(
                'rx.*', 'd.name as d_name', 'd.specialty as d_specialty', 'd.qualification as d_qualification',
                'd.room as d_room', 'd.experience_years as d_experience_years',
                'p.uhid as p_uhid', 'p.name as p_name', 'p.age as p_age', 'p.gender as p_gender',
                'p.blood_group as p_blood_group', 'p.allergies as p_allergies',
                'a.token_number as a_token_number', 'a.apt_date as a_date',
                'a.time_slot as a_time_slot', 'a.mode as a_mode', 'a.payment_status as a_payment_status'
            );

        if ($session['role'] === 'PATIENT') $q->where('p.user_id', $session['userId']);
        elseif ($session['role'] === 'DOCTOR') $q->where('rx.doctor_id', $session['userId']);

        $rows = $q->orderByDesc('rx.created_at')->limit(50)->get();

        return response()->json([
            'prescriptions' => $rows->map(fn ($rx) => [
                'id' => (string) $rx->id,
                'rxCode' => (string) $rx->rx_code,
                'createdAt' => $rx->created_at,
                'symptoms' => (string) ($rx->symptoms ?? ''),
                'diagnosis' => (string) $rx->diagnosis,
                'medicines' => ClinicService::parseJsonArray($rx->medicines_json),
                'medicalEquipment' => ClinicService::parseJsonArray($rx->equipment_json),
                'doctorFee' => (float) $rx->doctor_fee,
                'medicinesSubtotal' => (float) $rx->medicines_subtotal,
                'equipmentSubtotal' => (float) $rx->equipment_subtotal,
                'taxableAmount' => (float) $rx->taxable_amount,
                'gstRate' => (float) $rx->gst_rate,
                'gstAmount' => (float) $rx->gst_amount,
                'grandTotal' => (float) $rx->grand_total,
                'advice' => (string) ($rx->advice ?? ''),
                'followUpDate' => (string) ($rx->follow_up_date ?? ''),
                'doctor' => ['name' => (string) $rx->d_name, 'specialty' => (string) $rx->d_specialty, 'qualification' => (string) $rx->d_qualification, 'room' => (string) $rx->d_room],
                'patient' => ['id' => (string) $rx->patient_id, 'uhid' => (string) $rx->p_uhid, 'name' => (string) $rx->p_name],
                'appointment' => ['id' => (string) $rx->appointment_id, 'tokenNumber' => (string) $rx->a_token_number, 'date' => (string) $rx->a_date, 'paymentStatus' => (string) $rx->a_payment_status],
            ])->values(),
        ]);
    }

    public function store(Request $request)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session || $session['role'] !== 'DOCTOR') {
            return response()->json(['error' => 'Only doctors can issue prescriptions.'], 403);
        }

        $apt = DB::table('appointments')->where('id', $request->input('appointmentId'))->first();
        if (!$apt) return response()->json(['error' => 'Appointment not found.'], 404);
        if ((string) $apt->doctor_id !== $session['userId']) return response()->json(['error' => 'Forbidden.'], 403);

        $diagnosis = trim((string) $request->input('diagnosis', ''));
        if (strlen($diagnosis) < 2) return response()->json(['error' => 'Diagnosis is required.'], 400);

        $doc = DB::table('users')->where('id', $session['userId'])->first();
        $meds = $request->input('medicines', []);
        $equip = $request->input('medicalEquipment', []);
        $bill = GstService::calculate((float) ($doc->consultation_fee ?? 400), $meds, $equip);

        $rxId = (string) Str::uuid();
        $rxCode = ClinicService::generateRxCode();

        DB::table('prescriptions')->insert([
            'id' => $rxId,
            'rx_code' => $rxCode,
            'appointment_id' => $apt->id,
            'patient_id' => $apt->patient_id,
            'doctor_id' => $apt->doctor_id,
            'symptoms' => (string) ($request->input('symptoms') ?: $apt->symptoms ?: ''),
            'diagnosis' => $diagnosis,
            'medicines_json' => json_encode($meds),
            'equipment_json' => json_encode($equip),
            'doctor_fee' => $bill['doctorFee'],
            'medicines_subtotal' => $bill['medicinesSubtotal'],
            'equipment_subtotal' => $bill['equipmentSubtotal'],
            'taxable_amount' => $bill['taxableAmount'],
            'gst_rate' => 5,
            'gst_amount' => $bill['gstAmount'],
            'grand_total' => $bill['grandTotal'],
            'advice' => (string) $request->input('advice', ''),
            'follow_up_date' => (string) $request->input('followUpDate', ''),
            'allergy_alerts_json' => json_encode($request->input('allergyAlertsAcknowledged', [])),
        ]);

        DB::table('appointments')->where('id', $apt->id)->update(['prescription_id' => $rxId, 'status' => 'COMPLETED', 'completed_at' => now()]);
        DB::table('patients')->where('id', $apt->patient_id)->update(['visit_count' => DB::raw('visit_count + 1'), 'last_visit_date' => now(), 'last_doctor_name' => (string) ($doc->name ?? $session['name'])]);
        DB::table('users')->where('id', $session['userId'])->update(['availability_status' => 'AVAILABLE']);

        return response()->json([
            'prescription' => array_merge(['id' => $rxId, 'rxCode' => $rxCode, 'pdfDownloadUrl' => "/api/prescriptions/{$rxId}/pdf"], $bill),
        ], 201);
    }

    public function pdf(Request $request, string $id)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) return response('Unauthorized', 401);

        $rx = DB::table('prescriptions as rx')
            ->join('users as d', 'd.id', '=', 'rx.doctor_id')
            ->join('patients as p', 'p.id', '=', 'rx.patient_id')
            ->join('appointments as a', 'a.id', '=', 'rx.appointment_id')
            ->where('rx.id', $id)
            ->select('rx.*', 'd.name as d_name', 'd.qualification as d_qual', 'd.specialty as d_spec', 'd.room as d_room', 'p.uhid', 'p.name as p_name', 'p.age', 'p.gender', 'p.blood_group', 'p.allergies', 'p.user_id as p_user_id', 'a.token_number', 'a.apt_date', 'a.mode', 'a.payment_status')
            ->first();

        if (!$rx) return response('Not found', 404);
        if ($session['role'] === 'PATIENT' && (string) ($rx->p_user_id ?? '') !== $session['userId']) return response('Forbidden', 403);
        if ($session['role'] === 'DOCTOR' && (string) $rx->doctor_id !== $session['userId']) return response('Forbidden', 403);

        $meds = ClinicService::parseJsonArray($rx->medicines_json);
        $equip = ClinicService::parseJsonArray($rx->equipment_json);
        $allergies = ClinicService::parseStringArray($rx->allergies);
        $medRows = '';
        foreach ($meds as $m) {
            $price = number_format((float) ($m['unitPrice'] ?? 0) * max(1, (int) ($m['qty'] ?? 1)), 2);
            $medRows .= "<tr><td><strong>" . e($m['name'] ?? '') . "</strong></td><td>" . e($m['dosage'] ?? '') . "</td><td>" . e($m['timing'] ?? '') . "</td><td>" . e($m['days'] ?? 1) . "d</td><td style='text-align:right'>INR {$price}</td></tr>";
        }
        $eqHtml = '';
        if ((float) $rx->equipment_subtotal > 0) {
            $eqGst = number_format((float) $rx->equipment_subtotal * 0.05, 2);
            $eqTot = number_format((float) $rx->equipment_subtotal * 1.05, 2);
            $eqSub = number_format((float) $rx->equipment_subtotal, 2);
            $eqHtml = "<tr><td>Select Medical Equipment</td><td style='text-align:right'>{$eqSub}</td><td style='text-align:center'>5%</td><td style='text-align:right'>{$eqGst}</td><td style='text-align:right'>{$eqTot}</td></tr>";
        }

        $docFee = number_format((float) $rx->doctor_fee, 2);
        $medSub = number_format((float) $rx->medicines_subtotal, 2);
        $medGst = number_format((float) $rx->medicines_subtotal * 0.05, 2);
        $medTot = number_format((float) $rx->medicines_subtotal * 1.05, 2);
        $baseTot = number_format((float) $rx->doctor_fee + (float) $rx->taxable_amount, 2);
        $gstTot = number_format((float) $rx->gst_amount, 2);
        $grand = number_format((float) $rx->grand_total, 2);
        $allergyText = !empty($allergies) ? "<div style='color:#b91c1c;font-weight:700;margin-top:4px'>Allergy Alert: " . e(implode(', ', $allergies)) . "</div>" : "<div>Allergies: None recorded</div>";

        $html = "<!doctype html><html><head><meta charset='utf-8'><title>" . e($rx->rx_code) . "</title><style>
        body{font-family:Inter,Arial,sans-serif;background:#FBF7F0;color:#141926;padding:24px;margin:0}
        .sheet{max-width:760px;margin:0 auto;background:#fff;border:1px solid #E8DFCF;border-radius:14px;padding:28px}
        .head{background:#141926;color:#FBF7F0;padding:18px 22px;border-radius:10px;display:flex;justify-content:space-between;align-items:center}
        .badge{background:#F04E23;color:#FBF7F0;padding:5px 10px;border-radius:6px;font-weight:800;font-size:12px}
        .grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:16px 0}
        .card{background:#FBF7F0;border:1px solid #E8DFCF;border-radius:8px;padding:12px;font-size:12px}
        .dx{background:#FFEAE3;border-left:4px solid #F04E23;padding:10px 14px;border-radius:6px;font-size:13px;margin:12px 0}
        table{width:100%;border-collapse:collapse;font-size:12px;margin:10px 0}
        th{background:#141926;color:#FBF7F0;padding:8px;text-align:left}
        td{padding:8px;border-bottom:1px solid #E8DFCF}
        .tot{background:#F04E23;color:#fff;font-weight:800}
        @media print{.no-print{display:none}body{background:#fff;padding:0}.sheet{border:none}}
        </style></head><body><div class='sheet'>
        <div class='no-print' style='text-align:right;margin-bottom:10px'><button onclick='window.print()' style='background:#F04E23;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-weight:700;cursor:pointer'>Print / Save as PDF</button></div>
        <div class='head'><div><h2 style='margin:0'>AuraCare <span style='color:#F04E23'>AI</span> Clinic</h2><div style='font-size:11px;color:#FFD8C8'>Digital Prescription & GST-Compliant Invoice</div></div><div style='text-align:right'><span class='badge'>RX: " . e($rx->rx_code) . "</span><div style='font-size:11px;margin-top:6px'>Date: " . e($rx->apt_date) . " | Token: " . e($rx->token_number) . "</div></div></div>
        <div class='grid'><div class='card'><div style='color:#F04E23;font-weight:800;font-size:10px;text-transform:uppercase'>Attending Physician</div><strong>" . e($rx->d_name) . "</strong><div>" . e($rx->d_qual) . "</div><div>" . e($rx->d_spec) . " · " . e($rx->d_room) . "</div></div><div class='card'><div style='color:#F04E23;font-weight:800;font-size:10px;text-transform:uppercase'>Patient</div><strong>" . e($rx->p_name) . "</strong><div>UHID: " . e($rx->uhid) . " | " . e($rx->age) . " yrs | " . e($rx->gender) . "</div>{$allergyText}</div></div>
        <div class='dx'><strong>Diagnosis:</strong> " . e($rx->diagnosis) . ($rx->symptoms ? "<div style='font-size:12px;margin-top:3px'>Symptoms: " . e($rx->symptoms) . "</div>" : "") . "</div>
        <h4 style='margin:14px 0 4px'>Prescribed Medications</h4><table><thead><tr><th>Medicine</th><th>Dosage</th><th>Timing</th><th>Days</th><th style='text-align:right'>Price</th></tr></thead><tbody>{$medRows}</tbody></table>
        <h4 style='margin:16px 0 4px'>GST-Itemized Clinic Bill (0% Doctor Fee · 5% Medicines & Equipment)</h4><table><thead><tr><th>Item</th><th style='text-align:right'>Base</th><th style='text-align:center'>GST %</th><th style='text-align:right'>GST</th><th style='text-align:right'>Total</th></tr></thead><tbody>
        <tr><td>Doctor Consultation Fee (" . e($rx->d_name) . ")</td><td style='text-align:right'>{$docFee}</td><td style='text-align:center'>0%</td><td style='text-align:right'>0.00</td><td style='text-align:right'>{$docFee}</td></tr>
        <tr><td>Prescribed Medicines</td><td style='text-align:right'>{$medSub}</td><td style='text-align:center'>5%</td><td style='text-align:right'>{$medGst}</td><td style='text-align:right'>{$medTot}</td></tr>
        {$eqHtml}
        <tr class='tot'><td>Grand Total ({$rx->payment_status})</td><td style='text-align:right'>{$baseTot}</td><td style='text-align:center'>—</td><td style='text-align:right'>{$gstTot}</td><td style='text-align:right'>INR {$grand}</td></tr>
        </tbody></table>" . ($rx->advice ? "<p style='font-size:12px'><strong>Advice:</strong> " . e($rx->advice) . "</p>" : "") . ($rx->follow_up_date ? "<p style='font-size:12px;color:#D63B13'><strong>Follow-Up Date:</strong> " . e($rx->follow_up_date) . "</p>" : "") . "
        <div style='margin-top:24px;padding-top:10px;border-top:1px solid #E8DFCF;font-size:10px;color:#64748b;display:flex;justify-content:space-between'><span>AuraCare AI · Clinic Desk: 6382724913</span><span>Digitally authorized by " . e($rx->d_name) . "</span></div>
        </div></body></html>";

        return response($html, 200, ['Content-Type' => 'text/html; charset=utf-8']);
    }
}
