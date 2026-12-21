import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileDown,
  FileText,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
  Upload,
  UserPlus,
  Users,
  Video,
  X,
} from "lucide-react";
import { DoctorDetailCard, DoctorInfo } from "@/components/DoctorDetailCard";
import { StatusBadge } from "@/components/StatusBadge";
import { TokenSlipButton } from "@/components/TokenSlipButton";
import {
  CLINIC_ADDRESS,
  CLINIC_MAPS_URL,
  CLINIC_RECEPTION_PHONE,
  CLINIC_SUPPORT_PHONE,
  getInitials,
  isVideoCallJoinable,
} from "@/lib/clinic";
import { CLINIC_TIME_SLOTS, getTodayDateString } from "@/lib/queue";
import { formatINR } from "@/lib/gst";

interface PatientProfile {
  id: string;
  uhid: string;
  name: string;
  phone: string;
  age: number;
  gender: string;
  bloodGroup?: string;
  allergies: string[];
  relationship?: string;
  visitCount: number;
  whatsappFollowupReminder?: boolean;
  whatsappMedicineReminder?: boolean;
}

interface AppointmentItem {
  id: string;
  tokenNumber: string;
  date: string;
  timeSlot: string;
  mode: string;
  status: string;
  priority: string;
  paymentStatus: string;
  paymentMode: string;
  paidAmount: number | null;
  prescriptionId: string | null;
  doctor: DoctorInfo | null;
  patient: { id: string; uhid: string; name: string } | null;
}

export default function PatientDashboardPage() {
  const [profiles, setProfiles] = useState<PatientProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>("");
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [waitMinutes, setWaitMinutes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  // Family form
  const [showFamilyForm, setShowFamilyForm] = useState(false);
  const [familyForm, setFamilyForm] = useState({
    name: "",
    age: "",
    gender: "MALE",
    relationship: "Family",
    bloodGroup: "",
    allergies: "",
  });
  const [familySaving, setFamilySaving] = useState(false);

  // Pay modal
  const [payApt, setPayApt] = useState<AppointmentItem | null>(null);
  const [payMode, setPayMode] = useState<"UPI" | "CARD">("UPI");
  const [paying, setPaying] = useState(false);

  // Reschedule modal
  const [rescheduleApt, setRescheduleApt] = useState<AppointmentItem | null>(null);
  const [newDate, setNewDate] = useState(getTodayDateString());
  const [newSlot, setNewSlot] = useState("");
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [rescheduling, setRescheduling] = useState(false);

  // Pre-visit upload
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [sesRes, aptRes] = await Promise.all([
        fetch("/api/auth/session", { cache: "no-store" }),
        fetch("/api/appointments?date=all", { cache: "no-store" }),
      ]);
      if (sesRes.ok) {
        const sData = await sesRes.json();
        const pList: PatientProfile[] = (sData.profiles || []).map(
          (p: Record<string, unknown>) => ({
            ...p,
            id: String(p._id || p.id),
          })
        );
        setProfiles(pList);
        setSelectedProfileId((prev) => {
          if (prev && pList.some((p) => p.id === prev)) return prev;
          const selfProfile = pList.find(
            (p) => (p.relationship || "").toLowerCase() === "self"
          );
          return selfProfile?.id || pList[0]?.id || "";
        });
      }
      if (aptRes.ok) {
        const aData = await aptRes.json();
        setAppointments(aData.appointments || []);
        setWaitMinutes(aData.queueStats?.forecast?.estimatedMinutes ?? 0);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!rescheduleApt?.doctor?.id || !newDate) return;
    fetch(
      `/api/appointments?slotsOnly=true&doctorId=${encodeURIComponent(
        rescheduleApt.doctor.id
      )}&date=${encodeURIComponent(newDate)}`
    )
      .then((r) => r.json())
      .then((d) => setBookedSlots(d.bookedSlots || []));
  }, [rescheduleApt, newDate]);

  const activeProfile =
    profiles.find((p) => p.id === selectedProfileId) || profiles[0] || null;

  const profileAppointments = appointments.filter(
    (a) => !activeProfile || a.patient?.id === activeProfile.id
  );

  const activeAppointment =
    profileAppointments.find(
      (a) =>
        a.status === "IN_CONSULTATION" ||
        a.status === "CHECKED_IN" ||
        a.status === "BOOKED"
    ) ||
    appointments.find(
      (a) =>
        a.status === "IN_CONSULTATION" ||
        a.status === "CHECKED_IN" ||
        a.status === "BOOKED"
    );

  async function handleAddFamily(e: React.FormEvent) {
    e.preventDefault();
    const primaryPhone = profiles[0]?.phone || "7904081930";
    setFamilySaving(true);
    try {
      const res = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...familyForm, phone: primaryPhone }),
      });
      if (res.ok) {
        setShowFamilyForm(false);
        setFamilyForm({
          name: "",
          age: "",
          gender: "MALE",
          relationship: "Family",
          bloodGroup: "",
          allergies: "",
        });
        notify("Family member profile added.");
        await loadData();
      }
    } finally {
      setFamilySaving(false);
    }
  }

  async function handlePayNow() {
    if (!payApt) return;
    setPaying(true);
    try {
      const fee = payApt.doctor?.consultationFee ?? 400;
      const res = await fetch(`/api/appointments/${payApt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentStatus: "PAID",
          paymentMode: payMode,
          paidAmount: fee,
        }),
      });
      if (res.ok) {
        notify(`Payment of ${formatINR(fee)} completed via ${payMode}!`);
        setPayApt(null);
        await loadData();
      }
    } finally {
      setPaying(false);
    }
  }

  async function handleReschedule(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduleApt || !newSlot) return;
    setRescheduling(true);
    try {
      const res = await fetch(`/api/appointments/${rescheduleApt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: newDate, timeSlot: newSlot }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Could not reschedule slot.");
        return;
      }
      notify(`Appointment rescheduled to ${newDate} at ${newSlot}.`);
      setRescheduleApt(null);
      await loadData();
    } finally {
      setRescheduling(false);
    }
  }

  async function handleCancel(apt: AppointmentItem) {
    const res = await fetch(`/api/appointments/${apt.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CANCELLED" }),
    });
    if (res.ok) {
      notify(`Appointment ${apt.tokenNumber} cancelled.`);
      await loadData();
    }
  }

  async function toggleReminder(
    field: "whatsappFollowupReminder" | "whatsappMedicineReminder",
    nextVal: boolean
  ) {
    if (!activeProfile) return;
    const res = await fetch(`/api/patients/${activeProfile.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: nextVal }),
    });
    if (res.ok) {
      setProfiles((prev) =>
        prev.map((p) => (p.id === activeProfile.id ? { ...p, [field]: nextVal } : p))
      );
      notify("WhatsApp/SMS reminder preference saved.");
    }
  }

  async function handlePreVisitUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile || !uploadTitle.trim() || !activeProfile) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", uploadFile);
      fd.append("folder", "auracare/lab-reports");
      const upRes = await fetch("/api/upload", { method: "POST", body: fd });
      const upData = await upRes.json();
      if (!upRes.ok) {
        notify(upData.error || "Upload failed. Please check file type and size.");
        return;
      }
      const saveRes = await fetch("/api/patients/lab-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: activeProfile.id,
          title: uploadTitle.trim(),
          fileUrl: upData.secure_url,
          publicId: upData.public_id,
          mimeType: upData.mimeType,
        }),
      });
      if (saveRes.ok) {
        notify("Pre-visit report attached successfully.");
        setUploadTitle("");
        setUploadFile(null);
      }
    } finally {
      setUploading(false);
    }
  }

  const isActiveInConsult = activeAppointment?.status === "IN_CONSULTATION";
  const videoStatus =
    activeAppointment?.mode === "TELEMEDICINE"
      ? isVideoCallJoinable(activeAppointment.date, activeAppointment.timeSlot)
      : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-2xl bg-[#141926] px-4 py-3 text-xs font-semibold text-[#FBF7F0] shadow-lg ring-1 ring-[#FF7A45]/40">
          {toast}
        </div>
      )}

      {/* Top Banner with Family Profile Switcher */}
      <div className="rounded-3xl bg-gradient-to-r from-[#141926] via-[#1C2438] to-[#2A1D21] p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F04E23] text-lg font-black text-white ring-2 ring-[#FF7A45]/50">
              {getInitials(activeProfile?.name || "Patient")}
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-[#FFEAE3]">
                <Sparkles className="h-3 w-3 text-[#FF7A45]" />
                Patient Care Hub
              </div>
              <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
                {activeProfile?.name
                  ? `Welcome back, ${activeProfile.name}`
                  : "Welcome to AuraCare AI"}
              </h1>
              <p className="mt-0.5 text-xs text-[#FBF7F0]/90">
                {activeProfile?.uhid
                  ? `UHID: ${activeProfile.uhid} · ${activeProfile.relationship || "Self"} · ${profiles.length} family profile(s)`
                  : "Manage your bookings, live token queue, AI triage, and PDF prescriptions."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {profiles.length > 1 && (
              <div className="flex items-center gap-2 rounded-xl border border-[#FF7A45]/40 bg-black/25 px-3 py-2">
                <Users className="h-3.5 w-3.5 text-[#FF7A45]" />
                <select
                  aria-label="Switch family profile"
                  value={selectedProfileId}
                  onChange={(e) => setSelectedProfileId(e.target.value)}
                  className="bg-transparent text-xs font-bold text-[#FBF7F0] outline-none cursor-pointer"
                >
                  {profiles.map((p) => (
                    <option
                      key={p.id}
                      value={p.id}
                      className="bg-[#141926] text-white"
                    >
                      {p.name} ({p.relationship || "Self"})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <Link
              to="/patient/ai-triage"
              className="inline-flex items-center gap-2 rounded-xl bg-[#F04E23] px-4 py-2.5 text-xs font-bold text-white shadow-md transition hover:bg-[#D63B13]"
            >
              <Sparkles className="h-4 w-4" />
              AI Symptom Triage
            </Link>
            <Link
              to="/patient/book"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#141926] transition hover:bg-[#FFF4E6]"
            >
              <CalendarPlus className="h-4 w-4" />
              Book New Slot
            </Link>
          </div>
        </div>
      </div>

      {/* Active Token + Doctor Card (NO duplicate In Consultation badge; wait hidden when IN_CONSULTATION) */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading your clinical dashboard...
        </div>
      ) : activeAppointment ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#F04E23]">
                Active Appointment &amp; Doctor Check-In Card
              </div>
              <div className="mt-1.5 flex items-center gap-3">
                <span className="rounded-xl bg-[#141926] px-3.5 py-1.5 text-xl font-black text-[#FBF7F0]">
                  {activeAppointment.tokenNumber}
                </span>
                <div>
                  <div className="text-sm font-bold text-[#141926]">
                    {activeAppointment.date} at {activeAppointment.timeSlot}
                  </div>
                  <div className="text-xs text-slate-500">
                    Patient: {activeAppointment.patient?.name} (
                    {activeAppointment.patient?.uhid})
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={activeAppointment.mode} />
              <StatusBadge status={activeAppointment.status} />
              {/* Show wait time ONLY when in queue (hidden during In Consultation) */}
              {!isActiveInConsult && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFEAE3] px-3 py-1 text-xs font-bold text-[#F04E23]">
                  <Clock className="h-3.5 w-3.5" />
                  Est. wait ~{waitMinutes}m
                </span>
              )}
            </div>
          </div>

          {/* Doctor card hides duplicate availability/consultation badge */}
          {activeAppointment.doctor && (
            <DoctorDetailCard doctor={activeAppointment.doctor} hideStatusBadge />
          )}

          {/* Fee Payment + Reschedule/Cancel + Telemedicine Video */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-[#FBF7F0] p-4">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-semibold text-slate-600">
                Consultation Fee:{" "}
                <strong className="text-[#141926]">
                  {formatINR(activeAppointment.doctor?.consultationFee ?? 400)}
                </strong>
              </span>
              {activeAppointment.paymentStatus === "PAID" ? (
                <>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#FF7A45]/60 bg-[#FFF4E6] px-2.5 py-0.5 text-[11px] font-bold text-[#B84312]">
                    <CheckCircle2 className="h-3 w-3" />
                    Paid {activeAppointment.paymentMode !== "NONE" ? `(${activeAppointment.paymentMode})` : ""}
                  </span>
                  {activeAppointment.prescriptionId ? (
                    <a
                      href={`/api/prescriptions/${activeAppointment.prescriptionId}/pdf`}
                      className="inline-flex items-center gap-1 font-bold text-[#141926] hover:underline"
                    >
                      <FileDown className="h-3.5 w-3.5" /> Download Receipt
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1 font-bold text-[#141926] hover:underline cursor-pointer"
                    >
                      <FileDown className="h-3.5 w-3.5" /> Print Receipt
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setPayApt(activeAppointment)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF7A45] px-3 py-1.5 text-xs font-extrabold text-[#0C101A] hover:bg-[#F04E23] cursor-pointer"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  Pay Now (UPI / Card)
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <TokenSlipButton
                slip={{
                  tokenNumber: activeAppointment.tokenNumber,
                  patientName: activeAppointment.patient?.name || "Patient",
                  uhid: activeAppointment.patient?.uhid,
                  doctorName: activeAppointment.doctor?.name,
                  specialty: activeAppointment.doctor?.specialty,
                  room: activeAppointment.doctor?.room,
                  date: activeAppointment.date,
                  timeSlot: activeAppointment.timeSlot,
                  mode: activeAppointment.mode,
                  paymentStatus: activeAppointment.paymentStatus,
                }}
              />
              {activeAppointment.mode === "TELEMEDICINE" && videoStatus && (
                videoStatus.joinable ? (
                  <a
                    href={`https://meet.jit.si/auracare-${activeAppointment.tokenNumber.toLowerCase()}-${activeAppointment.id.slice(0, 6)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    <Video className="h-3.5 w-3.5" />
                    Join Video Call
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[11px] font-semibold text-indigo-700">
                    <Video className="h-3.5 w-3.5" />
                    Video opens 10m before slot
                  </span>
                )
              )}

              {!isActiveInConsult && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setRescheduleApt(activeAppointment);
                      setNewDate(activeAppointment.date);
                      setNewSlot(activeAppointment.timeSlot);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#141926] hover:border-[#F04E23] cursor-pointer"
                  >
                    <CalendarClock className="h-3.5 w-3.5" />
                    Reschedule
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCancel(activeAppointment)}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                </>
              )}

              <Link
                to="/patient/queue"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#141926] hover:underline"
              >
                Live Queue <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Pre-visit Report Upload */}
          <form
            onSubmit={handlePreVisitUpload}
            className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-[#F5D5C8] bg-[#FFEAE3]/40 p-3 text-xs"
          >
            <Upload className="h-4 w-4 text-[#F04E23] shrink-0" />
            <span className="font-bold text-[#2A1D21]">Pre-visit Report:</span>
            <input
              required
              placeholder="Title (e.g. Old Prescription / Lab)"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              className="flex-1 min-w-[160px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              required
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
              className="max-w-[190px] text-[11px]"
            />
            <button
              type="submit"
              disabled={uploading}
              className="rounded-lg bg-[#F04E23] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#D63B13] cursor-pointer"
            >
              {uploading ? "Uploading..." : "Attach"}
            </button>
          </form>
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <CalendarPlus className="mx-auto h-8 w-8 text-[#141926]" />
          <h2 className="mt-3 text-base font-bold text-[#141926]">No active appointments</h2>
          <p className="mt-1 text-sm text-slate-500">
            Start with AI Symptom Triage or book a conflict-free doctor slot online.
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <Link
              to="/patient/book"
              className="rounded-xl bg-[#141926] px-4 py-2 text-xs font-bold text-[#FBF7F0]"
            >
              Book Slot
            </Link>
          </div>
        </div>
      )}

      {/* Reminders + Clinic Directions & Help */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#141926]">
            <MessageCircle className="h-4 w-4 text-emerald-600" />
            WhatsApp / SMS Reminders ({activeProfile?.phone || "7904081930"})
          </div>
          <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#FBF7F0] px-3.5 py-2.5 text-xs cursor-pointer">
            <span>
              <strong className="block text-[#141926]">Follow-up Date Alerts</strong>
              <span className="text-slate-500">Receive reminder 1 day before follow-up</span>
            </span>
            <input
              type="checkbox"
              checked={activeProfile?.whatsappFollowupReminder ?? true}
              onChange={(e) => toggleReminder("whatsappFollowupReminder", e.target.checked)}
              className="h-4 w-4 accent-[#F04E23]"
            />
          </label>
          <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#FBF7F0] px-3.5 py-2.5 text-xs cursor-pointer">
            <span>
              <strong className="block text-[#141926]">Daily Medicine Schedule</strong>
              <span className="text-slate-500">Morning &amp; night dosage reminders</span>
            </span>
            <input
              type="checkbox"
              checked={activeProfile?.whatsappMedicineReminder ?? true}
              onChange={(e) => toggleReminder("whatsappMedicineReminder", e.target.checked)}
              className="h-4 w-4 accent-[#F04E23]"
            />
          </label>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#141926]">
            <MapPin className="h-4 w-4 text-[#FF7A45]" />
            Clinic Directions &amp; Help
          </div>
          <p className="text-xs text-slate-600">{CLINIC_ADDRESS}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={CLINIC_MAPS_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#141926] px-4 py-2 text-xs font-bold text-[#FBF7F0] hover:bg-[#0C101A]"
            >
              <MapPin className="h-3.5 w-3.5 text-[#FF7A45]" />
              Google Maps Directions
              <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href={`tel:${CLINIC_RECEPTION_PHONE}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F6C8A8] bg-[#FFF4E6] px-4 py-2 text-xs font-bold text-[#B84312]"
            >
              <Phone className="h-3.5 w-3.5" />
              Reception: {CLINIC_RECEPTION_PHONE}
            </a>
            <a
              href={`tel:${CLINIC_SUPPORT_PHONE}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs font-semibold text-slate-700"
            >
              Support: {CLINIC_SUPPORT_PHONE}
            </a>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          to="/patient/health-profile"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-[#F04E23]/40 hover:shadow-xs"
        >
          <FileText className="h-5 w-5 text-[#F04E23]" />
          <h3 className="mt-3 text-sm font-bold text-[#141926]">My Health Profile</h3>
          <p className="mt-1 text-xs text-slate-500">
            Allergies, blood group, chronic conditions, vitals &amp; visit history.
          </p>
        </Link>
        <Link
          to="/patient/prescriptions"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-[#141926]/40 hover:shadow-xs"
        >
          <FileDown className="h-5 w-5 text-[#141926]" />
          <h3 className="mt-3 text-sm font-bold text-[#141926]">PDF Prescriptions &amp; Bills</h3>
          <p className="mt-1 text-xs text-slate-500">
            Download structured Rx PDFs &amp; upload lab reports.
          </p>
        </Link>
        <Link
          to="/patient/queue"
          className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-[#FF7A45]/60 hover:shadow-xs"
        >
          <Clock className="h-5 w-5 text-[#FF7A45]" />
          <h3 className="mt-3 text-sm font-bold text-[#141926]">Live Token Queue</h3>
          <p className="mt-1 text-xs text-slate-500">
            Real-time token status &amp; wait-time predictor.
          </p>
        </Link>
      </div>

      {/* Linked Family Profiles */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#141926]" />
            <h2 className="text-base font-bold text-[#141926]">My &amp; Family Profiles</h2>
          </div>
          <button
            onClick={() => setShowFamilyForm((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFF4E6] px-3 py-1.5 text-xs font-bold text-[#141926] hover:bg-[#FBE2CE] cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" />
            + Add Family Member
          </button>
        </div>

        {showFamilyForm && (
          <form
            onSubmit={handleAddFamily}
            className="mb-5 grid gap-3 rounded-2xl border border-[#F6C8A8] bg-[#FFF4E6]/50 p-4 sm:grid-cols-3"
          >
            <input
              required
              placeholder="Full Name"
              value={familyForm.name}
              onChange={(e) => setFamilyForm({ ...familyForm, name: e.target.value })}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
            />
            <input
              required
              type="number"
              placeholder="Age"
              min={0}
              max={130}
              value={familyForm.age}
              onChange={(e) => setFamilyForm({ ...familyForm, age: e.target.value })}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
            />
            <select
              value={familyForm.gender}
              onChange={(e) => setFamilyForm({ ...familyForm, gender: e.target.value })}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
            >
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
            <input
              placeholder="Relationship (e.g. Spouse, Child)"
              value={familyForm.relationship}
              onChange={(e) => setFamilyForm({ ...familyForm, relationship: e.target.value })}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
            />
            <input
              placeholder="Blood Group (e.g. B+)"
              value={familyForm.bloodGroup}
              onChange={(e) => setFamilyForm({ ...familyForm, bloodGroup: e.target.value })}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
            />
            <input
              placeholder="Allergies (comma-separated)"
              value={familyForm.allergies}
              onChange={(e) => setFamilyForm({ ...familyForm, allergies: e.target.value })}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
            />
            <div className="sm:col-span-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowFamilyForm(false)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={familySaving}
                className="rounded-lg bg-[#141926] px-4 py-1.5 text-xs font-bold text-[#FBF7F0] cursor-pointer"
              >
                {familySaving ? "Saving..." : "Save Profile"}
              </button>
            </div>
          </form>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {profiles.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProfileId(p.id)}
              className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
                activeProfile?.id === p.id
                  ? "border-[#F04E23] bg-[#FFEAE3]/50 ring-2 ring-[#F04E23]/15"
                  : "border-slate-200 bg-[#FBF7F0] hover:border-slate-300"
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#141926] text-[11px] font-bold text-[#FBF7F0]">
                    {getInitials(p.name)}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#141926]">{p.name}</div>
                    <div className="text-xs font-mono font-semibold text-[#F04E23]">{p.uhid}</div>
                  </div>
                </div>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-600 border border-slate-200">
                  {p.relationship || "Self"}
                </span>
              </div>
              <div className="mt-2 text-xs text-slate-600">
                {p.age} yrs · {p.gender} {p.bloodGroup ? `· ${p.bloodGroup}` : ""} · Visits:{" "}
                {p.visitCount}
              </div>
              {p.allergies && p.allergies.length > 0 && (
                <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 border border-rose-200">
                  <AlertTriangle className="h-3 w-3" />
                  Allergies: {p.allergies.join(", ")}
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Pay Now Modal */}
      {payApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-[#F6C8A8] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#141926]">Pay Consultation Fee</h3>
              <button onClick={() => setPayApt(null)} className="text-slate-400 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="rounded-2xl bg-[#141926] p-4 text-white text-center">
              <div className="text-[11px] text-[#FF7A45] font-semibold">0% GST Exempt</div>
              <div className="text-3xl font-black text-[#FBF7F0]">
                {formatINR(payApt.doctor?.consultationFee ?? 400)}
              </div>
              <div className="text-xs text-[#FFEAE3] mt-1">{payApt.doctor?.name}</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(["UPI", "CARD"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayMode(m)}
                  className={`rounded-xl border py-2.5 text-xs font-bold cursor-pointer ${
                    payMode === m
                      ? "border-[#F04E23] bg-[#FFEAE3] text-[#2A1D21]"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  {m === "UPI" ? "UPI / GPay / PhonePe" : "Debit / Credit Card"}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={paying}
              onClick={handlePayNow}
              className="w-full rounded-xl bg-[#FF7A45] py-3 text-sm font-extrabold text-[#0C101A] hover:bg-[#F04E23] cursor-pointer"
            >
              {paying ? "Confirming Payment..." : `Confirm ${payMode} Payment`}
            </button>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleReschedule}
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#141926]">
                Reschedule {rescheduleApt.tokenNumber}
              </h3>
              <button
                type="button"
                onClick={() => setRescheduleApt(null)}
                className="text-slate-400 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">New Date</label>
              <input
                type="date"
                min={getTodayDateString()}
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Open Time Slot</label>
              <div className="grid grid-cols-3 gap-1.5 max-h-48 overflow-y-auto">
                {CLINIC_TIME_SLOTS.map((slot) => {
                  const locked =
                    bookedSlots.includes(slot) && slot !== rescheduleApt.timeSlot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={locked}
                      onClick={() => setNewSlot(slot)}
                      className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                        locked
                          ? "bg-slate-100 text-slate-400 line-through"
                          : newSlot === slot
                          ? "border-[#F04E23] bg-[#F04E23] text-white cursor-pointer"
                          : "border-slate-200 bg-[#FBF7F0] text-slate-700 cursor-pointer"
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              type="submit"
              disabled={rescheduling || !newSlot}
              className="w-full rounded-xl bg-[#141926] py-2.5 text-xs font-bold text-[#FBF7F0] cursor-pointer"
            >
              {rescheduling ? "Updating Slot..." : "Confirm Reschedule"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
