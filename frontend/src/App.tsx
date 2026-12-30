import React, { useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { getRoleHomePath, UserRole } from "@/api/client";
import { PortalShell, NavItem } from "@/components/PortalShell";

import HomePage from "@/pages/HomePage";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import QueueDisplayPage from "@/pages/QueueDisplayPage";
import NotFoundPage from "@/pages/NotFoundPage";

const PatientDashboardPage = React.lazy(() => import("@/pages/patient/PatientDashboardPage"));
const PatientBookPage = React.lazy(() => import("@/pages/patient/PatientBookPage"));
const PatientQueuePage = React.lazy(() => import("@/pages/patient/PatientQueuePage"));
const PatientHealthProfilePage = React.lazy(() => import("@/pages/patient/PatientHealthProfilePage"));
const PatientAiTriagePage = React.lazy(() => import("@/pages/patient/PatientAiTriagePage"));
const PatientPrescriptionsPage = React.lazy(() => import("@/pages/patient/PatientPrescriptionsPage"));

const DoctorDashboardPage = React.lazy(() => import("@/pages/doctor/DoctorDashboardPage"));
const DoctorSchedulePage = React.lazy(() => import("@/pages/doctor/DoctorSchedulePage"));
const DoctorConsultationPage = React.lazy(() => import("@/pages/doctor/DoctorConsultationPage"));
const DoctorPatientsPage = React.lazy(() => import("@/pages/doctor/DoctorPatientsPage"));

const ReceptionDashboardPage = React.lazy(() => import("@/pages/reception/ReceptionDashboardPage"));
const ReceptionIntakePage = React.lazy(() => import("@/pages/reception/ReceptionIntakePage"));
const ReceptionQueuePage = React.lazy(() => import("@/pages/reception/ReceptionQueuePage"));
const ReceptionIdCardsPage = React.lazy(() => import("@/pages/reception/ReceptionIdCardsPage"));

const NurseDashboardPage = React.lazy(() => import("@/pages/nurse/NurseDashboardPage"));
const NursesPage = React.lazy(() => import("@/pages/nurse/NursesPage"));
const PharmacyPage = React.lazy(() => import("@/pages/pharmacy/PharmacyPage"));

const PATIENT_NAV: NavItem[] = [
  { label: "Dashboard", href: "/patient/dashboard", icon: "dashboard" },
  { label: "Book Slot", href: "/patient/book", icon: "book" },
  { label: "Live Queue", href: "/patient/queue", icon: "queue" },
  { label: "My Health Profile", href: "/patient/health-profile", icon: "health" },
  { label: "AI Symptom Triage", href: "/patient/ai-triage", icon: "ai" },
  { label: "Prescriptions & Labs", href: "/patient/prescriptions", icon: "rx" },
];

const DOCTOR_NAV: NavItem[] = [
  { label: "Daily Queue", href: "/doctor/dashboard", icon: "dashboard" },
  { label: "My Schedule", href: "/doctor/schedule", icon: "schedule" },
  { label: "Patients & History", href: "/doctor/patients", icon: "patients" },
  { label: "Pharmacy & Stock", href: "/doctor/pharmacy", icon: "pharmacy" },
  { label: "Nurse Roster", href: "/doctor/nurses", icon: "health" },
  { label: "TV Display", href: "/queue-display", icon: "tv", external: true },
];

const RECEPTION_NAV: NavItem[] = [
  { label: "Dashboard", href: "/reception/dashboard", icon: "dashboard" },
  { label: "Smart Patient Entry", href: "/reception/intake", icon: "intake" },
  { label: "Live Token Queue", href: "/reception/queue", icon: "queue" },
  { label: "Patient ID Cards", href: "/reception/id-cards", icon: "idCard" },
  { label: "Pharmacy & Suppliers", href: "/reception/pharmacy", icon: "pharmacy" },
  { label: "TV Display", href: "/queue-display", icon: "tv", external: true },
];

const NURSE_NAV: NavItem[] = [
  { label: "Dashboard", href: "/nurse/dashboard", icon: "dashboard" },
  { label: "Nurse List", href: "/nurse/list", icon: "patients" },
  { label: "Timetable", href: "/nurse/timetable", icon: "schedule" },
  { label: "Leave Management", href: "/nurse/leaves", icon: "clipboard" },
  { label: "Pharmacy & Stock", href: "/nurse/pharmacy", icon: "pharmacy" },
];

function ProtectedLayout({
  allowedRole,
  roleLabel,
  userSubtitleFallback,
  navItems,
  headerVariant,
  showHeaderTvLink = true,
}: {
  allowedRole: UserRole;
  roleLabel: string;
  userSubtitleFallback: string;
  navItems: NavItem[];
  headerVariant: "patient" | "doctor" | "reception" | "nurse";
  showHeaderTvLink?: boolean;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FBF7F0] text-sm font-semibold text-[#141926]">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== allowedRole) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }

  const nurseBadge =
    user.role === "NURSE" ? (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FF7A45]/30 bg-white/5 px-3 py-2 text-[11px]">
        <span className="font-semibold text-[#FFD8C8]">
          {user.nurseProfile?.defaultShift || "MORNING"} Shift
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
            user.nurseProfile?.status === "ON_LEAVE"
              ? "bg-rose-500/20 text-rose-200"
              : user.nurseProfile?.status === "OFF_SHIFT"
              ? "bg-slate-500/25 text-slate-200"
              : "bg-emerald-500/20 text-emerald-300"
          }`}
        >
          {user.nurseProfile?.status === "ON_LEAVE"
            ? "On Leave"
            : user.nurseProfile?.status === "OFF_SHIFT"
            ? "Off Shift"
            : "On Duty"}
        </span>
      </div>
    ) : undefined;

  return (
    <PortalShell
      roleLabel={roleLabel}
      userName={user.name}
      userSubtitle={
        user.role === "PATIENT"
          ? user.email
          : user.role === "NURSE"
          ? `${user.nurseProfile?.nurseCode || "Nurse"} · ${user.nurseProfile?.assignedRoom || user.room || "Ward"}`
          : userSubtitleFallback
      }
      navItems={navItems}
      headerVariant={headerVariant}
      showHeaderTvLink={showHeaderTvLink}
      sidebarBadge={nurseBadge}
    >
      <Outlet />
    </PortalShell>
  );
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FBF7F0] text-sm text-slate-600">
        Loading...
      </div>
    );
  }
  if (user) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }
  return <>{children}</>;
}

function RouteTitleManager() {
  const { pathname } = useLocation();
  useEffect(() => {
    const titleMap: Array<[string, string]> = [
      ["/patient/book", "Book Slot — Patient Portal | AuraCare AI Clinic"],
      ["/patient/queue", "Live Queue — Patient Portal | AuraCare AI Clinic"],
      ["/patient/health-profile", "My Health Profile | AuraCare AI Clinic"],
      ["/patient/ai-triage", "AI Symptom Triage | AuraCare AI Clinic"],
      ["/patient/prescriptions", "Prescriptions & Labs | AuraCare AI Clinic"],
      ["/patient", "Patient Portal | AuraCare AI Clinic"],
      ["/doctor/schedule", "My Schedule — Doctor Workspace | AuraCare AI Clinic"],
      ["/doctor/patients", "Patients & History — Doctor Workspace | AuraCare AI Clinic"],
      ["/doctor/nurses", "Nurse Roster — Doctor Workspace | AuraCare AI Clinic"],
      ["/doctor/pharmacy", "Pharmacy & Stock — Doctor Workspace | AuraCare AI Clinic"],
      ["/doctor/consultation", "Consultation — Doctor Workspace | AuraCare AI Clinic"],
      ["/doctor", "Doctor Workspace | AuraCare AI Clinic"],
      ["/nurse/list", "Nurse Directory — Nurse Portal | AuraCare AI Clinic"],
      ["/nurse/timetable", "Weekly Timetable — Nurse Portal | AuraCare AI Clinic"],
      ["/nurse/leaves", "Leave Management — Nurse Portal | AuraCare AI Clinic"],
      ["/nurse/pharmacy", "Pharmacy & Stock — Nurse Portal | AuraCare AI Clinic"],
      ["/nurse", "Nurse Portal | AuraCare AI Clinic"],
      ["/reception/intake", "Smart Patient Entry — Receptionist Portal | AuraCare AI Clinic"],
      ["/reception/queue", "Live Token Queue — Receptionist Portal | AuraCare AI Clinic"],
      ["/reception/id-cards", "Patient ID Cards — Receptionist Portal | AuraCare AI Clinic"],
      ["/reception/pharmacy", "Pharmacy & Suppliers — Receptionist Portal | AuraCare AI Clinic"],
      ["/reception", "Receptionist Portal | AuraCare AI Clinic"],
      ["/queue-display", "Live Waiting Room TV Display | AuraCare AI Clinic"],
      ["/login", "Sign In | AuraCare AI Clinic"],
      ["/register", "Patient Registration | AuraCare AI Clinic"],
      ["/", "AuraCare AI Clinic — Telemedicine & Appointment Booking System"],
    ];
    const match = titleMap.find(([prefix]) =>
      prefix === "/" ? pathname === "/" : pathname.startsWith(prefix)
    );
    document.title = match ? match[1] : "404 Not Found | AuraCare AI Clinic";
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <RouteTitleManager />
      <React.Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#FBF7F0] text-sm font-semibold text-[#141926]">
            Loading AuraCare AI...
          </div>
        }
      >
      <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/queue-display" element={<QueueDisplayPage />} />
      <Route
        path="/login"
        element={
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        }
      />
      <Route
        path="/register"
        element={
          <GuestOnly>
            <RegisterPage />
          </GuestOnly>
        }
      />

      <Route
        path="/patient"
        element={
          <ProtectedLayout
            allowedRole="PATIENT"
            roleLabel="Patient Portal"
            userSubtitleFallback="Patient"
            navItems={PATIENT_NAV}
            headerVariant="patient"
            showHeaderTvLink={false}
          />
        }
      >
        <Route index element={<Navigate to="/patient/dashboard" replace />} />
        <Route path="dashboard" element={<PatientDashboardPage />} />
        <Route path="book" element={<PatientBookPage />} />
        <Route path="queue" element={<PatientQueuePage />} />
        <Route path="health-profile" element={<PatientHealthProfilePage />} />
        <Route path="ai-triage" element={<PatientAiTriagePage />} />
        <Route path="prescriptions" element={<PatientPrescriptionsPage />} />
      </Route>

      <Route
        path="/doctor"
        element={
          <ProtectedLayout
            allowedRole="DOCTOR"
            roleLabel="Doctor Workspace"
            userSubtitleFallback="Attending Physician"
            navItems={DOCTOR_NAV}
            headerVariant="doctor"
            showHeaderTvLink={false}
          />
        }
      >
        <Route index element={<Navigate to="/doctor/dashboard" replace />} />
        <Route path="dashboard" element={<DoctorDashboardPage />} />
        <Route path="schedule" element={<DoctorSchedulePage />} />
        <Route path="consultation/:id" element={<DoctorConsultationPage />} />
        <Route path="patients" element={<DoctorPatientsPage />} />
        <Route path="pharmacy" element={<PharmacyPage />} />
        <Route path="nurses" element={<NursesPage readOnly section="all" />} />
      </Route>

      <Route
        path="/nurse"
        element={
          <ProtectedLayout
            allowedRole="NURSE"
            roleLabel="Nurse Portal"
            userSubtitleFallback="Nursing Staff"
            navItems={NURSE_NAV}
            headerVariant="nurse"
            showHeaderTvLink={false}
          />
        }
      >
        <Route index element={<Navigate to="/nurse/dashboard" replace />} />
        <Route path="dashboard" element={<NurseDashboardPage />} />
        <Route path="list" element={<NursesPage section="list" />} />
        <Route path="timetable" element={<NursesPage section="timetable" />} />
        <Route path="leaves" element={<NursesPage section="leaves" />} />
        <Route path="pharmacy" element={<PharmacyPage />} />
      </Route>

      <Route
        path="/reception"
        element={
          <ProtectedLayout
            allowedRole="RECEPTIONIST"
            roleLabel="Reception Desk Portal"
            userSubtitleFallback="Front Desk Operations"
            navItems={RECEPTION_NAV}
            headerVariant="reception"
          />
        }
      >
        <Route index element={<Navigate to="/reception/dashboard" replace />} />
        <Route path="dashboard" element={<ReceptionDashboardPage />} />
        <Route path="intake" element={<ReceptionIntakePage />} />
        <Route path="queue" element={<ReceptionQueuePage />} />
        <Route path="id-cards" element={<ReceptionIdCardsPage />} />
        <Route path="pharmacy" element={<PharmacyPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </React.Suspense>
    </>
  );
}
