import React, { useState } from "react";
import {
  Award,
  BadgeCheck,
  Building2,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Globe,
  Phone,
  Stethoscope,
} from "lucide-react";
import { DoctorInfo } from "./DoctorDetailCard";
import { StatusBadge } from "./StatusBadge";
import { ALLOWED_DEMO_PHONES } from "@/lib/clinic";

export function DoctorInfoChart({
  doctors,
  selectedDoctorId,
  onBookDoctor,
  title = "Full Doctor Information Chart",
}: {
  doctors: DoctorInfo[];
  selectedDoctorId?: string;
  onBookDoctor?: (doctorId: string) => void;
  title?: string;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="rounded-3xl border border-[#E8DFCF] bg-white p-5 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-[#141926] flex items-center gap-2">
            <Stethoscope className="h-4 w-4 text-[#F04E23]" />
            {title}
          </h2>
          <p className="text-xs text-slate-600">
            Complete credentials, suite rooms, 0% GST consultation fees, timings, live queue wait,
            and profiles for every doctor.
          </p>
        </div>
        <span className="rounded-full border border-[#F5D5C8] bg-[#FFF4E6] px-3 py-1 text-[11px] font-bold text-[#B8300E]">
          {doctors.length} Specialist{doctors.length === 1 ? "" : "s"}
        </span>
      </div>

      {/* Structured Comparison Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E8DFCF]">
        <table className="w-full min-w-[760px] text-xs">
          <thead className="bg-[#141926] text-[#FBF7F0]">
            <tr>
              <th className="px-3.5 py-2.5 text-left font-bold">Doctor</th>
              <th className="px-3.5 py-2.5 text-left font-bold">Specialty &amp; Qualification</th>
              <th className="px-3.5 py-2.5 text-center font-bold">Exp.</th>
              <th className="px-3.5 py-2.5 text-center font-bold">Room</th>
              <th className="px-3.5 py-2.5 text-right font-bold">Fee (0% GST)</th>
              <th className="px-3.5 py-2.5 text-left font-bold">Timings</th>
              <th className="px-3.5 py-2.5 text-center font-bold">Live Status</th>
              <th className="px-3.5 py-2.5 text-center font-bold">Queue Wait</th>
              {onBookDoctor && <th className="px-3.5 py-2.5 text-center font-bold">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8DFCF]/70">
            {doctors.map((d) => {
              const isExpanded = expandedId === d.id;
              const isSelected = selectedDoctorId === d.id;
              return (
                <React.Fragment key={d.id}>
                  <tr
                    className={`transition ${
                      isSelected ? "bg-[#FFEAE3]/50" : "hover:bg-[#FBF7F0]"
                    }`}
                  >
                    <td className="px-3.5 py-3">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : d.id)}
                        className="flex items-center gap-1.5 text-left font-bold text-[#141926] hover:text-[#F04E23] cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[#F04E23]" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                        )}
                        <span>{d.name}</span>
                      </button>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="font-semibold text-[#B8300E]">{d.specialty}</div>
                      <div className="text-[11px] text-slate-600">{d.qualification}</div>
                    </td>
                    <td className="px-3.5 py-3 text-center font-semibold text-[#141926]">
                      {d.experienceYears} yrs
                    </td>
                    <td className="px-3.5 py-3 text-center font-medium">
                      {d.roomNumber || d.room}
                    </td>
                    <td className="px-3.5 py-3 text-right font-extrabold text-[#141926]">
                      ₹{d.consultationFee}
                      <span className="block text-[9.5px] font-semibold text-emerald-800">
                        0% GST Exempt
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-[11px] text-slate-600">
                      {(d.availableTimeSlots || []).slice(0, 2).join(" / ")}
                    </td>
                    <td className="px-3.5 py-3 text-center">
                      <StatusBadge status={d.liveStatus || d.availabilityStatus} />
                    </td>
                    <td className="px-3.5 py-3 text-center">
                      <div className="font-bold text-[#141926]">
                        ~{d.estimatedWaitMinutes ?? 0}m
                      </div>
                      <div className="text-[10px] text-slate-600">
                        {d.currentQueueCount ?? 0} in queue
                      </div>
                    </td>
                    {onBookDoctor && (
                      <td className="px-3.5 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => onBookDoctor(d.id)}
                          className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                            isSelected
                              ? "bg-[#C4320F] text-white"
                              : "bg-[#141926] text-[#FBF7F0] hover:bg-[#F04E23]"
                          }`}
                        >
                          {isSelected ? "Selected" : "Book"}
                        </button>
                      </td>
                    )}
                  </tr>

                  {isExpanded && (
                    <tr className="bg-[#FFF4E6]/50">
                      <td colSpan={onBookDoctor ? 9 : 8} className="px-4 py-4">
                        <div className="grid gap-3 md:grid-cols-3 text-xs">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5 font-bold text-[#141926]">
                              <BadgeCheck className="h-3.5 w-3.5 text-[#F04E23]" />
                              Registration: <span className="font-mono text-[#B8300E]">{d.registrationNo || "TNMC-2020-0000"}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-slate-700">
                              <Globe className="h-3.5 w-3.5 text-[#141926]" />
                              Languages: {(d.languages || ["English", "Tamil"]).join(", ")}
                            </div>
                            <div className="flex items-center gap-1.5 text-slate-700">
                              <Award className="h-3.5 w-3.5 text-[#F04E23]" />
                              Avg Consult: {d.avgConsultMinutes ?? 10} mins
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5 font-bold text-[#141926]">
                              <Calendar className="h-3.5 w-3.5 text-[#F04E23]" />
                              Available Days: {(d.availableDays || []).join(", ")}
                            </div>
                            <div className="flex items-center gap-1.5 text-slate-700">
                              <Clock className="h-3.5 w-3.5 text-[#141926]" />
                              Slots: {(d.availableTimeSlots || []).join(" · ")}
                            </div>
                            <div className="flex items-center gap-1.5 text-slate-700">
                              <Building2 className="h-3.5 w-3.5 text-[#F04E23]" />
                              Suite: {d.roomNumber || d.room}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <p className="text-[11px] leading-relaxed text-slate-700">
                              {d.bio || "Experienced outpatient specialist at AuraCare AI Clinic."}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#141926]">
                              <Phone className="h-3 w-3 text-[#F04E23]" />
                              <span>Direct: {d.phone || ALLOWED_DEMO_PHONES[1]}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Expandable Clinic Helpline Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F5D5C8] bg-[#FFF4E6] px-4 py-2.5 text-[11px] text-[#7A220C]">
        <span className="font-bold">Clinic Helpdesk Numbers:</span>
        <div className="flex flex-wrap gap-3 font-mono font-semibold">
          {ALLOWED_DEMO_PHONES.map((ph) => (
            <a key={ph} href={`tel:${ph}`} className="hover:text-[#F04E23]">
              {ph}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
