import React, { useCallback, useEffect, useState } from "react";
import { Clock, RefreshCw, Sparkles } from "lucide-react";
import { DoctorDetailCard, DoctorInfo } from "@/components/DoctorDetailCard";
import { DoctorInfoChart } from "@/components/DoctorInfoChart";
import { StatusBadge } from "@/components/StatusBadge";

interface AppointmentRow {
  id: string;
  tokenNumber: string;
  date: string;
  timeSlot: string;
  mode: string;
  status: string;
  priority: string;
  paymentStatus: string;
  doctor: DoctorInfo | null;
  patient: { name: string; uhid: string } | null;
}

interface QueueStats {
  nowServingToken: string;
  nextToken: string;
  inQueueCount: number;
  forecast: {
    estimatedMinutes: number;
    flowStatus: string;
    forecastLabel: string;
  };
}

export default function PatientQueuePage() {
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [doctors, setDoctors] = useState<DoctorInfo[]>([]);
  const [stats, setStats] = useState<QueueStats | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [aptRes, docRes] = await Promise.all([
        fetch("/api/appointments", { cache: "no-store" }),
        fetch("/api/doctors", { cache: "no-store" }),
      ]);
      if (aptRes.ok) {
        const data = await aptRes.json();
        setAppointments(data.appointments || []);
        setStats(data.queueStats || null);
      }
      if (docRes.ok) {
        const dData = await docRes.json();
        setDoctors(dData.doctors || []);
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  async function cancelBooking(id: string) {
    await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CANCELLED" }),
    });
    await load();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Live Clinic Token Queue
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time MySQL-backed queue synced every 5 seconds with complete doctor check-in
            details.
          </p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#141926] hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Sync Now
        </button>
      </div>

      {/* AI Wait-Time Predictor Banner */}
      <div className="grid gap-4 rounded-3xl bg-gradient-to-r from-[#141926] via-[#1C2438] to-[#2A1D21] p-6 text-white sm:grid-cols-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#FBF7F0] flex items-center gap-1">
            <Sparkles className="h-3.5 w-3.5" />
            AI Flow Predictor
          </div>
          <div className="mt-1 text-lg font-extrabold">
            {stats?.forecast.flowStatus || "Smooth Flow"}
          </div>
          <div className="text-xs text-[#FBF7F0]/80">
            {stats?.forecast.forecastLabel || "Zero Bottlenecks"}
          </div>
        </div>
        <div className="rounded-2xl bg-white/10 p-3.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#FF7A45]">
            Now Serving
          </div>
          <div className="mt-1 text-2xl font-black">
            {stats?.nowServingToken || "—"}
          </div>
        </div>
        <div className="rounded-2xl bg-white/10 p-3.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#FF7A45]">
            In Queue
          </div>
          <div className="mt-1 text-2xl font-black">{stats?.inQueueCount ?? 0}</div>
        </div>
        <div className="rounded-2xl bg-[#F04E23]/60 p-3.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#FFEAE3] flex items-center justify-center gap-1">
            <Clock className="h-3 w-3" /> Est. Wait
          </div>
          <div className="mt-1 text-2xl font-black">
            ~{stats?.forecast.estimatedMinutes ?? 0}m
          </div>
        </div>
      </div>

      {/* Patient's Own Tokens + Doctor Details */}
      <div className="space-y-4">
        {appointments.map((apt) => (
          <div
            key={apt.id}
            className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="rounded-xl bg-[#141926] px-4 py-2 text-2xl font-black text-white">
                  {apt.tokenNumber}
                </span>
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {apt.patient?.name}{" "}
                    <span className="font-mono text-xs text-slate-600">
                      ({apt.patient?.uhid})
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    Slot: {apt.timeSlot} · Desk Payment:{" "}
                    <span className="font-semibold">{apt.paymentStatus}</span>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {apt.priority === "EMERGENCY" && <StatusBadge status="EMERGENCY" />}
                <StatusBadge status={apt.mode} />
                <StatusBadge status={apt.status} />
                {apt.status === "BOOKED" && (
                  <button
                    onClick={() => cancelBooking(apt.id)}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>

            {apt.doctor && <DoctorDetailCard doctor={apt.doctor} compact />}
          </div>
        ))}

        {appointments.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
            No appointments scheduled for today yet.
          </div>
        )}
      </div>

      {/* Full Doctor Information Chart for all clinic doctors */}
      {doctors.length > 0 && (
        <DoctorInfoChart
          doctors={doctors}
          title="All Clinic Doctors — Complete Details"
        />
      )}
    </div>
  );
}
