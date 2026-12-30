import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  IdCard,
  Phone,
  Printer,
  RefreshCw,
  Search,
  UserPlus,
} from "lucide-react";
import { Link } from "react-router-dom";
import { PatientIdCardData, PatientIdCardModal } from "@/components/PatientIdCardModal";
import { ALLOWED_DEMO_PHONES } from "@/lib/clinic";

interface PatientSummaryRow {
  id: string;
  uhid: string;
  phone: string;
  name: string;
  age: number;
  gender: string;
  bloodGroup: string;
  allergies: string[];
  latestAppointmentId: string | null;
  latestTokenNumber: string;
  lastDoctorName: string;
  doctorRoom: string;
  diseaseType: string;
  symptoms: string;
  bloodPressure: string;
  bloodSugar: string;
}

export default function ReceptionIdCardsPage() {
  const [patients, setPatients] = useState<PatientSummaryRow[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cardLoadingId, setCardLoadingId] = useState("");
  const [idCardData, setIdCardData] = useState<PatientIdCardData | null>(null);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/patients", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to load patient ID cards.");
        return;
      }
      setPatients(json.patients || []);
    } catch {
      setError("Network error while loading patient records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter((p) => {
      return (
        p.name.toLowerCase().includes(q) ||
        p.uhid.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        (p.latestTokenNumber || "").toLowerCase().includes(q) ||
        (p.diseaseType || "").toLowerCase().includes(q)
      );
    });
  }, [patients, query]);

  async function openCard(p: PatientSummaryRow) {
    setError("");
    setCardLoadingId(p.id);
    try {
      const qs = p.latestAppointmentId
        ? `?appointmentId=${encodeURIComponent(p.latestAppointmentId)}`
        : "";
      const res = await fetch(`/api/patients/${encodeURIComponent(p.id)}/id-card${qs}`);
      const json = await res.json();
      if (!res.ok || !json.idCard) {
        setError(json.error || "Could not load Patient ID Card.");
        return;
      }
      setIdCardData(json.idCard);
    } catch {
      setError("Network error while preparing Patient ID Card.");
    } finally {
      setCardLoadingId("");
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#141926] flex items-center gap-2">
            <IdCard className="h-6 w-6 text-[#F04E23]" />
            Patient ID Cards
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Search by name, token number, phone, or UHID to view, copy, download, or reprint any
            QR-enabled Patient ID Card.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadPatients}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8DFCF] bg-white px-3.5 py-2 text-xs font-bold text-[#141926] hover:border-[#F04E23] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link
            to="/reception/intake"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C4320F] px-4 py-2 text-xs font-bold text-white hover:bg-[#A3280B]"
          >
            <UserPlus className="h-3.5 w-3.5" />
            New Patient Entry
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="rounded-3xl border border-[#E8DFCF] bg-white p-4 sm:p-5 space-y-3 shadow-xs">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F04E23]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Name, Token (e.g. T-001), Phone, or UHID..."
            className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] py-2.5 pl-10 pr-4 text-sm text-[#141926] outline-none focus:border-[#F04E23] focus:bg-white"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-semibold text-slate-600">Quick phone filters:</span>
          {ALLOWED_DEMO_PHONES.map((ph) => (
            <button
              key={ph}
              type="button"
              onClick={() => setQuery(ph)}
              className="rounded-full border border-[#E8DFCF] bg-[#FBF7F0] px-2.5 py-0.5 font-mono font-semibold text-[#141926] hover:border-[#F04E23] hover:text-[#B8300E] cursor-pointer"
            >
              {ph}
            </button>
          ))}
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="rounded-full px-2.5 py-0.5 font-bold text-[#B8300E] hover:underline cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Patient ID Cards Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((p) => (
          <div
            key={p.id}
            className="flex flex-col justify-between rounded-2xl border border-[#E8DFCF] bg-white p-5 shadow-xs transition hover:border-[#F04E23]/60"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-extrabold text-[#141926]">
                    {p.name}
                  </h2>
                  <div className="font-mono text-xs font-bold text-[#B8300E]">
                    {p.uhid}
                  </div>
                </div>
                {p.latestTokenNumber && (
                  <span className="shrink-0 rounded-lg bg-[#141926] px-2.5 py-1 text-xs font-black text-[#FBF7F0]">
                    {p.latestTokenNumber}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#FBF7F0] p-3 text-[11px]">
                <div>
                  <span className="block text-slate-600">Disease Type</span>
                  <strong className="text-[#141926]">{p.diseaseType || "Manual Entry"}</strong>
                </div>
                <div>
                  <span className="block text-slate-600">Blood Group</span>
                  <strong className="text-[#141926]">{p.bloodGroup || "—"}</strong>
                </div>
                <div>
                  <span className="block text-slate-600">BP</span>
                  <strong className="text-[#141926]">{p.bloodPressure || "—"}</strong>
                </div>
                <div>
                  <span className="block text-slate-600">Blood Sugar</span>
                  <strong className="text-[#141926]">{p.bloodSugar || "—"}</strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <a
                  href={`tel:${p.phone}`}
                  className="inline-flex items-center gap-1 font-mono font-semibold text-[#141926] hover:text-[#F04E23]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#F04E23]" />
                  {p.phone}
                </a>
                <span className="text-[11px] text-slate-600">
                  {p.lastDoctorName || "Unassigned"}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={cardLoadingId === p.id}
              onClick={() => openCard(p)}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#141926] py-2.5 text-xs font-bold text-[#FBF7F0] transition hover:bg-[#F04E23] disabled:opacity-60 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              {cardLoadingId === p.id ? "Preparing Card..." : "View / Print ID Card"}
            </button>
          </div>
        ))}
      </div>

      {!loading && filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#E8DFCF] bg-white p-10 text-center text-sm text-slate-600">
          No patient ID cards match &ldquo;{query}&rdquo;. Try searching by name, token number, or
          phone number.
        </div>
      )}

      {idCardData && (
        <PatientIdCardModal data={idCardData} onClose={() => setIdCardData(null)} />
      )}
    </div>
  );
}
