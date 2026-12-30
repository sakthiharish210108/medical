import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, Clock, RefreshCw, Sparkles, Building2, AlertTriangle } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { StatusBadge } from "@/components/StatusBadge";

interface PublicQueuePayload {
  date: string;
  updatedAt: string;
  nowServing: Array<{
    tokenNumber: string;
    priority: string;
    mode: string;
    doctorName: string;
    specialty: string;
    room: string;
  }>;
  waiting: Array<{
    tokenNumber: string;
    status: string;
    priority: string;
    timeSlot: string;
    doctorName: string;
    specialty: string;
    room: string;
  }>;
  totalWaiting: number;
  completedToday: number;
  skippedTokens: string[];
  doctors: Array<{
    name: string;
    specialty: string;
    room: string;
    availabilityStatus: string;
  }>;
  forecast: {
    estimatedMinutes: number;
    flowStatus: string;
    forecastLabel: string;
  };
}

export default function QueueDisplayPage() {
  const [data, setData] = useState<PublicQueuePayload | null>(null);
  const [clock, setClock] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const loadQueue = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/queue/public", { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
    const poll = setInterval(loadQueue, 4000);
    const tick = setInterval(() => {
      setClock(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    }, 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [loadQueue]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0C101A] via-[#141926] to-[#0C101A] p-6 text-white sm:p-8">
      {/* Header */}
      <header className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-5">
        <Link to="/" className="shrink-0">
          <BrandLogo subtitle="Live Waiting Room Token Board" />
        </Link>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#C4320F]/80 px-4 py-2 text-xs font-semibold text-white ring-1 ring-[#FF9A6E]/50">
            <Sparkles className="h-3.5 w-3.5 text-[#FFD8C8]" />
            AI Flow: {data?.forecast.flowStatus || "Syncing..."} · Avg Wait ~
            {data?.forecast.estimatedMinutes ?? 0}m
          </div>
          <div className="rounded-full bg-white/10 px-4 py-2 font-mono text-sm font-bold text-[#FFF4E6]">
            {clock || "--:--:--"}
          </div>
          <button
            onClick={loadQueue}
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full bg-white/10 p-3 text-[#FBF7F0] hover:bg-white/20 cursor-pointer"
            title="Refresh now"
            aria-label="Refresh queue display"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
          <Link
            to="/login"
            className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-white px-5 py-2 text-xs font-bold text-[#141926] hover:bg-[#FFF4E6]"
          >
            Portal Login
          </Link>
        </div>
      </header>

      {/* Main Display Grid */}
      <main className="mx-auto mt-7 grid max-w-7xl gap-6 lg:grid-cols-12">
        {/* Now Serving Spotlight */}
        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-white/20 bg-white/10 p-6 backdrop-blur-md">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#FF7A45]">
                <Activity className="h-4 w-4 text-emerald-300" />
                Now Serving
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-2.5 py-1 text-[11px] font-bold text-emerald-200">
                <span className="h-2 w-2 rounded-full bg-emerald-300 animate-pulse-soft" />
                LIVE SYNC
              </span>
            </div>

            <div className="mt-5 space-y-4">
              {data && data.nowServing.length > 0 ? (
                data.nowServing.map((item) => (
                  <div
                    key={item.tokenNumber}
                    className="rounded-2xl bg-gradient-to-r from-[#F04E23] to-[#D63B13] p-5 shadow-xl"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-5xl font-black tracking-tight text-white">
                        {item.tokenNumber}
                      </span>
                      <div className="text-right">
                        <div className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-xs font-bold text-white">
                          <Building2 className="h-3.5 w-3.5" />
                          {item.room}
                        </div>
                        <div className="mt-2 text-xs font-semibold text-[#FFEAE3]">
                          {item.mode === "TELEMEDICINE" ? "Telemedicine" : "In-Clinic"}
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 border-t border-white/20 pt-3">
                      <div className="text-base font-bold text-white">{item.doctorName}</div>
                      <div className="text-xs text-[#FFEAE3]">{item.specialty}</div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-white/25 p-10 text-center text-[#FBF7F0]/80">
                  <div className="text-4xl font-black text-white/90">—</div>
                  <p className="mt-2 text-sm">Waiting for next token call...</p>
                </div>
              )}
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-2xl bg-black/20 p-4">
                <div className="text-3xl font-extrabold text-white">
                  {data?.totalWaiting ?? 0}
                </div>
                <div className="mt-1 text-xs font-medium text-[#FF7A45]">Patients Waiting</div>
              </div>
              <div className="rounded-2xl bg-black/20 p-4">
                <div className="text-3xl font-extrabold text-emerald-300">
                  {data?.completedToday ?? 0}
                </div>
                <div className="mt-1 text-xs font-medium text-[#FF7A45]">Completed Today</div>
              </div>
            </div>
          </div>

          {/* Doctor Room Status */}
          <div className="mt-6 rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-md">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-[#FF7A45]">
              Doctor Suite Status
            </h2>
            <div className="space-y-2.5">
              {data?.doctors.map((doc) => (
                <div
                  key={`${doc.name}-${doc.room}`}
                  className="flex items-center justify-between rounded-xl bg-black/20 px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-bold text-white">{doc.name}</div>
                    <div className="text-xs text-[#FFD8C8]">
                      {doc.specialty} · {doc.room}
                    </div>
                  </div>
                  <StatusBadge status={doc.availabilityStatus} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Upcoming Queue Table */}
        <div className="lg:col-span-7">
          <div className="rounded-3xl border border-white/20 bg-white/95 p-6 text-slate-900 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-extrabold text-[#141926]">Upcoming Token Queue</h2>
                <p className="text-xs text-slate-600">
                  Please watch for your token number &amp; proceed to the assigned suite room.
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFEAE3] px-3 py-1 text-xs font-bold text-[#F04E23]">
                <Clock className="h-3.5 w-3.5" />
                Forecast: {data?.forecast.forecastLabel || "Zero Bottlenecks"}
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {data && data.waiting.length > 0 ? (
                data.waiting.map((item, idx) => (
                  <div
                    key={`${item.tokenNumber}-${idx}`}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
                      idx === 0
                        ? "border-[#F04E23]/40 bg-[#FFEAE3]/60"
                        : "border-slate-200 bg-[#FBF7F0]"
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <span
                        className={`rounded-xl px-4 py-2 text-2xl font-black ${
                          item.priority === "EMERGENCY"
                            ? "bg-rose-600 text-white"
                            : idx === 0
                            ? "bg-[#C4320F] text-white"
                            : "bg-[#141926] text-white"
                        }`}
                      >
                        {item.tokenNumber}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {item.doctorName}
                          </span>
                          {item.priority === "EMERGENCY" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                              <AlertTriangle className="h-3 w-3" />
                              EMERGENCY
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-600">
                          {item.specialty} · <span className="font-semibold">{item.room}</span> ·{" "}
                          {item.timeSlot}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {idx === 0 && (
                        <span className="rounded-full bg-[#C4320F] px-2.5 py-1 text-[11px] font-bold text-white">
                          NEXT UP
                        </span>
                      )}
                      <StatusBadge status={item.status} />
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 py-14 text-center text-sm text-slate-600">
                  No tokens currently waiting in the queue.
                </div>
              )}
            </div>

            {data && data.skippedTokens.length > 0 && (
              <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  Skipped Tokens (Please Check at Reception Desk)
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {data.skippedTokens.map((t) => (
                    <span
                      key={t}
                      className="rounded-lg border border-amber-300 bg-white px-3 py-1 text-sm font-bold text-amber-800"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-600">
              <span>Privacy Protected: no patient names, phone numbers, or medical data shown.</span>
              <span>Auto-syncing every 4s</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
