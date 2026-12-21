import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarCheck2,
  Clock,
  FileText,
  Phone,
  ReceiptIndianRupee,
  ShieldCheck,
  Sparkles,
  Tv,
  Users,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { CLINIC_RECEPTION_PHONE, CLINIC_SUPPORT_PHONE } from "@/lib/clinic";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#FBF7F0] text-[#141926]">
      {/* Bright Ink + Red-Orange Hero */}
      <div className="bg-[#141926] text-[#FBF7F0] relative overflow-hidden">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#F04E23]/25 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-[#FF7A45]/15 blur-3xl"
          aria-hidden="true"
        />

        <header className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <BrandLogo subtitle="Telemedicine & Clinic OS" />
          <div className="flex items-center gap-3">
            <a
              href={`tel:${CLINIC_RECEPTION_PHONE}`}
              className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-[#FFD8C8] transition hover:border-[#F04E23] hover:text-white md:inline-flex"
            >
              <Phone className="h-3.5 w-3.5 text-[#F04E23]" />
              {CLINIC_RECEPTION_PHONE}
            </a>
            <Link
              to="/queue-display"
              className="hidden items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-[#FBF7F0] transition hover:bg-white/20 sm:inline-flex"
            >
              <Tv className="h-3.5 w-3.5 text-[#FF7A45]" />
              Live TV Queue
            </Link>
            <Link
              to="/login"
              className="rounded-full bg-[#F04E23] px-5 py-2 text-xs font-bold text-[#FBF7F0] shadow-md shadow-[#F04E23]/30 transition hover:bg-[#D63B13]"
            >
              Portal Sign In
            </Link>
          </div>
        </header>

        <section className="relative mx-auto max-w-6xl px-6 pb-20 pt-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#F04E23]/40 bg-[#F04E23]/15 px-3.5 py-1.5 text-xs font-bold text-[#FFD8C8]">
            <Sparkles className="h-3.5 w-3.5 text-[#FF7A45]" />
            3 Strict Login Roles · Live Token Queue · 0% Doctor GST
          </div>
          <h1 className="mt-5 max-w-3xl text-4xl font-black tracking-tight sm:text-5xl lg:text-6xl">
            Bright, Fast &amp; Modern{" "}
            <span className="text-[#F04E23]">Outpatient Care.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#F4ECE1]/85 sm:text-lg">
            Eliminate waiting-room rush and scattered paper records. Book conflict-free doctor
            slots, track live token queues, run AI Symptom Triage &amp; Allergy Guard, and download
            PDF prescriptions with compliant 5% GST billing.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-[#F04E23] px-6 py-3.5 text-sm font-extrabold text-[#FBF7F0] shadow-lg shadow-[#F04E23]/30 transition hover:bg-[#D63B13]"
            >
              Book Appointment as Patient
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-[#FBF7F0] transition hover:bg-white/20"
            >
              Staff / Doctor Login
            </Link>
            <Link
              to="/queue-display"
              className="inline-flex items-center gap-2 rounded-xl border border-[#FF7A45]/40 bg-[#0C101A]/50 px-5 py-3.5 text-sm font-semibold text-[#FFD8C8] transition hover:border-[#F04E23]"
            >
              <Tv className="h-4 w-4 text-[#F04E23]" />
              Waiting Room TV Display
            </Link>
          </div>

          {/* Quick Trust Highlights */}
          <div className="mt-12 grid gap-3 sm:grid-cols-3 border-t border-white/10 pt-6 text-xs">
            <div className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
              <div className="font-black text-[#FF7A45] text-lg">0% GST</div>
              <div className="text-[#F4ECE1]/80">Exempt on Doctor Consultation Fees</div>
            </div>
            <div className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
              <div className="font-black text-[#FBF7F0] text-lg">5% GST Only</div>
              <div className="text-[#F4ECE1]/80">Strictly on Medicines &amp; Equipment</div>
            </div>
            <div className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
              <div className="font-black text-[#FF7A45] text-lg">24×7 Desk Help</div>
              <div className="text-[#F4ECE1]/80">
                {CLINIC_RECEPTION_PHONE} · {CLINIC_SUPPORT_PHONE}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Core Capabilities Grid */}
      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="mb-10 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#F04E23]">
              Clinical Architecture
            </p>
            <h2 className="mt-1 text-2xl font-black text-[#141926] sm:text-3xl">
              Built for Modern Outpatient Clinics
            </h2>
          </div>
          <p className="max-w-md text-sm text-slate-600">
            Separate authenticated portals enforce zero role mimicking and strict per-patient
            privacy boundaries.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: CalendarCheck2,
              title: "Conflict-Free Slot Booking",
              desc: "Unique database index locks booked slots in real time with complete Doctor Details cards and printable token slips.",
              accent: "bg-[#FFEAE3] text-[#F04E23]",
            },
            {
              icon: Users,
              title: "Smart Patient Entry",
              desc: "Instant phone/UHID lookup distinguishes Returning vs. New patients, supports shared family profiles, and sends WhatsApp alerts.",
              accent: "bg-[#141926] text-[#FBF7F0]",
            },
            {
              icon: Clock,
              title: "Real-Time Token Queue & TV",
              desc: "Sequential daily tokens (T-001, T-002) sync live across Patient, Doctor, Receptionist, and the public /queue-display TV board.",
              accent: "bg-[#FFEAE3] text-[#D63B13]",
            },
            {
              icon: Sparkles,
              title: "AI Triage, Co-Pilot & Allergy Guard",
              desc: "Urgency scoring, specialist recommendation, draft structured Rx, allergy conflict alerts, wait-time forecasts, and dosage explainer.",
              accent: "bg-[#FFF4E6] text-[#F04E23]",
            },
            {
              icon: FileText,
              title: "Digital Rx PDF & Lab Reports",
              desc: "Download structured printable prescriptions via @react-pdf/renderer and attach lab reports securely before consultation.",
              accent: "bg-[#141926] text-[#FF7A45]",
            },
            {
              icon: ReceiptIndianRupee,
              title: "Transparent 5% GST Billing",
              desc: "Strict tax compliance: 0% GST (Exempt) on Doctor Consultation Fees; 5% GST strictly on prescribed medicines & medical equipment.",
              accent: "bg-emerald-50 text-emerald-700",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-[#E8DFCF] bg-white p-6 shadow-xs transition hover:border-[#F04E23]/50 hover:shadow-sm"
            >
              <div
                className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl ${item.accent}`}
              >
                <item.icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-[#141926]">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>

        {/* Role Portal Summary */}
        <section className="mt-14 rounded-3xl border border-[#E8DFCF] bg-white p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-2 text-[#141926]">
            <ShieldCheck className="h-5 w-5 text-[#F04E23]" />
            <h2 className="text-lg font-extrabold">Strict 3-Role Access Control</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-[#E8DFCF] bg-[#FBF7F0] p-5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#F04E23]">
                /patient/*
              </div>
              <h3 className="mt-1 text-base font-bold text-[#141926]">Patient Portal</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Book online slots, manage family profiles, pay UPI/Card, reschedule/cancel, join
                video consults, and download PDF prescriptions.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E8DFCF] bg-[#FBF7F0] p-5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#141926]">
                /doctor/*
              </div>
              <h3 className="mt-1 text-base font-bold text-[#141926]">Doctor Workspace</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Manage priority-sorted queue, vitals &amp; allergies, Telemedicine calls, My
                Schedule, AI Co-Pilot, and GST-compliant Rx issuing.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E8DFCF] bg-[#FBF7F0] p-5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#D63B13]">
                /reception/*
              </div>
              <h3 className="mt-1 text-base font-bold text-[#141926]">Reception Desk</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Smart Phone/UHID lookup, Emergency Priority, Billing &amp; Collection tally,
                WhatsApp token alerts, and End of Day Summary.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
