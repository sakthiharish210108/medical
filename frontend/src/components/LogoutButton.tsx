import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={handleLogout}
      disabled={loading}
      title="Sign out"
      aria-label="Sign out"
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
        compact
          ? "min-h-[48px] min-w-[48px] p-3 text-[#FBF7F0] hover:bg-white/15 hover:text-white"
          : "min-h-[48px] w-full border border-white/20 bg-white/10 px-4 py-3 text-[#FFF4E6] hover:bg-white/20"
      }`}
    >
      <LogOut className="h-4 w-4" />
      {!compact && <span>{loading ? "Signing out..." : "Sign Out"}</span>}
    </button>
  );
}
