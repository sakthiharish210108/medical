import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FileBarChart2,
  IdCard,
  IndianRupee,
  ListOrdered,
  Megaphone,
  MessageCircle,
  Printer,
  RotateCcw,
  Sparkles,
  Tv,
  UserPlus,
  Users,
  Video,
  X,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { PatientIdCardData, PatientIdCardModal } from "@/components/PatientIdCardModal";
import { buildWhatsAppLink, CLINIC_NAME } from "@/lib/clinic";
import { formatINR } from "@/lib/gst";
import { CLINIC_TIME_SLOTS, getTodayDateString } from "@/lib/queue";

interface QueueStats {
  nowServingToken: string;
  nextToken: string;
  inQueueCount: number;
  emergencyCount: number;
  forecast: {
    estimatedMinutes: number;
    flowStatus: string;
    forecastLabel: string;
  };
}

interface AptRow {
  id: string;
  tokenNumber: string;
  tokenSequence: number;
  date: string;
  timeSlot: string;
  mode: string;
  visitSource: string;
  patientType: string;
  status: string;
  priority: string;
  paymentStatus: string;
  paymentMode: string;
  paidAmount: number | null;
  doctor: {
    id: string;
    name: string;
    specialty: string;
    room: string;
    consultationFee: number;
    availabilityStatus: string;
  } | null;
  patient: {
    id: string;
    uhid: string;
    name: string;
    phone: string;
  } | null;
}

interface DoctorItem {
  id: string;
  name: string;
  specialty: string;
  room: string;
  consultationFee: number;
  availabilityStatus: string;
}

type VisitTab = "ALL" | "PRE_BOOKED" | "WALK_IN" | "TELEMEDICINE";

export default function ReceptionDashboardPage() {
  const [stats, setStats] = useState<QueueStats | null>(null);
  const [appointments, setAppointments] = useState<AptRow[]>([]);
  const [doctors, setDoctors] = useState<DoctorItem[]>([]);
  const [visitTab, setVisitTab] = useState<VisitTab>("ALL");
  const [toast, setToast] = useState("");
  const [callingNext, setCallingNext] = useState(false);

  // Modals
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [emName, setEmName] = useState("");
  const [emPhone, setEmPhone] = useState("6382724913");
  const [emAge, setEmAge] = useState("35");
  const [emGender, setEmGender] = useState<"MALE" | "FEMALE" | "OTHER">("MALE");
  const [emDoctorId, setEmDoctorId] = useState("");
  const [emSymptoms, setEmSymptoms] = useState("");
  const [emSubmitting, setEmSubmitting] = useState(false);

  const [showShiftModal, setShowShiftModal] = useState(false);
  const [idCardData, setIdCardData] = useState<PatientIdCardData | null>(null);
  const [idCardPrepared, setIdCardPrepared] = useState(false);

  async function openIdCard(patientId: string, appointmentId?: string, prepared = false) {
    try {
      const qs = appointmentId ? `?appointmentId=${encodeURIComponent(appointmentId)}` : "";
      const res = await fetch(`/api/patients/${encodeURIComponent(patientId)}/id-card${qs}`);
      const json = await res.json();
      if (!res.ok || !json.idCard) {
        notify(json.error || "Could not load Patient ID Card.");
        return;
      }
      setIdCardPrepared(prepared);
      setIdCardData(json.idCard);
    } catch {
      notify("Network error while loading Patient ID Card.");
    }
  }

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }, []);

  const load = useCallback(async () => {
    const [aptRes, docRes] = await Promise.all([
      fetch("/api/appointments", { cache: "no-store" }),
      fetch("/api/doctors", { cache: "no-store" }),
    ]);
    if (aptRes.ok) {
      const data = await aptRes.json();
      setStats(data.queueStats || null);
      setAppointments(data.appointments || []);
    }
    if (docRes.ok) {
      const dData = await docRes.json();
      const list: DoctorItem[] = dData.doctors || [];
      setDoctors(list);
      if (!emDoctorId && list[0]) setEmDoctorId(list[0].id);
    }
  }, [emDoctorId]);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  const billing = useMemo(() => {
    let totalCollected = 0;
    let upi = 0;
    let cash = 0;
    let card = 0;
    let pendingDues = 0;
    let paidCount = 0;
    for (const a of appointments) {
      if (a.status === "CANCELLED") continue;
      const fee = a.paidAmount ?? a.doctor?.consultationFee ?? 400;
      if (a.paymentStatus === "PAID") {
        paidCount++;
        totalCollected += fee;
        if (a.paymentMode === "UPI") upi += fee;
        else if (a.paymentMode === "CARD") card += fee;
        else cash += fee;
      } else {
        pendingDues += a.doctor?.consultationFee ?? 400;
      }
    }
    return { totalCollected, upi, cash, card, pendingDues, paidCount };
  }, [appointments]);

  const completedCount = appointments.filter((a) => a.status === "COMPLETED").length;
  const skippedList = appointments.filter((a) => a.status === "SKIPPED");

  const nextCallable = useMemo(() => {
    return appointments
      .filter((a) => a.status === "CHECKED_IN" || a.status === "BOOKED")
      .sort((a, b) => {
        const pA = a.priority === "EMERGENCY" ? 0 : 1;
        const pB = b.priority === "EMERGENCY" ? 0 : 1;
        if (pA !== pB) return pA - pB;
        return a.tokenSequence - b.tokenSequence;
      })[0];
  }, [appointments]);

  const filteredQueue = useMemo(() => {
    return appointments.filter((a) => {
      if (visitTab === "TELEMEDICINE") return a.mode === "TELEMEDICINE";
      if (visitTab === "WALK_IN") return a.visitSource === "WALK_IN";
      if (visitTab === "PRE_BOOKED")
        return a.visitSource !== "WALK_IN" && a.mode !== "TELEMEDICINE";
      return true;
    });
  }, [appointments, visitTab]);

  async function handleCallNext() {
    if (!nextCallable) {
      notify("No waiting tokens available to call.");
      return;
    }
    setCallingNext(true);
    try {
      const res = await fetch(`/api/appointments/${nextCallable.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "IN_CONSULTATION" }),
      });
      if (res.ok) {
        notify(
          `Called ${nextCallable.tokenNumber} (${nextCallable.patient?.name}) → ${nextCallable.doctor?.room || "Suite"}`
        );
        await load();
      }
    } finally {
      setCallingNext(false);
    }
  }

  async function reEnterQueue(apt: AptRow) {
    const res = await fetch(`/api/appointments/${apt.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CHECKED_IN" }),
    });
    if (res.ok) {
      notify(`${apt.tokenNumber} re-entered into the live queue.`);
      await load();
    }
  }

  async function handleEmergencySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!emName.trim() || !emDoctorId) return;
    setEmSubmitting(true);
    try {
      const patRes = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: emName.trim(),
          phone: emPhone.trim() || "6382724913",
          age: Number(emAge) || 30,
          gender: emGender,
          relationship: "Self",
        }),
      });
      const patData = await patRes.json();
      if (!patRes.ok) {
        notify(patData.error || "Failed to register emergency patient.");
        return;
      }

      const today = getTodayDateString();
      const slotsRes = await fetch(
        `/api/appointments?slotsOnly=true&doctorId=${encodeURIComponent(emDoctorId)}&date=${today}`
      );
      const slotsData = slotsRes.ok ? await slotsRes.json() : { bookedSlots: [] };
      const locked: string[] = slotsData.bookedSlots || [];
      const openSlot =
        CLINIC_TIME_SLOTS.find((s) => !locked.includes(s)) || "04:45 PM";

      const aptRes = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patData.patient.id,
          doctorId: emDoctorId,
          date: today,
          timeSlot: openSlot,
          mode: "IN_CLINIC",
          visitSource: "WALK_IN",
          priority: "EMERGENCY",
          status: "CHECKED_IN",
          paymentStatus: "PENDING",
          symptoms: emSymptoms || "Emergency Priority Walk-In",
        }),
      });
      const aptData = await aptRes.json();
      if (aptRes.ok) {
        notify(
          `Emergency token ${aptData.appointment.tokenNumber} placed at top of live queue!`
        );
        setShowEmergencyModal(false);
        setEmName("");
        setEmSymptoms("");
        await load();
        await openIdCard(patData.patient.id, aptData.appointment?.id, true);
      } else {
        notify(aptData.error || "Could not create emergency token.");
      }
    } finally {
      setEmSubmitting(false);
    }
  }

  function exportShiftCsv() {
    const rows = [
      ["Token", "Patient", "UHID", "Doctor", "Source", "Mode", "Status", "Payment", "PayMode", "Amount"],
      ...appointments.map((a) => [
        a.tokenNumber,
        a.patient?.name || "",
        a.patient?.uhid || "",
        a.doctor?.name || "",
        a.visitSource,
        a.mode,
        a.status,
        a.paymentStatus,
        a.paymentMode,
        String(a.paidAmount ?? a.doctor?.consultationFee ?? 0),
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `auracare-shift-summary-${getTodayDateString()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const latestPaidApt = appointments.find((a) => a.paymentStatus === "PAID");

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header Row with Emergency & Shift Handover Actions */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#141926]">
            Dashboard / Clinic Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time front-desk operations, doctor availability, collections, and live queue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowEmergencyModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-rose-700 cursor-pointer"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Emergency Priority
          </button>
          <button
            type="button"
            onClick={() => setShowShiftModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#141926] hover:border-[#F04E23] cursor-pointer"
          >
            <FileBarChart2 className="h-3.5 w-3.5 text-[#F04E23]" />
            End of Day Summary
          </button>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-2xl bg-[#141926] px-4 py-3 text-xs font-semibold text-[#FBF7F0] shadow-lg ring-1 ring-[#FF7A45]/40">
          {toast}
        </div>
      )}

      {/* AI Queue Predictor Banner with direct Call Next button */}
      <div className="rounded-3xl bg-gradient-to-r from-[#141926] via-[#1C2438] to-[#2A1D21] p-6 text-white shadow-md sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FBF7F0]">
              <Sparkles className="h-3.5 w-3.5 text-[#FF7A45]" />
              AI Queue Predictor:
            </div>
            <h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">
              {stats?.forecast.flowStatus || "Smooth Flow"}
            </h2>
            <p className="mt-1 text-xs text-[#FBF7F0]/90">
              Optimal Throughput · Avg. Wait ~{stats?.forecast.estimatedMinutes ?? 0}m
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl bg-[#F04E23] px-5 py-3 text-center shadow-lg">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#FFEAE3]">
                Now Serving
              </div>
              <div className="text-2xl font-black">
                {stats?.nowServingToken || "—"}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCallNext}
              disabled={callingNext || !nextCallable}
              className="inline-flex flex-col items-center justify-center rounded-2xl bg-[#FF7A45] px-4 py-3 text-[#0C101A] shadow-md transition hover:bg-[#F04E23] disabled:opacity-50 cursor-pointer"
            >
              <Megaphone className="h-4 w-4 mb-0.5" />
              <span className="text-[11px] font-extrabold uppercase tracking-wide">
                {callingNext ? "Calling..." : "Call Next"}
              </span>
            </button>

            <div className="rounded-2xl bg-white/15 px-5 py-3 text-center backdrop-blur-xs">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#FBF7F0]">
                Next
              </div>
              <div className="text-2xl font-black">{stats?.nextToken || "—"}</div>
            </div>
            <div className="rounded-2xl bg-white/15 px-5 py-3 text-center backdrop-blur-xs">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#FBF7F0]">
                In Queue
              </div>
              <div className="text-2xl font-black">{stats?.inQueueCount ?? 0}</div>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            Total Registered Today
            <Users className="h-4 w-4 text-[#141926]" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-[#141926]">
            {appointments.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            Avg Wait Forecast
            <Clock className="h-4 w-4 text-[#F04E23]" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-[#141926]">
            {stats?.forecast.estimatedMinutes ?? 0}m
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            Desk Payments Paid
            <IndianRupee className="h-4 w-4 text-[#FF7A45]" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-[#141926]">
            {billing.paidCount}/{appointments.length}
          </div>
          <div className="mt-1 text-[11px] font-semibold text-emerald-800">
            {formatINR(billing.totalCollected)} collected
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            Completed Consults
            <ListOrdered className="h-4 w-4 text-[#141926]" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-[#141926]">
            {completedCount}
          </div>
        </div>
      </div>

      {/* Billing & Collection Summary + Doctor Availability + Skipped Panel */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Billing & Collection Summary */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#141926]">
                Billing &amp; Collection Summary
              </h2>
              <p className="text-[11px] text-slate-600">Today&apos;s clinic desk tally</p>
            </div>
            <IndianRupee className="h-5 w-5 text-[#FF7A45]" />
          </div>

          <div className="rounded-2xl bg-[#141926] p-4 text-white">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#FF7A45]">
              Total Collected Today
            </div>
            <div className="mt-1 text-3xl font-black text-[#FBF7F0]">
              {formatINR(billing.totalCollected)}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl border border-slate-200 bg-[#FBF7F0] p-2.5">
              <div className="text-[10px] font-semibold text-slate-600">UPI</div>
              <div className="mt-0.5 font-extrabold text-[#141926]">
                {formatINR(billing.upi)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#FBF7F0] p-2.5">
              <div className="text-[10px] font-semibold text-slate-600">Cash</div>
              <div className="mt-0.5 font-extrabold text-[#141926]">
                {formatINR(billing.cash)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#FBF7F0] p-2.5">
              <div className="text-[10px] font-semibold text-slate-600">Card</div>
              <div className="mt-0.5 font-extrabold text-[#141926]">
                {formatINR(billing.card)}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#F5D5C8] bg-[#FFEAE3]/60 px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-[#2A1D21]">Pending Dues</span>
            <span className="font-extrabold text-[#F04E23]">
              {formatINR(billing.pendingDues)}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#141926] hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Receipt
            </button>
            <a
              href={buildWhatsAppLink(
                latestPaidApt?.patient?.phone || "6382724913",
                `${CLINIC_NAME} Receipt: Token ${latestPaidApt?.tokenNumber || "—"} | Amount Paid: ${formatINR(billing.totalCollected)} | Thank you for visiting!`
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp Receipt
            </a>
          </div>
        </div>

        {/* Live Doctor Availability Widget */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#141926]">
              Live Doctor Availability
            </h2>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse-soft" />
              LIVE
            </span>
          </div>
          <div className="space-y-2.5">
            {doctors.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between rounded-2xl border border-slate-100 bg-[#FBF7F0] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-[#141926]">
                    {doc.name}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {doc.specialty} · <span className="font-semibold">{doc.room}</span>
                  </div>
                </div>
                <StatusBadge status={doc.availabilityStatus} />
              </div>
            ))}
          </div>
        </div>

        {/* Skipped / No-Show Panel */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#141926]">
              Skipped / No-Show
            </h2>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              {skippedList.length}
            </span>
          </div>
          {skippedList.length > 0 ? (
            <div className="space-y-2">
              {skippedList.map((apt) => (
                <div
                  key={apt.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-black text-amber-900">{apt.tokenNumber}</span>
                    <button
                      type="button"
                      onClick={() => reEnterQueue(apt)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#141926] px-2 py-1 text-[10px] font-bold text-[#FBF7F0] hover:bg-[#0C101A] cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Re-Enter
                    </button>
                  </div>
                  <div className="mt-1 truncate text-[11px] text-slate-700">
                    {apt.patient?.name} · {apt.doctor?.room}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-[#FBF7F0] p-6 text-center text-[11px] text-slate-600">
              No skipped tokens right now.
            </div>
          )}
        </div>
      </div>

      {/* Visit Type Filter Tabs + Live Queue Preview */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-[#141926]">
            Today&apos;s Queue by Visit Type
          </h2>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: "ALL", label: "All Visits" },
                { key: "PRE_BOOKED", label: "Pre-booked" },
                { key: "WALK_IN", label: "Direct Walk-ins" },
                { key: "TELEMEDICINE", label: "Telemedicine" },
              ] as Array<{ key: VisitTab; label: string }>
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setVisitTab(t.key)}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  visitTab === t.key
                    ? "bg-[#141926] text-[#FBF7F0]"
                    : "bg-[#FBF7F0] text-slate-600 hover:bg-[#FFEAE3]"
                }`}
              >
                {t.key === "TELEMEDICINE" && <Video className="h-3 w-3" />}
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-2.5 md:grid-cols-2">
          {filteredQueue.slice(0, 6).map((apt) => (
            <div
              key={apt.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-[#FBF7F0] px-4 py-3 text-xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`rounded-lg px-2.5 py-1.5 text-sm font-black text-white shrink-0 ${
                    apt.priority === "EMERGENCY" ? "bg-rose-600" : "bg-[#141926]"
                  }`}
                >
                  {apt.tokenNumber}
                </span>
                <div className="min-w-0">
                  <div className="truncate font-bold text-[#141926]">
                    {apt.patient?.name}{" "}
                    <span className="font-mono text-[10px] font-normal text-slate-600">
                      ({apt.patient?.uhid})
                    </span>
                  </div>
                  <div className="truncate text-[11px] text-slate-600">
                    {apt.doctor?.name} · {apt.timeSlot} ·{" "}
                    {apt.visitSource === "WALK_IN" ? "Walk-In" : "Pre-booked"}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <StatusBadge status={apt.mode} />
                <StatusBadge status={apt.status} />
                {apt.patient?.id && (
                  <button
                    type="button"
                    onClick={() => openIdCard(apt.patient!.id, apt.id, false)}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#F5D5C8] bg-white px-2 py-1 text-[10.5px] font-bold text-[#141926] hover:border-[#F04E23] cursor-pointer"
                  >
                    <IdCard className="h-3 w-3 text-[#F04E23]" />
                    ID Card
                  </button>
                )}
              </div>
            </div>
          ))}
          {filteredQueue.length === 0 && (
            <div className="md:col-span-2 rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-600">
              No appointments under this visit type today.
            </div>
          )}
        </div>
      </div>

      {/* Primary Front-Desk Actions */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/reception/intake"
          className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-[#141926]/50 hover:shadow-sm"
        >
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF4E6] text-[#141926]">
            <UserPlus className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-bold text-[#141926]">Smart Patient Entry</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Instant mobile/UHID lookup for Returning vs. New patients, family picker, and WhatsApp
            token alerts.
          </p>
          <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#141926]">
            Open Intake <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </div>
        </Link>

        <Link
          to="/reception/id-cards"
          className="group rounded-3xl border border-[#F5D5C8] bg-[#FFEAE3]/40 p-6 shadow-xs transition hover:border-[#F04E23] hover:shadow-sm"
        >
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#C4320F] text-white">
            <IdCard className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-bold text-[#141926]">Patient ID Cards</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Search by name, token, or phone to preview, copy, download, or reprint QR Patient ID
            Cards.
          </p>
          <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#B8300E]">
            Open ID Cards <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </div>
        </Link>

        <Link
          to="/reception/queue"
          className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-[#F04E23]/50 hover:shadow-sm"
        >
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFEAE3] text-[#F04E23]">
            <ListOrdered className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-bold text-[#141926]">Live Queue Controls</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Check-In, Call Next, Skip, Emergency Priority, and Paid/Pending desk payment tracking.
          </p>
          <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#F04E23]">
            Manage Queue <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </div>
        </Link>

        <Link
          to="/queue-display"
          target="_blank"
          className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-[#141926]/50 hover:shadow-sm"
        >
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
            <Tv className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-bold text-[#141926]">Waiting Room TV Board</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Full-screen privacy-safe public display — Live auto-sync display with room numbers &amp;
            wait forecasts.
          </p>
          <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-emerald-800">
            Launch Display <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </div>
        </Link>
      </div>

      {/* Emergency Priority Modal */}
      {showEmergencyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleEmergencySubmit}
            className="w-full max-w-md rounded-3xl border border-rose-200 bg-white p-6 shadow-2xl space-y-3"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2 text-rose-700">
                <AlertTriangle className="h-5 w-5" />
                <h3 className="text-base font-extrabold">Emergency Priority Check-In</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEmergencyModal(false)}
                className="text-slate-600 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Immediately creates an emergency token pinned to the top of the live queue.
            </p>
            <input
              required
              placeholder="Patient Full Name *"
              value={emName}
              onChange={(e) => setEmName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                required
                placeholder="Mobile *"
                value={emPhone}
                onChange={(e) => setEmPhone(e.target.value)}
                className="col-span-2 rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs"
              />
              <input
                required
                type="number"
                placeholder="Age"
                value={emAge}
                onChange={(e) => setEmAge(e.target.value)}
                className="rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={emGender}
                onChange={(e) =>
                  setEmGender(e.target.value as "MALE" | "FEMALE" | "OTHER")
                }
                className="rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs"
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
              <select
                value={emDoctorId}
                onChange={(e) => setEmDoctorId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.room})
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={2}
              placeholder="Emergency symptoms / triage note"
              value={emSymptoms}
              onChange={(e) => setEmSymptoms(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] p-2.5 text-xs"
            />
            <button
              type="submit"
              disabled={emSubmitting}
              className="w-full rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
            >
              {emSubmitting ? "Creating Emergency Token..." : "Insert at Top of Live Queue"}
            </button>
          </form>
        </div>
      )}

      {/* End of Day Shift Handover Summary Modal */}
      {showShiftModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#F04E23]">
                  Shift Handover Report · {getTodayDateString()}
                </div>
                <h3 className="text-lg font-extrabold text-[#141926]">
                  End of Day Summary
                </h3>
              </div>
              <button
                onClick={() => setShowShiftModal(false)}
                className="text-slate-600 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#FBF7F0] p-3">
                <div className="text-slate-600">Total Patients</div>
                <div className="text-2xl font-black text-[#141926]">
                  {appointments.length}
                </div>
              </div>
              <div className="rounded-xl bg-[#FBF7F0] p-3">
                <div className="text-slate-600">Completed Visits</div>
                <div className="text-2xl font-black text-emerald-800">
                  {completedCount}
                </div>
              </div>
              <div className="rounded-xl bg-[#FFF4E6] p-3">
                <div className="text-[#9E2A0E]">Total Collection</div>
                <div className="text-xl font-black text-[#141926]">
                  {formatINR(billing.totalCollected)}
                </div>
              </div>
              <div className="rounded-xl bg-[#FFEAE3] p-3">
                <div className="text-[#B8300E]">Pending Dues</div>
                <div className="text-xl font-black text-[#F04E23]">
                  {formatINR(billing.pendingDues)}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span>UPI Collection</span>
                <strong>{formatINR(billing.upi)}</strong>
              </div>
              <div className="flex justify-between">
                <span>Cash Collection</span>
                <strong>{formatINR(billing.cash)}</strong>
              </div>
              <div className="flex justify-between">
                <span>Card Collection</span>
                <strong>{formatINR(billing.card)}</strong>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-[#141926] hover:bg-slate-50 cursor-pointer"
              >
                Print Report
              </button>
              <button
                type="button"
                onClick={exportShiftCsv}
                className="rounded-xl bg-[#141926] px-4 py-2 text-xs font-bold text-[#FBF7F0] hover:bg-[#0C101A] cursor-pointer"
              >
                Export CSV Tally
              </button>
            </div>
          </div>
        </div>
      )}

      {idCardData && (
        <PatientIdCardModal
          data={idCardData}
          preparedBanner={idCardPrepared}
          onClose={() => setIdCardData(null)}
        />
      )}
    </div>
  );
}
