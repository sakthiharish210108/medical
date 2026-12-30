import React, { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";

interface TriageResponse {
  urgency: "LOW" | "MODERATE" | "HIGH" | "EMERGENCY";
  recommendedSpecialty: string;
  recommendedMode: "IN_CLINIC" | "TELEMEDICINE";
  summary: string;
  redFlags: string[];
  guidance: string[];
  engine: string;
}

export default function AiTriagePage() {
  const [symptoms, setSymptoms] = useState("");
  const [age, setAge] = useState("");
  const [duration, setDuration] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TriageResponse | null>(null);
  const [error, setError] = useState("");

  async function handleRun(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/ai/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symptoms,
          age: age ? Number(age) : undefined,
          duration,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to evaluate symptoms.");
        return;
      }
      setResult(data.triage);
    } finally {
      setLoading(false);
    }
  }

  const bookingHref = result
    ? `/patient/book?specialty=${encodeURIComponent(
        result.recommendedSpecialty
      )}&mode=${result.recommendedMode}&symptoms=${encodeURIComponent(
        symptoms
      )}&summary=${encodeURIComponent(result.summary)}&urgency=${result.urgency}`
    : "/patient/book";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-[#2A1D21] to-[#F04E23] p-6 text-white shadow-sm">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
          <Sparkles className="h-3.5 w-3.5" />
          AuraCare AI Symptom Triage
        </div>
        <h1 className="mt-2 text-2xl font-extrabold">
          Pre-Visit Clinical Triage &amp; Specialist Match
        </h1>
        <p className="mt-1 text-sm text-[#FFEAE3]">
          Describe how you feel to get an urgency rating, recommended specialist &amp; mode, and an
          attached pre-visit summary for your doctor.
        </p>
      </div>

      <form
        onSubmit={handleRun}
        className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs"
      >
        <div>
          <label className="mb-1.5 block text-xs font-bold text-slate-700">
            Describe your symptoms *
          </label>
          <textarea
            rows={4}
            required
            value={symptoms}
            onChange={(e) => setSymptoms(e.target.value)}
            placeholder="e.g. Dry cough with mild fever and wheezing for the past 3 days..."
            className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] p-3.5 text-sm outline-none focus:border-[#F04E23] focus:bg-white focus:ring-2 focus:ring-[#F04E23]/15"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Patient Age (optional)
            </label>
            <input
              type="number"
              min={0}
              max={130}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              placeholder="e.g. 34"
              className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#F04E23] focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Duration (optional)
            </label>
            <input
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="e.g. 3 days"
              className="w-full rounded-xl border border-slate-200 bg-[#FBF7F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#F04E23] focus:bg-white"
            />
          </div>
        </div>

        {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-[#C4320F] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#A3280B] disabled:opacity-60 cursor-pointer"
        >
          <Sparkles className="h-4 w-4" />
          {loading ? "Analyzing symptoms..." : "Run AI Triage Assessment"}
        </button>
      </form>

      {result && (
        <div className="rounded-3xl border border-[#F5D5C8] bg-white p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#F04E23]">
                AI Triage Result ({result.engine})
              </div>
              <h2 className="mt-1 text-lg font-extrabold text-slate-900">
                Recommended: {result.recommendedSpecialty}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={result.urgency} />
              <StatusBadge status={result.recommendedMode} />
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFEAE3]/70 p-4 text-sm text-slate-800">
            <span className="font-bold text-[#2A1D21]">Pre-Visit Summary: </span>
            {result.summary}
          </div>

          {result.redFlags.length > 0 && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 space-y-1">
              {result.redFlags.map((rf, i) => (
                <div key={i} className="flex items-center gap-2 text-xs font-bold text-rose-700">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{rf}</span>
                </div>
              ))}
            </div>
          )}

          <ul className="space-y-2 text-xs text-slate-700">
            {result.guidance.map((g, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#141926]" />
                <span>{g}</span>
              </li>
            ))}
          </ul>

          <div className="flex justify-end pt-2">
            <Link
              to={bookingHref}
              className="inline-flex items-center gap-2 rounded-xl bg-[#141926] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0C101A]"
            >
              Book {result.recommendedSpecialty} With This Summary
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
