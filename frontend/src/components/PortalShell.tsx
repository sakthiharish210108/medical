import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CalendarPlus,
  ClipboardList,
  FileText,
  HeartPulse,
  IdCard,
  LayoutDashboard,
  ListOrdered,
  Mail,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Phone,
  Pill,
  Search,
  Sparkles,
  Stethoscope,
  Tv,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { GeminiAssistantWidget } from "./GeminiAssistantWidget";
import { LogoutButton } from "./LogoutButton";
import {
  ALLOWED_DEMO_PHONES,
  CLINIC_EMAIL,
  CLINIC_RECEPTION_PHONE,
  getInitials,
} from "@/lib/clinic";
import { apiFetch } from "@/api/client";

const ICON_MAP = {
  dashboard: LayoutDashboard,
  book: CalendarPlus,
  queue: ListOrdered,
  ai: Sparkles,
  rx: FileText,
  intake: UserPlus,
  patients: Users,
  tv: Tv,
  consult: Stethoscope,
  schedule: CalendarClock,
  health: HeartPulse,
  clipboard: ClipboardList,
  idCard: IdCard,
  pharmacy: Pill,
} as const;

export interface NavItem {
  label: string;
  href: string;
  icon: keyof typeof ICON_MAP;
  external?: boolean;
}

interface QuickLookupMatch {
  id: string;
  uhid: string;
  name: string;
  phone: string;
  relationship: string;
}

export function PortalShell({
  roleLabel,
  userName,
  userSubtitle,
  navItems,
  showHeaderTvLink = true,
  headerVariant = "default",
  sidebarBadge,
  children,
}: {
  roleLabel: string;
  userName: string;
  userSubtitle: string;
  navItems: NavItem[];
  showHeaderTvLink?: boolean;
  headerVariant?: "default" | "reception" | "patient" | "doctor" | "nurse";
  sidebarBadge?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("auracare_sidebar_open");
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });
  const [searchQ, setSearchQ] = useState("");
  const [searchMatches, setSearchMatches] = useState<QuickLookupMatch[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [expiryAlertCount, setExpiryAlertCount] = useState(0);
  const [expiredCount, setExpiredCount] = useState(0);

  const initials = getInitials(userName);
  const isStaff =
    headerVariant === "reception" ||
    headerVariant === "doctor" ||
    headerVariant === "nurse";

  const pharmacyHref =
    headerVariant === "doctor"
      ? "/doctor/pharmacy?tab=expiry"
      : headerVariant === "nurse"
      ? "/nurse/pharmacy?tab=expiry"
      : "/reception/pharmacy?tab=expiry";

  function toggleSidebar() {
    setSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("auracare_sidebar_open", String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  useEffect(() => {
    if (!isStaff) return;
    let active = true;
    fetch("/api/pharmacy/overview", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setExpiryAlertCount(Number(d.totalAlertCount || 0));
        setExpiredCount(Number(d.expiredCount || 0));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isStaff, pathname]);

  async function handleReceptionSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = searchQ.trim();
    if (!trimmed) return;
    try {
      const res = await apiFetch(`/api/patients/lookup?q=${encodeURIComponent(trimmed)}`);
      if (res.ok) {
        const data = await res.json();
        setSearchMatches(data.patients || []);
        setShowDropdown(true);
      }
    } catch {
      navigate(`/reception/intake?q=${encodeURIComponent(trimmed)}`);
    }
  }

  const sidebarContent = (
    <div className="flex h-full w-64 flex-col bg-[#141926] text-white">
      <div className="border-b border-white/10 px-5 py-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            to={navItems[0]?.href || "/"}
            onClick={() => setMobileOpen(false)}
            className="min-w-0 flex-1"
          >
            <BrandLogo subtitle={roleLabel} />
          </Link>
          <button
            type="button"
            onClick={toggleSidebar}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="hidden lg:inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl text-[#FFD8C8] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>
        {sidebarBadge && <div className="mt-3">{sidebarBadge}</div>}
      </div>

      <nav aria-label="Portal Navigation" className="flex-1 space-y-2 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const Icon = ICON_MAP[item.icon];
          const isActive =
            pathname === item.href ||
            (item.href !== "/" && pathname.startsWith(item.href + "/"));
          return (
            <Link
              key={item.href}
              to={item.href}
              target={item.external ? "_blank" : undefined}
              onClick={() => setMobileOpen(false)}
              className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition ${
                isActive
                  ? "bg-white/15 text-white shadow-xs ring-1 ring-white/20"
                  : "text-[#F4ECE1] hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? "text-[#FF7A45]" : "text-[#FFD8C8]"
                }`}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-2.5 rounded-xl bg-[#0C101A]/80 p-2.5 ring-1 ring-white/5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#C4320F] text-xs font-bold text-white">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-white">{userName}</div>
            <div className="truncate text-[11px] text-[#FFD8C8]">{userSubtitle}</div>
          </div>
          <LogoutButton compact />
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#FBF7F0]">
      {/* Fixed Collapsible Left Sidebar (Desktop) — NEVER scrolls with page */}
      <aside
        className={`no-print hidden lg:block h-screen shrink-0 overflow-hidden bg-[#141926] transition-[width,opacity,transform] duration-300 ease-in-out ${
          sidebarOpen
            ? "w-64 opacity-100 translate-x-0"
            : "w-0 opacity-0 -translate-x-4 pointer-events-none"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full w-64 max-w-[82vw] shadow-2xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 z-20 rounded-lg p-1.5 text-[#FBF7F0] hover:bg-white/10 cursor-pointer"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Independently Scrollable Right Content Column */}
      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-y-auto overflow-x-hidden">
        <header className="no-print sticky top-0 z-30 flex min-h-16 shrink-0 items-center justify-between gap-3 border-b border-[#E8DFCF] bg-white/95 px-4 py-1.5 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            {/* Mobile drawer trigger */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border border-[#E8DFCF] text-[#141926] hover:border-[#C4320F] lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Desktop slide-in / slide-out toggle */}
            <button
              type="button"
              onClick={toggleSidebar}
              title={sidebarOpen ? "Hide left sidebar" : "Show left sidebar"}
              className="hidden lg:inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] text-[#141926] transition hover:border-[#C4320F] hover:text-[#C4320F] cursor-pointer"
              aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </button>

            <div className="hidden sm:block shrink-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#141926]">
                {roleLabel}
              </div>
              <div className="text-[11px] text-slate-600">
                City Center Outpatient &amp; Telemedicine Hub
              </div>
            </div>

            {headerVariant === "reception" && (
              <div className="relative ml-1 sm:ml-2 max-w-md flex-1">
                <form onSubmit={handleReceptionSearch}>
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#F04E23]" />
                  <input
                    type="text"
                    value={searchQ}
                    onChange={(e) => {
                      setSearchQ(e.target.value);
                      if (!e.target.value.trim()) setShowDropdown(false);
                    }}
                    placeholder="Lookup mobile, name, or UHID..."
                    className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] py-2 pl-9 pr-3 text-xs text-[#141926] outline-none transition focus:border-[#F04E23] focus:bg-white"
                  />
                </form>
                {showDropdown && (
                  <div className="absolute left-0 right-0 top-11 z-40 rounded-2xl border border-[#E8DFCF] bg-white p-2 shadow-xl">
                    <div className="mb-1 flex items-center justify-between px-2 text-[10px] font-bold uppercase text-slate-600">
                      <span>Quick Matches ({searchMatches.length})</span>
                      <button
                        type="button"
                        onClick={() => setShowDropdown(false)}
                        className="cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                    {searchMatches.length > 0 ? (
                      searchMatches.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setShowDropdown(false);
                            setSearchQ("");
                            navigate(`/reception/intake?q=${encodeURIComponent(m.uhid)}`);
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:bg-[#FFEAE3] cursor-pointer"
                        >
                          <div>
                            <div className="font-bold text-[#141926]">{m.name}</div>
                            <div className="text-[11px] text-slate-600">
                              {m.uhid} · {m.phone}
                            </div>
                          </div>
                          <span className="rounded-full bg-[#FFF4E6] px-2 py-0.5 text-[10px] font-semibold text-[#9E2A0E]">
                            {m.relationship}
                          </span>
                        </button>
                      ))
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setShowDropdown(false);
                          navigate(`/reception/intake?q=${encodeURIComponent(searchQ.trim())}`);
                        }}
                        className="w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#F04E23] hover:bg-[#FFEAE3] cursor-pointer"
                      >
                        No match — Register &ldquo;{searchQ.trim()}&rdquo; →
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {isStaff && expiryAlertCount > 0 && (
              <Link
                to={pharmacyHref}
                title="Pharmacy expiry alerts"
                className={`relative inline-flex min-h-[48px] items-center gap-1.5 rounded-full border px-3 py-2 text-[11px] font-bold transition ${
                  expiredCount > 0
                    ? "border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100"
                    : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden md:inline">Expiry</span>
                <span className="rounded-full bg-[#141926] px-1.5 py-0.2 text-[10px] font-black text-white">
                  {expiryAlertCount}
                </span>
              </Link>
            )}

            {headerVariant === "patient" ? (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setBellOpen((o) => !o)}
                    aria-label="Notifications"
                    className="relative inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full border border-[#E8DFCF] bg-[#FBF7F0] text-[#141926] cursor-pointer"
                  >
                    <Bell className="h-4 w-4" />
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#F04E23]" />
                  </button>
                  {bellOpen && (
                    <div className="absolute right-0 top-11 z-40 w-72 rounded-2xl border border-[#E8DFCF] bg-white p-3 shadow-xl">
                      <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#141926]">
                        <span>Notifications</span>
                        <button
                          type="button"
                          onClick={() => setBellOpen(false)}
                          className="cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="space-y-2 text-[11px] text-slate-600">
                        <div className="rounded-xl bg-[#FFEAE3]/70 p-2.5">
                          <div className="font-bold text-[#2A1D21]">Queue Alerts Enabled</div>
                          <div>Token updates active for your mobile number.</div>
                        </div>
                        <div className="rounded-xl bg-[#FFF4E6] p-2.5">
                          <div className="font-bold text-[#9E2A0E]">Telemedicine Reminder</div>
                          <div>Video room unlocks 10 min before slot.</div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                <a
                  href={`tel:${CLINIC_RECEPTION_PHONE}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#141926] px-3.5 py-1.5 text-xs font-bold text-[#FBF7F0] hover:bg-[#F04E23] transition"
                >
                  <Phone className="h-3.5 w-3.5 text-[#FF7A45]" />
                  <span className="hidden sm:inline">Call Clinic</span>
                </a>
              </>
            ) : (
              showHeaderTvLink && (
                <Link
                  to="/queue-display"
                  target="_blank"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-1.5 text-xs font-semibold text-[#141926] hover:border-[#F04E23]"
                >
                  <Tv className="h-3.5 w-3.5 text-[#F04E23]" />
                  <span className="hidden sm:inline">TV Queue Board</span>
                </Link>
              )
            )}

            <div className="hidden items-center gap-1.5 rounded-full bg-[#FFEAE3] px-3 py-1.5 text-xs font-semibold text-[#B8300E] sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-[#C4320F] animate-pulse-soft" />
              AI Engine Active
            </div>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>

        <footer className="no-print shrink-0 border-t border-[#E8DFCF] bg-white/80 px-4 py-4 text-[11px] text-slate-600 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <div>
              &copy; {new Date().getFullYear()} <strong>AuraCare AI Clinic</strong> · Anna Salai,
              Chennai
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {ALLOWED_DEMO_PHONES.slice(0, 2).map((ph) => (
                <a
                  key={ph}
                  href={`tel:${ph}`}
                  className="inline-flex items-center gap-1 font-mono font-semibold text-[#141926] hover:text-[#F04E23]"
                >
                  <Phone className="h-3 w-3 text-[#F04E23]" />
                  {ph}
                </a>
              ))}
              <a
                href={`mailto:${CLINIC_EMAIL}`}
                className="inline-flex items-center gap-1 font-semibold text-[#141926] hover:text-[#F04E23]"
              >
                <Mail className="h-3 w-3 text-[#F04E23]" />
                {CLINIC_EMAIL}
              </a>
            </div>
          </div>
        </footer>
      </div>

      {/* Floating Gemini AI Pharmacy Assistant (staff portals only) */}
      {isStaff && <GeminiAssistantWidget />}
    </div>
  );
}
