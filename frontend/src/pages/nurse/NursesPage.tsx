import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  GripVertical,
  Moon,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { getInitials } from "@/lib/clinic";
import { getTodayDateString } from "@/lib/queue";

interface NurseItem {
  id: string;
  nurseCode: string;
  name: string;
  phone: string;
  qualification: string;
  specialization: string;
  assignedRoom: string;
  assignedDoctorId: string | null;
  assignedDoctorName: string;
  defaultShift: "MORNING" | "AFTERNOON" | "EVENING";
  status: "ON_DUTY" | "ON_LEAVE" | "OFF_SHIFT";
  weeklyShiftCount: number;
}

interface ShiftCell {
  id: string;
  nurseId: string;
  nurseCode: string;
  nurseName: string;
  specialization: string;
  dayOfWeek: string;
  shiftDate: string | null;
  shiftType: string;
  assignedRoom: string;
  isCover: boolean;
  replacedNurseName: string | null;
  onLeave: boolean;
  leaveInfo: {
    leaveId: string;
    leaveStatus?: "PENDING" | "APPROVED";
    leaveType: string;
    reason?: string;
    replacementNurseId?: string | null;
    replacementNurseName?: string | null;
    startDate: string;
    endDate: string;
  } | null;
}

interface LeaveItem {
  id: string;
  nurseId: string;
  nurseCode: string;
  nurseName: string;
  specialization: string;
  assignedRoom: string;
  startDate: string;
  endDate: string;
  shiftType: string;
  reason: string;
  leaveType: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  replacementNurseId: string | null;
  replacementNurseName: string | null;
  reviewedBy: string | null;
}

interface ReplacementSuggestion {
  id: string;
  nurseCode: string;
  name: string;
  phone: string;
  qualification: string;
  specialization: string;
  assignedRoom: string;
  defaultShift: string;
  status: string;
  weeklyShiftCount: number;
  matchScore: number;
  sameSpecialization: boolean;
  matchReasons: string[];
}

interface DoctorOption {
  id: string;
  name: string;
  specialty: string;
}

type TabKey = "list" | "timetable" | "apply" | "leaves";

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  ON_DUTY: { label: "On Duty", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  ON_LEAVE: { label: "On Leave", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  OFF_SHIFT: { label: "Off Shift", cls: "bg-[#FBF7F0] text-slate-600 border-[#E8DFCF]" },
  PENDING: { label: "Pending", cls: "bg-[#FFF4E6] text-[#9E2A0E] border-[#F6C8A8]" },
  APPROVED: { label: "Approved", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  REJECTED: { label: "Rejected", cls: "bg-rose-50 text-rose-700 border-rose-200" },
};

const SPECIALIZATIONS = ["General", "Emergency", "Pediatrics", "Tele-triage", "Cardiac"];

export default function NursesPage({
  readOnly = false,
  section = "all",
}: {
  readOnly?: boolean;
  section?: "all" | "list" | "timetable" | "leaves";
}) {
  const [tab, setTab] = useState<TabKey>(section === "all" ? "list" : section);
  const [nurses, setNurses] = useState<NurseItem[]>([]);
  const [summary, setSummary] = useState({ total: 0, onDuty: 0, onLeave: 0, offShift: 0 });
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [days, setDays] = useState<string[]>(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
  const [shiftMeta, setShiftMeta] = useState<Record<string, { label: string; hours: string }>>({
    MORNING: { label: "Morning", hours: "08:00 – 14:00" },
    AFTERNOON: { label: "Afternoon", hours: "14:00 – 20:00" },
    EVENING: { label: "Night", hours: "20:00 – 02:00" },
  });
  const [shiftCounts, setShiftCounts] = useState<Record<string, number>>({
    MORNING: 0,
    AFTERNOON: 0,
    EVENING: 0,
    ALL: 0,
  });
  const [shiftFilter, setShiftFilter] = useState<"ALL" | "MORNING" | "AFTERNOON" | "EVENING">("ALL");
  const [dropSlotKey, setDropSlotKey] = useState<string | null>(null);
  const [conflictConfirm, setConflictConfirm] = useState<{
    leaveId: string;
    replacementNurseId: string;
    replacementName: string;
    message: string;
  } | null>(null);
  const [timetable, setTimetable] = useState<Record<string, Record<string, ShiftCell[]>>>({});
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [leaveCounts, setLeaveCounts] = useState({ all: 0, PENDING: 0, APPROVED: 0, REJECTED: 0 });
  const [leaveFilter, setLeaveFilter] = useState<"ALL" | "PENDING" | "APPROVED" | "REJECTED">("ALL");

  const [toast, setToast] = useState<{ text: string; tone?: "ok" | "err" } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Add / Edit Nurse modal
  const [showNurseModal, setShowNurseModal] = useState(false);
  const [editingNurse, setEditingNurse] = useState<NurseItem | null>(null);
  const [nurseForm, setNurseForm] = useState({
    name: "",
    phone: "6382724913",
    qualification: "B.Sc Nursing",
    specialization: "General",
    assignedRoom: "Suite 104",
    assignedDoctorId: "",
    defaultShift: "MORNING",
    status: "ON_DUTY",
  });

  // Assign Shift modal
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [shiftForm, setShiftForm] = useState({
    nurseId: "",
    dayOfWeek: "Mon",
    shiftType: "MORNING",
    assignedRoom: "",
  });

  // Leave request form
  const [leaveForm, setLeaveForm] = useState({
    nurseId: "",
    leaveType: "CASUAL",
    startDate: getTodayDateString(),
    endDate: getTodayDateString(),
    shiftType: "MORNING",
    reason: "",
  });
  const [submittingLeave, setSubmittingLeave] = useState(false);

  // Smart Replacement Suggestion modal
  const [suggestModal, setSuggestModal] = useState<{
    leave: LeaveItem;
    loading: boolean;
    targetShift: string;
    daysNeeded: string[];
    suggestions: ReplacementSuggestion[];
  } | null>(null);
  const [assigningId, setAssigningId] = useState<string>("");
  const [dragNurseId, setDragNurseId] = useState<string | null>(null);
  const [dropLeaveId, setDropLeaveId] = useState<string | null>(null);
  const [reassignBusyId, setReassignBusyId] = useState<string | null>(null);

  async function reassignDuty(
    leaveId: string,
    replacementNurseId: string | null,
    force = false
  ) {
    setReassignBusyId(leaveId);
    try {
      const res = await fetch(`/api/nurses/leaves/${leaveId}/reassign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ replacementNurseId, force }),
      });
      const data = await res.json();
      if (res.status === 409 && data.conflict && replacementNurseId) {
        const rep = nurses.find((n) => n.id === replacementNurseId);
        setConflictConfirm({
          leaveId,
          replacementNurseId,
          replacementName: rep?.name || "Selected nurse",
          message: data.error,
        });
        return;
      }
      if (!res.ok) {
        notify(data.error || "Could not reassign shift duty.", "err");
        return;
      }
      setConflictConfirm(null);
      if (data.cleared) {
        notify("Cover assignment cleared.");
      } else {
        notify(
          `Assigned ${data.replacementNurseName} to cover ${data.coverShiftsCreated} shift(s) — timetable updated!`
        );
      }
      await loadAll();
    } catch {
      notify("Network error while reassigning duty.", "err");
    } finally {
      setReassignBusyId(null);
      setDragNurseId(null);
      setDropLeaveId(null);
      setDropSlotKey(null);
    }
  }

  const notify = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadAll = useCallback(async () => {
    setRefreshing(true);
    try {
      const [nRes, tRes, lRes, dRes] = await Promise.all([
        fetch("/api/nurses", { cache: "no-store" }),
        fetch("/api/nurses/timetable", { cache: "no-store" }),
        fetch("/api/nurses/leaves", { cache: "no-store" }),
        fetch("/api/doctors", { cache: "no-store" }),
      ]);
      if (nRes.ok) {
        const d = await nRes.json();
        setNurses(d.nurses || []);
        setSummary(d.summary || { total: 0, onDuty: 0, onLeave: 0, offShift: 0 });
        if (!leaveForm.nurseId && d.nurses?.[0]) {
          setLeaveForm((f) => ({ ...f, nurseId: d.nurses[0].id }));
        }
        if (!shiftForm.nurseId && d.nurses?.[0]) {
          setShiftForm((f) => ({ ...f, nurseId: d.nurses[0].id }));
        }
      }
      if (tRes.ok) {
        const t = await tRes.json();
        if (t.days) setDays(t.days);
        if (t.shiftMeta) setShiftMeta(t.shiftMeta);
        if (t.shiftCounts) setShiftCounts(t.shiftCounts);
        setTimetable(t.timetable || {});
      }
      if (lRes.ok) {
        const l = await lRes.json();
        setLeaves(l.leaves || []);
        if (l.counts) setLeaveCounts(l.counts);
      }
      if (dRes.ok) {
        const dr = await dRes.json();
        setDoctors(dr.doctors || []);
      }
    } finally {
      setRefreshing(false);
    }
  }, [leaveForm.nurseId, shiftForm.nurseId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function openAddNurse() {
    setEditingNurse(null);
    setNurseForm({
      name: "",
      phone: "6382724913",
      qualification: "B.Sc Nursing",
      specialization: "General",
      assignedRoom: "Suite 104",
      assignedDoctorId: doctors[0]?.id || "",
      defaultShift: "MORNING",
      status: "ON_DUTY",
    });
    setShowNurseModal(true);
  }

  function openEditNurse(n: NurseItem) {
    setEditingNurse(n);
    setNurseForm({
      name: n.name,
      phone: n.phone,
      qualification: n.qualification,
      specialization: n.specialization,
      assignedRoom: n.assignedRoom,
      assignedDoctorId: n.assignedDoctorId || "",
      defaultShift: n.defaultShift,
      status: n.status,
    });
    setShowNurseModal(true);
  }

  async function saveNurse(e: React.FormEvent) {
    e.preventDefault();
    const url = editingNurse ? `/api/nurses/${editingNurse.id}` : "/api/nurses";
    const method = editingNurse ? "PUT" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nurseForm),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Unable to save nurse.", "err");
      return;
    }
    notify(editingNurse ? "Nurse profile updated." : "New nurse added to roster.");
    setShowNurseModal(false);
    await loadAll();
  }

  async function submitShift(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/nurses/timetable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(shiftForm),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Unable to assign shift.", "err");
      return;
    }
    notify("Shift assigned to weekly timetable.");
    setShowShiftModal(false);
    await loadAll();
  }

  async function submitLeave(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingLeave(true);
    try {
      const res = await fetch("/api/nurses/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(leaveForm),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Unable to submit leave request.", "err");
        return;
      }
      notify("Leave request submitted for review.");
      setLeaveForm((f) => ({ ...f, reason: "" }));
      setTab("leaves");
      await loadAll();
    } finally {
      setSubmittingLeave(false);
    }
  }

  async function openSuggestions(leave: LeaveItem) {
    setSuggestModal({
      leave,
      loading: true,
      targetShift: leave.shiftType,
      daysNeeded: [],
      suggestions: [],
    });
    const res = await fetch(`/api/nurses/leaves/${leave.id}/suggestions`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setSuggestModal({
        leave,
        loading: false,
        targetShift: data.targetShift || leave.shiftType,
        daysNeeded: data.daysNeeded || [],
        suggestions: data.suggestions || [],
      });
    } else {
      setSuggestModal((prev) => (prev ? { ...prev, loading: false } : null));
    }
  }

  async function handleLeaveDecision(
    leaveId: string,
    status: "APPROVED" | "REJECTED",
    replacementNurseId?: string
  ) {
    setAssigningId(replacementNurseId || leaveId);
    try {
      const res = await fetch(`/api/nurses/leaves/${leaveId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, replacementNurseId }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Failed to update leave status.", "err");
        return;
      }
      notify(
        status === "APPROVED"
          ? replacementNurseId
            ? `Leave approved & ${data.coverShiftsCreated ?? 1} cover shift(s) assigned on timetable!`
            : "Leave approved and nurse marked On Leave."
          : "Leave request rejected."
      );
      setSuggestModal(null);
      await loadAll();
    } finally {
      setAssigningId("");
    }
  }

  const visibleLeaves = leaves.filter((l) =>
    leaveFilter === "ALL" ? true : l.status === leaveFilter
  );

  const showList = section === "all" ? tab === "list" : section === "list";
  const showTimetable = section === "all" ? tab === "timetable" : section === "timetable";
  const showApplyForm =
    !readOnly && (section === "all" ? tab === "apply" : section === "leaves");
  const showLeaveList = section === "all" ? tab === "leaves" : section === "leaves";

  const headingTitle = readOnly
    ? "Nurse Duty Roster"
    : section === "list"
    ? "Nurse Directory"
    : section === "timetable"
    ? "Weekly Shift Timetable"
    : section === "leaves"
    ? "Leave Form & Management"
    : "Nursing Staff & Shift Management";

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#141926]">{headingTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">
            Dedicated nurse directory, Mon–Sun timetable, leave applications, and smart
            specialization-matched replacement suggestions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8DFCF] bg-white px-3.5 py-2 text-xs font-bold text-[#141926] hover:border-[#F04E23] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {!readOnly && (
            <button
              type="button"
              onClick={openAddNurse}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C4320F] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#A3280B] cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Nurse
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold shadow-lg ${
            toast.tone === "err"
              ? "bg-rose-700 text-white"
              : "bg-[#141926] text-[#FBF7F0] ring-1 ring-[#F04E23]/50"
          }`}
        >
          {toast.tone === "err" ? (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FF7A45]" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          { label: "Total Nurses", value: summary.total, cls: "text-[#141926]" },
          { label: "On Duty", value: summary.onDuty, cls: "text-emerald-800" },
          { label: "On Leave", value: summary.onLeave, cls: "text-rose-700" },
          { label: "Pending Leaves", value: leaveCounts.PENDING, cls: "text-[#F04E23]" },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-[#E8DFCF] bg-white p-4 shadow-xs"
          >
            <div className="text-xs font-semibold text-slate-600">{kpi.label}</div>
            <div className={`mt-1 text-3xl font-black ${kpi.cls}`}>{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* 4 Tabs (shown only in combined roster view) */}
      {section === "all" && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E8DFCF] bg-white p-2">
          {(
            [
              { key: "list", label: "Nurse List", icon: Users },
              { key: "timetable", label: "Timetable", icon: CalendarClock },
              ...(!readOnly
                ? [{ key: "apply" as TabKey, label: "Apply Leave", icon: Plus }]
                : []),
              {
                key: "leaves",
                label: `Leave Management (${leaveCounts.PENDING} Pending)`,
                icon: ClipboardList,
              },
            ] as Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }>
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                  active
                    ? "bg-[#141926] text-[#FBF7F0]"
                    : "text-slate-600 hover:bg-[#FBF7F0]"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? "text-[#FF7A45]" : ""}`} />
                {t.label}
              </button>
            );
          })}
        </div>
      )}

      {/* TAB 1: Nurse List */}
      {showList && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {nurses.map((n) => {
            const st = STATUS_BADGE[n.status] || STATUS_BADGE.OFF_SHIFT;
            return (
              <div
                key={n.id}
                className="rounded-2xl border border-[#E8DFCF] bg-white p-5 shadow-xs space-y-3 hover:border-[#F04E23]/40 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#141926] to-[#F04E23] text-xs font-black text-white">
                      {getInitials(n.name)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-[#141926]">{n.name}</h3>
                      <div className="font-mono text-[11px] font-semibold text-[#B8300E]">
                        {n.nurseCode}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap ${st.cls}`}
                  >
                    {st.label}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#FBF7F0] p-3 text-[11px]">
                  <div>
                    <span className="text-slate-600 block">Qualification</span>
                    <strong className="text-[#141926]">{n.qualification}</strong>
                  </div>
                  <div>
                    <span className="text-slate-600 block">Specialization</span>
                    <strong className="text-[#B8300E]">{n.specialization}</strong>
                  </div>
                  <div>
                    <span className="text-slate-600 block">Assigned Room</span>
                    <strong className="text-[#141926]">{n.assignedRoom}</strong>
                  </div>
                  <div>
                    <span className="text-slate-600 block">Default Shift</span>
                    <strong className="text-[#141926]">{n.defaultShift}</strong>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="truncate">
                    Doctor: <strong>{n.assignedDoctorName || "Rotating"}</strong>
                  </span>
                  <span className="font-semibold text-[#F04E23]">
                    {n.weeklyShiftCount} shifts/wk
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-[#E8DFCF]/70 pt-3 text-xs">
                  <a
                    href={`tel:${n.phone}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#141926] hover:text-[#F04E23]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#F04E23]" />
                    {n.phone}
                  </a>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => openEditNurse(n)}
                      className="rounded-lg border border-[#E8DFCF] bg-[#FBF7F0] px-2.5 py-1 text-[11px] font-bold text-[#141926] hover:border-[#F04E23] cursor-pointer"
                    >
                      Edit
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: Weekly Timetable Matrix — 3 Shifts + Drag-and-Drop Leave Replacement */}
      {showTimetable && (
        <div className="rounded-3xl border border-[#E8DFCF] bg-white p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-[#141926]">
                Weekly Shift Timetable (Mon – Sun)
              </h2>
              <p className="text-xs text-slate-600">
                Organized by <strong>Morning</strong>, <strong>Afternoon</strong>, and{" "}
                <strong>Night</strong> shifts.{" "}
                {!readOnly && (
                  <>
                    <strong>Drag any active nurse</strong> across shifts and drop onto a dashed{" "}
                    <span className="font-semibold text-[#B8300E]">ON LEAVE</span> slot to assign
                    coverage (or use the mobile dropdown).
                  </>
                )}
              </p>
            </div>
            {!readOnly && (
              <button
                type="button"
                onClick={() => setShowShiftModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#141926] px-3.5 py-2 text-xs font-bold text-[#FBF7F0] hover:bg-[#F04E23] transition cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Assign Shift
              </button>
            )}
          </div>

          {/* 3-Shift Filter Pills with Live Nurse Count Badges */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E8DFCF] bg-[#FBF7F0] p-2">
            {(
              [
                { key: "ALL", label: "All Shifts", count: shiftCounts.ALL || nurses.length, icon: CalendarClock },
                { key: "MORNING", label: "Morning", count: shiftCounts.MORNING || 0, icon: Sun },
                { key: "AFTERNOON", label: "Afternoon", count: shiftCounts.AFTERNOON || 0, icon: Clock },
                { key: "EVENING", label: "Night", count: shiftCounts.EVENING || 0, icon: Moon },
              ] as const
            ).map((f) => {
              const Icon = f.icon;
              const active = shiftFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setShiftFilter(f.key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                    active
                      ? "bg-[#141926] text-[#FBF7F0] shadow-xs"
                      : "bg-white text-[#141926] border border-[#E8DFCF] hover:border-[#F04E23]"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? "text-[#FF7A45]" : "text-[#F04E23]"}`} />
                  <span>{f.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-black ${
                      active ? "bg-[#C4320F] text-white" : "bg-[#FFEAE3] text-[#B8300E]"
                    }`}
                  >
                    {f.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-separate border-spacing-1.5 text-xs">
              <thead>
                <tr>
                  <th className="w-36 rounded-xl bg-[#141926] px-3 py-2.5 text-left font-bold text-[#FBF7F0]">
                    Shift
                  </th>
                  {days.map((d) => (
                    <th
                      key={d}
                      className="rounded-xl bg-[#141926] px-3 py-2.5 text-center font-bold text-[#FBF7F0]"
                    >
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(["MORNING", "AFTERNOON", "EVENING"] as const)
                  .filter((st) => shiftFilter === "ALL" || shiftFilter === st)
                  .map((st) => {
                    const rowTheme =
                      st === "MORNING"
                        ? {
                            badge: "border-[#F5D5C8] bg-[#FFF4E6] text-[#141926]",
                            sub: "text-[#B8300E]",
                            Icon: Sun,
                            label: "Morning Shift",
                          }
                        : st === "AFTERNOON"
                        ? {
                            badge: "border-slate-300 bg-slate-100 text-[#141926]",
                            sub: "text-slate-600",
                            Icon: Clock,
                            label: "Afternoon Shift",
                          }
                        : {
                            badge: "border-[#141926] bg-[#141926] text-[#FBF7F0]",
                            sub: "text-[#FF7A45]",
                            Icon: Moon,
                            label: "Night Shift",
                          };
                    const RowIcon = rowTheme.Icon;
                    return (
                      <tr key={st}>
                        <td className={`rounded-xl border p-3 align-top ${rowTheme.badge}`}>
                          <div className="flex items-center gap-1.5 font-extrabold">
                            <RowIcon className={`h-3.5 w-3.5 shrink-0 ${rowTheme.sub}`} />
                            <span>{shiftMeta[st]?.label || rowTheme.label}</span>
                          </div>
                          <div className={`mt-0.5 text-[10px] font-semibold ${rowTheme.sub}`}>
                            {shiftMeta[st]?.hours || ""}
                          </div>
                          <div className="mt-1.5 text-[9.5px] font-bold opacity-80">
                            {shiftCounts[st] || 0} nurse{(shiftCounts[st] || 0) === 1 ? "" : "s"}
                          </div>
                        </td>
                        {days.map((d) => {
                          const cells = timetable[d]?.[st] || [];
                          return (
                            <td
                              key={`${d}-${st}`}
                              className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0]/60 p-2 align-top"
                            >
                              <div className="space-y-2">
                                {cells.map((c) => {
                                  const isLeaveSlot = c.onLeave && c.leaveInfo?.leaveId;
                                  const slotKey = `${d}-${st}-${c.id}`;
                                  const isDropTarget = dropSlotKey === slotKey;
                                  const eligibleReps = nurses.filter(
                                    (n) => n.id !== c.nurseId && n.status !== "ON_LEAVE"
                                  );

                                  if (isLeaveSlot && c.leaveInfo) {
                                    const coveredBy = c.leaveInfo.replacementNurseName;
                                    const leaveTip = `${c.leaveInfo.leaveType} Leave (${c.leaveInfo.leaveStatus || "PENDING"}) · ${c.leaveInfo.startDate} to ${c.leaveInfo.endDate}${c.leaveInfo.reason ? ` — ${c.leaveInfo.reason}` : ""}`;
                                    return (
                                      <div
                                        key={c.id}
                                        title={leaveTip}
                                        onDragOver={(e) => {
                                          if (readOnly) return;
                                          e.preventDefault();
                                          e.dataTransfer.dropEffect = "move";
                                          if (dropSlotKey !== slotKey) setDropSlotKey(slotKey);
                                        }}
                                        onDragLeave={() => {
                                          if (dropSlotKey === slotKey) setDropSlotKey(null);
                                        }}
                                        onDrop={(e) => {
                                          if (readOnly) return;
                                          e.preventDefault();
                                          const droppedId =
                                            e.dataTransfer.getData("text/plain") || dragNurseId;
                                          setDropSlotKey(null);
                                          if (droppedId) {
                                            reassignDuty(c.leaveInfo!.leaveId, droppedId);
                                          }
                                        }}
                                        className={`rounded-lg border-2 border-dashed p-2 text-[10px] leading-snug transition ${
                                          isDropTarget
                                            ? "border-[#F04E23] bg-[#FFEAE3] ring-2 ring-[#F04E23]/40 scale-[1.02]"
                                            : coveredBy
                                            ? "border-emerald-400 bg-emerald-50/70 text-[#141926]"
                                            : "border-[#F04E23] bg-[#FFEAE3]/70 text-[#141926]"
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-1 font-bold">
                                          <span className="truncate line-through text-rose-800">
                                            {c.nurseName.split(" ")[0]}
                                          </span>
                                          <span
                                            className={`shrink-0 rounded px-1 py-0.2 text-[8px] font-black text-white ${
                                              coveredBy ? "bg-emerald-700" : "bg-[#C4320F]"
                                            }`}
                                          >
                                            {coveredBy ? "COVERED" : "ON LEAVE"}
                                          </span>
                                        </div>
                                        <div className="text-[9px] text-slate-600 truncate">
                                          {c.assignedRoom} · {c.leaveInfo.leaveStatus || "PENDING"}
                                        </div>

                                        {coveredBy ? (
                                          <div className="mt-1 flex items-center justify-between gap-1 rounded bg-white/90 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800 border border-emerald-200">
                                            <span className="truncate">↪ {coveredBy.split(" ")[0]}</span>
                                            {!readOnly && (
                                              <button
                                                type="button"
                                                title="Undo / clear replacement"
                                                onClick={() => reassignDuty(c.leaveInfo!.leaveId, null)}
                                                className="text-rose-600 hover:text-rose-800 cursor-pointer"
                                              >
                                                <RotateCcw className="h-2.5 w-2.5" />
                                              </button>
                                            )}
                                          </div>
                                        ) : (
                                          <div className="mt-1 rounded bg-white/80 px-1 py-0.5 text-center text-[8.5px] font-extrabold text-[#B8300E]">
                                            {isDropTarget
                                              ? "Release to assign!"
                                              : "Drop Replacement Here"}
                                          </div>
                                        )}

                                        {!readOnly && (
                                          <select
                                            aria-label={`Assign replacement for ${c.nurseName}`}
                                            value={c.leaveInfo.replacementNurseId || ""}
                                            onChange={(e) =>
                                              reassignDuty(
                                                c.leaveInfo!.leaveId,
                                                e.target.value || null
                                              )
                                            }
                                            className="mt-1 w-full rounded border border-[#E8DFCF] bg-white px-1 py-0.5 text-[9px] font-semibold text-[#141926]"
                                          >
                                            <option value="">Tap/Assign cover...</option>
                                            {eligibleReps.map((en) => (
                                              <option key={en.id} value={en.id}>
                                                {en.name.split(" ")[0]} ({en.specialization})
                                              </option>
                                            ))}
                                          </select>
                                        )}
                                      </div>
                                    );
                                  }

                                  const isDraggable = !readOnly && !c.onLeave && !c.isCover;
                                  return (
                                    <div
                                      key={c.id}
                                      draggable={isDraggable}
                                      onDragStart={(e) => {
                                        if (!isDraggable) return;
                                        setDragNurseId(c.nurseId);
                                        e.dataTransfer.setData("text/plain", c.nurseId);
                                        e.dataTransfer.effectAllowed = "move";
                                      }}
                                      onDragEnd={() => {
                                        setDragNurseId(null);
                                        setDropSlotKey(null);
                                      }}
                                      title={
                                        isDraggable
                                          ? `Drag ${c.nurseName} onto an ON LEAVE slot to assign cover`
                                          : c.replacedNurseName
                                          ? `Covering for ${c.replacedNurseName}`
                                          : undefined
                                      }
                                      className={`rounded-lg border p-2 text-[10.5px] leading-snug transition ${
                                        c.isCover
                                          ? "border-[#F04E23]/60 bg-[#FFEAE3] text-[#141926]"
                                          : dragNurseId === c.nurseId
                                          ? "border-[#F04E23] bg-white ring-2 ring-[#F04E23]/30 opacity-75"
                                          : "border-[#E8DFCF] bg-white text-[#141926] hover:border-[#F04E23]/70"
                                      } ${isDraggable ? "cursor-grab active:cursor-grabbing" : ""}`}
                                    >
                                      <div className="font-bold flex items-center justify-between gap-1">
                                        <span className="inline-flex items-center gap-1 truncate">
                                          {isDraggable && (
                                            <GripVertical className="h-3 w-3 shrink-0 text-slate-300" />
                                          )}
                                          <span className="truncate">{c.nurseName.split(" ")[0]}</span>
                                        </span>
                                        {c.isCover && (
                                          <span className="rounded bg-[#C4320F] px-1 py-0.2 text-[8px] font-black text-white">
                                            COVER
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[9.5px] text-slate-600 truncate">
                                        {c.assignedRoom}
                                      </div>
                                      {c.replacedNurseName && (
                                        <div className="text-[9px] font-semibold text-[#B8300E] truncate">
                                          Covers {c.replacedNurseName.split(" ")[0]}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                                {cells.length === 0 && (
                                  <div className="py-3 text-center text-[10px] text-slate-600">
                                    —
                                  </div>
                                )}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Apply Leave Form */}
      {showApplyForm && (
        <form
          onSubmit={submitLeave}
          className={`${section === "leaves" ? "max-w-none" : "mx-auto max-w-2xl"} rounded-3xl border border-[#E8DFCF] bg-white p-6 space-y-4 shadow-xs`}
        >
          <div>
            <h2 className="text-lg font-extrabold text-[#141926]">
              Submit Nurse Leave Request
            </h2>
            <p className="text-xs text-slate-600">
              Requests enter the Pending queue for supervisor approval &amp; smart cover matching.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#141926]">
                Select Nurse *
              </label>
              <select
                required
                value={leaveForm.nurseId}
                onChange={(e) => setLeaveForm({ ...leaveForm, nurseId: e.target.value })}
                className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2.5 text-sm outline-none focus:border-[#F04E23]"
              >
                {nurses.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.nurseCode} — {n.name} ({n.specialization})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#141926]">
                Leave Type *
              </label>
              <select
                value={leaveForm.leaveType}
                onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
                className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2.5 text-sm outline-none focus:border-[#F04E23]"
              >
                <option value="CASUAL">Casual Leave</option>
                <option value="SICK">Sick Leave</option>
                <option value="EMERGENCY">Emergency Leave</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#141926]">
                Start Date *
              </label>
              <input
                type="date"
                required
                value={leaveForm.startDate}
                onChange={(e) =>
                  setLeaveForm({
                    ...leaveForm,
                    startDate: e.target.value,
                    endDate:
                      e.target.value > leaveForm.endDate ? e.target.value : leaveForm.endDate,
                  })
                }
                className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2.5 text-sm outline-none focus:border-[#F04E23]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#141926]">
                End Date *
              </label>
              <input
                type="date"
                required
                min={leaveForm.startDate}
                value={leaveForm.endDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2.5 text-sm outline-none focus:border-[#F04E23]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#141926]">
              Affected Shift *
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(["MORNING", "AFTERNOON", "EVENING", "ALL_DAY"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setLeaveForm({ ...leaveForm, shiftType: s })}
                  className={`rounded-xl border py-2 text-xs font-bold cursor-pointer ${
                    leaveForm.shiftType === s
                      ? "border-[#F04E23] bg-[#C4320F] text-white"
                      : "border-[#E8DFCF] bg-[#FBF7F0] text-[#141926]"
                  }`}
                >
                  {s.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#141926]">
              Reason for Leave *
            </label>
            <textarea
              rows={3}
              required
              minLength={3}
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
              placeholder="Explain leave reason and any handover notes..."
              className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] p-3 text-sm outline-none focus:border-[#F04E23]"
            />
          </div>

          <button
            type="submit"
            disabled={submittingLeave}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#141926] py-3 text-sm font-bold text-[#FBF7F0] hover:bg-[#F04E23] transition disabled:opacity-60 cursor-pointer"
          >
            <ClipboardList className="h-4 w-4" />
            {submittingLeave ? "Submitting..." : "Submit Leave Request"}
          </button>
        </form>
      )}

      {/* TAB 4: Drag-and-Drop Leave Duty Coverage & Management */}
      {showLeaveList && (
        <div className="space-y-5">
          {!readOnly && (
            <div className="rounded-3xl border border-[#F5D5C8] bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#F04E23]">
                    <GripVertical className="h-3.5 w-3.5" />
                    Drag-and-Drop Leave Duty Coverage
                  </div>
                  <h2 className="mt-0.5 text-base font-extrabold text-[#141926]">
                    Reassign On-Leave Duty Slots
                  </h2>
                  <p className="text-xs text-slate-600">
                    Drag an available nurse card onto any vacant leave row below (or use the
                    dropdown on mobile/touch screens). Changes save &amp; sync to the weekly
                    timetable immediately.
                  </p>
                </div>
                <span className="rounded-full border border-[#E8DFCF] bg-[#FFF4E6] px-3 py-1 text-[11px] font-bold text-[#9E2A0E]">
                  {nurses.filter((n) => n.status !== "ON_LEAVE").length} Available
                </span>
              </div>

              {/* Draggable Available Replacement Nurse Pool */}
              <div className="flex flex-wrap gap-2 rounded-2xl border border-dashed border-[#E8DFCF] bg-[#FBF7F0] p-3">
                {nurses
                  .filter((n) => n.status !== "ON_LEAVE")
                  .map((n) => (
                    <div
                      key={n.id}
                      draggable
                      onDragStart={(e) => {
                        setDragNurseId(n.id);
                        e.dataTransfer.setData("text/plain", n.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => {
                        setDragNurseId(null);
                        setDropLeaveId(null);
                      }}
                      className={`inline-flex cursor-grab items-center gap-2 rounded-xl border bg-white px-3 py-2 text-xs shadow-xs transition active:cursor-grabbing ${
                        dragNurseId === n.id
                          ? "border-[#F04E23] ring-2 ring-[#F04E23]/30 opacity-80"
                          : "border-[#E8DFCF] hover:border-[#F04E23]"
                      }`}
                    >
                      <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#141926] text-[10px] font-black text-white">
                        {getInitials(n.name)}
                      </div>
                      <div className="leading-tight">
                        <div className="font-bold text-[#141926]">{n.name}</div>
                        <div className="text-[10px] text-slate-600">
                          {n.specialization} · {n.weeklyShiftCount} shifts
                        </div>
                      </div>
                    </div>
                  ))}
              </div>

              {/* Drop-Zone Duty Coverage Table */}
              <div className="overflow-x-auto rounded-2xl border border-[#E8DFCF]">
                <table className="w-full min-w-[760px] text-xs">
                  <thead className="bg-[#141926] text-[#FBF7F0]">
                    <tr>
                      <th className="px-3.5 py-2.5 text-left font-bold">On-Leave Nurse</th>
                      <th className="px-3.5 py-2.5 text-left font-bold">Dates &amp; Shift</th>
                      <th className="px-3.5 py-2.5 text-left font-bold">Ward / Room</th>
                      <th className="px-3.5 py-2.5 text-left font-bold">Status &amp; Reason</th>
                      <th className="px-3.5 py-2.5 text-left font-bold">
                        Assigned Cover (Drop Here)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DFCF]/80">
                    {leaves
                      .filter((l) => l.status === "PENDING" || l.status === "APPROVED")
                      .map((lv) => {
                        const isOver = dropLeaveId === lv.id;
                        const busy = reassignBusyId === lv.id;
                        const eligibleNurses = nurses.filter(
                          (n) => n.id !== lv.nurseId && n.status !== "ON_LEAVE"
                        );
                        return (
                          <tr
                            key={`dnd-${lv.id}`}
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.dataTransfer.dropEffect = "move";
                              if (dropLeaveId !== lv.id) setDropLeaveId(lv.id);
                            }}
                            onDragLeave={() => {
                              if (dropLeaveId === lv.id) setDropLeaveId(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              const droppedId =
                                e.dataTransfer.getData("text/plain") || dragNurseId;
                              if (droppedId) {
                                reassignDuty(lv.id, droppedId);
                              }
                            }}
                            className={`transition ${
                              isOver
                                ? "bg-[#FFEAE3] ring-2 ring-inset ring-[#F04E23]"
                                : lv.replacementNurseName
                                ? "bg-emerald-50/35"
                                : "bg-white hover:bg-[#FBF7F0]/70"
                            }`}
                          >
                            <td className="px-3.5 py-3">
                              <div className="font-bold text-[#141926]">{lv.nurseName}</div>
                              <div className="text-[10.5px] text-[#B8300E] font-semibold">
                                {lv.nurseCode} · {lv.specialization}
                              </div>
                            </td>
                            <td className="px-3.5 py-3">
                              <div className="font-semibold text-[#141926]">
                                {lv.startDate} → {lv.endDate}
                              </div>
                              <div className="text-[10.5px] font-bold text-[#F04E23]">
                                {lv.shiftType.replace("_", " ")} Shift
                              </div>
                            </td>
                            <td className="px-3.5 py-3 font-medium text-[#141926]">
                              {lv.assignedRoom}
                            </td>
                            <td className="px-3.5 py-3 max-w-[200px]">
                              <span
                                className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                  (STATUS_BADGE[lv.status] || STATUS_BADGE.PENDING).cls
                                }`}
                              >
                                {lv.status}
                              </span>
                              <div className="mt-1 truncate text-[10.5px] text-slate-600">
                                {lv.reason}
                              </div>
                            </td>
                            <td className="px-3.5 py-3">
                              <div className="flex flex-wrap items-center gap-2">
                                {lv.replacementNurseName ? (
                                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800">
                                    <UserCheck className="h-3.5 w-3.5" />
                                    <span>{lv.replacementNurseName}</span>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => reassignDuty(lv.id, null)}
                                      title="Undo / clear cover assignment"
                                      className="ml-1 rounded p-0.5 text-emerald-800 hover:bg-emerald-200/70 cursor-pointer"
                                    >
                                      <RotateCcw className="h-3 w-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <div
                                    className={`rounded-xl border-2 border-dashed px-3 py-1.5 text-[11px] font-bold ${
                                      isOver
                                        ? "border-[#F04E23] bg-white text-[#B8300E]"
                                        : "border-[#F6C8A8] bg-[#FFF4E6]/60 text-[#9E2A0E]"
                                    }`}
                                  >
                                    {busy
                                      ? "Assigning..."
                                      : isOver
                                      ? "Release to assign cover!"
                                      : "Drop nurse here"}
                                  </div>
                                )}

                                {/* Touch / Mobile Select Fallback */}
                                <select
                                  disabled={busy}
                                  value={lv.replacementNurseId || ""}
                                  onChange={(e) =>
                                    reassignDuty(lv.id, e.target.value || null)
                                  }
                                  aria-label={`Select replacement nurse for ${lv.nurseName}`}
                                  className="rounded-lg border border-[#E8DFCF] bg-[#FBF7F0] px-2 py-1 text-[11px] font-semibold text-[#141926]"
                                >
                                  <option value="">Assign / Change...</option>
                                  {eligibleNurses.map((en) => (
                                    <option key={en.id} value={en.id}>
                                      {en.name} ({en.specialization})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    {leaves.filter((l) => l.status === "PENDING" || l.status === "APPROVED")
                      .length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-8 text-center text-xs text-slate-600"
                        >
                          No active or pending nurse leaves needing duty coverage right now.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: "ALL", label: `All (${leaveCounts.all})` },
                { key: "PENDING", label: `Pending (${leaveCounts.PENDING})` },
                { key: "APPROVED", label: `Approved (${leaveCounts.APPROVED})` },
                { key: "REJECTED", label: `Rejected (${leaveCounts.REJECTED})` },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setLeaveFilter(f.key)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                  leaveFilter === f.key
                    ? "bg-[#141926] text-[#FBF7F0]"
                    : "border border-[#E8DFCF] bg-white text-slate-600"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {visibleLeaves.map((lv) => {
              const st = STATUS_BADGE[lv.status] || STATUS_BADGE.PENDING;
              return (
                <div
                  key={lv.id}
                  className="rounded-2xl border border-[#E8DFCF] bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-[#141926]">
                          {lv.nurseName}
                        </h3>
                        <span className="font-mono text-xs text-slate-600">
                          {lv.nurseCode}
                        </span>
                        <span className="rounded-full bg-[#FFF4E6] px-2.5 py-0.5 text-[10.5px] font-bold text-[#9E2A0E] border border-[#F6C8A8]">
                          {lv.leaveType}
                        </span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${st.cls}`}>
                          {st.label}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600">
                        {lv.specialization} · {lv.assignedRoom} ·{" "}
                        <strong>
                          {lv.startDate} → {lv.endDate}
                        </strong>{" "}
                        · Shift: <strong>{lv.shiftType.replace("_", " ")}</strong>
                      </div>
                      <p className="text-xs text-slate-700">{lv.reason}</p>
                      {lv.replacementNurseName && (
                        <div className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 border border-emerald-200">
                          <UserCheck className="h-3 w-3" />
                          Cover Assigned: {lv.replacementNurseName}
                        </div>
                      )}
                    </div>

                    {!readOnly && lv.status === "PENDING" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openSuggestions(lv)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#C4320F] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#A3280B] cursor-pointer"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Suggest Replacement
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLeaveDecision(lv.id, "APPROVED")}
                          className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLeaveDecision(lv.id, "REJECTED")}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {visibleLeaves.length === 0 && (
              <div className="rounded-2xl border border-dashed border-[#E8DFCF] bg-white p-8 text-center text-xs text-slate-600">
                No leave requests found in this category.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Smart Replacement Suggestion Modal */}
      {suggestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C101A]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-3xl border border-[#E8DFCF] bg-white p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-[#E8DFCF] pb-3">
              <div>
                <div className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#F04E23]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Smart Replacement Engine
                </div>
                <h3 className="text-lg font-extrabold text-[#141926]">
                  Cover for {suggestModal.leave.nurseName} ({suggestModal.leave.specialization})
                </h3>
                <p className="text-xs text-slate-600">
                  Target Shift: {suggestModal.targetShift} · Days:{" "}
                  {suggestModal.daysNeeded.join(", ") || suggestModal.leave.startDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSuggestModal(null)}
                className="text-slate-600 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {suggestModal.loading ? (
              <div className="py-10 text-center text-xs text-slate-600">
                Ranking available nurses by specialization &amp; shift load...
              </div>
            ) : suggestModal.suggestions.length > 0 ? (
              <div className="space-y-3">
                {suggestModal.suggestions.map((cand, idx) => (
                  <div
                    key={cand.id}
                    className={`rounded-2xl border p-4 ${
                      idx === 0
                        ? "border-[#F04E23] bg-[#FFF4E6]/60"
                        : "border-[#E8DFCF] bg-[#FBF7F0]/50"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-[#141926]">{cand.name}</span>
                          <span className="font-mono text-[11px] text-slate-600">
                            {cand.nurseCode}
                          </span>
                          {idx === 0 && (
                            <span className="rounded-full bg-[#C4320F] px-2 py-0.5 text-[10px] font-bold text-white">
                              Best Match
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {cand.matchReasons.map((r, i) => (
                            <span
                              key={i}
                              className="rounded-full border border-[#E8DFCF] bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700"
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={assigningId === cand.id}
                        onClick={() =>
                          handleLeaveDecision(suggestModal.leave.id, "APPROVED", cand.id)
                        }
                        className="rounded-xl bg-[#141926] px-4 py-2 text-xs font-bold text-[#FBF7F0] hover:bg-[#F04E23] transition cursor-pointer"
                      >
                        {assigningId === cand.id ? "Assigning..." : "Approve & Assign Cover"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#E8DFCF] p-8 text-center text-xs text-slate-600">
                No conflict-free replacement nurses available for this overlapping shift.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add/Edit Nurse Modal */}
      {showNurseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C101A]/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={saveNurse}
            className="w-full max-w-md rounded-3xl border border-[#E8DFCF] bg-white p-6 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#141926]">
                {editingNurse ? `Edit ${editingNurse.name}` : "Add New Nurse"}
              </h3>
              <button type="button" onClick={() => setShowNurseModal(false)} className="text-slate-600 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              required
              placeholder="Full Name *"
              value={nurseForm.name}
              onChange={(e) => setNurseForm({ ...nurseForm, name: e.target.value })}
              className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                placeholder="Phone *"
                value={nurseForm.phone}
                onChange={(e) => setNurseForm({ ...nurseForm, phone: e.target.value })}
                className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs"
              />
              <input
                placeholder="Qualification"
                value={nurseForm.qualification}
                onChange={(e) => setNurseForm({ ...nurseForm, qualification: e.target.value })}
                className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={nurseForm.specialization}
                onChange={(e) => setNurseForm({ ...nurseForm, specialization: e.target.value })}
                className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs"
              >
                {SPECIALIZATIONS.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
              </select>
              <input
                placeholder="Assigned Room"
                value={nurseForm.assignedRoom}
                onChange={(e) => setNurseForm({ ...nurseForm, assignedRoom: e.target.value })}
                className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs"
              />
            </div>
            <select
              value={nurseForm.assignedDoctorId}
              onChange={(e) => setNurseForm({ ...nurseForm, assignedDoctorId: e.target.value })}
              className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs"
            >
              <option value="">Rotating / Unassigned Doctor</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.specialty})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={nurseForm.defaultShift}
                onChange={(e) => setNurseForm({ ...nurseForm, defaultShift: e.target.value })}
                className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs"
              >
                <option value="MORNING">Morning (08–14)</option>
                <option value="AFTERNOON">Afternoon (14–20)</option>
                <option value="EVENING">Evening (20–02)</option>
              </select>
              <select
                value={nurseForm.status}
                onChange={(e) => setNurseForm({ ...nurseForm, status: e.target.value })}
                className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs"
              >
                <option value="ON_DUTY">On Duty</option>
                <option value="OFF_SHIFT">Off Shift</option>
                <option value="ON_LEAVE">On Leave</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#C4320F] py-2.5 text-xs font-bold text-white hover:bg-[#A3280B] cursor-pointer"
            >
              {editingNurse ? "Update Nurse" : "Save Nurse"}
            </button>
          </form>
        </div>
      )}

      {/* Assign Shift Modal */}
      {showShiftModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C101A]/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={submitShift}
            className="w-full max-w-md rounded-3xl border border-[#E8DFCF] bg-white p-6 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#141926]">
                Assign Weekly Shift
              </h3>
              <button type="button" onClick={() => setShowShiftModal(false)} className="text-slate-600 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <select
              required
              value={shiftForm.nurseId}
              onChange={(e) => setShiftForm({ ...shiftForm, nurseId: e.target.value })}
              className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs"
            >
              {nurses.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.nurseCode} — {n.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={shiftForm.dayOfWeek}
                onChange={(e) => setShiftForm({ ...shiftForm, dayOfWeek: e.target.value })}
                className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs"
              >
                {days.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                value={shiftForm.shiftType}
                onChange={(e) => setShiftForm({ ...shiftForm, shiftType: e.target.value })}
                className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs"
              >
                <option value="MORNING">Morning</option>
                <option value="AFTERNOON">Afternoon</option>
                <option value="EVENING">Night</option>
              </select>
            </div>
            <input
              placeholder="Room (optional, defaults to nurse's room)"
              value={shiftForm.assignedRoom}
              onChange={(e) => setShiftForm({ ...shiftForm, assignedRoom: e.target.value })}
              className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[#141926] py-2.5 text-xs font-bold text-[#FBF7F0] hover:bg-[#F04E23] cursor-pointer"
            >
              Assign to Timetable
            </button>
          </form>
        </div>
      )}

      {/* Overlapping Shift Conflict Confirmation Modal */}
      {conflictConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C101A]/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-[#F5D5C8] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFEAE3] text-[#F04E23]">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#141926]">
                  Overlapping Shift Conflict
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {conflictConfirm.message}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConflictConfirm(null)}
                className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-4 py-2 text-xs font-bold text-[#141926] hover:border-[#141926] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  reassignDuty(
                    conflictConfirm.leaveId,
                    conflictConfirm.replacementNurseId,
                    true
                  )
                }
                className="rounded-xl bg-[#C4320F] px-4 py-2 text-xs font-bold text-white hover:bg-[#A3280B] cursor-pointer"
              >
                Confirm Override &amp; Assign
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
