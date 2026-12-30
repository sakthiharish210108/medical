import React, { Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Database,
  Lock,
  ShieldCheck,
  Tv,
  User,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useAuth } from "@/context/AuthContext";

interface HealthState {
  configured: boolean;
  connected: boolean;
  seeded: boolean;
  database?: string;
  diagnosis: string | null;
}

const DEMO_ACCOUNTS = [
  { role: "Doctor", username: "dr_priya", password: "Doctor@123", note: "General Physician" },
  { role: "Nurse", username: "nurse_kavya", password: "Nurse@123", note: "General · NR-007" },
  { role: "Receptionist", username: "reception01", password: "Reception@123", note: "Front Desk 01" },
  { role: "Patient", username: "patient_arjun", password: "Patient@123", note: "UHID AC-2026-101" },
];

function LoginForm() {
  const navigate = useNavigate();
  const { refreshSession } = useAuth();
  const [searchParams] = useSearchParams();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [health, setHealth] = useState<HealthState | null>(null);
  const [seeding, setSeeding] = useState(false);

  async function checkHealth() {
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      setHealth(await res.json());
    } catch {
      setHealth(null);
    }
  }

  useEffect(() => {
    checkHealth();
  }, []);

  async function handleSeed() {
    setSeeding(true);
    setError("");
    try {
      const res = await fetch("/api/seed", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to seed accounts.");
        return;
      }
      await checkHealth();
    } finally {
      setSeeding(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      const rawText = await res.text();
      let data: { error?: string; message?: string; redirectTo?: string } | null = null;
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch (parseErr) {
          console.error("[AuraCare Login] Non-JSON response:", {
            status: res.status,
            statusText: res.statusText,
            bodyPreview: rawText.slice(0, 300),
            parseErr,
          });
        }
      }

      if (!res.ok) {
        console.error("[AuraCare Login] Request failed:", {
          url: "/api/auth/login",
          status: res.status,
          statusText: res.statusText,
          response: data ?? rawText,
        });
        if (!data && res.status >= 500) {
          setError(
            `Backend API unreachable (HTTP ${res.status}). Confirm Laravel is running on http://127.0.0.1:8000 (not another port) and try again.`
          );
        } else {
          setError(
            data?.error ||
              data?.message ||
              `Sign in failed (HTTP ${res.status} ${res.statusText || "Error"}).`
          );
        }
        return;
      }

      if (!data) {
        console.error("[AuraCare Login] Empty 2xx response body:", { status: res.status });
        setError("Server returned an empty response during sign in. Please check the backend logs.");
        return;
      }

      const nextParam = searchParams.get("next");
      const target =
        nextParam && nextParam.startsWith("/") ? nextParam : data.redirectTo || "/";
      await refreshSession();
      navigate(target, { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[AuraCare Login] Network/fetch exception:", err);
      setError(
        `Unable to reach sign-in API (${message}). Ensure the Laravel backend is running on http://127.0.0.1:8000.`
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <header className="flex flex-col justify-between bg-gradient-to-br from-[#0C101A] via-[#1C2438] to-[#B8300E] p-8 text-white lg:w-[44%] lg:p-12">
        <div>
          <Link to="/">
            <BrandLogo subtitle="Laravel API · React UI" />
          </Link>
          <h1 className="mt-10 text-3xl font-extrabold leading-tight tracking-tight">
            Secure, Role-Isolated{" "}
            <span className="text-[#FF7A45]">Clinical Access</span>
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#F4ECE1]/90">
            Separate verified username &amp; password logins for Patient, Doctor, Nurse, and
            Receptionist portals backed by your XAMPP MySQL <code>medicine</code> database.
          </p>

          <div className="mt-8 space-y-3 rounded-2xl border border-[#FF7A45]/30 bg-white/5 p-5 backdrop-blur-xs">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FF7A45]">
              <ShieldCheck className="h-4 w-4" />
              4 Protected Portals
            </div>
            <ul className="space-y-1.5 text-xs text-[#FFEAE3]">
              <li>
                <span className="font-semibold text-[#FBF7F0]">Patient</span> →{" "}
                <code>/patient/*</code>
              </li>
              <li>
                <span className="font-semibold text-[#FBF7F0]">Doctor</span> →{" "}
                <code>/doctor/*</code>
              </li>
              <li>
                <span className="font-semibold text-[#FBF7F0]">Nurse</span> →{" "}
                <code>/nurse/*</code>
              </li>
              <li>
                <span className="font-semibold text-[#FBF7F0]">Receptionist</span> →{" "}
                <code>/reception/*</code>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-white/15 pt-5 text-xs text-[#F4ECE1]">
          <div className="flex items-center justify-between gap-2">
            <span>Public Waiting Room Screen</span>
            <Link
              to="/queue-display"
              className="inline-flex min-h-[48px] items-center gap-1.5 px-2 font-semibold text-[#FF9A6E] hover:underline"
            >
              <Tv className="h-3.5 w-3.5" />
              Open TV Display
            </Link>
          </div>
        </div>
      </header>

      {/* Right Auth Form */}
      <main className="flex flex-1 items-center justify-center bg-[#FBF7F0] p-6 sm:p-10">
        <div className="w-full max-w-md rounded-3xl border border-[#F5D5C8] bg-white p-8 shadow-sm">
          <h2 className="text-2xl font-bold text-[#141926]">Sign in to AuraCare AI</h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Enter your role-specific username (or email) and password.
          </p>

          {/* Live XAMPP MySQL Health Banner */}
          {health && !health.connected && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#FF7A45]/60 bg-[#FFF4E6] p-3.5 text-xs text-[#7A220C]">
              <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#B8300E]" />
              <div>
                <div className="font-bold">XAMPP MySQL Needed</div>
                <p className="mt-0.5 leading-relaxed">{health.diagnosis}</p>
              </div>
            </div>
          )}

          {health && health.connected && !health.seeded && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#F5D5C8] bg-[#FFEAE3] p-3.5 text-xs text-[#9E2A0E]">
              <div>
                <div className="font-bold">MySQL ({health.database}) Ready</div>
                <p className="mt-0.5 text-[11px]">
                  Create Doctor, Nurse, Receptionist &amp; Patient accounts now.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="shrink-0 rounded-lg bg-[#C4320F] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#A3280B] cursor-pointer"
              >
                {seeding ? "Seeding..." : "Seed Now"}
              </button>
            </div>
          )}

          {health && health.connected && health.seeded && (
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#FF7A45]/50 bg-[#FFF4E6] px-3 py-1 text-[11px] font-semibold text-[#9E2A0E]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#B8300E]" />
              XAMPP MySQL ({health.database}) connected
            </div>
          )}

          {error && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#141926]">
                Username or Email
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F04E23]" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="dr_priya / nurse_kavya / reception01 / patient_arjun"
                  className="w-full rounded-xl border border-[#F5D5C8] bg-[#FBF7F0] py-2.5 pl-10 pr-3.5 text-sm text-[#141926] outline-none transition focus:border-[#F04E23] focus:bg-white focus:ring-2 focus:ring-[#F04E23]/15"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#141926]">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F04E23]" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#F5D5C8] bg-[#FBF7F0] py-2.5 pl-10 pr-3.5 text-sm text-[#141926] outline-none transition focus:border-[#F04E23] focus:bg-white focus:ring-2 focus:ring-[#F04E23]/15"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#141926] py-3 text-sm font-bold text-[#FBF7F0] shadow-sm ring-1 ring-[#FF7A45]/40 transition hover:bg-[#0C101A] disabled:opacity-60 cursor-pointer"
            >
              {loading ? "Verifying credentials..." : "Sign In"}
              <ArrowRight className="h-4 w-4 text-[#FF7A45]" />
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-600">
            New patient?{" "}
            <Link to="/register" className="font-semibold text-[#B8300E] hover:underline">
              Create your Patient account
            </Link>
          </p>

          {/* Separate Role Credentials Reference */}
          <div className="mt-6 rounded-2xl border border-[#F6C8A8] bg-[#FFF4E6]/70 p-4 text-[11px] text-[#141926]">
            <div className="mb-2 font-bold text-[#9E2A0E]">
              Separate Login Credentials (Click to fill)
            </div>
            <div className="space-y-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.username}
                  type="button"
                  onClick={() => {
                    setIdentifier(acc.username);
                    setPassword(acc.password);
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-[#F6C8A8]/80 bg-white px-2.5 py-1.5 text-left transition hover:border-[#F04E23] cursor-pointer"
                >
                  <div>
                    <span className="font-bold text-[#141926]">{acc.role}</span>{" "}
                    <span className="text-[10px] text-slate-600">({acc.note})</span>
                  </div>
                  <span className="font-mono text-[10.5px] font-semibold text-[#B8300E]">
                    {acc.username} / {acc.password}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FBF7F0] text-sm text-slate-600">
          Loading sign in...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
