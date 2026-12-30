import React, { useState } from "react";
import { Printer, X } from "lucide-react";
import { CLINIC_ADDRESS, CLINIC_NAME, CLINIC_RECEPTION_PHONE } from "@/lib/clinic";

export interface TokenSlipData {
  tokenNumber: string;
  patientName: string;
  uhid?: string;
  doctorName?: string;
  specialty?: string;
  room?: string;
  date?: string;
  timeSlot?: string;
  mode?: string;
  paymentStatus?: string;
}

export function TokenSlipButton({ slip, compact = false }: { slip: TokenSlipData; compact?: boolean }) {
  const [open, setOpen] = useState(false);

  function printSlip() {
    const win = window.open("", "_blank", "width=420,height=600");
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <title>Token ${slip.tokenNumber} — ${CLINIC_NAME}</title>
          <style>
            body { font-family: Inter, system-ui, sans-serif; background: #FBF7F0; color: #141926; padding: 24px; }
            .slip { max-width: 340px; margin: 0 auto; background: #fff; border: 2px solid #141926; border-radius: 16px; overflow: hidden; }
            .head { background: #141926; color: #FBF7F0; padding: 16px; text-align: center; }
            .brand { font-size: 16px; font-weight: 800; }
            .brand span { color: #F04E23; }
            .sub { font-size: 10px; color: #FFD8C8; margin-top: 2px; }
            .token-wrap { background: #F04E23; color: #FBF7F0; padding: 18px; text-align: center; }
            .token { font-size: 46px; font-weight: 900; line-height: 1.05; margin-top: 4px; }
            .body { padding: 16px; font-size: 12px; }
            .row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px dashed #E8DFCF; }
            .foot { padding: 12px 16px; background: #FFF4E6; font-size: 10px; text-align: center; color: #7A220C; }
          </style>
        </head>
        <body>
          <div class="slip">
            <div class="head"><div class="brand">AuraCare <span>AI</span></div><div class="sub">${CLINIC_NAME}</div></div>
            <div class="token-wrap"><div style="font-size:10px;font-weight:700;letter-spacing:.14em;text-transform:uppercase">Queue Token</div><div class="token">${slip.tokenNumber}</div></div>
            <div class="body">
              <div class="row"><span>Patient</span><strong>${slip.patientName}</strong></div>
              <div class="row"><span>UHID</span><strong>${slip.uhid || "—"}</strong></div>
              <div class="row"><span>Doctor</span><strong>${slip.doctorName || "—"}</strong></div>
              <div class="row"><span>Room / Suite</span><strong>${slip.room || "—"}</strong></div>
              <div class="row"><span>Date & Slot</span><strong>${slip.date || "Today"} · ${slip.timeSlot || "—"}</strong></div>
              <div class="row"><span>Visit Mode</span><strong>${slip.mode || "IN_CLINIC"}</strong></div>
              <div class="row"><span>Payment</span><strong>${slip.paymentStatus || "PENDING"}</strong></div>
            </div>
            <div class="foot">${CLINIC_ADDRESS}<br/>Clinic Desk Helpline: <strong>${CLINIC_RECEPTION_PHONE}</strong></div>
          </div>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Print Token Slip"
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F5D5C8] bg-[#FFF4E6] font-bold text-[#B8300E] transition hover:bg-[#FFEAE3] cursor-pointer ${
          compact ? "p-1.5" : "px-3 py-1.5 text-xs"
        }`}
      >
        <Printer className="h-3.5 w-3.5" />
        {!compact && <span>Token Slip</span>}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C101A]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm overflow-hidden rounded-3xl border-2 border-[#141926] bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#141926] px-5 py-4 text-[#FBF7F0]">
              <div>
                <div className="text-sm font-extrabold">
                  AuraCare <span className="text-[#F04E23]">AI</span> Token Slip
                </div>
                <div className="text-[10px] text-[#FFD8C8]">{CLINIC_NAME}</div>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1 text-[#FBF7F0]/70 hover:bg-white/10 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-gradient-to-r from-[#F04E23] to-[#FF7A45] py-5 text-center text-[#FBF7F0]">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-90">Live Queue Token</div>
              <div className="mt-1 text-5xl font-black tracking-tight">{slip.tokenNumber}</div>
            </div>
            <div className="space-y-2 p-5 text-xs">
              <div className="flex justify-between border-b border-dashed border-[#E8DFCF] pb-1.5"><span className="text-slate-600">Patient</span><strong className="text-[#141926]">{slip.patientName}</strong></div>
              <div className="flex justify-between border-b border-dashed border-[#E8DFCF] pb-1.5"><span className="text-slate-600">UHID</span><strong className="font-mono text-[#B8300E]">{slip.uhid || "—"}</strong></div>
              <div className="flex justify-between border-b border-dashed border-[#E8DFCF] pb-1.5"><span className="text-slate-600">Doctor</span><strong className="text-[#141926]">{slip.doctorName || "—"}</strong></div>
              <div className="flex justify-between border-b border-dashed border-[#E8DFCF] pb-1.5"><span className="text-slate-600">Room / Suite</span><strong className="text-[#141926]">{slip.room || "—"}</strong></div>
              <div className="flex justify-between border-b border-dashed border-[#E8DFCF] pb-1.5"><span className="text-slate-600">Slot</span><strong className="text-[#141926]">{slip.date || "Today"} · {slip.timeSlot || "—"}</strong></div>
              <div className="flex justify-between"><span className="text-slate-600">Payment</span><strong className="text-[#141926]">{slip.paymentStatus || "PENDING"}</strong></div>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-[#E8DFCF] bg-[#FFF4E6] px-5 py-3">
              <span className="text-[10px] font-semibold text-[#7A220C]">Help: {CLINIC_RECEPTION_PHONE}</span>
              <button type="button" onClick={printSlip} className="inline-flex items-center gap-1.5 rounded-xl bg-[#141926] px-4 py-2 text-xs font-bold text-[#FBF7F0] hover:bg-[#F04E23] transition cursor-pointer">
                <Printer className="h-3.5 w-3.5" />Print Slip
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
