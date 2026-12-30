import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Home, Phone, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useAuth } from "@/context/AuthContext";
import { getRoleHomePath } from "@/api/client";
import { CLINIC_RECEPTION_PHONE } from "@/lib/clinic";

export default function NotFoundPage() {
  const { user } = useAuth();
  const backPath = user ? getRoleHomePath(user.role) : "/";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#FBF7F0] px-4 py-10 text-[#141926]">
      <div className="w-full max-w-lg rounded-3xl border border-[#E8DFCF] bg-white p-7 text-center shadow-sm sm:p-10">
        <div className="mb-6 flex justify-center">
          <Link to={backPath}>
            <BrandLogo light={false} subtitle="AuraCare AI Clinic" />
          </Link>
        </div>

        <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-[#F5D5C8] bg-[#FFEAE3] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#B8300E]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Error 404
        </div>

        <div className="mt-4 text-7xl font-black tracking-tight text-[#141926] sm:text-8xl">
          4<span className="text-[#F04E23]">0</span>4
        </div>

        <h1 className="mt-2 text-xl font-extrabold text-[#141926] sm:text-2xl">
          Page Not Found
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          The page you are looking for may have moved or does not exist. Return safely to your
          portal or the clinic home screen.
        </p>

        <div className="mt-7 flex flex-col justify-center gap-2.5 sm:flex-row">
          <Link
            to={backPath}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#141926] px-5 py-3 text-sm font-bold text-[#FBF7F0] transition hover:bg-[#F04E23]"
          >
            <Home className="h-4 w-4" />
            {user ? "Back to Dashboard" : "Back to Home"}
          </Link>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-5 py-3 text-sm font-bold text-[#141926] transition hover:border-[#F04E23] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Go Back
          </button>
        </div>

        <div className="mt-7 border-t border-[#E8DFCF] pt-4 text-xs text-slate-600">
          Need assistance? Call Reception:{" "}
          <a
            href={`tel:${CLINIC_RECEPTION_PHONE}`}
            className="font-mono font-bold text-[#B8300E] hover:underline"
          >
            <Phone className="mr-1 inline h-3 w-3" />
            {CLINIC_RECEPTION_PHONE}
          </a>
        </div>
      </div>
    </main>
  );
}
