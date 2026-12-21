import React, { useEffect, useState } from "react";
import { AlertTriangle, ExternalLink, Search, Users } from "lucide-react";

interface PatientRow {
  id: string;
  uhid: string;
  name: string;
  phone: string;
  age: number;
  gender: string;
  bloodGroup: string;
  allergies: string[];
  visitCount: number;
  lastVisitDate: string | null;
  lastDoctorName: string;
  labReports: Array<{ title: string; fileUrl: string }>;
}

export default function DoctorPatientsPage() {
  const [query, setQuery] = useState("");
  const [patients, setPatients] = useState<PatientRow[]>([]);

  async function loadPatients(q = "") {
    const res = await fetch(`/api/patients?q=${encodeURIComponent(q)}`);
    if (res.ok) {
      const data = await res.json();
      setPatients(data.patients || []);
    }
  }

  useEffect(() => {
    loadPatients();
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Patients &amp; Medical History
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Search returning patients by name, UHID, or mobile number to review allergy alerts and
          uploaded lab reports.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadPatients(query);
        }}
        className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-3"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by UHID (AC-2026-101), name, or phone..."
            className="w-full rounded-xl bg-[#FBF7F0] py-2 pl-9 pr-3 text-sm outline-none"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-[#141926] px-4 py-2 text-xs font-bold text-white cursor-pointer"
        >
          Search
        </button>
      </form>

      <div className="grid gap-4 md:grid-cols-2">
        {patients.map((p) => (
          <div
            key={p.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5 shadow-xs"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">{p.name}</h2>
                <div className="font-mono text-xs font-semibold text-[#141926]">
                  {p.uhid} · {p.phone}
                </div>
              </div>
              <span className="rounded-full bg-[#FFF4E6] px-2.5 py-0.5 text-[11px] font-bold text-[#141926]">
                {p.visitCount} visit{p.visitCount === 1 ? "" : "s"}
              </span>
            </div>

            <div className="text-xs text-slate-600">
              {p.age} yrs · {p.gender} · Blood: {p.bloodGroup || "—"} · Last Doctor:{" "}
              {p.lastDoctorName || "—"}
            </div>

            {p.allergies && p.allergies.length > 0 && (
              <div className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                <AlertTriangle className="h-3 w-3" />
                Allergies: {p.allergies.join(", ")}
              </div>
            )}

            {p.labReports && p.labReports.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {p.labReports.map((rep, i) => (
                  <a
                    key={i}
                    href={rep.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#FBF7F0] px-2.5 py-1 text-[11px] font-semibold text-[#141926] hover:border-[#141926]/40"
                  >
                    {rep.title}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ))}
              </div>
            )}
          </div>
        ))}
        {patients.length === 0 && (
          <div className="md:col-span-2 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            <Users className="mx-auto h-7 w-7 text-slate-400" />
            <p className="mt-2">No matching patient records found.</p>
          </div>
        )}
      </div>
    </div>
  );
}
