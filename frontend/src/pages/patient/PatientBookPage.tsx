import React, { Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  CalendarCheck2,
  CheckCircle2,
  Lock,
  Sparkles,
  Video,
  Building2,
} from "lucide-react";
import { DoctorDetailCard, DoctorInfo } from "@/components/DoctorDetailCard";
import { DoctorInfoChart } from "@/components/DoctorInfoChart";
import { CLINIC_TIME_SLOTS, getTodayDateString } from "@/lib/queue";
import { StatusBadge } from "@/components/StatusBadge";

interface PatientProfile {
  id: string;
  uhid: string;
  name: string;
  relationship?: string;
}

interface BookingConfirmation {
  tokenNumber: string;
  date: string;
  timeSlot: string;
  mode: string;
  patientType: string;
  doctor: DoctorInfo;
  patient: { uhid: string; name: string };
}

function BookSlotInner() {
  const [searchParams] = useSearchParams();
  const [doctors, setDoctors] = useState<DoctorInfo[]>([]);
  const [profiles, setProfiles] = useState<PatientProfile[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState("");
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [date, setDate] = useState(getTodayDateString());
  const [timeSlot, setTimeSlot] = useState("");
  const [mode, setMode] = useState<"IN_CLINIC" | "TELEMEDICINE">("IN_CLINIC");
  const [symptoms, setSymptoms] = useState("");
  const [aiSummary, setAiSummary] = useState("");
  const [aiUrgency, setAiUrgency] = useState("");
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);

  useEffect(() => {
    const preMode = searchParams.get("mode");
    const preSymptoms = searchParams.get("symptoms");
    const preSummary = searchParams.get("summary");
    const preUrgency = searchParams.get("urgency");
    if (preMode === "TELEMEDICINE" || preMode === "IN_CLINIC") setMode(preMode);
    if (preSymptoms) setSymptoms(preSymptoms);
    if (preSummary) setAiSummary(preSummary);
    if (preUrgency) setAiUrgency(preUrgency);
  }, [searchParams]);

  useEffect(() => {
    async function init() {
      const [docRes, sesRes] = await Promise.all([
        fetch("/api/doctors"),
        fetch("/api/auth/session"),
      ]);
      if (docRes.ok) {
        const dData = await docRes.json();
        const docList: DoctorInfo[] = dData.doctors || [];
        setDoctors(docList);
        const preferredSpec = searchParams.get("specialty")?.toLowerCase() || "";
        const match = preferredSpec
          ? docList.find((d) => d.specialty.toLowerCase().includes(preferredSpec))
          : docList[0];
        if (match) setSelectedDoctorId(match.id);
      }
      if (sesRes.ok) {
        const sData = await sesRes.json();
        const pList = (sData.profiles || []).map((p: Record<string, unknown>) => ({
          id: String(p._id || p.id),
          uhid: String(p.uhid || ""),
          name: String(p.name || ""),
          relationship: String(p.relationship || "Self"),
        }));
        setProfiles(pList);
        if (pList[0]) setSelectedPatientId(pList[0].id);
      }
    }
    init();
  }, [searchParams]);

  useEffect(() => {
    if (!selectedDoctorId || !date) return;
    setLoadingSlots(true);
    fetch(
      `/api/appointments?slotsOnly=true&doctorId=${encodeURIComponent(
        selectedDoctorId
      )}&date=${encodeURIComponent(date)}`
    )
      .then((r) => r.json())
      .then((d) => {
        const locked: string[] = d.bookedSlots || [];
        setBookedSlots(locked);
        if (locked.includes(timeSlot)) setTimeSlot("");
      })
      .finally(() => setLoadingSlots(false));
  }, [selectedDoctorId, date, timeSlot]);

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!selectedDoctorId || !selectedPatientId || !timeSlot) {
      setError("Please select a doctor, patient profile, and open time slot.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: selectedPatientId,
          doctorId: selectedDoctorId,
          date,
          timeSlot,
          mode,
          symptoms,
          aiTriageSummary: aiSummary,
          aiTriageUrgency: aiUrgency,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not book this slot.");
        // Re-fetch slots in case of conflict
        setBookedSlots((prev) => (res.status === 409 ? [...prev, timeSlot] : prev));
        return;
      }
      setConfirmation(data.appointment);
    } finally {
      setSubmitting(false);
    }
  }

  const selectedDoctor = doctors.find((d) => d.id === selectedDoctorId) || null;

  if (confirmation) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-emerald-200 bg-white p-7 shadow-sm sm:p-9">
        <div className="flex items-center gap-3 text-emerald-800">
          <CheckCircle2 className="h-8 w-8" />
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Appointment Confirmed!
            </h1>
            <p className="text-xs text-slate-600">
              Your conflict-free slot is locked and added to the live clinic queue.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#141926] p-5 text-white">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#FF7A45]">
              Your Daily Token
            </div>
            <div className="text-4xl font-black">{confirmation.tokenNumber}</div>
          </div>
          <div className="text-right text-xs">
            <div className="font-bold">{confirmation.date} · {confirmation.timeSlot}</div>
            <div className="mt-1 text-[#FBF7F0]">
              {confirmation.patient.name} ({confirmation.patient.uhid})
            </div>
            <div className="mt-1.5 inline-flex gap-1.5">
              <StatusBadge status={confirmation.mode} />
              <StatusBadge status={confirmation.patientType} />
            </div>
          </div>
        </div>

        {/* Prominent Complete Doctor Details on confirmation */}
        <div className="mt-6">
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#141926]">
            Complete Attending Doctor Details
          </div>
          <DoctorDetailCard doctor={confirmation.doctor} />
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            onClick={() => {
              setConfirmation(null);
              setTimeSlot("");
            }}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Book Another Slot
          </button>
          <Link
            to="/patient/queue"
            className="rounded-xl bg-[#C4320F] px-5 py-2 text-xs font-bold text-white hover:bg-[#A3280B]"
          >
            Track Live Queue
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Book Conflict-Free Doctor Slot
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Backed by a unique MySQL index on <code>(doctor_id, apt_date, time_slot)</code> so double
          bookings are strictly prevented.
        </p>
      </div>

      {aiSummary && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#F5D5C8] bg-[#FFEAE3] p-4 text-xs text-[#2A1D21]">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#F04E23]" />
          <div>
            <div className="font-bold">AI Symptom Triage Summary Attached</div>
            <p className="mt-0.5">{aiSummary}</p>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <DoctorInfoChart
        doctors={doctors}
        selectedDoctorId={selectedDoctorId}
        onBookDoctor={(id) => {
          setSelectedDoctorId(id);
          document.getElementById("book-slot-form")?.scrollIntoView({ behavior: "smooth" });
        }}
      />

      <form id="book-slot-form" onSubmit={handleBook} className="grid gap-6 lg:grid-cols-12">
        {/* Step 1: Select Doctor */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-3xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-bold text-[#141926]">
              1. Choose Doctor (Full Details)
            </h2>
            <div className="space-y-3">
              {doctors.map((doc) => (
                <DoctorDetailCard
                  key={doc.id}
                  doctor={doc}
                  selected={doc.id === selectedDoctorId}
                  onSelect={() => setSelectedDoctorId(doc.id)}
                />
              ))}
              {doctors.length === 0 && (
                <div className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-600">
                  No doctors found yet. Run <code>/api/seed</code> to initialize XAMPP MySQL (medicine).
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Step 2: Profile, Mode, Date, Locked Slots */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#141926]">
              2. Appointment Details
            </h2>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Patient Profile
              </label>
              <select
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2.5 text-sm outline-none focus:border-[#141926] focus:bg-white"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.relationship || "Self"}) — {p.uhid}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Consultation Mode
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode("IN_CLINIC")}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition cursor-pointer ${
                    mode === "IN_CLINIC"
                      ? "border-[#141926] bg-[#141926] text-white"
                      : "border-slate-200 bg-[#FBF7F0] text-slate-700"
                  }`}
                >
                  <Building2 className="h-4 w-4" />
                  In-Clinic
                </button>
                <button
                  type="button"
                  onClick={() => setMode("TELEMEDICINE")}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition cursor-pointer ${
                    mode === "TELEMEDICINE"
                      ? "border-[#F04E23] bg-[#C4320F] text-white"
                      : "border-slate-200 bg-[#FBF7F0] text-slate-700"
                  }`}
                >
                  <Video className="h-4 w-4" />
                  Telemedicine
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Appointment Date
              </label>
              <input
                type="date"
                min={getTodayDateString()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2.5 text-sm outline-none focus:border-[#141926] focus:bg-white"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  Open Time Slots
                </label>
                {loadingSlots && (
                  <span className="text-[11px] text-slate-600">Checking DB...</span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                {CLINIC_TIME_SLOTS.map((slot) => {
                  const locked = bookedSlots.includes(slot);
                  const active = timeSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={locked}
                      onClick={() => setTimeSlot(slot)}
                      className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${
                        locked
                          ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-600 line-through"
                          : active
                          ? "border-[#F04E23] bg-[#C4320F] text-white cursor-pointer"
                          : "border-slate-200 bg-[#FBF7F0] text-slate-700 hover:border-[#141926] cursor-pointer"
                      }`}
                    >
                      {locked && <Lock className="h-3 w-3" />}
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Symptoms / Reason for Visit
              </label>
              <textarea
                rows={3}
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder="Briefly describe symptoms..."
                className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] p-3 text-xs outline-none focus:border-[#141926] focus:bg-white"
              />
            </div>

            {selectedDoctor && (
              <div className="rounded-xl bg-[#FFF4E6]/80 p-3 text-xs text-[#141926] flex items-center justify-between">
                <span>Consultation Fee (0% GST Exempt)</span>
                <span className="font-extrabold">₹{selectedDoctor.consultationFee}.00</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !timeSlot || !selectedDoctorId}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#141926] py-3 text-sm font-bold text-white transition hover:bg-[#0C101A] disabled:opacity-50 cursor-pointer"
            >
              <CalendarCheck2 className="h-4 w-4" />
              {submitting ? "Locking Slot & Issuing Token..." : "Confirm Appointment & Get Token"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default function BookSlotPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-600">Loading booking form...</div>
      }
    >
      <BookSlotInner />
    </Suspense>
  );
}
