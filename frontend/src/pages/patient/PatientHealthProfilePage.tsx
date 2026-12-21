import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Droplets,
  FileDown,
  HeartPulse,
  Scale,
  Users,
} from "lucide-react";
import { getInitials } from "@/lib/clinic";
import { formatINR } from "@/lib/gst";

interface HealthProfile {
  id: string;
  uhid: string;
  name: string;
  relationship: string;
  age: number;
  gender: string;
  bloodGroup: string;
  allergies: string[];
  chronicConditions: string[];
  latestBp: string;
  vitalsSugar: string;
  vitalsWeight: string;
  visitCount: number;
}

interface PastRx {
  id: string;
  rxCode: string;
  diagnosis: string;
  grandTotal: number;
  doctor: { name: string; specialty: string } | null;
  patient: { id: string; name: string } | null;
  appointment: { date: string; tokenNumber: string } | null;
}

export default function PatientHealthProfilePage() {
  const [profiles, setProfiles] = useState<HealthProfile[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [history, setHistory] = useState<PastRx[]>([]);
  const [bp, setBp] = useState("");
  const [sugar, setSugar] = useState("");
  const [weight, setWeight] = useState("");
  const [chronicText, setChronicText] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  async function load() {
    const [sesRes, rxRes] = await Promise.all([
      fetch("/api/auth/session", { cache: "no-store" }),
      fetch("/api/prescriptions", { cache: "no-store" }),
    ]);
    if (sesRes.ok) {
      const sData = await sesRes.json();
      const list: HealthProfile[] = (sData.profiles || []).map(
        (p: Record<string, unknown>) => ({
          id: String(p._id || p.id),
          uhid: String(p.uhid || ""),
          name: String(p.name || ""),
          relationship: String(p.relationship || "Self"),
          age: Number(p.age || 0),
          gender: String(p.gender || ""),
          bloodGroup: String(p.bloodGroup || ""),
          allergies: (p.allergies as string[]) || [],
          chronicConditions: (p.chronicConditions as string[]) || [],
          latestBp: String(p.latestBp || ""),
          vitalsSugar: String(p.vitalsSugar || ""),
          vitalsWeight: String(p.vitalsWeight || ""),
          visitCount: Number(p.visitCount || 0),
        })
      );
      setProfiles(list);
      const first = list[0];
      if (first) {
        setSelectedId((prev) => prev || first.id);
      }
    }
    if (rxRes.ok) {
      const rData = await rxRes.json();
      setHistory(rData.prescriptions || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const current = profiles.find((p) => p.id === selectedId) || profiles[0] || null;

  useEffect(() => {
    if (!current) return;
    setBp(current.latestBp || "");
    setSugar(current.vitalsSugar || "");
    setWeight(current.vitalsWeight || "");
    setChronicText((current.chronicConditions || []).join(", "));
  }, [current?.id]);

  async function saveHealthProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!current) return;
    const chronicConditions = chronicText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await fetch(`/api/patients/${current.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        latestBp: bp,
        vitalsSugar: sugar,
        vitalsWeight: weight,
        chronicConditions,
      }),
    });
    if (res.ok) {
      setSavedMsg("Health profile & vitals updated.");
      setTimeout(() => setSavedMsg(""), 3000);
      await load();
    }
  }

  const profileHistory = history.filter(
    (rx) => !current || rx.patient?.id === current.id
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#141926]">
            My Health Profile
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Allergies, blood group, chronic conditions, recorded vitals, and past consultations.
          </p>
        </div>

        {profiles.length > 1 && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold">
            <Users className="h-4 w-4 text-[#F04E23]" />
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="outline-none cursor-pointer"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.relationship})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {current && (
        <>
          {/* Summary Card */}
          <div className="rounded-3xl bg-gradient-to-r from-[#141926] via-[#1C2438] to-[#2A1D21] p-6 text-white">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F04E23] text-lg font-black ring-2 ring-[#FF7A45]/50">
                  {getInitials(current.name)}
                </div>
                <div>
                  <h2 className="text-xl font-extrabold">{current.name}</h2>
                  <p className="text-xs text-[#FBF7F0]">
                    {current.uhid} · {current.age} yrs · {current.gender} · Blood Group:{" "}
                    <strong>{current.bloodGroup || "—"}</strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {current.allergies.length > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-600/90 px-3 py-1 text-xs font-bold text-white">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Allergies: {current.allergies.join(", ")}
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-600/40 px-3 py-1 text-xs font-semibold text-emerald-100">
                    No Known Drug Allergies
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Vitals Strip */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <HeartPulse className="h-4 w-4 text-rose-600" />
                Blood Pressure (BP)
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#141926]">
                {current.latestBp || "—"}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <Droplets className="h-4 w-4 text-[#F04E23]" />
                Blood Sugar
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#141926]">
                {current.vitalsSugar || "—"}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <Scale className="h-4 w-4 text-[#FF7A45]" />
                Weight
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#141926]">
                {current.vitalsWeight || "—"}
              </div>
            </div>
          </div>

          {/* Update Vitals & Chronic Conditions */}
          <form
            onSubmit={saveHealthProfile}
            className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#141926] flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#F04E23]" />
                Update Chronic Conditions &amp; Vitals
              </h3>
              {savedMsg && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  {savedMsg}
                </span>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <input
                placeholder="BP (e.g. 120/80 mmHg)"
                value={bp}
                onChange={(e) => setBp(e.target.value)}
                className="rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs"
              />
              <input
                placeholder="Sugar (e.g. 98 mg/dL)"
                value={sugar}
                onChange={(e) => setSugar(e.target.value)}
                className="rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs"
              />
              <input
                placeholder="Weight (e.g. 72 kg)"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs"
              />
            </div>

            <input
              placeholder="Chronic conditions (comma-separated, e.g. Mild Asthma, Hypertension)"
              value={chronicText}
              onChange={(e) => setChronicText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] px-3 py-2 text-xs"
            />

            <button
              type="submit"
              className="rounded-xl bg-[#141926] px-5 py-2 text-xs font-bold text-[#FBF7F0] hover:bg-[#0C101A] cursor-pointer"
            >
              Save Health Profile
            </button>
          </form>

          {/* Past Consultation History */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 space-y-3">
            <h3 className="text-sm font-bold text-[#141926]">
              Past Consultation History ({profileHistory.length})
            </h3>
            {profileHistory.length > 0 ? (
              <div className="space-y-2.5">
                {profileHistory.map((rx) => (
                  <div
                    key={rx.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-[#FBF7F0] px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-[#141926]">
                        {rx.diagnosis}{" "}
                        <span className="font-mono text-[11px] text-[#F04E23]">
                          ({rx.rxCode})
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {rx.doctor?.name} ({rx.doctor?.specialty}) · {rx.appointment?.date} · Token{" "}
                        {rx.appointment?.tokenNumber} · {formatINR(rx.grandTotal)}
                      </div>
                    </div>
                    <a
                      href={`/api/prescriptions/${rx.id}/pdf`}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#141926] px-3 py-1.5 font-bold text-[#FBF7F0]"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      Rx PDF
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No past completed consultations recorded for {current.name} yet.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
