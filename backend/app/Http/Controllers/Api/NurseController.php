<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Nurse;
use App\Models\NurseLeave;
use App\Models\NurseShift;
use App\Services\ClinicService;
use App\Services\TokenAuthService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class NurseController extends Controller
{
    private const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    private const SHIFTS = ['MORNING', 'AFTERNOON', 'EVENING'];

    private function authorizeStaff(Request $request, bool $write = false): ?array
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) {
            return null;
        }
        $allowed = $write ? ['NURSE'] : ['NURSE', 'DOCTOR'];
        if (!in_array($session['role'], $allowed, true)) {
            return ['forbidden' => true];
        }
        return $session;
    }

    public function index(Request $request)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $doctors = DB::table('users')
            ->where('role', 'DOCTOR')
            ->pluck('name', 'id');

        $shiftCounts = NurseShift::query()
            ->selectRaw('nurse_id, COUNT(*) as cnt')
            ->groupBy('nurse_id')
            ->pluck('cnt', 'nurse_id');

        $nurses = Nurse::query()->orderBy('nurse_code')->get()->map(fn ($n) => [
            'id' => $n->id,
            'nurseCode' => $n->nurse_code,
            'name' => $n->name,
            'phone' => $n->phone,
            'qualification' => $n->qualification,
            'specialization' => $n->specialization,
            'assignedRoom' => $n->assigned_room,
            'assignedDoctorId' => $n->assigned_doctor_id,
            'assignedDoctorName' => $n->assigned_doctor_id ? ($doctors[$n->assigned_doctor_id] ?? '') : '',
            'defaultShift' => $n->default_shift,
            'status' => $n->status,
            'weeklyShiftCount' => (int) ($shiftCounts[$n->id] ?? 0),
        ])->values();

        return response()->json([
            'nurses' => $nurses,
            'summary' => [
                'total' => $nurses->count(),
                'onDuty' => $nurses->where('status', 'ON_DUTY')->count(),
                'onLeave' => $nurses->where('status', 'ON_LEAVE')->count(),
                'offShift' => $nurses->where('status', 'OFF_SHIFT')->count(),
            ],
        ]);
    }

    public function store(Request $request)
    {
        $auth = $this->authorizeStaff($request, true);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $name = trim((string) $request->input('name', ''));
        $phone = ClinicService::normalizePhone((string) $request->input('phone', ''));
        if (strlen($name) < 2 || strlen($phone) < 7) {
            return response()->json(['error' => 'Nurse name and valid phone number are required.'], 400);
        }

        $count = Nurse::count() + 1;
        $code = strtoupper(trim((string) $request->input('nurseCode', ''))) ?: sprintf('NR-%03d', $count);
        while (Nurse::where('nurse_code', $code)->exists()) {
            $code = 'NR-' . random_int(100, 999);
        }

        $defaultShift = strtoupper((string) $request->input('defaultShift', 'MORNING'));
        if (!in_array($defaultShift, self::SHIFTS, true)) $defaultShift = 'MORNING';

        $status = strtoupper((string) $request->input('status', 'ON_DUTY'));
        if (!in_array($status, ['ON_DUTY', 'ON_LEAVE', 'OFF_SHIFT'], true)) $status = 'ON_DUTY';

        $nurse = Nurse::create([
            'id' => (string) Str::uuid(),
            'nurse_code' => $code,
            'name' => $name,
            'phone' => $phone,
            'qualification' => trim((string) $request->input('qualification', 'B.Sc Nursing')) ?: 'B.Sc Nursing',
            'specialization' => trim((string) $request->input('specialization', 'General')) ?: 'General',
            'assigned_room' => trim((string) $request->input('assignedRoom', 'General Ward')) ?: 'General Ward',
            'assigned_doctor_id' => $request->input('assignedDoctorId') ?: null,
            'default_shift' => $defaultShift,
            'status' => $status,
        ]);

        return response()->json(['nurse' => $nurse], 201);
    }

    public function update(Request $request, string $id)
    {
        $auth = $this->authorizeStaff($request, true);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $nurse = Nurse::find($id);
        if (!$nurse) return response()->json(['error' => 'Nurse not found.'], 404);

        if ($request->filled('name')) $nurse->name = trim((string) $request->input('name'));
        if ($request->filled('phone')) $nurse->phone = ClinicService::normalizePhone((string) $request->input('phone'));
        if ($request->filled('qualification')) $nurse->qualification = trim((string) $request->input('qualification'));
        if ($request->filled('specialization')) $nurse->specialization = trim((string) $request->input('specialization'));
        if ($request->filled('assignedRoom')) $nurse->assigned_room = trim((string) $request->input('assignedRoom'));
        if ($request->has('assignedDoctorId')) $nurse->assigned_doctor_id = $request->input('assignedDoctorId') ?: null;
        if ($request->filled('defaultShift') && in_array(strtoupper((string) $request->input('defaultShift')), self::SHIFTS, true)) {
            $nurse->default_shift = strtoupper((string) $request->input('defaultShift'));
        }
        if ($request->filled('status') && in_array(strtoupper((string) $request->input('status')), ['ON_DUTY', 'ON_LEAVE', 'OFF_SHIFT'], true)) {
            $nurse->status = strtoupper((string) $request->input('status'));
        }

        $nurse->save();
        return response()->json(['nurse' => $nurse]);
    }

    public function timetable(Request $request)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $nurses = Nurse::query()->get()->keyBy('id');
        $shifts = NurseShift::query()->orderBy('shift_type')->get();

        // Annotate both PENDING and APPROVED leaves spanning day-of-week so vacant slots stand out immediately
        $activeLeaves = NurseLeave::query()
            ->whereIn('status', ['APPROVED', 'PENDING'])
            ->orderByRaw("FIELD(status, 'APPROVED', 'PENDING')")
            ->get();

        $leaveDaysByNurse = [];
        foreach ($activeLeaves as $lv) {
            $rep = $lv->replacement_nurse_id ? $nurses->get($lv->replacement_nurse_id) : null;
            $cursor = strtotime($lv->start_date);
            $end = strtotime($lv->end_date);
            $safety = 0;
            while ($cursor <= $end && $safety < 31) {
                $dow = date('D', $cursor); // Mon..Sun
                $leaveDaysByNurse[$lv->nurse_id][$dow][] = [
                    'leaveId' => $lv->id,
                    'leaveStatus' => $lv->status,
                    'shiftType' => $lv->shift_type,
                    'leaveType' => $lv->leave_type,
                    'reason' => $lv->reason,
                    'replacementNurseId' => $lv->replacement_nurse_id,
                    'replacementNurseName' => $rep?->name ?? null,
                    'startDate' => $lv->start_date,
                    'endDate' => $lv->end_date,
                ];
                $cursor = strtotime('+1 day', $cursor);
                $safety++;
            }
        }

        $grid = [];
        foreach (self::DAYS as $day) {
            $grid[$day] = [
                'MORNING' => [],
                'AFTERNOON' => [],
                'EVENING' => [],
            ];
        }

        $uniqueByShift = [
            'MORNING' => [],
            'AFTERNOON' => [],
            'EVENING' => [],
        ];

        foreach ($shifts as $s) {
            if (!isset($grid[$s->day_of_week][$s->shift_type])) continue;
            $nurse = $nurses->get($s->nurse_id);
            $replaced = $s->replaced_nurse_id ? $nurses->get($s->replaced_nurse_id) : null;
            $uniqueByShift[$s->shift_type][$s->nurse_id] = true;

            $leaveMatch = null;
            if (!$s->is_cover && isset($leaveDaysByNurse[$s->nurse_id][$s->day_of_week])) {
                foreach ($leaveDaysByNurse[$s->nurse_id][$s->day_of_week] as $lm) {
                    if ($lm['shiftType'] === 'ALL_DAY' || $lm['shiftType'] === $s->shift_type) {
                        $leaveMatch = $lm;
                        break;
                    }
                }
            }

            $grid[$s->day_of_week][$s->shift_type][] = [
                'id' => $s->id,
                'nurseId' => $s->nurse_id,
                'nurseCode' => $nurse?->nurse_code ?? '',
                'nurseName' => $nurse?->name ?? 'Unknown',
                'specialization' => $nurse?->specialization ?? '',
                'dayOfWeek' => $s->day_of_week,
                'shiftDate' => $s->shift_date,
                'shiftType' => $s->shift_type,
                'assignedRoom' => $s->assigned_room,
                'isCover' => (bool) $s->is_cover,
                'replacedNurseId' => $s->replaced_nurse_id,
                'replacedNurseName' => $replaced?->name ?? null,
                'onLeave' => $leaveMatch !== null,
                'leaveInfo' => $leaveMatch,
            ];
        }

        return response()->json([
            'days' => self::DAYS,
            'shiftMeta' => [
                'MORNING' => ['label' => 'Morning', 'hours' => '08:00 – 14:00'],
                'AFTERNOON' => ['label' => 'Afternoon', 'hours' => '14:00 – 20:00'],
                'EVENING' => ['label' => 'Night', 'hours' => '20:00 – 02:00'],
            ],
            'shiftCounts' => [
                'MORNING' => count($uniqueByShift['MORNING']),
                'AFTERNOON' => count($uniqueByShift['AFTERNOON']),
                'EVENING' => count($uniqueByShift['EVENING']),
                'ALL' => $nurses->count(),
            ],
            'timetable' => $grid,
        ]);
    }

    public function assignShift(Request $request)
    {
        $auth = $this->authorizeStaff($request, true);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $nurseId = (string) $request->input('nurseId', '');
        $dayOfWeek = (string) $request->input('dayOfWeek', '');
        $shiftType = strtoupper((string) $request->input('shiftType', ''));
        $shiftDate = $request->input('shiftDate') ?: null;
        $room = trim((string) $request->input('assignedRoom', ''));

        if ($shiftDate && !$dayOfWeek) {
            $dayOfWeek = date('D', strtotime($shiftDate));
        }

        if (!$nurseId || !in_array($dayOfWeek, self::DAYS, true) || !in_array($shiftType, self::SHIFTS, true)) {
            return response()->json(['error' => 'Valid nurse, day of week, and shift type are required.'], 400);
        }

        $nurse = Nurse::find($nurseId);
        if (!$nurse) return response()->json(['error' => 'Nurse not found.'], 404);

        // Prevent double-booking the same nurse on the same day/date & shift
        $dupQuery = NurseShift::where('nurse_id', $nurseId)
            ->where('day_of_week', $dayOfWeek)
            ->where('shift_type', $shiftType);
        if ($shiftDate) {
            $dupQuery->where(function ($q) use ($shiftDate) {
                $q->where('shift_date', $shiftDate)->orWhereNull('shift_date');
            });
        }
        if ($dupQuery->exists()) {
            return response()->json([
                'error' => "{$nurse->name} is already assigned to {$dayOfWeek} {$shiftType} shift.",
            ], 409);
        }

        $shift = NurseShift::create([
            'id' => (string) Str::uuid(),
            'nurse_id' => $nurseId,
            'day_of_week' => $dayOfWeek,
            'shift_date' => $shiftDate,
            'shift_type' => $shiftType,
            'assigned_room' => $room ?: $nurse->assigned_room,
            'is_cover' => (bool) $request->boolean('isCover', false),
            'replaced_nurse_id' => $request->input('replacedNurseId') ?: null,
        ]);

        return response()->json(['shift' => $shift], 201);
    }

    public function leaves(Request $request)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $status = strtoupper((string) $request->query('status', ''));
        $nurses = Nurse::query()->get()->keyBy('id');

        $q = NurseLeave::query()->orderByRaw("FIELD(status, 'PENDING', 'APPROVED', 'REJECTED')")->orderByDesc('created_at');
        if (in_array($status, ['PENDING', 'APPROVED', 'REJECTED'], true)) {
            $q->where('status', $status);
        }

        $list = $q->get()->map(function ($lv) use ($nurses) {
            $nurse = $nurses->get($lv->nurse_id);
            $rep = $lv->replacement_nurse_id ? $nurses->get($lv->replacement_nurse_id) : null;
            return [
                'id' => $lv->id,
                'nurseId' => $lv->nurse_id,
                'nurseCode' => $nurse?->nurse_code ?? '',
                'nurseName' => $nurse?->name ?? 'Unknown',
                'specialization' => $nurse?->specialization ?? '',
                'assignedRoom' => $nurse?->assigned_room ?? '',
                'startDate' => $lv->start_date,
                'endDate' => $lv->end_date,
                'shiftType' => $lv->shift_type,
                'reason' => $lv->reason,
                'leaveType' => $lv->leave_type,
                'status' => $lv->status,
                'replacementNurseId' => $lv->replacement_nurse_id,
                'replacementNurseName' => $rep?->name ?? null,
                'replacementNurseCode' => $rep?->nurse_code ?? null,
                'reviewedBy' => $lv->reviewed_by,
                'createdAt' => optional($lv->created_at)->toIso8601String(),
            ];
        })->values();

        return response()->json([
            'leaves' => $list,
            'counts' => [
                'all' => NurseLeave::count(),
                'PENDING' => NurseLeave::where('status', 'PENDING')->count(),
                'APPROVED' => NurseLeave::where('status', 'APPROVED')->count(),
                'REJECTED' => NurseLeave::where('status', 'REJECTED')->count(),
            ],
        ]);
    }

    public function storeLeave(Request $request)
    {
        $auth = $this->authorizeStaff($request, true);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $nurseId = (string) $request->input('nurseId', '');
        $startDate = (string) $request->input('startDate', '');
        $endDate = (string) $request->input('endDate', $startDate);
        $shiftType = strtoupper((string) $request->input('shiftType', 'ALL_DAY'));
        $leaveType = strtoupper((string) $request->input('leaveType', 'CASUAL'));
        $reason = trim((string) $request->input('reason', ''));

        if (!$nurseId || !Nurse::where('id', $nurseId)->exists()) {
            return response()->json(['error' => 'Please select a valid nurse.'], 400);
        }
        if (!$startDate || !$endDate || strtotime($endDate) < strtotime($startDate)) {
            return response()->json(['error' => 'Please select a valid start and end date range.'], 400);
        }
        if (!in_array($shiftType, ['MORNING', 'AFTERNOON', 'EVENING', 'ALL_DAY'], true)) {
            $shiftType = 'ALL_DAY';
        }
        if (!in_array($leaveType, ['SICK', 'CASUAL', 'EMERGENCY'], true)) {
            $leaveType = 'CASUAL';
        }
        if (strlen($reason) < 3) {
            return response()->json(['error' => 'Please provide a brief reason for the leave request.'], 400);
        }

        $leave = NurseLeave::create([
            'id' => (string) Str::uuid(),
            'nurse_id' => $nurseId,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'shift_type' => $shiftType,
            'reason' => $reason,
            'leave_type' => $leaveType,
            'status' => 'PENDING',
        ]);

        return response()->json(['leave' => $leave], 201);
    }

    public function updateLeaveStatus(Request $request, string $id)
    {
        $auth = $this->authorizeStaff($request, true);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $leave = NurseLeave::find($id);
        if (!$leave) return response()->json(['error' => 'Leave request not found.'], 404);

        $nextStatus = strtoupper((string) $request->input('status', ''));
        if (!in_array($nextStatus, ['APPROVED', 'REJECTED', 'PENDING'], true)) {
            return response()->json(['error' => 'Status must be APPROVED, REJECTED, or PENDING.'], 400);
        }

        $replacementId = $request->input('replacementNurseId') ?: $request->input('replacement_nurse_id');
        if ($replacementId) {
            if ($replacementId === $leave->nurse_id) {
                return response()->json(['error' => 'Replacement nurse cannot be the same nurse on leave.'], 400);
            }
            if (!Nurse::where('id', $replacementId)->exists()) {
                return response()->json(['error' => 'Replacement nurse not found.'], 404);
            }
        }

        $leave->status = $nextStatus;
        $leave->reviewed_by = $auth['name'] ?? $auth['username'] ?? 'Desk Supervisor';
        if ($replacementId) {
            $leave->replacement_nurse_id = $replacementId;
        }
        $leave->save();

        $nurse = Nurse::find($leave->nurse_id);
        $assignedCoverShifts = 0;

        if ($nextStatus === 'APPROVED' && $nurse) {
            $nurse->status = 'ON_LEAVE';
            $nurse->save();

            // Auto-assign cover shifts in the timetable when a replacement nurse is provided
            if ($replacementId) {
                $cursor = strtotime($leave->start_date);
                $end = strtotime($leave->end_date);
                $daysSeen = [];
                while ($cursor <= $end && count($daysSeen) < 7) {
                    $dow = date('D', $cursor);
                    $shiftDate = date('Y-m-d', $cursor);
                    $cursor = strtotime('+1 day', $cursor);
                    if (isset($daysSeen[$dow])) continue;
                    $daysSeen[$dow] = true;

                    $targetShifts = $leave->shift_type === 'ALL_DAY'
                        ? [$nurse->default_shift]
                        : [$leave->shift_type];

                    foreach ($targetShifts as $st) {
                        $exists = NurseShift::where('nurse_id', $replacementId)
                            ->where('day_of_week', $dow)
                            ->where('shift_type', $st)
                            ->where('is_cover', true)
                            ->where('replaced_nurse_id', $nurse->id)
                            ->exists();
                        if (!$exists) {
                            NurseShift::create([
                                'id' => (string) Str::uuid(),
                                'nurse_id' => $replacementId,
                                'day_of_week' => $dow,
                                'shift_date' => $shiftDate,
                                'shift_type' => $st,
                                'assigned_room' => $nurse->assigned_room,
                                'is_cover' => true,
                                'replaced_nurse_id' => $nurse->id,
                            ]);
                            $assignedCoverShifts++;
                        }
                    }
                }
            }
        }

        return response()->json([
            'ok' => true,
            'leave' => $leave,
            'coverShiftsCreated' => $assignedCoverShifts,
        ]);
    }

    public function suggestReplacements(Request $request, string $id)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $leave = NurseLeave::find($id);
        if (!$leave) return response()->json(['error' => 'Leave request not found.'], 404);

        $absentNurse = Nurse::find($leave->nurse_id);
        if (!$absentNurse) return response()->json(['error' => 'Nurse not found.'], 404);

        // Determine days & shifts needing cover
        $daysNeeded = [];
        $cursor = strtotime($leave->start_date);
        $end = strtotime($leave->end_date);
        while ($cursor <= $end && count($daysNeeded) < 7) {
            $dow = date('D', $cursor);
            if (!in_array($dow, $daysNeeded, true)) {
                $daysNeeded[] = $dow;
            }
            $cursor = strtotime('+1 day', $cursor);
        }

        $targetShift = $leave->shift_type === 'ALL_DAY'
            ? $absentNurse->default_shift
            : $leave->shift_type;

        // Exclude nurses with overlapping approved leave
        $overlappingLeaveNurseIds = NurseLeave::where('status', 'APPROVED')
            ->where('id', '!=', $leave->id)
            ->where('start_date', '<=', $leave->end_date)
            ->where('end_date', '>=', $leave->start_date)
            ->pluck('nurse_id')
            ->all();

        // Weekly shift counts & conflict check
        $allShifts = NurseShift::all();
        $shiftCountByNurse = [];
        $busyNurseIds = [];
        foreach ($allShifts as $s) {
            $shiftCountByNurse[$s->nurse_id] = ($shiftCountByNurse[$s->nurse_id] ?? 0) + 1;
            if (in_array($s->day_of_week, $daysNeeded, true) && $s->shift_type === $targetShift) {
                $busyNurseIds[] = $s->nurse_id;
            }
        }

        $candidates = Nurse::where('id', '!=', $absentNurse->id)
            ->where('status', '!=', 'ON_LEAVE')
            ->whereNotIn('id', $overlappingLeaveNurseIds)
            ->whereNotIn('id', array_unique($busyNurseIds))
            ->get();

        $ranked = $candidates->map(function ($cand) use ($absentNurse, $shiftCountByNurse, $targetShift) {
            $load = (int) ($shiftCountByNurse[$cand->id] ?? 0);
            $sameSpec = strcasecmp($cand->specialization, $absentNurse->specialization) === 0;
            $offShift = $cand->default_shift !== $targetShift;
            $sameRoom = strcasecmp($cand->assigned_room, $absentNurse->assigned_room) === 0;

            $score = 0;
            $reasons = [];
            if ($sameSpec) {
                $score += 100;
                $reasons[] = "Same specialization ({$cand->specialization})";
            }
            if ($offShift) {
                $score += 20;
                $reasons[] = "Off-shift during {$targetShift}";
            }
            if ($sameRoom) {
                $score += 15;
                $reasons[] = "Familiar with {$cand->assigned_room}";
            }
            $score += max(0, 30 - ($load * 5));
            $reasons[] = "Low weekly load ({$load} shift" . ($load === 1 ? '' : 's') . ")";

            return [
                'id' => $cand->id,
                'nurseCode' => $cand->nurse_code,
                'name' => $cand->name,
                'phone' => $cand->phone,
                'qualification' => $cand->qualification,
                'specialization' => $cand->specialization,
                'assignedRoom' => $cand->assigned_room,
                'defaultShift' => $cand->default_shift,
                'status' => $cand->status,
                'weeklyShiftCount' => $load,
                'matchScore' => $score,
                'sameSpecialization' => $sameSpec,
                'matchReasons' => $reasons,
            ];
        })->sortBy([
            ['matchScore', 'desc'],
            ['weeklyShiftCount', 'asc'],
        ])->values();

        return response()->json([
            'leaveId' => $leave->id,
            'absentNurse' => [
                'id' => $absentNurse->id,
                'name' => $absentNurse->name,
                'nurseCode' => $absentNurse->nurse_code,
                'specialization' => $absentNurse->specialization,
                'assignedRoom' => $absentNurse->assigned_room,
            ],
            'targetShift' => $targetShift,
            'daysNeeded' => $daysNeeded,
            'suggestions' => $ranked,
        ]);
    }

    public function reassignLeave(Request $request, string $id)
    {
        $auth = $this->authorizeStaff($request, true);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $leave = NurseLeave::find($id);
        if (!$leave) return response()->json(['error' => 'Leave request not found.'], 404);

        $absentNurse = Nurse::find($leave->nurse_id);
        if (!$absentNurse) return response()->json(['error' => 'Nurse not found.'], 404);

        $replacementId = $request->input('replacementNurseId');

        // Undo / clear existing cover assignment
        if (!$replacementId) {
            NurseShift::where('is_cover', true)
                ->where('replaced_nurse_id', $absentNurse->id)
                ->delete();
            $leave->replacement_nurse_id = null;
            $leave->save();
            return response()->json(['ok' => true, 'cleared' => true, 'leave' => $leave]);
        }

        if ($replacementId === $absentNurse->id) {
            return response()->json(['error' => 'Cannot assign the same nurse who is on leave.'], 400);
        }

        $repNurse = Nurse::find($replacementId);
        if (!$repNurse) return response()->json(['error' => 'Replacement nurse not found.'], 404);

        if ($repNurse->status === 'ON_LEAVE') {
            return response()->json(['error' => "{$repNurse->name} is currently marked On Leave."], 409);
        }

        // Check days needing cover
        $daysNeeded = [];
        $cursor = strtotime($leave->start_date);
        $end = strtotime($leave->end_date);
        while ($cursor <= $end && count($daysNeeded) < 7) {
            $dow = date('D', $cursor);
            if (!in_array($dow, $daysNeeded, true)) {
                $daysNeeded[] = $dow;
            }
            $cursor = strtotime('+1 day', $cursor);
        }
        $targetShift = $leave->shift_type === 'ALL_DAY' ? $absentNurse->default_shift : $leave->shift_type;

        // Check conflict with repNurse's NON-cover shifts (unless explicitly confirmed with force=true)
        $force = $request->boolean('force', false);
        $conflict = NurseShift::where('nurse_id', $replacementId)
            ->where('is_cover', false)
            ->whereIn('day_of_week', $daysNeeded)
            ->where('shift_type', $targetShift)
            ->first();
        if ($conflict && !$force) {
            return response()->json([
                'conflict' => true,
                'error' => "Conflict: {$repNurse->name} is already assigned to {$conflict->day_of_week} {$conflict->shift_type} ({$conflict->assigned_room}). Confirm to override and double-assign cover?",
            ], 409);
        }

        // Check overlapping approved leave for repNurse
        $hasLeave = NurseLeave::where('nurse_id', $replacementId)
            ->where('id', '!=', $leave->id)
            ->where('status', 'APPROVED')
            ->where('start_date', '<=', $leave->end_date)
            ->where('end_date', '>=', $leave->start_date)
            ->exists();
        if ($hasLeave) {
            return response()->json([
                'error' => "Conflict: {$repNurse->name} has approved leave overlapping {$leave->start_date} – {$leave->end_date}.",
            ], 409);
        }

        // Clear any prior cover shifts created for this absent nurse and reassign cleanly
        NurseShift::where('is_cover', true)
            ->where('replaced_nurse_id', $absentNurse->id)
            ->delete();

        $created = 0;
        $cursor = strtotime($leave->start_date);
        $seen = [];
        while ($cursor <= $end && count($seen) < 7) {
            $dow = date('D', $cursor);
            $shiftDate = date('Y-m-d', $cursor);
            $cursor = strtotime('+1 day', $cursor);
            if (isset($seen[$dow])) continue;
            $seen[$dow] = true;

            NurseShift::create([
                'id' => (string) Str::uuid(),
                'nurse_id' => $replacementId,
                'day_of_week' => $dow,
                'shift_date' => $shiftDate,
                'shift_type' => $targetShift,
                'assigned_room' => $absentNurse->assigned_room,
                'is_cover' => true,
                'replaced_nurse_id' => $absentNurse->id,
            ]);
            $created++;
        }

        $leave->replacement_nurse_id = $replacementId;
        if ($leave->status === 'PENDING') {
            $leave->status = 'APPROVED';
            $leave->reviewed_by = $auth['name'] ?? $auth['username'] ?? 'Nurse Lead';
        }
        $leave->save();

        $absentNurse->status = 'ON_LEAVE';
        $absentNurse->save();

        return response()->json([
            'ok' => true,
            'leave' => $leave,
            'replacementNurseName' => $repNurse->name,
            'coverShiftsCreated' => $created,
        ]);
    }
}
