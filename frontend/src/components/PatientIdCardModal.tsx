import React, { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, CheckCircle2, Copy, Download, Printer, X } from "lucide-react";
import { ALLOWED_DEMO_PHONES, CLINIC_NAME } from "@/lib/clinic";

export interface PatientIdCardData {
  patientId: string;
  patientIdCode: string;
  tokenNo: string;
  name: string;
  age?: number;
  gender?: string;
  bloodGroup?: string;
  phone: string;
  address?: string;
  allergies?: string[];
  symptoms: string;
  diseaseType: string;
  bloodPressure: string;
  bloodSugar: string;
  temperature?: string;
  pulse?: string;
  weight?: string;
  doctorName: string;
  doctorSpecialty?: string;
  doctorRoom: string;
  visitDate: string;
  timeSlot?: string;
  mode?: string;
  clinicName?: string;
  clinicHelplines?: string[];
  qrPayload: string;
}

function FieldLine({ label, value }: { label: string; value?: string }) {
  const hasVal = Boolean(value && value.trim());
  return (
    <div className="flex items-baseline gap-2 border-b border-dashed border-[#D6C7B2] py-1 print:border-slate-500">
      <span className="w-24 shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-600 print:text-black">
        {label}:
      </span>
      {hasVal ? (
        <span className="text-xs font-bold text-[#141926] print:text-black break-words">
          {value}
        </span>
      ) : (
        <span className="flex-1 border-b border-dotted border-slate-400 h-3.5 print:border-black" />
      )}
    </div>
  );
}

export function PatientIdCardModal({
  data,
  onClose,
  preparedBanner = false,
}: {
  data: PatientIdCardData;
  onClose: () => void;
  preparedBanner?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const qrWrapRef = useRef<HTMLDivElement | null>(null);
  const helplines = data.clinicHelplines?.length
    ? data.clinicHelplines
    : [...ALLOWED_DEMO_PHONES];

  function handleCopy() {
    navigator.clipboard?.writeText(data.qrPayload).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function handlePrint() {
    document.body.classList.add("printing-id-card");
    window.print();
    setTimeout(() => {
      document.body.classList.remove("printing-id-card");
    }, 400);
  }

  function handleDownloadPng() {
    const svg = qrWrapRef.current?.querySelector("svg");
    if (!svg) return;

    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 560;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Outer border
    ctx.strokeStyle = "#141926";
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

    // Header band
    ctx.fillStyle = "#141926";
    ctx.fillRect(12, 12, canvas.width - 24, 86);
    ctx.fillStyle = "#FBF7F0";
    ctx.font = "bold 30px Inter, Arial, sans-serif";
    ctx.fillText("AuraCare AI Clinic & Telemedicine", 38, 56);
    ctx.fillStyle = "#FFD8C8";
    ctx.font = "600 15px Inter, Arial, sans-serif";
    ctx.fillText(`Helplines: ${helplines.join(" · ")}`, 38, 82);

    // Token pill
    ctx.fillStyle = "#F04E23";
    ctx.fillRect(canvas.width - 205, 28, 165, 54);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 12px Inter, Arial, sans-serif";
    ctx.fillText("TOKEN NO.", canvas.width - 162, 48);
    ctx.font = "900 24px Inter, Arial, sans-serif";
    ctx.fillText(data.tokenNo || "—", canvas.width - 162, 74);

    // Fields
    const rows: Array<[string, string]> = [
      ["Patient ID", data.patientIdCode],
      ["Name", data.name],
      ["Phone", data.phone],
      ["Disease Type", data.diseaseType || "_______________________"],
      ["Symptoms", data.symptoms || "_______________________"],
      ["Blood Pressure", data.bloodPressure || "_______________________"],
      ["Blood Sugar", data.bloodSugar || "_______________________"],
      ["Doctor / Room", `${data.doctorName || "—"} ${data.doctorRoom ? `(${data.doctorRoom})` : ""}`],
      ["Visit Date", `${data.visitDate} ${data.timeSlot || ""}`],
    ];
    let y = 140;
    for (const [k, v] of rows) {
      ctx.fillStyle = "#64748B";
      ctx.font = "bold 14px Inter, Arial, sans-serif";
      ctx.fillText(k.toUpperCase() + ":", 38, y);
      ctx.fillStyle = "#141926";
      ctx.font = "bold 18px Inter, Arial, sans-serif";
      ctx.fillText(String(v).slice(0, 42), 205, y);
      ctx.strokeStyle = "#E8DFCF";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(38, y + 10);
      ctx.lineTo(630, y + 10);
      ctx.stroke();
      y += 40;
    }

    // Draw SVG QR onto canvas
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(665, 130, 250, 250);
      ctx.strokeStyle = "#141926";
      ctx.lineWidth = 3;
      ctx.strokeRect(665, 130, 250, 250);
      ctx.drawImage(img, 680, 145, 220, 220);

      ctx.fillStyle = "#141926";
      ctx.font = "bold 13px Inter, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("SCAN FOR PATIENT VITALS", 790, 405);
      ctx.font = "600 12px monospace";
      ctx.fillStyle = "#D63B13";
      ctx.fillText(data.patientIdCode, 790, 426);

      // Footer
      ctx.textAlign = "left";
      ctx.fillStyle = "#FFF4E6";
      ctx.fillRect(15, canvas.height - 54, canvas.width - 30, 39);
      ctx.fillStyle = "#7A220C";
      ctx.font = "600 13px Inter, Arial, sans-serif";
      ctx.fillText(
        "Present this card at Reception / Doctor Suite. Blank lines allow manual pen entry for Xerox copies.",
        38,
        canvas.height - 30
      );

      const link = document.createElement("a");
      link.download = `patient-id-${data.patientIdCode}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(xml)));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0C101A]/70 p-3 sm:p-4 backdrop-blur-xs print:static print:bg-white print:p-0">
      <div className="my-auto w-full max-w-3xl space-y-3 print:max-w-none print:space-y-0">
        {preparedBanner && (
          <div className="no-print flex items-center justify-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-xs font-extrabold text-emerald-900 shadow-sm sm:text-sm">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Patient ID Card Prepared — Ready to Print / Xerox</span>
          </div>
        )}

        {/* Action Bar (hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#141926] px-4 py-3 text-white shadow-lg">
          <div className="text-xs sm:text-sm font-extrabold">
            Printable Patient ID Card —{" "}
            <span className="font-mono text-[#FF7A45]">{data.patientIdCode}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/20 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied!" : "Copy Details"}
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/20 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download PNG
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C4320F] px-4 py-1.5 text-xs font-extrabold text-white hover:bg-[#A3280B] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Xerox ID Card
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-xl border border-white/20 px-2.5 py-1.5 text-xs font-bold text-white/85 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Close ID card modal"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>
        </div>

        {/* The actual Printable / Xerox-ready Patient ID Card */}
        <div
          id="patient-id-card-print"
          className="overflow-hidden rounded-3xl border-2 border-[#141926] bg-[#FBF7F0] shadow-2xl print:rounded-xl print:border-2 print:border-black print:bg-white print:shadow-none"
        >
          {/* Card Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#141926] px-4 py-4 text-[#FBF7F0] sm:px-6 print:bg-white print:text-black print:border-b-2 print:border-black">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5 ring-1 ring-white/30 print:border print:border-black">
                <img
                  src="/auracare-logo.png"
                  alt="AuraCare AI Clinic Logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-black tracking-tight sm:text-xl">
                  AuraCare <span className="text-[#F04E23] print:text-black">AI</span> Clinic
                </div>
                <div className="text-[11px] text-[#FFD8C8] print:text-black">
                  {data.clinicName || CLINIC_NAME} · Patient Health ID &amp; Vitals Card
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-mono font-semibold text-[#FBF7F0]/90 print:text-black">
                  <span>Helpline:</span>
                  {helplines.map((ph, idx) => (
                    <React.Fragment key={ph}>
                      <a
                        href={`tel:${ph}`}
                        className="hover:text-[#FF7A45] print:text-black print:no-underline"
                      >
                        {ph}
                      </a>
                      {idx < helplines.length - 1 && <span aria-hidden="true">|</span>}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#C4320F] px-5 py-2.5 text-center text-white print:bg-white print:text-black print:border-2 print:border-black">
              <div className="text-[9px] font-bold uppercase tracking-widest opacity-90">
                Token No.
              </div>
              <div className="text-2xl font-black leading-tight">
                {data.tokenNo || "—"}
              </div>
            </div>
          </div>

          {/* Card Body */}
          <div className="grid gap-5 p-6 sm:grid-cols-12 print:grid-cols-12 print:p-5">
            {/* Left / Main Details */}
            <div className="space-y-1 sm:col-span-8 print:col-span-8">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-lg border border-[#F5D5C8] bg-[#FFEAE3] px-2.5 py-0.5 font-mono text-xs font-black text-[#B8300E] print:border-black print:bg-white print:text-black">
                  ID: {data.patientIdCode}
                </span>
                {data.bloodGroup && (
                  <span className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700 print:border-black print:bg-white print:text-black">
                    Blood: {data.bloodGroup}
                  </span>
                )}
                {data.allergies && data.allergies.length > 0 && (
                  <span className="rounded-lg border border-rose-300 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-800 print:border-black print:bg-white print:text-black">
                    Allergy: {data.allergies.join(", ")}
                  </span>
                )}
              </div>

              <FieldLine label="Name" value={data.name} />
              <FieldLine
                label="Phone"
                value={
                  data.phone
                    ? `${data.phone}${data.age ? ` · ${data.age} yrs / ${data.gender || ""}` : ""}`
                    : ""
                }
              />
              <FieldLine label="Disease Type" value={data.diseaseType} />
              <FieldLine label="Symptoms" value={data.symptoms} />
              <FieldLine label="Blood Press." value={data.bloodPressure} />
              <FieldLine label="Blood Sugar" value={data.bloodSugar} />
              {(data.temperature || data.pulse || data.weight) && (
                <FieldLine
                  label="Other Vitals"
                  value={[data.temperature, data.pulse, data.weight].filter(Boolean).join(" · ")}
                />
              )}
              <FieldLine
                label="Doctor"
                value={
                  data.doctorName
                    ? `${data.doctorName}${data.doctorRoom ? ` (${data.doctorRoom})` : ""}`
                    : ""
                }
              />
              <FieldLine
                label="Visit Date"
                value={`${data.visitDate || ""}${data.timeSlot ? ` · ${data.timeSlot}` : ""}`}
              />
            </div>

            {/* Right / High-Contrast Scannable QR Code */}
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-[#141926] bg-[#FBF7F0] p-4 sm:col-span-4 print:col-span-4 print:border-black print:bg-white">
              <div
                ref={qrWrapRef}
                className="rounded-xl border border-[#E8DFCF] bg-white p-2.5 print:border-black"
              >
                <QRCodeSVG
                  value={data.qrPayload}
                  size={150}
                  level="M"
                  fgColor="#000000"
                  bgColor="#FFFFFF"
                />
              </div>
              <div className="mt-2.5 text-center">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#141926] print:text-black">
                  Scan Patient QR
                </div>
                <div className="font-mono text-[11px] font-bold text-[#B8300E] print:text-black">
                  {data.patientIdCode}
                </div>
              </div>
            </div>
          </div>

          {/* Card Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8DFCF] bg-[#FFF4E6] px-6 py-2.5 text-[10px] font-semibold text-[#7A220C] print:border-black print:bg-white print:text-black">
            <span>Keep this card for follow-up visits. Blank ruled lines support pen entry on Xerox copies.</span>
            <span>AuraCare AI Clinic OS</span>
          </div>
        </div>
      </div>
    </div>
  );
}
