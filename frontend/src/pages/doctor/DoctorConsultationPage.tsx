import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { calculateGstBilling, formatINR } from "@/lib/gst";
import { checkAllergyConflicts, AllergyAlert } from "@/lib/ai";
import { StatusBadge } from "@/components/StatusBadge";

interface MedRow {
  name: string;
  dosage: string;
  timing: string;
  days: number;
  unitPrice: number;
  aiNote?: string;
}

interface EquipRow {
  name: string;
  qty: number;
  unitPrice: number;
}

interface AppointmentDetail {
  id: string;
  tokenNumber: string;
  date: string;
  timeSlot: string;
  mode: string;
  patientType: string;
  status: string;
  symptoms: string;
  aiTriageSummary: string;
  prescriptionId: string | null;
  doctor: { name: string; consultationFee: number; qualification: string } | null;
  patient: {
    id: string;
    uhid: string;
    name: string;
    age: number;
    gender: string;
    bloodGroup: string;
    allergies: string[];
    visitCount: number;
    lastVisitDate: string | null;
    lastDoctorName: string;
    labReports: Array<{ title: string; fileUrl: string; uploadedAt: string }>;
  } | null;
}

export default function DoctorConsultationPage() {
  const params = useParams<{ id: string }>();
  const [apt, setApt] = useState<AppointmentDetail | null>(null);
  const [symptoms, setSymptoms] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [medicines, setMedicines] = useState<MedRow[]>([
    { name: "", dosage: "1-0-1", timing: "After food", days: 5, unitPrice: 120 },
  ]);
  const [equipment, setEquipment] = useState<EquipRow[]>([]);
  const [advice, setAdvice] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedRx, setSavedRx] = useState<{
    id: string;
    rxCode: string;
    pdfDownloadUrl: string;
    grandTotal: number;
  } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/appointments/${params.id}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.appointment) {
          setApt(d.appointment);
          setSymptoms(d.appointment.symptoms || "");
        }
      });
  }, [params.id]);

  // Real-time client + shared AI Allergy Guard check
  const allergyAlerts: AllergyAlert[] = useMemo(() => {
    if (!apt?.patient?.allergies?.length) return [];
    return checkAllergyConflicts(
      apt.patient.allergies,
      medicines.map((m) => m.name)
    );
  }, [apt?.patient?.allergies, medicines]);

  // Live GST calculation (0% Doctor Fee, 5% Medicines & Equipment)
  const bill = useMemo(() => {
    const fee = apt?.doctor?.consultationFee ?? 400;
    const validMeds = medicines.filter((m) => m.name.trim());
    const validEquip = equipment.filter((e) => e.name.trim());
    return calculateGstBilling(fee, validMeds, validEquip);
  }, [apt?.doctor?.consultationFee, medicines, equipment]);

  async function runAiCopilot() {
    if (!apt?.patient) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "draft-rx",
          patientName: apt.patient.name,
          age: apt.patient.age,
          allergies: apt.patient.allergies,
          visitCount: apt.patient.visitCount,
          symptoms: symptoms || apt.symptoms,
          diagnosis,
        }),
      });
      const data = await res.json();
      if (res.ok && data.copilot) {
        const c = data.copilot;
        if (!diagnosis) setDiagnosis(c.suggestedDiagnosis);
        if (c.draftMedicines?.length) setMedicines(c.draftMedicines);
        if (c.draftEquipment?.length) setEquipment(c.draftEquipment);
        if (c.advice) setAdvice(c.advice);
        const fu = new Date(Date.now() + 1000 * 60 * 60 * 24 * (c.followUpDays || 5))
          .toISOString()
          .slice(0, 10);
        setFollowUpDate(fu);
      }
    } finally {
      setAiLoading(false);
    }
  }

  function updateMed(idx: number, patch: Partial<MedRow>) {
    setMedicines((prev) => prev.map((m, i) => (i === idx ? { ...m, ...patch } : m)));
  }

  function updateEquip(idx: number, patch: Partial<EquipRow>) {
    setEquipment((prev) => prev.map((e, i) => (i === idx ? { ...e, ...patch } : e)));
  }

  async function handleSaveRx(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!diagnosis.trim()) {
      setError("Please enter a diagnosis before issuing the prescription.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/prescriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointmentId: params.id,
          symptoms,
          diagnosis,
          medicines: medicines.filter((m) => m.name.trim()),
          medicalEquipment: equipment.filter((eq) => eq.name.trim()),
          advice,
          followUpDate,
          allergyAlertsAcknowledged: allergyAlerts.map(
            (a) => `${a.medicine} (${a.matchedAllergy})`
          ),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to issue prescription.");
        return;
      }
      setSavedRx(data.prescription);
    } finally {
      setSaving(false);
    }
  }

  if (!apt) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        Loading consultation workspace...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/doctor/dashboard"
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-[#141926] px-2.5 py-0.5 text-sm font-black text-white">
                {apt.tokenNumber}
              </span>
              <h1 className="text-xl font-extrabold text-slate-900">
                {apt.patient?.name}
              </h1>
              <StatusBadge status={apt.patientType} />
            </div>
            <p className="text-xs text-slate-500">
              UHID: {apt.patient?.uhid} · {apt.patient?.age} yrs · {apt.patient?.gender} · Blood:{" "}
              {apt.patient?.bloodGroup || "—"} · Visits: {apt.patient?.visitCount ?? 0}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={runAiCopilot}
          disabled={aiLoading}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F04E23] to-[#D63B13] px-4 py-2.5 text-xs font-bold text-white shadow-md hover:opacity-95 disabled:opacity-60 cursor-pointer"
        >
          <Sparkles className="h-4 w-4" />
          {aiLoading ? "Drafting Clinical Rx..." : "AI Auto-Draft Rx"}
        </button>
      </div>

      {/* Allergy Safety Guard Banner */}
      {apt.patient?.allergies && apt.patient.allergies.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs font-bold text-amber-900">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0" />
            <span>
              Allergy Safety Guard Active: {apt.patient.allergies.join(", ")} (verified by AI)
            </span>
          </div>
          {allergyAlerts.length > 0 && (
            <span className="rounded-full bg-rose-600 px-3 py-1 text-[11px] font-bold text-white">
              {allergyAlerts.length} Conflict Alert{allergyAlerts.length > 1 ? "s" : ""}
            </span>
          )}
        </div>
      )}

      {/* Real-time Allergy Conflict Alerts */}
      {allergyAlerts.length > 0 && (
        <div className="space-y-2 rounded-2xl border-2 border-rose-400 bg-rose-50 p-4">
          {allergyAlerts.map((alert, i) => (
            <div key={i} className="flex items-start gap-2.5 text-xs text-rose-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <span className="font-extrabold">
                  [{alert.severity}] {alert.medicine} conflicts with {alert.matchedAllergy}:
                </span>{" "}
                {alert.reason}
                <div className="mt-1 font-semibold text-emerald-800">
                  Suggested safe alternatives: {alert.safeAlternatives.join(", ")}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {savedRx && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-5">
          <div className="flex items-center gap-3 text-emerald-900">
            <CheckCircle2 className="h-7 w-7 text-emerald-600" />
            <div>
              <div className="text-sm font-extrabold">
                Digital Prescription Issued — {savedRx.rxCode}
              </div>
              <div className="text-xs">
                Appointment completed · GST-compliant Grand Total: {formatINR(savedRx.grandTotal)}
              </div>
            </div>
          </div>
          <a
            href={savedRx.pdfDownloadUrl}
            className="inline-flex items-center gap-2 rounded-xl bg-[#141926] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0C101A]"
          >
            <Download className="h-4 w-4" />
            Download PDF Prescription &amp; Bill
          </a>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSaveRx} className="grid gap-6 lg:grid-cols-12">
        {/* Left: Clinical Rx Form */}
        <div className="space-y-5 lg:col-span-8">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
            <h2 className="text-sm font-bold text-[#141926]">
              Clinical Notes &amp; Diagnosis
            </h2>
            {apt.aiTriageSummary && (
              <div className="rounded-xl bg-[#FFEAE3]/70 p-3 text-xs text-[#2A1D21]">
                <strong>Patient AI Triage Summary:</strong> {apt.aiTriageSummary}
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Presenting Symptoms
              </label>
              <textarea
                rows={2}
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] p-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Primary Diagnosis *
              </label>
              <input
                required
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="e.g. Acute Bronchitis"
                className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] px-3.5 py-2.5 text-sm font-medium"
              />
            </div>
          </div>

          {/* Structured Medicines */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#141926]">
                  Structured Medications (5% GST)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Real-time AI Allergy Guard checks every typed medicine against recorded allergies.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setMedicines((m) => [
                    ...m,
                    { name: "", dosage: "1-0-1", timing: "After food", days: 5, unitPrice: 80 },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[#FFF4E6] px-3 py-1.5 text-xs font-bold text-[#141926] hover:bg-[#FBE2CE] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Medicine
              </button>
            </div>

            <div className="space-y-2.5">
              {medicines.map((med, idx) => {
                const hasConflict = allergyAlerts.some(
                  (a) => a.medicine.toLowerCase() === med.name.trim().toLowerCase()
                );
                return (
                  <div
                    key={idx}
                    className={`grid gap-2 rounded-xl border p-3 sm:grid-cols-12 ${
                      hasConflict
                        ? "border-rose-400 bg-rose-50/70"
                        : "border-slate-200 bg-[#FBF7F0]"
                    }`}
                  >
                    <input
                      placeholder="Medicine name"
                      value={med.name}
                      onChange={(e) => updateMed(idx, { name: e.target.value })}
                      className="sm:col-span-4 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    />
                    <input
                      placeholder="1-0-1"
                      value={med.dosage}
                      onChange={(e) => updateMed(idx, { dosage: e.target.value })}
                      className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      placeholder="Timing"
                      value={med.timing}
                      onChange={(e) => updateMed(idx, { timing: e.target.value })}
                      className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      placeholder="Days"
                      value={med.days}
                      onChange={(e) => updateMed(idx, { days: Number(e.target.value) })}
                      className="sm:col-span-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="INR"
                      value={med.unitPrice}
                      onChange={(e) => updateMed(idx, { unitPrice: Number(e.target.value) })}
                      className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setMedicines((m) => m.filter((_, i) => i !== idx))}
                      className="sm:col-span-1 flex items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      aria-label="Remove medicine"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Select Medical Equipment (5% GST) */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#141926]">
                Select Medical Equipment (5% GST)
              </h2>
              <button
                type="button"
                onClick={() =>
                  setEquipment((eq) => [
                    ...eq,
                    { name: "Nebulizer Mask", qty: 1, unitPrice: 200 },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[#FFF4E6] px-3 py-1.5 text-xs font-bold text-[#141926] hover:bg-[#FBE2CE] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Equipment
              </button>
            </div>
            {equipment.map((eq, idx) => (
              <div
                key={idx}
                className="grid gap-2 rounded-xl border border-slate-200 bg-[#FBF7F0] p-3 sm:grid-cols-12"
              >
                <input
                  placeholder="Equipment item"
                  value={eq.name}
                  onChange={(e) => updateEquip(idx, { name: e.target.value })}
                  className="sm:col-span-6 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Qty"
                  value={eq.qty}
                  onChange={(e) => updateEquip(idx, { qty: Number(e.target.value) })}
                  className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Unit INR"
                  value={eq.unitPrice}
                  onChange={(e) => updateEquip(idx, { unitPrice: Number(e.target.value) })}
                  className="sm:col-span-3 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setEquipment((list) => list.filter((_, i) => i !== idx))}
                  className="sm:col-span-1 flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 grid gap-4 sm:grid-cols-3 shadow-xs">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Clinical Advice
              </label>
              <textarea
                rows={2}
                value={advice}
                onChange={(e) => setAdvice(e.target.value)}
                placeholder="Rest, hydration, warning signs..."
                className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] p-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Follow-Up Date
              </label>
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2.5 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Right: Live GST Billing Panel + Patient Lab Reports */}
        <div className="space-y-5 lg:col-span-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-[#141926]">
              Live GST-Itemized Bill
            </h2>
            <div className="rounded-xl bg-[#FFEAE3] p-3 text-[11px] font-medium text-[#2A1D21]">
              <strong>Mandatory GST Rule:</strong> Doctor Fee = <strong>0% GST</strong> (Exempt).
              Medicines &amp; Medical Equipment = <strong>5% GST</strong> only.
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Doctor Fee (0% GST)</span>
                <span className="font-semibold">{formatINR(bill.doctorFee)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Medicines Subtotal</span>
                <span>{formatINR(bill.medicinesSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Equipment Subtotal</span>
                <span>{formatINR(bill.equipmentSubtotal)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2">
                <span className="text-slate-600">5% GST (on Taxable Items)</span>
                <span className="font-semibold text-[#F04E23]">
                  {formatINR(bill.gstAmount)}
                </span>
              </div>
              <div className="flex justify-between rounded-xl bg-[#141926] p-3 text-sm font-extrabold text-white">
                <span>Grand Total</span>
                <span>{formatINR(bill.grandTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || Boolean(savedRx)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#141926] py-3 text-sm font-bold text-white hover:bg-[#0C101A] disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              {saving
                ? "Generating Rx & GST Invoice..."
                : savedRx
                ? "Prescription Issued"
                : "Issue Digital Rx & Complete"}
            </button>
          </div>

          {/* Patient Uploaded Lab Reports */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-[#141926]">Uploaded Lab Reports</h2>
            {apt.patient?.labReports && apt.patient.labReports.length > 0 ? (
              apt.patient.labReports.map((rep, idx) => (
                <a
                  key={idx}
                  href={rep.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2.5 text-xs hover:border-[#141926]/40"
                >
                  <span className="font-semibold truncate">{rep.title}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#141926]" />
                </a>
              ))
            ) : (
              <p className="text-xs text-slate-400">No lab reports uploaded yet.</p>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
