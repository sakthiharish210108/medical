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
      className={`inline-flex items-center justify-center gap-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
        compact
          ? "p-2 text-[#FBF7F0] hover:bg-white/10 hover:text-white"
          : "w-full border border-white/15 bg-white/10 px-3 py-2 text-[#FFF4E6] hover:bg-white/20"
      }`}
    >
      <LogOut className="h-4 w-4" />
      {!compact && <span>{loading ? "Signing out..." : "Sign Out"}</span>}
    </button>
  );
}
