<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ClinicService;
use App\Services\TokenAuthService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DoctorController extends Controller
{
    public function index()
    {
        $today = ClinicService::today();
        $rows = DB::table('users')
            ->where('role', 'DOCTOR')
            ->orderBy('name')
            ->get();

        $queueCounts = DB::table('appointments')
            ->where('apt_date', $today)
            ->whereIn('status', ['BOOKED', 'CHECKED_IN', 'IN_CONSULTATION'])
            ->selectRaw('doctor_id, COUNT(*) as cnt')
            ->groupBy('doctor_id')
            ->pluck('cnt', 'doctor_id');

        return response()->json([
            'doctors' => $rows->map(function ($d) use ($queueCounts) {
                $qCount = (int) ($queueCounts[$d->id] ?? 0);
                $avgMins = (int) ($d->avg_consult_minutes ?? 10);
                if ($avgMins <= 0) $avgMins = 10;
                $languages = ClinicService::parseStringArray($d->languages ?? '');
                $days = ClinicService::parseStringArray($d->available_days ?? '');
                $slots = ClinicService::parseStringArray($d->available_time_slots ?? '');
                $status = (string) ($d->availability_status ?: 'AVAILABLE');

                return [
                    'id' => (string) $d->id,
                    'username' => (string) $d->username,
                    'name' => (string) $d->name,
                    'email' => (string) $d->email,
                    'phone' => (string) ($d->phone ?: ClinicService::CLINIC_RECEPTION_PHONE),
                    'avatarUrl' => (string) ($d->avatar_url ?? ''),
                    'specialty' => (string) ($d->specialty ?: 'General Physician'),
                    'qualification' => (string) ($d->qualification ?: 'MBBS'),
                    'registrationNo' => (string) ($d->registration_no ?: 'TNMC-2020-0000'),
                    'experienceYears' => (int) ($d->experience_years ?? 5),
                    'languages' => !empty($languages) ? $languages : ['English', 'Tamil'],
                    'room' => (string) ($d->room ?: 'Suite 101'),
                    'roomNumber' => (string) ($d->room ?: 'Suite 101'),
                    'consultationFee' => (float) ($d->consultation_fee ?? 400),
                    'availableDays' => !empty($days) ? $days : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
                    'availableTimeSlots' => !empty($slots) ? $slots : ['09:00 AM – 01:00 PM', '02:00 PM – 05:00 PM'],
                    'availabilityStatus' => $status,
                    'liveStatus' => $status,
                    'currentQueueCount' => $qCount,
                    'avgConsultMinutes' => $avgMins,
                    'estimatedWaitMinutes' => $qCount * $avgMins,
                    'bio' => (string) ($d->bio ?: 'Dedicated outpatient and telemedicine specialist at AuraCare AI Clinic.'),
                ];
            })->values(),
        ]);
    }

    public function updateAvailability(Request $request)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session || $session['role'] !== 'DOCTOR') {
            return response()->json(['error' => 'Forbidden.'], 403);
        }

        $status = (string) $request->input('availabilityStatus', '');
        if (!in_array($status, ['AVAILABLE', 'IN_CONSULTATION', 'ON_BREAK', 'OFFLINE'], true)) {
            return response()->json(['error' => 'Invalid availability status.'], 400);
        }

        DB::table('users')->where('id', $session['userId'])->update(['availability_status' => $status]);
        return response()->json(['availabilityStatus' => $status]);
    }
}
