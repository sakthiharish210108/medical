import React, { useEffect, useState } from "react";
import {
  Download,
  FileText,
  Sparkles,
  Upload,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import { formatINR } from "@/lib/gst";
import { StatusBadge } from "@/components/StatusBadge";

interface RxItem {
  id: string;
  rxCode: string;
  createdAt: string;
  diagnosis: string;
  symptoms: string;
  advice: string;
  followUpDate: string;
  medicines: Array<{
    name: string;
    dosage: string;
    timing: string;
    days: number;
    unitPrice: number;
  }>;
  medicalEquipment: Array<{ name: string; qty: number; unitPrice: number }>;
  doctorFee: number;
  medicinesSubtotal: number;
  equipmentSubtotal: number;
  taxableAmount: number;
  gstAmount: number;
  grandTotal: number;
  doctor: { name: string; qualification: string; specialty: string; room: string } | null;
  patient: { id: string; uhid: string; name: string } | null;
  appointment: { tokenNumber: string; date: string; paymentStatus: string } | null;
}

interface PatientProfile {
  id: string;
  uhid: string;
  name: string;
  labReports: Array<{
    _id?: string;
    title: string;
    fileUrl: string;
    uploadedAt: string;
  }>;
}

interface ExplainedMed {
  name: string;
  dosage: string;
  plainSchedule: string;
  timing: string;
  days: number;
}

export default function PatientPrescriptionsPage() {
  const [rxs, setRxs] = useState<RxItem[]>([]);
  const [profiles, setProfiles] = useState<PatientProfile[]>([]);
  const [explanations, setExplanations] = useState<Record<string, ExplainedMed[]>>({});
  const [uploadPatientId, setUploadPatientId] = useState("");
  const [reportTitle, setReportTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function loadAll() {
    const [rxRes, sesRes] = await Promise.all([
      fetch("/api/prescriptions"),
      fetch("/api/auth/session"),
    ]);
    if (rxRes.ok) {
      const data = await rxRes.json();
      setRxs(data.prescriptions || []);
    }
    if (sesRes.ok) {
      const data = await sesRes.json();
      const pList: PatientProfile[] = (data.profiles || []).map(
        (p: Record<string, unknown>) => ({
          id: String(p._id || p.id),
          uhid: String(p.uhid || ""),
          name: String(p.name || ""),
          labReports: (p.labReports as PatientProfile["labReports"]) || [],
        })
      );
      setProfiles(pList);
      if (pList[0] && !uploadPatientId) setUploadPatientId(pList[0].id);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function explainRx(rx: RxItem) {
    const res = await fetch("/api/ai/copilot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "explain-rx",
        medicines: rx.medicines.map((m) => ({
          name: m.name,
          dosage: m.dosage,
          timing: m.timing,
          days: m.days,
        })),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setExplanations((prev) => ({ ...prev, [rx.id]: data.explanations || [] }));
    }
  }

  async function handleLabUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !uploadPatientId || !reportTitle.trim()) return;
    setUploading(true);
    setUploadMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "auracare/lab-reports");
      const upRes = await fetch("/api/upload", { method: "POST", body: fd });
      const upData = await upRes.json();
      if (!upRes.ok) {
        setUploadMsg({ type: "err", text: upData.error || "Upload failed." });
        return;
      }
      const saveRes = await fetch("/api/patients/lab-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: uploadPatientId,
          title: reportTitle.trim(),
          fileUrl: upData.secure_url,
          publicId: upData.public_id,
          mimeType: upData.mimeType,
        }),
      });
      if (!saveRes.ok) {
        const err = await saveRes.json();
        setUploadMsg({ type: "err", text: err.error || "Could not attach report." });
        return;
      }
      setUploadMsg({ type: "ok", text: "Lab report uploaded securely to Laravel storage." });
      setReportTitle("");
      setFile(null);
      await loadAll();
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Digital Prescriptions, 5% GST Bills &amp; Lab Reports
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Doctor Consultation Fee is <strong>0% GST (Exempt)</strong>. Prescribed medicines &amp;
          medical equipment carry <strong>5% GST</strong> only.
        </p>
      </div>

      {/* Prescriptions */}
      <div className="space-y-4">
        {rxs.map((rx) => (
          <div
            key={rx.id}
            className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#141926] px-3 py-0.5 text-xs font-bold text-white">
                    {rx.rxCode}
                  </span>
                  <StatusBadge status={rx.appointment?.paymentStatus || "PENDING"} />
                </div>
                <h2 className="mt-2 text-lg font-bold text-slate-900">{rx.diagnosis}</h2>
                <p className="text-xs text-slate-500">
                  {rx.doctor?.name} ({rx.doctor?.qualification}) · {rx.appointment?.date} · Token{" "}
                  {rx.appointment?.tokenNumber}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => explainRx(rx)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFEAE3] px-3.5 py-2 text-xs font-bold text-[#F04E23] hover:bg-[#FFD9CC] cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Rx Explainer
                </button>
                <a
                  href={`/api/prescriptions/${rx.id}/pdf`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#141926] px-4 py-2 text-xs font-bold text-white hover:bg-[#0C101A]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </a>
              </div>
            </div>

            {explanations[rx.id] && (
              <div className="rounded-2xl border border-[#F5D5C8] bg-[#FFEAE3]/60 p-4 space-y-2">
                <div className="text-xs font-bold text-[#2A1D21] flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  Plain Daily Schedule
                </div>
                {explanations[rx.id].map((ex, i) => (
                  <div key={i} className="text-xs text-slate-800">
                    <span className="font-bold">{ex.name}</span> ({ex.dosage}) →{" "}
                    <span className="font-semibold text-[#F04E23]">{ex.plainSchedule}</span> ·{" "}
                    {ex.timing} · {ex.days} days
                  </div>
                ))}
              </div>
            )}

            {/* GST Summary Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-xs">
                <thead className="bg-[#141926] text-white">
                  <tr>
                    <th className="px-3 py-2 text-left">Item</th>
                    <th className="px-3 py-2 text-right">Base</th>
                    <th className="px-3 py-2 text-center">GST %</th>
                    <th className="px-3 py-2 text-right">GST</th>
                    <th className="px-3 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="px-3 py-2">Doctor Consultation Fee</td>
                    <td className="px-3 py-2 text-right">{formatINR(rx.doctorFee)}</td>
                    <td className="px-3 py-2 text-center font-semibold text-emerald-700">0%</td>
                    <td className="px-3 py-2 text-right">₹0.00</td>
                    <td className="px-3 py-2 text-right font-semibold">
                      {formatINR(rx.doctorFee)}
                    </td>
                  </tr>
                  <tr className="bg-[#FBF7F0]">
                    <td className="px-3 py-2">Prescribed Medicines</td>
                    <td className="px-3 py-2 text-right">{formatINR(rx.medicinesSubtotal)}</td>
                    <td className="px-3 py-2 text-center">5%</td>
                    <td className="px-3 py-2 text-right">
                      {formatINR(rx.medicinesSubtotal * 0.05)}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold">
                      {formatINR(rx.medicinesSubtotal * 1.05)}
                    </td>
                  </tr>
                  {rx.equipmentSubtotal > 0 && (
                    <tr>
                      <td className="px-3 py-2">Medical Equipment</td>
                      <td className="px-3 py-2 text-right">{formatINR(rx.equipmentSubtotal)}</td>
                      <td className="px-3 py-2 text-center">5%</td>
                      <td className="px-3 py-2 text-right">
                        {formatINR(rx.equipmentSubtotal * 0.05)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold">
                        {formatINR(rx.equipmentSubtotal * 1.05)}
                      </td>
                    </tr>
                  )}
                  <tr className="bg-slate-900 font-bold text-white">
                    <td className="px-3 py-2.5">Grand Total</td>
                    <td className="px-3 py-2.5 text-right">
                      {formatINR(rx.doctorFee + rx.taxableAmount)}
                    </td>
                    <td className="px-3 py-2.5 text-center">—</td>
                    <td className="px-3 py-2.5 text-right">{formatINR(rx.gstAmount)}</td>
                    <td className="px-3 py-2.5 text-right">{formatINR(rx.grandTotal)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ))}

        {rxs.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            <FileText className="mx-auto h-7 w-7 text-slate-400" />
            <p className="mt-2">No digital prescriptions issued yet.</p>
          </div>
        )}
      </div>

      {/* Cloudinary Lab Report Upload */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#141926]">Upload Lab Reports</h2>
          <p className="text-xs text-slate-500">
            Stored securely via Laravel API (JPG, PNG, WebP, or PDF up to 10 MB).
          </p>
        </div>

        <form onSubmit={handleLabUpload} className="grid gap-3 sm:grid-cols-3">
          <select
            value={uploadPatientId}
            onChange={(e) => setUploadPatientId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2.5 text-xs"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.uhid})
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Report title (e.g. CBC Blood Test)"
            value={reportTitle}
            onChange={(e) => setReportTitle(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2.5 text-xs"
          />
          <input
            required
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs"
          />
          <div className="sm:col-span-3 flex items-center justify-between gap-3">
            {uploadMsg ? (
              <div
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  uploadMsg.type === "ok" ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {uploadMsg.type === "ok" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertCircle className="h-4 w-4" />
                )}
                {uploadMsg.text}
              </div>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#141926] px-4 py-2 text-xs font-bold text-white hover:bg-[#0C101A] disabled:opacity-60 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              {uploading ? "Uploading..." : "Upload Report"}
            </button>
          </div>
        </form>

        <div className="grid gap-2 sm:grid-cols-2">
          {profiles.flatMap((p) =>
            (p.labReports || []).map((rep, idx) => (
              <a
                key={`${p.id}-${idx}`}
                href={rep.fileUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#FBF7F0] px-4 py-3 text-xs hover:border-[#141926]/40"
              >
                <div>
                  <div className="font-bold text-slate-900">{rep.title}</div>
                  <div className="text-[11px] text-slate-500">
                    {p.name} · {new Date(rep.uploadedAt).toLocaleDateString()}
                  </div>
                </div>
                <ExternalLink className="h-4 w-4 text-[#141926]" />
              </a>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
