import React from "react";
import { Video } from "lucide-react";

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    BOOKED: { label: "Booked", cls: "bg-[#FBF7F0] text-[#141926] border-[#E8DFCF]" },
    CHECKED_IN: { label: "Checked In", cls: "bg-[#FFF4E6] text-[#9E2A0E] border-[#F6C8A8]" },
    IN_CONSULTATION: { label: "In Consultation", cls: "bg-[#FFEAE3] text-[#B8300E] border-[#F9B9A6]" },
    COMPLETED: { label: "Completed", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
    SKIPPED: { label: "Skipped", cls: "bg-amber-50 text-amber-900 border-amber-300" },
    CANCELLED: { label: "Cancelled", cls: "bg-rose-50 text-rose-800 border-rose-200" },
    AVAILABLE: { label: "Available", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
    ON_BREAK: { label: "On Break", cls: "bg-[#FFF4E6] text-[#9E2A0E] border-[#F6C8A8]" },
    OFFLINE: { label: "Offline", cls: "bg-slate-100 text-slate-700 border-slate-300" },
    EMERGENCY: { label: "Emergency", cls: "bg-[#B8300E] text-white border-[#B8300E]" },
    NORMAL: { label: "Standard", cls: "bg-[#FBF7F0] text-slate-700 border-[#E8DFCF]" },
    PAID: { label: "Paid", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
    PENDING: { label: "Pending", cls: "bg-[#FFF4E6] text-[#9E2A0E] border-[#F6C8A8]" },
    RETURNING: { label: "Returning", cls: "bg-[#141926] text-[#FBF7F0] border-[#141926]" },
    NEW: { label: "New Patient", cls: "bg-[#FFEAE3] text-[#B8300E] border-[#F9B9A6]" },
    LOW: { label: "Low Urgency", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
    MODERATE: { label: "Moderate Urgency", cls: "bg-[#FFF4E6] text-[#9E2A0E] border-[#F6C8A8]" },
    HIGH: { label: "High Urgency", cls: "bg-[#FFEAE3] text-[#B8300E] border-[#F9B9A6]" },
    IN_CLINIC: { label: "In-Clinic", cls: "bg-[#141926] text-[#FBF7F0] border-[#141926]" },
    TELEMEDICINE: { label: "Telemedicine", cls: "bg-indigo-50 text-indigo-800 border-indigo-200" },
  };
  const entry = map[status] || {
    label: status.replaceAll("_", " "),
    cls: "bg-[#FBF7F0] text-[#141926] border-[#E8DFCF]",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap ${entry.cls}`}
    >
      {status === "TELEMEDICINE" && <Video className="h-3 w-3 shrink-0" />}
      {entry.label}
    </span>
  );
}
