import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  IdCard,
  MessageCircle,
  Search,
  UserPlus,
  Users,
  Ticket,
} from "lucide-react";
import { ALLOWED_DEMO_PHONES, buildWhatsAppLink, CLINIC_NAME } from "@/lib/clinic";
import { DoctorDetailCard, DoctorInfo } from "@/components/DoctorDetailCard";
import { PatientIdCardData, PatientIdCardModal } from "@/components/PatientIdCardModal";
import { CLINIC_TIME_SLOTS, getTodayDateString } from "@/lib/queue";
import { StatusBadge } from "@/components/StatusBadge";

const DISEASE_TYPES = [
  "General Fever",
  "Cardiac",
  "Diabetes",
  "Respiratory",
  "Ortho",
  "Skin",
  "Pediatric",
  "Neurology",
  "General Checkup",
] as const;

interface LookedUpPatient {
  id: string;
  uhid: string;
  phone: string;
  name: string;
  relationship: string;
  age: number;
  gender: string;
  bloodGroup: string;
  allergies: string[];
  visitCount: number;
  lastVisitDate: string | null;
  lastDoctorName: string;
}

export default function SmartPatientEntryPage() {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [lookupDone, setLookupDone] = useState(false);
  const [modeTab, setModeTab] = useState<"RETURNING" | "NEW">("RETURNING");
  const [matches, setMatches] = useState<LookedUpPatient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<LookedUpPatient | null>(null);
  const [doctors, setDoctors] = useState<DoctorInfo[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState("");
  const [timeSlot, setTimeSlot] = useState("10:45 AM");
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [consultMode, setConsultMode] = useState<"IN_CLINIC" | "TELEMEDICINE">("IN_CLINIC");
  const [priority, setPriority] = useState<"NORMAL" | "EMERGENCY">("NORMAL");
  const [paymentStatus, setPaymentStatus] = useState<"PAID" | "PENDING">("PENDING");
  const [paymentMode, setPaymentMode] = useState<"UPI" | "CASH" | "CARD">("UPI");
  const [sendWhatsAppAlert, setSendWhatsAppAlert] = useState(true);
  const [symptoms, setSymptoms] = useState("");
  const [diseaseType, setDiseaseType] = useState("");
  const [bloodPressure, setBloodPressure] = useState("");
  const [bloodSugar, setBloodSugar] = useState("");
  const [temperature, setTemperature] = useState("");
  const [pulse, setPulse] = useState("");
  const [weight, setWeight] = useState("");
  const [idCardData, setIdCardData] = useState<PatientIdCardData | null>(null);
  const [showAddFamily, setShowAddFamily] = useState(false);

  const [newForm, setNewForm] = useState({
    name: "",
    phone: "",
    age: "",
    gender: "MALE",
    bloodGroup: "",
    allergies: "",
    relationship: "Self",
  });

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
    token?: string;
    uhid?: string;
    waUrl?: string;
    patientId?: string;
    appointmentId?: string;
  } | null>(null);

  const today = getTodayDateString();

  useEffect(() => {
    fetch("/api/doctors")
      .then((r) => r.json())
      .then((d) => {
        const list: DoctorInfo[] = d.doctors || [];
        setDoctors(list);
        if (list[0]) setSelectedDoctorId(list[0].id);
      });
  }, []);

  useEffect(() => {
    if (!selectedDoctorId) return;
    fetch(
      `/api/appointments?slotsOnly=true&doctorId=${encodeURIComponent(
        selectedDoctorId
      )}&date=${today}`
    )
      .then((r) => r.json())
      .then((d) => {
        const locked: string[] = d.bookedSlots || [];
        setBookedSlots(locked);
        const firstOpen = CLINIC_TIME_SLOTS.find((s) => !locked.includes(s));
        if (firstOpen && locked.includes(timeSlot)) setTimeSlot(firstOpen);
      });
  }, [selectedDoctorId, today, timeSlot]);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setFeedback(null);
    setShowAddFamily(false);
    try {
      const res = await fetch(`/api/patients/lookup?q=${encodeURIComponent(query.trim())}`);
      const data = await res.json();
      setLookupDone(true);
      if (data.found && data.patients?.length > 0) {
        setMatches(data.patients);
        setSelectedPatient(data.patients[0]);
        setModeTab("RETURNING");
      } else {
        setMatches([]);
        setSelectedPatient(null);
        setModeTab("NEW");
        setNewForm((f) => ({
          ...f,
          phone: /^ac-/i.test(query) ? "" : query.trim(),
        }));
      }
    } finally {
      setSearching(false);
    }
  }

  async function openIdCard(patientId: string, appointmentId?: string) {
    try {
      const qs = appointmentId ? `?appointmentId=${encodeURIComponent(appointmentId)}` : "";
      const res = await fetch(`/api/patients/${encodeURIComponent(patientId)}/id-card${qs}`);
      const json = await res.json();
      if (!res.ok || !json.idCard) {
        setFeedback((prev) =>
          prev
            ? { ...prev, text: `${prev.text} (Could not open ID card preview: ${json.error || "try Print ID Card button"})` }
            : { type: "err", text: json.error || "Could not prepare Patient ID Card." }
        );
        return;
      }
      setIdCardData(json.idCard);
    } catch {
      setFeedback((prev) =>
        prev
          ? { ...prev, text: `${prev.text} (Network error loading ID card preview.)` }
          : { type: "err", text: "Network error loading Patient ID Card." }
      );
    }
  }

  async function issueTokenForPatient(patientId: string, uhid: string) {
    if (!selectedDoctorId || !timeSlot) {
      setFeedback({ type: "err", text: "Select a doctor and available time slot." });
      return;
    }
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId,
        doctorId: selectedDoctorId,
        date: today,
        timeSlot,
        mode: consultMode,
        priority,
        paymentStatus,
        paymentMode: paymentStatus === "PAID" ? paymentMode : "NONE",
        visitSource: "WALK_IN",
        smsAlertSent: sendWhatsAppAlert,
        status: "CHECKED_IN",
        symptoms,
        diseaseType,
        bloodPressure,
        bloodSugar,
        temperature,
        pulse,
        weight,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "err", text: data.error || "Could not issue token." });
      return;
    }
    const assignedDoc = doctors.find((d) => d.id === selectedDoctorId);
    const patPhone = selectedPatient?.phone || newForm.phone || "6382724913";
    const waUrl = sendWhatsAppAlert
      ? buildWhatsAppLink(
          patPhone,
          `${CLINIC_NAME}: Hello ${data.appointment.patient.name}, your Token is ${data.appointment.tokenNumber} (${assignedDoc?.name || "Doctor"}, Room ${assignedDoc?.room || "Suite"}). Est. wait ~10 mins.`
        )
      : undefined;
    const createdAptId = data.appointment?.id ? String(data.appointment.id) : undefined;
    setFeedback({
      type: "ok",
      text: `Checked in & live token issued for ${data.appointment.patient.name}!`,
      token: data.appointment.tokenNumber,
      uhid,
      waUrl,
      patientId,
      appointmentId: createdAptId,
    });
    setBookedSlots((prev) => [...prev, timeSlot]);
    await openIdCard(patientId, createdAptId);
    setSymptoms("");
    setDiseaseType("");
    setBloodPressure("");
    setBloodSugar("");
    setTemperature("");
    setPulse("");
    setWeight("");
  }

  async function handleAssignReturning() {
    if (!selectedPatient) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await issueTokenForPatient(selectedPatient.id, selectedPatient.uhid);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateAndIssue(e: React.FormEvent, isFamily = false) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const phoneToUse = isFamily
        ? selectedPatient?.phone || matches[0]?.phone || newForm.phone
        : newForm.phone;

      const patRes = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newForm,
          phone: phoneToUse,
          relationship: isFamily ? newForm.relationship || "Family" : "Self",
          symptoms,
          diseaseType,
          bloodPressure,
          bloodSugar,
          temperature,
          pulse,
          weight,
        }),
      });
      const patData = await patRes.json();
      if (!patRes.ok) {
        setFeedback({ type: "err", text: patData.error || "Failed to register patient." });
        return;
      }

      const created: LookedUpPatient = {
        ...patData.patient,
        lastVisitDate: null,
        lastDoctorName: "",
      };

      if (isFamily) {
        setMatches((prev) => [...prev, created]);
        setSelectedPatient(created);
        setShowAddFamily(false);
        setModeTab("RETURNING");
      }

      await issueTokenForPatient(created.id, created.uhid);
      setNewForm({
        name: "",
        phone: "",
        age: "",
        gender: "MALE",
        bloodGroup: "",
        allergies: "",
        relationship: "Self",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Smart Patient Entry</h1>
          <p className="mt-1 text-sm text-slate-600">
            Instant Mobile / UHID lookup to separate Returning Patients (with family profiles) vs.
            New-to-Hospital visitors.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            onClick={() => setModeTab("RETURNING")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              modeTab === "RETURNING"
                ? "bg-[#141926] text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Returning Patient
          </button>
          <button
            onClick={() => {
              setModeTab("NEW");
              setShowAddFamily(false);
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              modeTab === "NEW"
                ? "bg-[#C4320F] text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            New Patient
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            {feedback.type === "ok" ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-rose-600" />
            )}
            <span>{feedback.text}</span>
          </div>
          {feedback.token && (
            <div className="flex items-center gap-2">
              {feedback.uhid && (
                <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-xs font-bold text-[#141926] border border-emerald-200">
                  UHID: {feedback.uhid}
                </span>
              )}
              <span className="rounded-lg bg-[#141926] px-3 py-1 text-sm font-black text-white">
                {feedback.token}
              </span>
              {feedback.patientId && (
                <button
                  type="button"
                  onClick={() => openIdCard(feedback.patientId!, feedback.appointmentId)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#C4320F] px-3 py-1 text-xs font-bold text-white hover:bg-[#A3280B] cursor-pointer"
                >
                  <IdCard className="h-3.5 w-3.5" />
                  Print ID Card
                </button>
              )}
              {feedback.waUrl && (
                <a
                  href={feedback.waUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Send WhatsApp Alert
                </a>
              )}
            </div>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Lookup & Patient Profile */}
        <div className="space-y-5 lg:col-span-7">
          {/* Phone / UHID Search */}
          <form
            onSubmit={handleLookup}
            className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#141926]">
              Mobile Number or UHID Lookup
            </label>
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g. 7904081930 or AC-2026-101"
                  className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-[#141926] focus:bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="rounded-xl bg-[#141926] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0C101A] disabled:opacity-60 cursor-pointer"
              >
                {searching ? "Searching..." : "Lookup Patient"}
              </button>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-semibold text-slate-600">Demo phones:</span>
              {ALLOWED_DEMO_PHONES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setQuery(p)}
                  className="rounded-full border border-[#E8DFCF] bg-[#FBF7F0] px-2.5 py-0.5 font-mono font-semibold text-[#141926] hover:border-[#F04E23] hover:text-[#B8300E] cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
          </form>

          {/* Returning Patient Verified Card + Family Picker */}
          {modeTab === "RETURNING" && matches.length > 0 && selectedPatient && (
            <div className="rounded-3xl border border-emerald-200 bg-white p-5 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 border border-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Returning Patient Verified ({matches.length} profile
                  {matches.length > 1 ? "s" : ""} on number)
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddFamily((s) => !s)}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#FFF4E6] px-3 py-1.5 text-xs font-bold text-[#141926] hover:bg-[#FBE2CE] cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  + Add Family Member
                </button>
              </div>

              {/* Family Profile Picker */}
              {matches.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {matches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedPatient(m)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        selectedPatient.id === m.id
                          ? "border-[#141926] bg-[#141926] text-white"
                          : "border-slate-200 bg-[#FBF7F0] text-slate-700 hover:border-[#141926]/40"
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      {m.name} ({m.relationship})
                    </button>
                  ))}
                </div>
              )}

              {/* Verified Patient Summary */}
              <div className="rounded-2xl border border-slate-200 bg-[#FBF7F0] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      {selectedPatient.name}
                    </h3>
                    <div className="text-xs font-mono font-bold text-[#141926]">
                      UHID: {selectedPatient.uhid} ·{" "}
                      <a href={`tel:${selectedPatient.phone}`} className="hover:text-[#B8300E] hover:underline">
                        {selectedPatient.phone}
                      </a>
                    </div>
                  </div>
                  <StatusBadge status="RETURNING" />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-700 sm:grid-cols-4">
                  <div className="rounded-lg bg-white p-2 border border-slate-100">
                    <span className="text-[10px] text-slate-600 block">Age / Gender</span>
                    <strong>
                      {selectedPatient.age} yrs · {selectedPatient.gender}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-white p-2 border border-slate-100">
                    <span className="text-[10px] text-slate-600 block">Blood Group</span>
                    <strong>{selectedPatient.bloodGroup || "—"}</strong>
                  </div>
                  <div className="rounded-lg bg-white p-2 border border-slate-100">
                    <span className="text-[10px] text-slate-600 block">Last Visit</span>
                    <strong>
                      {selectedPatient.lastVisitDate
                        ? new Date(selectedPatient.lastVisitDate).toLocaleDateString()
                        : "First visit"}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-white p-2 border border-slate-100">
                    <span className="text-[10px] text-slate-600 block">Last Doctor</span>
                    <strong>{selectedPatient.lastDoctorName || "—"}</strong>
                  </div>
                </div>

                {selectedPatient.allergies.length > 0 && (
                  <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Allergy Alert: {selectedPatient.allergies.join(", ")}
                  </div>
                )}
              </div>

              {showAddFamily && (
                <form
                  onSubmit={(e) => handleCreateAndIssue(e, true)}
                  className="grid gap-3 rounded-2xl border border-[#F6C8A8] bg-[#FFF4E6]/50 p-4 sm:grid-cols-2"
                >
                  <div className="sm:col-span-2 text-xs font-bold text-[#141926]">
                    Add Family Member under {selectedPatient.phone} &amp; Issue Token
                  </div>
                  <input
                    required
                    placeholder="Member Full Name"
                    value={newForm.name}
                    onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Relationship (Spouse, Son, Mother...)"
                    value={newForm.relationship}
                    onChange={(e) => setNewForm({ ...newForm, relationship: e.target.value })}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Age"
                    value={newForm.age}
                    onChange={(e) => setNewForm({ ...newForm, age: e.target.value })}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                  <select
                    value={newForm.gender}
                    onChange={(e) => setNewForm({ ...newForm, gender: e.target.value })}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                  <input
                    placeholder="Blood Group"
                    value={newForm.bloodGroup}
                    onChange={(e) => setNewForm({ ...newForm, bloodGroup: e.target.value })}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Allergies (comma-separated)"
                    value={newForm.allergies}
                    onChange={(e) => setNewForm({ ...newForm, allergies: e.target.value })}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                  <div className="sm:col-span-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-xl bg-[#141926] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      Save Member &amp; Issue Token
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* New to Hospital Registration Form */}
          {(modeTab === "NEW" || (lookupDone && matches.length === 0)) && (
            <form
              onSubmit={(e) => handleCreateAndIssue(e, false)}
              className="rounded-3xl border border-[#F5D5C8] bg-white p-6 space-y-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    New-to-Hospital Fast Registration
                  </h2>
                  <p className="text-xs text-slate-600">
                    Auto-generates a unique UHID (e.g. AC-2026-105), saves profile, and issues a
                    live token in one step.
                  </p>
                </div>
                <StatusBadge status="NEW" />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  placeholder="Full Name *"
                  value={newForm.name}
                  onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-[#FBF7F0] px-3.5 py-2.5 text-sm"
                />
                <input
                  required
                  placeholder="Mobile Number *"
                  value={newForm.phone}
                  onChange={(e) => setNewForm({ ...newForm, phone: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-[#FBF7F0] px-3.5 py-2.5 text-sm"
                />
                <div className="sm:col-span-2 flex flex-wrap items-center gap-1.5 text-[11px] -mt-1">
                  <span className="font-semibold text-slate-600">Quick-fill clinic/demo phone:</span>
                  {ALLOWED_DEMO_PHONES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setNewForm((f) => ({ ...f, phone: p }))}
                      className="rounded-full border border-[#E8DFCF] bg-[#FFF4E6] px-2 py-0.5 font-mono font-semibold text-[#141926] hover:border-[#F04E23] cursor-pointer"
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <input
                  required
                  type="number"
                  min={0}
                  max={130}
                  placeholder="Age *"
                  value={newForm.age}
                  onChange={(e) => setNewForm({ ...newForm, age: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-[#FBF7F0] px-3.5 py-2.5 text-sm"
                />
                <select
                  value={newForm.gender}
                  onChange={(e) => setNewForm({ ...newForm, gender: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-[#FBF7F0] px-3.5 py-2.5 text-sm"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
                <input
                  placeholder="Blood Group (e.g. O+)"
                  value={newForm.bloodGroup}
                  onChange={(e) => setNewForm({ ...newForm, bloodGroup: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-[#FBF7F0] px-3.5 py-2.5 text-sm"
                />
                <input
                  placeholder="Known Allergies (comma-separated)"
                  value={newForm.allergies}
                  onChange={(e) => setNewForm({ ...newForm, allergies: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-[#FBF7F0] px-3.5 py-2.5 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C4320F] py-3 text-sm font-bold text-white hover:bg-[#A3280B] disabled:opacity-60 cursor-pointer"
              >
                <Ticket className="h-4 w-4" />
                {submitting ? "Generating UHID & Token..." : "Register Patient & Issue Live Token"}
              </button>
            </form>
          )}
        </div>

        {/* Right: Doctor Time Slot & Check-In Controls */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
            <h2 className="text-sm font-bold text-[#141926]">
              Assign Doctor, Slot &amp; Check-In Token
            </h2>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Doctor</label>
              <select
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2.5 text-sm"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.specialty}) — {d.room}
                  </option>
                ))}
              </select>
            </div>

            {doctors.find((d) => d.id === selectedDoctorId) && (
              <DoctorDetailCard
                doctor={doctors.find((d) => d.id === selectedDoctorId)!}
                compact
              />
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Time Slot
                </label>
                <select
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs"
                >
                  {CLINIC_TIME_SLOTS.map((s) => (
                    <option key={s} value={s} disabled={bookedSlots.includes(s)}>
                      {s} {bookedSlots.includes(s) ? "(Booked)" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Mode</label>
                <select
                  value={consultMode}
                  onChange={(e) =>
                    setConsultMode(e.target.value as "IN_CLINIC" | "TELEMEDICINE")
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs"
                >
                  <option value="IN_CLINIC">In-Clinic</option>
                  <option value="TELEMEDICINE">Telemedicine</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Queue Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as "NORMAL" | "EMERGENCY")}
                  className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs"
                >
                  <option value="NORMAL">Standard</option>
                  <option value="EMERGENCY">Emergency Priority</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Desk Payment Status
                </label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as "PAID" | "PENDING")}
                  className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs"
                >
                  <option value="PENDING">Pending</option>
                  <option value="PAID">Paid</option>
                </select>
              </div>
              {paymentStatus === "PAID" && (
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Payment Mode
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(["UPI", "CASH", "CARD"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMode(m)}
                        className={`rounded-lg border py-1.5 text-xs font-bold cursor-pointer ${
                          paymentMode === m
                            ? "border-[#141926] bg-[#141926] text-[#FBF7F0]"
                            : "border-slate-200 bg-[#FBF7F0] text-slate-600"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <label className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs font-semibold text-emerald-900 cursor-pointer">
              <input
                type="checkbox"
                checked={sendWhatsAppAlert}
                onChange={(e) => setSendWhatsAppAlert(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              <MessageCircle className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>Send WhatsApp / SMS token, room &amp; wait-time alert</span>
            </label>

            <div className="rounded-2xl border border-[#E8DFCF] bg-[#FBF7F0]/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#141926]">
                  ID Card Clinical Details &amp; Vitals
                </span>
                <span className="text-[10px] text-slate-600">Blank = ruled line on print</span>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  Type of Disease / Category
                </label>
                <input
                  list="auracare-disease-types"
                  value={diseaseType}
                  onChange={(e) => setDiseaseType(e.target.value)}
                  placeholder="e.g. General Fever, Cardiac, Diabetes..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#141926]"
                />
                <datalist id="auracare-disease-types">
                  {DISEASE_TYPES.map((dt) => (
                    <option key={dt} value={dt} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Blood Pressure (BP)
                  </label>
                  <input
                    value={bloodPressure}
                    onChange={(e) => setBloodPressure(e.target.value)}
                    placeholder="e.g. 120/80 mmHg"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#141926]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Blood Sugar
                  </label>
                  <input
                    value={bloodSugar}
                    onChange={(e) => setBloodSugar(e.target.value)}
                    placeholder="e.g. 110 mg/dL"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#141926]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-slate-600">
                    Temp (opt.)
                  </label>
                  <input
                    value={temperature}
                    onChange={(e) => setTemperature(e.target.value)}
                    placeholder="98.6°F"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] outline-none focus:border-[#141926]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-slate-600">
                    Pulse (opt.)
                  </label>
                  <input
                    value={pulse}
                    onChange={(e) => setPulse(e.target.value)}
                    placeholder="76 bpm"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] outline-none focus:border-[#141926]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-slate-600">
                    Weight (opt.)
                  </label>
                  <input
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder="68 kg"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] outline-none focus:border-[#141926]"
                  />
                </div>
              </div>

              <textarea
                rows={2}
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder="Symptoms / chief complaint (printed on QR ID card)..."
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs outline-none focus:border-[#141926]"
              />
            </div>

            {modeTab === "RETURNING" && selectedPatient && (
              <button
                type="button"
                disabled={submitting}
                onClick={handleAssignReturning}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#141926] py-3 text-sm font-bold text-white hover:bg-[#0C101A] disabled:opacity-60 cursor-pointer"
              >
                <Ticket className="h-4 w-4" />
                {submitting ? "Issuing Token..." : `Assign Token for ${selectedPatient.name}`}
              </button>
            )}
          </div>
        </div>
      </div>

      {idCardData && (
        <PatientIdCardModal
          data={idCardData}
          preparedBanner
          onClose={() => setIdCardData(null)}
        />
      )}
    </div>
  );
}
