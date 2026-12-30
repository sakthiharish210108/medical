import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileDown,
  RefreshCw,
  Search,
  Sparkles,
  Stethoscope,
  Video,
  X,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { formatINR } from "@/lib/gst";

interface DoctorApt {
  id: string;
  tokenNumber: string;
  tokenSequence: number;
  timeSlot: string;
  mode: string;
  patientType: string;
  status: string;
  priority: string;
  symptoms: string;
  aiTriageSummary: string;
  aiTriageUrgency: string;
  vitals: { bp: string; temp: string; spo2: string } | null;
  prescriptionId: string | null;
  patient: {
    id: string;
    uhid: string;
    name: string;
    age: number;
    gender: string;
    bloodGroup: string;
    allergies: string[];
    visitCount: number;
    priorCompletedVisits?: number;
  } | null;
}

interface PrescriptionSummary {
  id: string;
  rxCode: string;
  diagnosis: string;
  symptoms: string;
  advice: string;
  followUpDate: string;
  medicines: Array<{ name: string; dosage: string; timing: string; days: number }>;
  doctorFee: number;
  gstAmount: number;
  grandTotal: number;
  appointment: { id: string; tokenNumber: string; date: string; timeSlot: string } | null;
}

type StatusFilter = "ALL" | "WAITING" | "IN_CONSULTATION" | "COMPLETED";
type VisitFilter = "ALL" | "IN_CLINIC" | "TELEMEDICINE";

const STATUS_SORT_RANK: Record<string, number> = {
  IN_CONSULTATION: 0,
  CHECKED_IN: 1,
  BOOKED: 2,
  SKIPPED: 2,
  COMPLETED: 3,
  CANCELLED: 4,
};

function cleanChiefComplaint(apt: DoctorApt): string {
  const base = (apt.symptoms || apt.aiTriageSummary || "").trim();
  if (!base) return "";
  // Strip any legacy allergy/boilerplate segments so allergies stay only in the red pill
  return base
    .replace(/Allergy alert:[^.]*\.?/gi, "")
    .replace(/Triaged\s+(LOW|MODERATE|HIGH|EMERGENCY)\s+urgency;?\s*/gi, "")
    .replace(/Recommended\s+[^.]*\.\s*/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function getUrgencyBadge(urgency: string) {
  const key = (urgency || "").toUpperCase();
  if (key === "EMERGENCY") {
    return { label: "EMERGENCY", cls: "bg-rose-600 text-white border-rose-600" };
  }
  if (key === "HIGH") {
    return { label: "HIGH", cls: "bg-rose-100 text-rose-800 border-rose-200" };
  }
  if (key === "MODERATE") {
    return { label: "MODERATE", cls: "bg-amber-100 text-amber-800 border-amber-300" };
  }
  if (key === "LOW") {
    return { label: "LOW", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" };
  }
  return null;
}

export default function DoctorDashboardPage() {
  const [appointments, setAppointments] = useState<DoctorApt[]>([]);
  const [availability, setAvailability] = useState("AVAILABLE");
  const [refreshing, setRefreshing] = useState(false);
  const [lastSynced, setLastSynced] = useState<string>("");
  const [todayLabel, setTodayLabel] = useState<string>("");

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [visitFilter, setVisitFilter] = useState<VisitFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const [toast, setToast] = useState<{ text: string; tone?: "ok" | "info" } | null>(
    null
  );
  const [summaryModal, setSummaryModal] = useState<{
    apt: DoctorApt;
    rx: PrescriptionSummary | null;
    loading: boolean;
  } | null>(null);
  const [videoModalApt, setVideoModalApt] = useState<DoctorApt | null>(null);

  const showToast = useCallback((text: string, tone: "ok" | "info" = "ok") => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [aptRes, sesRes] = await Promise.all([
        fetch("/api/appointments", { cache: "no-store" }),
        fetch("/api/auth/session", { cache: "no-store" }),
      ]);
      if (aptRes.ok) {
        const data = await aptRes.json();
        setAppointments(data.appointments || []);
      }
      if (sesRes.ok) {
        const sData = await sesRes.json();
        if (sData.user?.availabilityStatus) {
          setAvailability(sData.user.availabilityStatus);
        }
      }
      setLastSynced(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setTodayLabel(
      new Date().toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    );
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  async function updateAvailability(status: string) {
    setAvailability(status);
    await fetch("/api/doctors", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ availabilityStatus: status }),
    });
    showToast(`Status updated to ${status.replaceAll("_", " ")}.`, "info");
  }

  async function callPatient(apt: DoctorApt) {
    const res = await fetch(`/api/appointments/${apt.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "IN_CONSULTATION" }),
    });
    if (res.ok) {
      showToast(
        `${apt.tokenNumber} (${apt.patient?.name || "Patient"}) called in — synced to TV Queue Board.`
      );
      await load();
    }
  }

  async function handleJoinVideo(apt: DoctorApt) {
    if (apt.status === "CHECKED_IN" || apt.status === "BOOKED") {
      await fetch(`/api/appointments/${apt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "IN_CONSULTATION" }),
      });
      await load();
    }
    setVideoModalApt(apt);
  }

  async function openViewSummary(apt: DoctorApt) {
    setSummaryModal({ apt, rx: null, loading: true });
    try {
      const res = await fetch("/api/prescriptions", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const found = (data.prescriptions || []).find(
          (r: PrescriptionSummary) =>
            r.id === apt.prescriptionId || r.appointment?.id === apt.id
        );
        setSummaryModal({ apt, rx: found || null, loading: false });
      } else {
        setSummaryModal({ apt, rx: null, loading: false });
      }
    } catch {
      setSummaryModal({ apt, rx: null, loading: false });
    }
  }

  const counts = useMemo(() => {
    const waiting = appointments.filter(
      (a) =>
        a.status === "CHECKED_IN" || a.status === "BOOKED" || a.status === "SKIPPED"
    ).length;
    const active = appointments.filter((a) => a.status === "IN_CONSULTATION").length;
    const completed = appointments.filter((a) => a.status === "COMPLETED").length;
    return { all: appointments.length, waiting, active, completed };
  }, [appointments]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return [...appointments]
      .filter((apt) => {
        if (statusFilter === "WAITING") {
          if (
            apt.status !== "CHECKED_IN" &&
            apt.status !== "BOOKED" &&
            apt.status !== "SKIPPED"
          )
            return false;
        } else if (statusFilter === "IN_CONSULTATION") {
          if (apt.status !== "IN_CONSULTATION") return false;
        } else if (statusFilter === "COMPLETED") {
          if (apt.status !== "COMPLETED") return false;
        }

        if (visitFilter !== "ALL" && apt.mode !== visitFilter) return false;

        if (q) {
          const hay = `${apt.patient?.name || ""} ${apt.tokenNumber} ${
            apt.patient?.uhid || ""
          }`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const rA = STATUS_SORT_RANK[a.status] ?? 5;
        const rB = STATUS_SORT_RANK[b.status] ?? 5;
        if (rA !== rB) return rA - rB;
        const pA = a.priority === "EMERGENCY" ? 0 : 1;
        const pB = b.priority === "EMERGENCY" ? 0 : 1;
        if (pA !== pB) return pA - pB;
        return (a.tokenSequence || 0) - (b.tokenSequence || 0);
      });
  }, [appointments, statusFilter, visitFilter, searchQuery]);

  function toggleKpiFilter(target: StatusFilter) {
    setStatusFilter((prev) => (prev === target ? "ALL" : target));
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-[#141926]">
              Doctor Daily Queue
            </h1>
            {todayLabel && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5D5C8] bg-white px-3 py-1 text-xs font-semibold text-[#B8300E]">
                <Calendar className="h-3.5 w-3.5 text-[#F04E23]" />
                {todayLabel}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Active patients appear first. Review triage urgency, vitals, allergies, and start
            consultations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={availability}
            onChange={(e) => updateAvailability(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#141926] outline-none focus:border-[#F04E23]"
          >
            <option value="AVAILABLE">Status: Available</option>
            <option value="IN_CONSULTATION">Status: In Consultation</option>
            <option value="ON_BREAK">Status: On Break</option>
            <option value="OFFLINE">Status: Offline</option>
          </select>

          <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-600">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse-soft" />
            <span>{lastSynced ? `Live · ${lastSynced}` : "Connecting..."}</span>
          </div>

          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#141926] hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Sync
          </button>
        </div>
      </div>

      {/* Confirmation Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-lg ${
            toast.tone === "info"
              ? "border-[#F5D5C8] bg-[#141926] text-[#FBF7F0]"
              : "border-emerald-300 bg-emerald-700 text-white"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast.text}</span>
          <button
            onClick={() => setToast(null)}
            className="ml-1 opacity-80 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Clickable KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => toggleKpiFilter("WAITING")}
          className={`rounded-2xl border bg-white p-5 text-left transition cursor-pointer ${
            statusFilter === "WAITING"
              ? "border-[#FF7A45] ring-2 ring-[#FF7A45]/25 shadow-xs"
              : "border-slate-200 hover:border-[#FF7A45]/60"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Waiting in Queue</span>
            {statusFilter === "WAITING" && (
              <span className="rounded-full bg-[#FFF4E6] px-2 py-0.5 text-[10px] font-bold text-[#9E2A0E]">
                Filtered
              </span>
            )}
          </div>
          <div className="mt-2 text-3xl font-extrabold text-[#141926]">
            {counts.waiting}
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleKpiFilter("IN_CONSULTATION")}
          className={`rounded-2xl border bg-white p-5 text-left transition cursor-pointer ${
            statusFilter === "IN_CONSULTATION"
              ? "border-[#F04E23] ring-2 ring-[#F04E23]/25 shadow-xs"
              : "border-slate-200 hover:border-[#F04E23]/60"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>In Consultation</span>
            {statusFilter === "IN_CONSULTATION" && (
              <span className="rounded-full bg-[#FFEAE3] px-2 py-0.5 text-[10px] font-bold text-[#B8300E]">
                Filtered
              </span>
            )}
          </div>
          <div className="mt-2 text-3xl font-extrabold text-[#F04E23]">
            {counts.active}
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleKpiFilter("COMPLETED")}
          className={`rounded-2xl border bg-white p-5 text-left transition cursor-pointer ${
            statusFilter === "COMPLETED"
              ? "border-emerald-500 ring-2 ring-emerald-500/20 shadow-xs"
              : "border-slate-200 hover:border-emerald-400/70"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Completed Today</span>
            {statusFilter === "COMPLETED" && (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                Filtered
              </span>
            )}
          </div>
          <div className="mt-2 text-3xl font-extrabold text-emerald-800">
            {counts.completed}
          </div>
        </button>
      </div>

      {/* Filter Tabs + Visit Type + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: "ALL", label: "All", count: counts.all },
              { key: "WAITING", label: "Waiting", count: counts.waiting },
              {
                key: "IN_CONSULTATION",
                label: "In Consultation",
                count: counts.active,
              },
              { key: "COMPLETED", label: "Completed", count: counts.completed },
            ] as Array<{ key: StatusFilter; label: string; count: number }>
          ).map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  active
                    ? "bg-[#141926] text-[#FBF7F0]"
                    : "text-slate-600 hover:bg-[#FBF7F0]"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active ? "bg-white/15 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-[#FBF7F0] p-0.5 text-[11px] font-semibold">
            {(
              [
                { key: "ALL", label: "All Types" },
                { key: "IN_CLINIC", label: "In-Clinic" },
                { key: "TELEMEDICINE", label: "Telemedicine" },
              ] as Array<{ key: VisitFilter; label: string }>
            ).map((vt) => (
              <button
                key={vt.key}
                type="button"
                onClick={() => setVisitFilter(vt.key)}
                className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                  visitFilter === vt.key
                    ? "bg-white text-[#141926] shadow-xs"
                    : "text-slate-600 hover:text-[#141926]"
                }`}
              >
                {vt.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, T-003, UHID..."
              className="w-52 rounded-xl border border-slate-200 bg-[#FBF7F0] py-1.5 pl-8 pr-3 text-xs text-[#141926] outline-none transition focus:border-[#F04E23] focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* Patient Queue Cards */}
      <div className="space-y-3">
        {filteredAndSorted.map((apt) => {
          const isCompleted = apt.status === "COMPLETED";
          const isInConsult = apt.status === "IN_CONSULTATION";
          const isTele = apt.mode === "TELEMEDICINE";
          const complaint = cleanChiefComplaint(apt);
          const urgencyBadge = getUrgencyBadge(apt.aiTriageUrgency);

          return (
            <div
              key={apt.id}
              className={`rounded-2xl border p-5 transition ${
                isCompleted
                  ? "border-slate-200/80 bg-slate-50/75 opacity-90"
                  : apt.priority === "EMERGENCY"
                  ? "border-rose-300 bg-white ring-1 ring-rose-200 shadow-xs"
                  : isInConsult
                  ? "border-[#F04E23]/50 bg-[#FFEAE3]/30 shadow-xs"
                  : "border-slate-200 bg-white shadow-xs hover:border-[#F04E23]/40"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <span
                    className={`rounded-xl px-3.5 py-2 text-xl font-black shrink-0 ${
                      isCompleted
                        ? "bg-slate-400 text-white"
                        : apt.priority === "EMERGENCY"
                        ? "bg-rose-600 text-white"
                        : isInConsult
                        ? "bg-[#C4320F] text-white"
                        : "bg-[#141926] text-[#FBF7F0]"
                    }`}
                  >
                    {apt.tokenNumber}
                  </span>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2
                        className={`text-base font-bold ${
                          isCompleted ? "text-slate-600" : "text-[#141926]"
                        }`}
                      >
                        {apt.patient?.name}
                      </h2>
                      <span className="font-mono text-xs text-slate-600">
                        {apt.patient?.uhid}
                      </span>
                      <StatusBadge status={apt.patientType} />
                      <StatusBadge status={apt.mode} />
                      <StatusBadge status={apt.status} />
                      {apt.priority === "EMERGENCY" && (
                        <StatusBadge status="EMERGENCY" />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span>Slot {apt.timeSlot}</span>
                      <span>·</span>
                      <span>
                        {apt.patient?.age} yrs · {apt.patient?.gender}
                      </span>
                      <span>·</span>
                      <span>Blood: {apt.patient?.bloodGroup || "—"}</span>
                      <span>·</span>
                      <span>
                        Prior Visits: {apt.patient?.priorCompletedVisits ?? 0}
                      </span>
                    </div>

                    {/* Optional Compact Vitals Strip */}
                    {apt.vitals && (
                      <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                        <Activity className="h-3.5 w-3.5 text-[#F04E23]" />
                        {apt.vitals.bp && <span>BP: {apt.vitals.bp}</span>}
                        {apt.vitals.bp && apt.vitals.temp && (
                          <span className="text-slate-300">·</span>
                        )}
                        {apt.vitals.temp && <span>Temp: {apt.vitals.temp}</span>}
                        {(apt.vitals.bp || apt.vitals.temp) && apt.vitals.spo2 && (
                          <span className="text-slate-300">·</span>
                        )}
                        {apt.vitals.spo2 && <span>SpO2: {apt.vitals.spo2}</span>}
                      </div>
                    )}

                    {/* Allergies strictly in red Allergy Alert pill */}
                    {apt.patient?.allergies && apt.patient.allergies.length > 0 && (
                      <div>
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          Allergy Alert: {apt.patient.allergies.join(", ")}
                        </span>
                      </div>
                    )}

                    {/* Concise AI Triage Box (no duplicate allergy text) */}
                    {(urgencyBadge || complaint) && (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#F5D5C8]/80 bg-[#FFEAE3]/60 px-3 py-1.5 text-[11px] text-[#2A1D21]">
                        <span className="inline-flex items-center gap-1 font-bold text-[#B8300E]">
                          <Sparkles className="h-3 w-3 text-[#F04E23]" />
                          AI Triage
                        </span>
                        {urgencyBadge && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold tracking-wide ${urgencyBadge.cls}`}
                          >
                            {urgencyBadge.label}
                          </span>
                        )}
                        {complaint && (
                          <span className="text-slate-700">{complaint}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isCompleted ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openViewSummary(apt)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#141926] hover:border-[#F04E23]/50 cursor-pointer"
                      >
                        <ClipboardList className="h-3.5 w-3.5 text-[#F04E23]" />
                        View Summary
                      </button>
                      {apt.prescriptionId && (
                        <a
                          href={`/api/prescriptions/${apt.prescriptionId}/pdf`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                        >
                          <FileDown className="h-3.5 w-3.5" />
                          Rx PDF
                        </a>
                      )}
                    </>
                  ) : (
                    <>
                      {isTele ? (
                        <button
                          type="button"
                          onClick={() => handleJoinVideo(apt)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
                        >
                          <Video className="h-3.5 w-3.5" />
                          Join Video Call
                        </button>
                      ) : (
                        apt.status === "CHECKED_IN" && (
                          <button
                            type="button"
                            onClick={() => callPatient(apt)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C4320F] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#A3280B] cursor-pointer"
                          >
                            <Stethoscope className="h-3.5 w-3.5" />
                            Call In
                          </button>
                        )
                      )}

                      <Link
                        to={`/doctor/consultation/${apt.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#141926] px-4 py-2 text-xs font-bold text-[#FBF7F0] hover:bg-[#0C101A]"
                      >
                        Open Consultation
                        <ArrowRight className="h-3.5 w-3.5 text-[#FF7A45]" />
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {filteredAndSorted.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
            <CheckCircle2 className="mx-auto h-7 w-7 text-slate-600" />
            <p className="mt-2">
              {appointments.length === 0
                ? "No appointments assigned to you today yet."
                : "No patients match the selected filters or search query."}
            </p>
            {appointments.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("ALL");
                  setVisitFilter("ALL");
                  setSearchQuery("");
                }}
                className="mt-3 rounded-lg bg-[#FFEAE3] px-3 py-1.5 text-xs font-bold text-[#B8300E] hover:bg-[#FFD9CC] cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* View Summary Modal */}
      {summaryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#F04E23]">
                  Consultation Summary · {summaryModal.apt.tokenNumber}
                </div>
                <h3 className="mt-0.5 text-lg font-extrabold text-[#141926]">
                  {summaryModal.apt.patient?.name}{" "}
                  <span className="font-mono text-xs font-normal text-slate-600">
                    ({summaryModal.apt.patient?.uhid})
                  </span>
                </h3>
              </div>
              <button
                onClick={() => setSummaryModal(null)}
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Close summary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {summaryModal.loading ? (
              <div className="py-8 text-center text-xs text-slate-600">
                Loading prescription &amp; consultation notes...
              </div>
            ) : summaryModal.rx ? (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl bg-[#FFEAE3] p-3">
                  <div className="font-bold text-[#2A1D21]">
                    Diagnosis: {summaryModal.rx.diagnosis}
                  </div>
                  {summaryModal.rx.symptoms && (
                    <div className="mt-1 text-slate-700">
                      Symptoms: {summaryModal.rx.symptoms}
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 font-bold text-[#141926]">
                    Prescribed Medications ({summaryModal.rx.medicines.length})
                  </div>
                  <div className="space-y-1.5">
                    {summaryModal.rx.medicines.map((m, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-[#FBF7F0] px-3 py-2"
                      >
                        <span className="font-semibold text-[#141926]">{m.name}</span>
                        <span className="text-slate-600">
                          {m.dosage} · {m.timing} · {m.days}d
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {summaryModal.rx.advice && (
                  <div className="rounded-xl border border-slate-200 p-3 text-slate-700">
                    <span className="font-bold text-[#141926]">Advice: </span>
                    {summaryModal.rx.advice}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="text-slate-600">
                    Total Bill:{" "}
                    <strong className="text-[#141926]">
                      {formatINR(summaryModal.rx.grandTotal)}
                    </strong>{" "}
                    <span className="text-[11px] text-slate-600">
                      (incl. {formatINR(summaryModal.rx.gstAmount)} GST)
                    </span>
                  </div>
                  <a
                    href={`/api/prescriptions/${summaryModal.rx.id}/pdf`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#141926] px-4 py-2 font-bold text-[#FBF7F0] hover:bg-[#0C101A]"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    Download Rx PDF
                  </a>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-xs text-slate-600">
                <p>
                  <strong>Chief Complaint:</strong>{" "}
                  {cleanChiefComplaint(summaryModal.apt) || "Not recorded"}
                </p>
                <p className="text-slate-600">
                  No finalized digital prescription found for this visit yet.
                </p>
                <Link
                  to={`/doctor/consultation/${summaryModal.apt.id}`}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#141926] px-4 py-2 font-bold text-[#FBF7F0]"
                >
                  Open Consultation Workspace
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Telemedicine Video Call Modal */}
      {videoModalApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-indigo-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                  <Video className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#141926]">
                    Telemedicine Room Ready
                  </h3>
                  <p className="text-xs text-slate-600">
                    {videoModalApt.tokenNumber} · {videoModalApt.patient?.name}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setVideoModalApt(null)}
                className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                aria-label="Close video dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 text-xs text-indigo-950 space-y-1">
              <div className="font-bold">Status updated to In Consultation</div>
              <p className="text-indigo-900/80">
                Room Code:{" "}
                <span className="font-mono font-bold">
                  auracare-{videoModalApt.tokenNumber.toLowerCase()}-
                  {videoModalApt.id.slice(0, 6)}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <a
                href={`https://meet.jit.si/auracare-${videoModalApt.tokenNumber.toLowerCase()}-${videoModalApt.id.slice(0, 6)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Launch Video Room
              </a>
              <Link
                to={`/doctor/consultation/${videoModalApt.id}`}
                onClick={() => setVideoModalApt(null)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#141926] px-4 py-2 text-xs font-bold text-[#FBF7F0]"
              >
                Open Consultation
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
