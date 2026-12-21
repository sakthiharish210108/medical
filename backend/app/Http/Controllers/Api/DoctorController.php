<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\TokenAuthService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DoctorController extends Controller
{
    public function index()
    {
        $rows = DB::table('users')
            ->where('role', 'DOCTOR')
            ->orderBy('name')
            ->get();

        return response()->json([
            'doctors' => $rows->map(fn ($d) => [
                'id' => (string) $d->id,
                'username' => (string) $d->username,
                'name' => (string) $d->name,
                'email' => (string) $d->email,
                'avatarUrl' => (string) ($d->avatar_url ?? ''),
                'specialty' => (string) ($d->specialty ?: 'General Physician'),
                'qualification' => (string) ($d->qualification ?: 'MBBS'),
                'experienceYears' => (int) ($d->experience_years ?? 5),
                'room' => (string) ($d->room ?: 'Suite 101'),
                'consultationFee' => (float) ($d->consultation_fee ?? 400),
                'availabilityStatus' => (string) ($d->availability_status ?: 'AVAILABLE'),
            ])->values(),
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
