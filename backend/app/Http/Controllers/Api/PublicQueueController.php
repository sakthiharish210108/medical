<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ClinicService;
use Illuminate\Support\Facades\DB;

class PublicQueueController extends Controller
{
    public function index()
    {
        $today = ClinicService::today();
        $active = DB::table('appointments as a')
            ->join('users as d', 'd.id', '=', 'a.doctor_id')
            ->where('a.apt_date', $today)
            ->whereIn('a.status', ['BOOKED', 'CHECKED_IN', 'IN_CONSULTATION', 'SKIPPED'])
            ->orderByRaw("FIELD(a.priority, 'EMERGENCY', 'NORMAL'), a.token_sequence ASC")
            ->select('a.token_number', 'a.status', 'a.priority', 'a.mode', 'a.time_slot', 'd.name as doctor_name', 'd.specialty', 'd.room')
            ->get();

        $completedToday = (int) DB::table('appointments')->where('apt_date', $today)->where('status', 'COMPLETED')->count();
        $doctors = DB::table('users')->where('role', 'DOCTOR')->orderBy('room')->select('name', 'specialty', 'room', 'availability_status')->get();

        $nowServing = $active->where('status', 'IN_CONSULTATION')->values()->map(fn ($a) => [
            'tokenNumber' => (string) $a->token_number,
            'priority' => (string) $a->priority,
            'mode' => (string) $a->mode,
            'doctorName' => (string) $a->doctor_name,
            'specialty' => (string) $a->specialty,
            'room' => (string) $a->room,
        ]);
        $waiting = $active->whereIn('status', ['CHECKED_IN', 'BOOKED'])->values()->map(fn ($a) => [
            'tokenNumber' => (string) $a->token_number,
            'status' => (string) $a->status,
            'priority' => (string) $a->priority,
            'timeSlot' => (string) $a->time_slot,
            'doctorName' => (string) $a->doctor_name,
            'specialty' => (string) $a->specialty,
            'room' => (string) $a->room,
        ]);
        $activeDocs = max(1, $doctors->whereIn('availability_status', ['AVAILABLE', 'IN_CONSULTATION'])->count());

        return response()->json([
            'date' => $today,
            'updatedAt' => now()->toIso8601String(),
            'nowServing' => $nowServing,
            'waiting' => $waiting->take(12)->values(),
            'totalWaiting' => $waiting->count(),
            'completedToday' => $completedToday,
            'skippedTokens' => $active->where('status', 'SKIPPED')->pluck('token_number')->values(),
            'doctors' => $doctors->map(fn ($d) => [
                'name' => (string) $d->name,
                'specialty' => (string) ($d->specialty ?: 'General Physician'),
                'room' => (string) ($d->room ?: 'Suite 101'),
                'availabilityStatus' => (string) ($d->availability_status ?: 'AVAILABLE'),
            ])->values(),
            'forecast' => ClinicService::predictWaitTime($waiting->count(), $waiting->where('priority', 'EMERGENCY')->count(), $nowServing->count(), $activeDocs),
        ]);
    }
}
