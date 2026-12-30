import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  IndianRupee,
  RefreshCw,
  Video,
} from "lucide-react";
import { CLINIC_TIME_SLOTS, getTodayDateString } from "@/lib/queue";
import { StatusBadge } from "@/components/StatusBadge";

interface DoctorProfile {
  name: string;
  specialty: string;
  qualification: string;
  room: string;
  consultationFee: number;
  availabilityStatus: string;
}

interface SlotAppointment {
  id: string;
  tokenNumber: string;
  timeSlot: string;
  mode: string;
  status: string;
  patient: { name: string; uhid: string } | null;
}

const AVAILABILITY_OPTIONS = [
  { value: "AVAILABLE", label: "Available", desc: "Ready to receive patients" },
  { value: "IN_CONSULTATION", label: "In Consultation", desc: "Currently seeing a patient" },
  { value: "ON_BREAK", label: "On Break", desc: "Short pause between slots" },
  { value: "OFFLINE", label: "Offline", desc: "Not accepting walk-ins" },
] as const;

export default function DoctorSchedulePage() {
  const [doctor, setDoctor] = useState<DoctorProfile | null>(null);
  const [appointments, setAppointments] = useState<SlotAppointment[]>([]);
  const [date, setDate] = useState(getTodayDateString());
  const [savingStatus, setSavingStatus] = useState(false);
  const [toast, setToast] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [sesRes, aptRes] = await Promise.all([
        fetch("/api/auth/session", { cache: "no-store" }),
        fetch(`/api/appointments?date=${encodeURIComponent(date)}`, {
          cache: "no-store",
        }),
      ]);
      if (sesRes.ok) {
        const sData = await sesRes.json();
        if (sData.user) setDoctor(sData.user);
      }
      if (aptRes.ok) {
        const aData = await aptRes.json();
        setAppointments(aData.appointments || []);
      }
    } finally {
      setRefreshing(false);
    }
  }, [date]);

  useEffect(() => {
    load();
  }, [load]);

  async function changeAvailability(nextStatus: string) {
    setSavingStatus(true);
    try {
      const res = await fetch("/api/doctors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ availabilityStatus: nextStatus }),
      });
      if (res.ok) {
        setDoctor((prev) =>
          prev ? { ...prev, availabilityStatus: nextStatus } : prev
        );
        setToast(`Availability updated to ${nextStatus.replaceAll("_", " ")}.`);
        setTimeout(() => setToast(""), 3000);
      }
    } finally {
      setSavingStatus(false);
    }
  }

  const slotMap = new Map<string, SlotAppointment>();
  for (const apt of appointments) {
    if (apt.status !== "CANCELLED") {
      slotMap.set(apt.timeSlot, apt);
    }
  }

  const bookedCount = slotMap.size;
  const openCount = CLINIC_TIME_SLOTS.length - bookedCount;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#141926]">My Schedule</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your live availability status and inspect booked vs. open consultation slots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#141926]"
          />
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#141926] hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {toast && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {toast}
        </div>
      )}

      {/* Availability Switcher + Profile Summary */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-8">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#141926]">
            <CalendarClock className="h-4 w-4 text-[#F04E23]" />
            Live Availability Status
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {AVAILABILITY_OPTIONS.map((opt) => {
              const active = doctor?.availabilityStatus === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={savingStatus}
                  onClick={() => changeAvailability(opt.value)}
                  className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                    active
                      ? "border-[#F04E23] bg-[#FFEAE3] ring-2 ring-[#F04E23]/15"
                      : "border-slate-200 bg-[#FBF7F0] hover:border-slate-300"
                  }`}
                >
                  <div className="text-xs font-bold text-[#141926]">{opt.label}</div>
                  <div className="mt-0.5 text-[11px] text-slate-600">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-[#141926] p-5 text-white lg:col-span-4 space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#FF7A45]">
            Clinic Details
          </div>
          <div className="text-base font-bold">{doctor?.name || "Attending Physician"}</div>
          <div className="text-xs text-[#FBF7F0]/85">
            {doctor?.qualification} · {doctor?.specialty}
          </div>
          <div className="flex flex-wrap gap-3 pt-2 text-xs text-[#FFEAE3]">
            <span className="inline-flex items-center gap-1">
              <Building2 className="h-3.5 w-3.5 text-[#FF7A45]" />
              {doctor?.room || "Suite 104"}
            </span>
            <span className="inline-flex items-center gap-1">
              <IndianRupee className="h-3.5 w-3.5 text-[#FF7A45]" />
              ₹{doctor?.consultationFee ?? 400} (0% GST)
            </span>
          </div>
        </div>
      </div>

      {/* Slot Grid */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#141926] flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#F04E23]" />
            Slot Timeline ({date})
          </h2>
          <div className="flex gap-3 text-xs font-semibold">
            <span className="text-[#F04E23]">{bookedCount} Booked</span>
            <span className="text-emerald-800">{openCount} Open</span>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {CLINIC_TIME_SLOTS.map((slot) => {
            const apt = slotMap.get(slot);
            if (!apt) {
              return (
                <div
                  key={slot}
                  className="flex items-center justify-between rounded-xl border border-dashed border-slate-200 bg-[#FBF7F0] px-3 py-2.5 text-xs"
                >
                  <span className="font-semibold text-slate-600">{slot}</span>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    Open
                  </span>
                </div>
              );
            }

            return (
              <Link
                key={slot}
                to={`/doctor/consultation/${apt.id}`}
                className="flex flex-col gap-1.5 rounded-xl border border-[#F5D5C8] bg-white px-3 py-2.5 text-xs shadow-xs transition hover:border-[#F04E23]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#141926]">{slot}</span>
                  <span className="inline-flex items-center gap-1 rounded bg-[#141926] px-1.5 py-0.5 text-[10px] font-bold text-[#FBF7F0]">
                    {apt.mode === "TELEMEDICINE" && <Video className="h-2.5 w-2.5" />}
                    {apt.tokenNumber}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-slate-700">
                    {apt.patient?.name}
                  </span>
                  <StatusBadge status={apt.status} />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
