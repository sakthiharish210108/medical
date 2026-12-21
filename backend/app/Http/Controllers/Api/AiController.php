<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AiClinicalService;
use App\Services\ClinicService;
use App\Services\TokenAuthService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AiController extends Controller
{
    public function triage(Request $request)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) return response()->json(['error' => 'Unauthorized.'], 401);

        $symptoms = trim((string) $request->input('symptoms', ''));
        if (strlen($symptoms) < 3) return response()->json(['error' => 'Please describe your symptoms.'], 400);

        $age = $request->has('age') && $request->input('age') !== null ? (int) $request->input('age') : null;
        $duration = (string) $request->input('duration', '');
        return response()->json(['triage' => AiClinicalService::triage($symptoms, $age, $duration)]);
    }

    public function copilot(Request $request)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) return response()->json(['error' => 'Unauthorized.'], 401);

        $action = (string) $request->input('action', '');
        if ($action === 'allergy-check') {
            return response()->json(['alerts' => AiClinicalService::checkAllergies($request->input('allergies', []), $request->input('medicines', []))]);
        }
        if ($action === 'explain-rx') {
            return response()->json(['explanations' => AiClinicalService::explainDosage($request->input('medicines', []))]);
        }
        if ($session['role'] !== 'DOCTOR') {
            return response()->json(['error' => 'Restricted to doctors.'], 403);
        }
        return response()->json(['copilot' => AiClinicalService::copilot($request->all())]);
    }

    public function waitTime(Request $request)
    {
        $date = (string) $request->query('date', ClinicService::today());
        $doctorId = $request->query('doctorId');
        $q = DB::table('appointments')
            ->where('apt_date', $date)
            ->whereIn('status', ['BOOKED', 'CHECKED_IN', 'IN_CONSULTATION']);
        if ($doctorId) $q->where('doctor_id', $doctorId);
        $rows = $q->get();
        $waiting = $rows->whereIn('status', ['BOOKED', 'CHECKED_IN']);
        $activeDocs = $doctorId ? 1 : max(1, DB::table('users')->where('role', 'DOCTOR')->whereIn('availability_status', ['AVAILABLE', 'IN_CONSULTATION'])->count());

        return response()->json([
            'forecast' => ClinicService::predictWaitTime(
                $waiting->count(),
                $waiting->where('priority', 'EMERGENCY')->count(),
                $rows->where('status', 'IN_CONSULTATION')->count(),
                $activeDocs
            ),
        ]);
    }
}
