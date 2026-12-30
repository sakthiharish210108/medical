import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  IdCard,
  Megaphone,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  SkipForward,
  UserCheck,
  Video,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { TokenSlipButton } from "@/components/TokenSlipButton";
import { PatientIdCardData, PatientIdCardModal } from "@/components/PatientIdCardModal";
import { buildWhatsAppLink, CLINIC_NAME } from "@/lib/clinic";

interface QueueItem {
  id: string;
  tokenNumber: string;
  timeSlot: string;
  mode: string;
  visitSource: string;
  patientType: string;
  status: string;
  priority: string;
  paymentStatus: string;
  paymentMode: string;
  doctor: { name: string; specialty: string; room: string; consultationFee: number } | null;
  patient: { id?: string; name: string; uhid: string; phone: string; allergies: string[] } | null;
}

type VisitTab = "ALL" | "PRE_BOOKED" | "WALK_IN" | "TELEMEDICINE";

export default function ReceptionQueuePage() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [visitTab, setVisitTab] = useState<VisitTab>("ALL");
  const [selectedPayMode, setSelectedPayMode] = useState<"UPI" | "CASH" | "CARD">("UPI");
  const [idCardData, setIdCardData] = useState<PatientIdCardData | null>(null);
  const [cardError, setCardError] = useState("");

  async function openIdCard(patientId: string, appointmentId: string) {
    setCardError("");
    try {
      const res = await fetch(
        `/api/patients/${encodeURIComponent(patientId)}/id-card?appointmentId=${encodeURIComponent(
          appointmentId
        )}`
      );
      const json = await res.json();
      if (!res.ok || !json.idCard) {
        setCardError(json.error || "Unable to load Patient ID Card.");
        return;
      }
      setIdCardData(json.idCard);
    } catch {
      setCardError("Network error while loading Patient ID Card.");
    }
  }

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/appointments", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setItems(data.appointments || []);
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);

  async function updateItem(
    id: string,
    payload: Partial<{
      status: string;
      priority: string;
      paymentStatus: string;
      paymentMode: string;
      paidAmount: number;
    }>
  ) {
    await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await load();
  }

  const filtered = items.filter((item) => {
    if (visitTab === "TELEMEDICINE") return item.mode === "TELEMEDICINE";
    if (visitTab === "WALK_IN") return item.visitSource === "WALK_IN";
    if (visitTab === "PRE_BOOKED")
      return item.visitSource !== "WALK_IN" && item.mode !== "TELEMEDICINE";
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#141926]">
            Live Queue Controls
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Check-In, Call Next, Skip / Re-Enter, Emergency Priority, WhatsApp alerts, and payment
            mode tracking.
          </p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#141926] hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Sync Live Queue
        </button>
      </div>

      {/* Visit Type Filter + Default Payment Mode */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3">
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
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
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

        <div className="flex items-center gap-1.5 text-xs">
          <span className="font-semibold text-slate-600">Collect via:</span>
          {(["UPI", "CASH", "CARD"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setSelectedPayMode(m)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                selectedPayMode === m
                  ? "bg-[#FF7A45] text-[#0C101A]"
                  : "bg-[#FBF7F0] text-slate-600"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {cardError && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{cardError}</span>
        </div>
      )}

      <div className="space-y-3">
        {filtered.map((item) => (
          <div
            key={item.id}
            className={`rounded-2xl border bg-white p-4 shadow-xs transition ${
              item.priority === "EMERGENCY"
                ? "border-rose-300 ring-1 ring-rose-200"
                : item.status === "IN_CONSULTATION"
                ? "border-[#F04E23]/40 bg-[#FFEAE3]/20"
                : item.status === "COMPLETED"
                ? "border-slate-200/80 bg-slate-50/70"
                : "border-slate-200"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span
                  className={`rounded-xl px-3.5 py-2 text-xl font-black text-white ${
                    item.status === "COMPLETED"
                      ? "bg-slate-400"
                      : item.priority === "EMERGENCY"
                      ? "bg-rose-600"
                      : item.status === "IN_CONSULTATION"
                      ? "bg-[#F04E23]"
                      : "bg-[#141926]"
                  }`}
                >
                  {item.tokenNumber}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#141926]">
                      {item.patient?.name}
                    </span>
                    <span className="font-mono text-xs text-slate-600">
                      {item.patient?.uhid}
                    </span>
                    <StatusBadge status={item.mode} />
                    <StatusBadge status={item.status} />
                    <StatusBadge status={item.paymentStatus} />
                    {item.paymentStatus === "PAID" && item.paymentMode !== "NONE" && (
                      <span className="rounded-full bg-[#FFF4E6] px-2 py-0.5 text-[10px] font-bold text-[#9E2A0E] border border-[#F6C8A8]">
                        {item.paymentMode}
                      </span>
                    )}
                    {item.priority === "EMERGENCY" && <StatusBadge status="EMERGENCY" />}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    {item.doctor?.name} ({item.doctor?.room}) · Slot {item.timeSlot} ·{" "}
                    {item.visitSource === "WALK_IN" ? "Direct Walk-In" : "Pre-booked"}
                  </div>
                  {item.patient?.allergies && item.patient.allergies.length > 0 && (
                    <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-rose-700">
                      <AlertTriangle className="h-3 w-3" />
                      Allergies: {item.patient.allergies.join(", ")}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {item.status === "BOOKED" && (
                  <button
                    onClick={() => updateItem(item.id, { status: "CHECKED_IN" })}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#FFF4E6] px-3 py-1.5 text-xs font-bold text-[#141926] hover:bg-[#FBE2CE] cursor-pointer"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Check-In
                  </button>
                )}

                {item.status === "SKIPPED" && (
                  <button
                    onClick={() => updateItem(item.id, { status: "CHECKED_IN" })}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#141926] px-3 py-1.5 text-xs font-bold text-[#FBF7F0] hover:bg-[#0C101A] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Re-Enter Queue
                  </button>
                )}

                {item.status === "CHECKED_IN" && (
                  <button
                    onClick={() => updateItem(item.id, { status: "IN_CONSULTATION" })}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#C4320F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#A3280B] cursor-pointer"
                  >
                    <Megaphone className="h-3.5 w-3.5" />
                    Call Next
                  </button>
                )}

                {item.status === "IN_CONSULTATION" && (
                  <button
                    onClick={() => updateItem(item.id, { status: "COMPLETED" })}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Complete
                  </button>
                )}

                {item.status !== "COMPLETED" && item.status !== "CANCELLED" && (
                  <>
                    <button
                      onClick={() => updateItem(item.id, { status: "SKIPPED" })}
                      className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      Skip
                    </button>
                    <button
                      onClick={() =>
                        updateItem(item.id, {
                          priority:
                            item.priority === "EMERGENCY" ? "NORMAL" : "EMERGENCY",
                        })
                      }
                      className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                        item.priority === "EMERGENCY"
                          ? "border-slate-200 bg-slate-100 text-slate-700"
                          : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                      }`}
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {item.priority === "EMERGENCY" ? "Clear" : "Emergency"}
                    </button>
                  </>
                )}

                <button
                  onClick={() =>
                    updateItem(item.id, {
                      paymentStatus: item.paymentStatus === "PAID" ? "PENDING" : "PAID",
                      paymentMode:
                        item.paymentStatus === "PAID" ? "NONE" : selectedPayMode,
                      paidAmount:
                        item.paymentStatus === "PAID"
                          ? 0
                          : item.doctor?.consultationFee ?? 400,
                    })
                  }
                  className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                    item.paymentStatus === "PAID"
                      ? "border-[#FF7A45]/60 bg-[#FFF4E6] text-[#9E2A0E]"
                      : "border-slate-200 bg-[#FBF7F0] text-slate-700 hover:border-[#141926]"
                  }`}
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  {item.paymentStatus === "PAID"
                    ? "Mark Pending"
                    : `Paid (${selectedPayMode})`}
                </button>

                <TokenSlipButton
                  compact
                  slip={{
                    tokenNumber: item.tokenNumber,
                    patientName: item.patient?.name || "Patient",
                    uhid: item.patient?.uhid,
                    doctorName: item.doctor?.name,
                    specialty: item.doctor?.specialty,
                    room: item.doctor?.room,
                    timeSlot: item.timeSlot,
                    mode: item.mode,
                    paymentStatus: item.paymentStatus,
                  }}
                />

                {(item.patient?.id || item.patient?.uhid) && (
                  <button
                    type="button"
                    onClick={() =>
                      openIdCard(item.patient?.id || item.patient?.uhid || "", item.id)
                    }
                    title="Print QR Patient ID Card"
                    className="inline-flex items-center gap-2 rounded-lg border border-[#F5D5C8] bg-[#FFF4E6] px-2.5 py-1.5 text-xs font-bold text-[#141926] hover:bg-[#FFEAE3] cursor-pointer"
                  >
                    <IdCard className="h-3.5 w-3.5 text-[#F04E23]" />
                    View ID Card
                  </button>
                )}

                <a
                  href={buildWhatsAppLink(
                    item.patient?.phone || "6382724913",
                    `${CLINIC_NAME}: Token ${item.tokenNumber} for ${item.patient?.name} (${item.doctor?.name}, Room ${item.doctor?.room}) — Status: ${item.status}.`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  title="Send WhatsApp Token Alert"
                  className="inline-flex items-center justify-center rounded-lg bg-emerald-700 p-1.5 text-white hover:bg-emerald-800"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
            No appointments match this filter right now.
          </div>
        )}
      </div>

      {idCardData && (
        <PatientIdCardModal data={idCardData} onClose={() => setIdCardData(null)} />
      )}
    </div>
  );
}
