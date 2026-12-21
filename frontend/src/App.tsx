import React from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { getRoleHomePath, UserRole } from "@/api/client";
import { PortalShell, NavItem } from "@/components/PortalShell";

import HomePage from "@/pages/HomePage";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import QueueDisplayPage from "@/pages/QueueDisplayPage";

import PatientDashboardPage from "@/pages/patient/PatientDashboardPage";
import PatientBookPage from "@/pages/patient/PatientBookPage";
import PatientQueuePage from "@/pages/patient/PatientQueuePage";
import PatientHealthProfilePage from "@/pages/patient/PatientHealthProfilePage";
import PatientAiTriagePage from "@/pages/patient/PatientAiTriagePage";
import PatientPrescriptionsPage from "@/pages/patient/PatientPrescriptionsPage";

import DoctorDashboardPage from "@/pages/doctor/DoctorDashboardPage";
import DoctorSchedulePage from "@/pages/doctor/DoctorSchedulePage";
import DoctorConsultationPage from "@/pages/doctor/DoctorConsultationPage";
import DoctorPatientsPage from "@/pages/doctor/DoctorPatientsPage";

import ReceptionDashboardPage from "@/pages/reception/ReceptionDashboardPage";
import ReceptionIntakePage from "@/pages/reception/ReceptionIntakePage";
import ReceptionQueuePage from "@/pages/reception/ReceptionQueuePage";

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
  { label: "TV Display", href: "/queue-display", icon: "tv", external: true },
];

const RECEPTION_NAV: NavItem[] = [
  { label: "Dashboard", href: "/reception/dashboard", icon: "dashboard" },
  { label: "Smart Patient Entry", href: "/reception/intake", icon: "intake" },
  { label: "Live Token Queue", href: "/reception/queue", icon: "queue" },
  { label: "TV Display", href: "/queue-display", icon: "tv", external: true },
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
  headerVariant: "patient" | "doctor" | "reception";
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

  return (
    <PortalShell
      roleLabel={roleLabel}
      userName={user.name}
      userSubtitle={user.role === "PATIENT" ? user.email : userSubtitleFallback}
      navItems={navItems}
      headerVariant={headerVariant}
      showHeaderTvLink={showHeaderTvLink}
    >
      <Outlet />
    </PortalShell>
  );
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FBF7F0] text-sm text-slate-500">
        Loading...
      </div>
    );
  }
  if (user) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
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
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
