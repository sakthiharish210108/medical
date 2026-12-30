import React from "react";
import { Award, Building2, IndianRupee, Stethoscope } from "lucide-react";
import { StatusBadge } from "./StatusBadge";

export interface DoctorInfo {
  id: string;
  name: string;
  qualification: string;
  specialty: string;
  experienceYears: number;
  room: string;
  roomNumber?: string;
  consultationFee: number;
  availabilityStatus: string;
  liveStatus?: string;
  avatarUrl?: string;
  registrationNo?: string;
  languages?: string[];
  availableDays?: string[];
  availableTimeSlots?: string[];
  currentQueueCount?: number;
  avgConsultMinutes?: number;
  estimatedWaitMinutes?: number;
  phone?: string;
  bio?: string;
}

export function DoctorDetailCard({
  doctor,
  selected = false,
  hideStatusBadge = false,
  onSelect,
}: {
  doctor: DoctorInfo;
  compact?: boolean;
  selected?: boolean;
  hideStatusBadge?: boolean;
  onSelect?: () => void;
}) {
  const initials = doctor.name
    .replace(/^Dr\.\s*/i, "")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      onClick={onSelect}
      className={`rounded-2xl border bg-white p-4 shadow-xs transition ${
        onSelect ? "cursor-pointer hover:border-[#F04E23]/60 hover:shadow-sm" : ""
      } ${
        selected ? "border-[#F04E23] ring-2 ring-[#F04E23]/15" : "border-[#E8DFCF]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {doctor.avatarUrl ? (
            <img
              src={doctor.avatarUrl}
              loading="lazy"
              alt={doctor.name}
              className="h-12 w-12 rounded-xl object-cover border border-[#E8DFCF] shrink-0"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#141926] to-[#F04E23] text-sm font-bold text-white">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-[#141926]">{doctor.name}</h3>
            <p className="truncate text-xs font-medium text-[#B8300E]">{doctor.qualification}</p>
            <p className="truncate text-xs text-slate-600 flex items-center gap-1 mt-0.5">
              <Stethoscope className="h-3.5 w-3.5 shrink-0" />
              {doctor.specialty}
            </p>
          </div>
        </div>
        {!hideStatusBadge && <StatusBadge status={doctor.availabilityStatus} />}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#E8DFCF]/60 pt-3 text-xs text-slate-600">
        <div className="flex items-center gap-1.5 rounded-lg bg-[#FBF7F0] px-2.5 py-1.5">
          <Building2 className="h-3.5 w-3.5 text-[#141926] shrink-0" />
          <span className="truncate font-medium">{doctor.room || "Suite 101"}</span>
        </div>
        <div className="flex items-center gap-1.5 rounded-lg bg-[#FBF7F0] px-2.5 py-1.5">
          <Award className="h-3.5 w-3.5 text-[#F04E23] shrink-0" />
          <span className="truncate font-medium">{doctor.experienceYears} yrs exp</span>
        </div>
        <div className="flex items-center gap-1.5 rounded-lg bg-[#FBF7F0] px-2.5 py-1.5">
          <IndianRupee className="h-3.5 w-3.5 text-emerald-800 shrink-0" />
          <span className="truncate font-semibold text-[#141926]">
            ₹{doctor.consultationFee}{" "}
            <span className="text-[10px] font-normal text-slate-600">(0% GST)</span>
          </span>
        </div>
      </div>
    </div>
  );
}
