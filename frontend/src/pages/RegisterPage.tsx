import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, CheckCircle2 } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useAuth } from "@/context/AuthContext";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { refreshSession } = useAuth();
  const [form, setForm] = useState({
    name: "",
    username: "",
    email: "",
    password: "",
    phone: "",
    age: "",
    gender: "MALE",
    bloodGroup: "",
    allergies: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload = {
        ...form,
        username: form.username.trim() || undefined,
      };
      const res = await fetch("/api/auth/register", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const rawText = await res.text();
      let data: { error?: string; message?: string; redirectTo?: string } | null = null;
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch (parseErr) {
          console.error("[AuraCare Register] Non-JSON response:", {
            status: res.status,
            statusText: res.statusText,
            bodyPreview: rawText.slice(0, 300),
            parseErr,
          });
        }
      }
      if (!res.ok) {
        console.error("[AuraCare Register] Request failed:", {
          status: res.status,
          response: data ?? rawText,
        });
        if (!data && res.status >= 500) {
          setError(
            `Backend API unreachable (HTTP ${res.status}). Confirm Laravel is running on http://127.0.0.1:8000.`
          );
        } else {
          setError(data?.error || data?.message || `Registration failed (HTTP ${res.status}).`);
        }
        return;
      }
      await refreshSession();
      navigate(data?.redirectTo || "/patient/dashboard", { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[AuraCare Register] Network/fetch exception:", err);
      setError(`Unable to reach registration API (${message}). Ensure Laravel is running on port 8000.`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#FBF7F0] via-[#FFEAE3] to-[#FFF4E6] p-4 sm:p-8">
      <div className="w-full max-w-xl rounded-3xl border border-[#F5D5C8] bg-white p-7 shadow-sm sm:p-9">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/">
            <BrandLogo light={false} subtitle="Patient Registration" />
          </Link>
          <span className="rounded-full border border-[#FF7A45]/60 bg-[#FFF4E6] px-3 py-1 text-[11px] font-bold text-[#9E2A0E]">
            Auto UHID Issued
          </span>
        </div>

        <h1 className="text-2xl font-bold text-[#141926]">Create Patient Account</h1>
        <p className="mt-1 text-sm text-slate-600">
          Your unique Hospital ID (UHID) is generated automatically in the <code>medicine</code>{" "}
          database.
        </p>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#141926]">
                Full Name *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Arjun Mehta"
                className="w-full rounded-xl border border-[#F5D5C8] bg-[#FBF7F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#F04E23] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#141926]">
                Username (optional)
              </label>
              <input
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="patient_kumar"
                className="w-full rounded-xl border border-[#F5D5C8] bg-[#FBF7F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#F04E23] focus:bg-white"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#141926]">
                Mobile Number *
              </label>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="7904081930"
                className="w-full rounded-xl border border-[#F5D5C8] bg-[#FBF7F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#F04E23] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#141926]">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="patient@example.com"
                className="w-full rounded-xl border border-[#F5D5C8] bg-[#FBF7F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#F04E23] focus:bg-white"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#141926]">
                Password * (min 6)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#F5D5C8] bg-[#FBF7F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#F04E23] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#141926]">Age *</label>
              <input
                type="number"
                required
                min={0}
                max={130}
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                placeholder="32"
                className="w-full rounded-xl border border-[#F5D5C8] bg-[#FBF7F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#F04E23] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#141926]">Gender *</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="w-full rounded-xl border border-[#F5D5C8] bg-[#FBF7F0] px-3 py-2.5 text-sm outline-none focus:border-[#F04E23] focus:bg-white"
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#141926]">
                Blood Group
              </label>
              <input
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                placeholder="O+"
                className="w-full rounded-xl border border-[#F5D5C8] bg-[#FBF7F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#F04E23] focus:bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#141926]">
                Known Drug Allergies (comma-separated)
              </label>
              <input
                value={form.allergies}
                onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                placeholder="e.g. Penicillin, NSAIDs, Sulfa"
                className="w-full rounded-xl border border-[#F5D5C8] bg-[#FBF7F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#F04E23] focus:bg-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#141926] py-3 text-sm font-bold text-[#FBF7F0] shadow-sm ring-1 ring-[#FF7A45]/40 transition hover:bg-[#0C101A] disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Creating Patient Profile..." : "Register & Generate UHID"}
            <ArrowRight className="h-4 w-4 text-[#FF7A45]" />
          </button>
        </form>

        <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-[#F04E23]">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#FF7A45]" />
          Strict privacy: patients can only access their own records &amp; prescriptions.
        </div>

        <p className="mt-4 text-center text-xs text-slate-600">
          Already registered?{" "}
          <Link to="/login" className="font-semibold text-[#141926] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
