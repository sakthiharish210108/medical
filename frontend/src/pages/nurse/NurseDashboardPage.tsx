import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { CLINIC_RECEPTION_PHONE } from "@/lib/clinic";

interface ShiftCell {
  id: string;
  nurseId: string;
  nurseName: string;
  nurseCode: string;
  specialization: string;
  shiftType: string;
  assignedRoom: string;
  isCover: boolean;
  replacedNurseName: string | null;
  onLeave: boolean;
}

interface LeaveItem {
  id: string;
  nurseName: string;
  nurseCode: string;
  specialization: string;
  startDate: string;
  endDate: string;
  shiftType: string;
  leaveType: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reason: string;
}

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const SHIFT_HOURS: Record<string, string> = {
  MORNING: "08:00 – 14:00",
  AFTERNOON: "14:00 – 20:00",
  EVENING: "20:00 – 02:00",
};

export default function NurseDashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState({ total: 0, onDuty: 0, onLeave: 0, offShift: 0 });
  const [todayShifts, setTodayShifts] = useState<Record<string, ShiftCell[]>>({
    MORNING: [],
    AFTERNOON: [],
    EVENING: [],
  });
  const [coveredCount, setCoveredCount] = useState(0);
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const todayDay = WEEKDAY_NAMES[new Date().getDay()] || "Mon";
  const myProfile = user?.nurseProfile;

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [nRes, tRes, lRes] = await Promise.all([
        fetch("/api/nurses", { cache: "no-store" }),
        fetch("/api/nurses/timetable", { cache: "no-store" }),
        fetch("/api/nurses/leaves", { cache: "no-store" }),
      ]);
      if (nRes.ok) {
        const nd = await nRes.json();
        if (nd.summary) setSummary(nd.summary);
      }
      if (tRes.ok) {
        const td = await tRes.json();
        const grid = (td.timetable || {}) as Record<string, Record<string, ShiftCell[]>>;
        setTodayShifts(grid[todayDay] || { MORNING: [], AFTERNOON: [], EVENING: [] });
        let cover = 0;
        for (const day of Object.values(grid)) {
          for (const arr of Object.values(day)) {
            cover += arr.filter((c) => c.isCover).length;
          }
        }
        setCoveredCount(cover);
      }
      if (lRes.ok) {
        const ld = await lRes.json();
        setLeaves(ld.leaves || []);
        setPendingCount(ld.counts?.PENDING ?? 0);
      }
    } finally {
      setRefreshing(false);
    }
  }, [todayDay]);

  useEffect(() => {
    load();
  }, [load]);

  const pendingLeaves = leaves.filter((l) => l.status === "PENDING");

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-[#141926] p-6 text-[#FBF7F0] sm:p-8">
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#F04E23]/25 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#FF7A45]/40 bg-[#F04E23]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FFD8C8]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#FF7A45]" />
              Nurse Command Portal · {todayDay} Roster
            </div>
            <h1 className="mt-2.5 text-2xl font-black tracking-tight sm:text-3xl">
              Welcome, {user?.name || "Nurse"}
            </h1>
            <p className="mt-1 text-xs text-[#F4ECE1] sm:text-sm">
              {myProfile
                ? `${myProfile.nurseCode} · ${myProfile.qualification} · ${myProfile.specialization} · Assigned ${myProfile.assignedRoom}`
                : `Manage daily shift rosters, team coverage, and leave requests seamlessly.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-[#FBF7F0] hover:bg-white/20 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Sync Roster
            </button>
            <Link
              to="/nurse/leaves"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C4320F] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#A3280B]"
            >
              Apply / Manage Leaves
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E8DFCF] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>On Duty Nurses</span>
            <Users className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-3xl font-black text-emerald-800">{summary.onDuty}</div>
          <div className="mt-1 text-[11px] text-slate-600">
            of {summary.total} total staff ({summary.onLeave} on leave)
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8DFCF] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>My Shift &amp; Room</span>
            <Clock className="h-4 w-4 text-[#F04E23]" />
          </div>
          <div className="mt-2 text-xl font-black text-[#141926]">
            {myProfile?.defaultShift || "MORNING"}
          </div>
          <div className="mt-1 text-[11px] font-semibold text-[#B8300E]">
            {myProfile?.assignedRoom || user?.room || "Suite 104"} ·{" "}
            {SHIFT_HOURS[myProfile?.defaultShift || "MORNING"]}
          </div>
        </div>

        <Link
          to="/nurse/leaves"
          className="rounded-2xl border border-[#F5D5C8] bg-[#FFF4E6]/70 p-5 shadow-xs transition hover:border-[#F04E23]"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#9E2A0E]">
            <span>Pending Leaves</span>
            <ClipboardList className="h-4 w-4 text-[#F04E23]" />
          </div>
          <div className="mt-2 text-3xl font-black text-[#F04E23]">{pendingCount}</div>
          <div className="mt-1 text-[11px] font-semibold text-[#9E2A0E]">
            Click to review &amp; assign cover →
          </div>
        </Link>

        <Link
          to="/nurse/timetable"
          className="rounded-2xl border border-[#E8DFCF] bg-white p-5 shadow-xs transition hover:border-[#141926]"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Covered Shifts</span>
            <Sparkles className="h-4 w-4 text-[#141926]" />
          </div>
          <div className="mt-2 text-3xl font-black text-[#141926]">{coveredCount}</div>
          <div className="mt-1 text-[11px] text-slate-600">Active replacement assignments</div>
        </Link>
      </div>

      {/* Main Split: Today's Assigned Shifts + Pending Leaves & Quick Actions */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-3xl border border-[#E8DFCF] bg-white p-6 shadow-xs lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-[#141926]">
                Today&apos;s Assigned Shifts ({todayDay})
              </h2>
              <p className="text-xs text-slate-600">
                Live breakdown across Morning, Afternoon, and Evening duties.
              </p>
            </div>
            <Link
              to="/nurse/timetable"
              className="text-xs font-bold text-[#B8300E] hover:underline"
            >
              Full Weekly Matrix →
            </Link>
          </div>

          <div className="space-y-3">
            {(["MORNING", "AFTERNOON", "EVENING"] as const).map((st) => {
              const cells = todayShifts[st] || [];
              return (
                <div
                  key={st}
                  className="rounded-2xl border border-[#E8DFCF] bg-[#FBF7F0]/70 p-4"
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#141926]">
                      {st} Shift
                    </span>
                    <span className="rounded-full bg-[#FFF4E6] px-2.5 py-0.5 text-[10.5px] font-bold text-[#B8300E] border border-[#F6C8A8]">
                      {SHIFT_HOURS[st]}
                    </span>
                  </div>
                  {cells.length > 0 ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {cells.map((c) => {
                        const isMe = myProfile && c.nurseCode === myProfile.nurseCode;
                        return (
                          <div
                            key={c.id}
                            className={`rounded-xl border px-3 py-2 text-xs ${
                              c.onLeave
                                ? "border-rose-300 bg-rose-50 text-rose-900"
                                : c.isCover
                                ? "border-[#F04E23]/50 bg-[#FFEAE3] text-[#141926]"
                                : isMe
                                ? "border-[#141926] bg-[#141926] text-[#FBF7F0]"
                                : "border-[#E8DFCF] bg-white text-[#141926]"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 font-bold">
                              <span className="truncate">
                                {c.nurseName} {isMe ? "(You)" : ""}
                              </span>
                              {c.isCover && (
                                <span className="rounded bg-[#C4320F] px-1.5 py-0.5 text-[9px] font-black text-white">
                                  COVER
                                </span>
                              )}
                              {c.onLeave && (
                                <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                                  LEAVE
                                </span>
                              )}
                            </div>
                            <div
                              className={`mt-0.5 text-[10.5px] ${
                                isMe && !c.onLeave && !c.isCover
                                  ? "text-[#FFD8C8]"
                                  : "text-slate-600"
                              }`}
                            >
                              {c.assignedRoom} · {c.specialization}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-600">No nurses scheduled for this slot.</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-5 lg:col-span-5">
          {/* Quick Actions */}
          <div className="rounded-3xl border border-[#E8DFCF] bg-white p-6 shadow-xs space-y-3">
            <h2 className="text-base font-extrabold text-[#141926]">Quick Actions</h2>
            <div className="grid gap-2.5">
              <Link
                to="/nurse/list"
                className="flex items-center justify-between rounded-2xl border border-[#E8DFCF] bg-[#FBF7F0] px-4 py-3 text-xs font-bold text-[#141926] transition hover:border-[#F04E23] hover:bg-[#FFEAE3]/40"
              >
                <span className="flex items-center gap-2.5">
                  <Users className="h-4 w-4 text-[#F04E23]" />
                  Open Nurse Directory &amp; Add Staff
                </span>
                <ArrowRight className="h-4 w-4 text-slate-600" />
              </Link>
              <Link
                to="/nurse/timetable"
                className="flex items-center justify-between rounded-2xl border border-[#E8DFCF] bg-[#FBF7F0] px-4 py-3 text-xs font-bold text-[#141926] transition hover:border-[#F04E23] hover:bg-[#FFEAE3]/40"
              >
                <span className="flex items-center gap-2.5">
                  <CalendarClock className="h-4 w-4 text-[#141926]" />
                  Manage Mon–Sun Shift Timetable
                </span>
                <ArrowRight className="h-4 w-4 text-slate-600" />
              </Link>
              <Link
                to="/nurse/leaves"
                className="flex items-center justify-between rounded-2xl border border-[#F5D5C8] bg-[#FFEAE3]/60 px-4 py-3 text-xs font-bold text-[#9E2A0E] transition hover:border-[#F04E23]"
              >
                <span className="flex items-center gap-2.5">
                  <ClipboardList className="h-4 w-4 text-[#F04E23]" />
                  Apply Leave &amp; Suggest Replacements
                </span>
                <ArrowRight className="h-4 w-4 text-[#F04E23]" />
              </Link>
            </div>
          </div>

          {/* Pending Leave Requests */}
          <div className="rounded-3xl border border-[#E8DFCF] bg-white p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#141926]">Pending Leave Queue</h2>
              <span className="rounded-full bg-[#FFF4E6] px-2.5 py-0.5 text-[11px] font-bold text-[#B8300E] border border-[#F6C8A8]">
                {pendingLeaves.length} awaiting
              </span>
            </div>
            {pendingLeaves.length > 0 ? (
              <div className="space-y-2.5">
                {pendingLeaves.slice(0, 4).map((lv) => (
                  <div
                    key={lv.id}
                    className="rounded-2xl border border-[#E8DFCF] bg-[#FBF7F0] p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#141926]">{lv.nurseName}</span>
                      <span className="rounded-full bg-[#FFEAE3] px-2 py-0.5 text-[10px] font-bold text-[#B8300E]">
                        {lv.leaveType}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      {lv.startDate} → {lv.endDate} · {lv.shiftType}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600 line-clamp-2">{lv.reason}</p>
                  </div>
                ))}
                <Link
                  to="/nurse/leaves"
                  className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#141926] py-2.5 text-xs font-bold text-[#FBF7F0] hover:bg-[#F04E23] transition"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#FF7A45]" />
                  Find Smart Replacements
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>All leave requests are reviewed and covered.</span>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#E8DFCF] bg-[#FFF4E6]/60 px-4 py-3 text-[11px] text-[#141926]">
            Clinic Coordination Desk:{" "}
            <a
              href={`tel:${CLINIC_RECEPTION_PHONE}`}
              className="font-mono font-bold text-[#B8300E] hover:underline"
            >
              {CLINIC_RECEPTION_PHONE}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
