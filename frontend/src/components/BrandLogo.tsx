import React from "react";

export function BrandLogo({
  subtitle = "Clinic OS · v2.4",
  light = true,
}: {
  subtitle?: string;
  light?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white shadow-md shadow-[#F04E23]/20 ring-1 ring-[#FF9A6E]/50">
        <img
          src="/auracare-logo.png"
          alt="AuraCare AI Clinic Logo"
          className="h-full w-full object-contain"
        />
      </div>
      <div className="min-w-0 leading-tight">
        <div
          className={`truncate text-base font-extrabold tracking-tight ${
            light ? "text-[#FBF7F0]" : "text-[#141926]"
          }`}
        >
          AuraCare <span className={light ? "text-[#FF8A5C]" : "text-[#C4320F]"}>AI</span>
        </div>
        <div
          className={`truncate text-[11px] font-medium ${
            light ? "text-[#FFD8C8]" : "text-[#B8300E]"
          }`}
        >
          {subtitle}
        </div>
      </div>
    </div>
  );
}
