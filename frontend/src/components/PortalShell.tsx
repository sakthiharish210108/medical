import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  CalendarClock,
  CalendarPlus,
  FileText,
  HeartPulse,
  LayoutDashboard,
  ListOrdered,
  Menu,
  Phone,
  Search,
  Sparkles,
  Stethoscope,
  Tv,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { LogoutButton } from "./LogoutButton";
import { CLINIC_RECEPTION_PHONE, getInitials } from "@/lib/clinic";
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
  children,
}: {
  roleLabel: string;
  userName: string;
  userSubtitle: string;
  navItems: NavItem[];
  showHeaderTvLink?: boolean;
  headerVariant?: "default" | "reception" | "patient" | "doctor";
  children: React.ReactNode;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [searchMatches, setSearchMatches] = useState<QuickLookupMatch[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);

  const initials = getInitials(userName);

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
    <div className="flex h-full flex-col bg-[#141926] text-white">
      <div className="border-b border-white/10 px-5 py-5">
        <BrandLogo subtitle={roleLabel} />
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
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
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "bg-white/15 text-white shadow-xs ring-1 ring-white/15"
                  : "text-[#F4ECE1]/85 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-[#FF7A45]" : "text-[#FFD8C8]/80"}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-2.5 rounded-xl bg-[#0C101A]/80 p-2.5 ring-1 ring-white/5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F04E23] text-xs font-bold text-white">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-white">{userName}</div>
            <div className="truncate text-[11px] text-[#FFD8C8]/80">{userSubtitle}</div>
          </div>
          <LogoutButton compact />
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FBF7F0]">
      <aside className="hidden w-64 shrink-0 lg:block lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64 max-w-[82vw] shadow-2xl">
            <button onClick={() => setMobileOpen(false)} className="absolute right-3 top-4 rounded-lg p-1.5 text-[#FBF7F0] hover:bg-white/10" aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E8DFCF] bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button onClick={() => setMobileOpen(true)} className="rounded-lg border border-[#E8DFCF] p-2 text-[#141926] lg:hidden" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block shrink-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#141926]">{roleLabel}</div>
              <div className="text-[11px] text-slate-500">City Center Outpatient &amp; Telemedicine Hub</div>
            </div>
            {headerVariant === "reception" && (
              <div className="relative ml-2 max-w-md flex-1">
                <form onSubmit={handleReceptionSearch}>
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#F04E23]" />
                  <input
                    type="text"
                    value={searchQ}
                    onChange={(e) => {
                      setSearchQ(e.target.value);
                      if (!e.target.value.trim()) setShowDropdown(false);
                    }}
                    placeholder="Lookup mobile (6382724913), name, or UHID..."
                    className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] py-2 pl-9 pr-3 text-xs text-[#141926] outline-none transition focus:border-[#F04E23] focus:bg-white"
                  />
                </form>
                {showDropdown && (
                  <div className="absolute left-0 right-0 top-11 z-40 rounded-2xl border border-[#E8DFCF] bg-white p-2 shadow-xl">
                    <div className="mb-1 flex items-center justify-between px-2 text-[10px] font-bold uppercase text-slate-400">
                      <span>Quick Matches ({searchMatches.length})</span>
                      <button type="button" onClick={() => setShowDropdown(false)} className="cursor-pointer">Close</button>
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
                            <div className="text-[11px] text-slate-500">{m.uhid} · {m.phone}</div>
                          </div>
                          <span className="rounded-full bg-[#FFF4E6] px-2 py-0.5 text-[10px] font-semibold text-[#B84312]">{m.relationship}</span>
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
          <div className="flex items-center gap-2.5 shrink-0">
            {headerVariant === "patient" ? (
              <>
                <div className="relative">
                  <button type="button" onClick={() => setBellOpen((o) => !o)} aria-label="Notifications" className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E8DFCF] bg-[#FBF7F0] text-[#141926] cursor-pointer">
                    <Bell className="h-4 w-4" />
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#F04E23]" />
                  </button>
                  {bellOpen && (
                    <div className="absolute right-0 top-11 z-40 w-72 rounded-2xl border border-[#E8DFCF] bg-white p-3 shadow-xl">
                      <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#141926]">
                        <span>Notifications</span>
                        <button type="button" onClick={() => setBellOpen(false)} className="cursor-pointer"><X className="h-3.5 w-3.5" /></button>
                      </div>
                      <div className="space-y-2 text-[11px] text-slate-600">
                        <div className="rounded-xl bg-[#FFEAE3]/70 p-2.5"><div className="font-bold text-[#2A1D21]">Queue Alerts Enabled</div><div>Token updates active for your mobile number.</div></div>
                        <div className="rounded-xl bg-[#FFF4E6] p-2.5"><div className="font-bold text-[#B84312]">Telemedicine Reminder</div><div>Video room unlocks 10 min before slot.</div></div>
                      </div>
                    </div>
                  )}
                </div>
                <a href={`tel:${CLINIC_RECEPTION_PHONE}`} className="inline-flex items-center gap-1.5 rounded-full bg-[#141926] px-3.5 py-1.5 text-xs font-bold text-[#FBF7F0] hover:bg-[#F04E23] transition">
                  <Phone className="h-3.5 w-3.5 text-[#FF7A45]" />
                  <span className="hidden sm:inline">Call Clinic</span>
                </a>
              </>
            ) : (
              showHeaderTvLink && (
                <Link to="/queue-display" target="_blank" className="inline-flex items-center gap-1.5 rounded-full border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-1.5 text-xs font-semibold text-[#141926] hover:border-[#F04E23]">
                  <Tv className="h-3.5 w-3.5 text-[#F04E23]" />
                  <span className="hidden sm:inline">TV Queue Board</span>
                </Link>
              )
            )}
            <div className="hidden items-center gap-1.5 rounded-full bg-[#FFEAE3] px-3 py-1.5 text-xs font-semibold text-[#D63B13] sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-[#F04E23] animate-pulse-soft" />
              AI Engine Active
            </div>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
