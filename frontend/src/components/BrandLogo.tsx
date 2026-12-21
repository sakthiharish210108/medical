import React from "react";
import { Sparkles } from "lucide-react";

export function BrandLogo({
  subtitle = "Clinic OS · v2.4",
  light = true,
}: {
  subtitle?: string;
  light?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <div
        className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#F04E23] via-[#E5451B] to-[#FF7A45] shadow-md shadow-[#F04E23]/25 ring-1 ring-[#FF9A6E]/50"
        aria-hidden="true"
      >
        <Sparkles className="h-5 w-5 text-[#FBF7F0]" />
      </div>
      <div className="leading-tight">
        <div
          className={`text-base font-extrabold tracking-tight ${
            light ? "text-[#FBF7F0]" : "text-[#141926]"
          }`}
        >
          AuraCare <span className="text-[#F04E23]">AI</span>
        </div>
        <div
          className={`text-[11px] font-medium ${
            light ? "text-[#FFD8C8]/90" : "text-[#D63B13]"
          }`}
        >
          {subtitle}
        </div>
      </div>
    </div>
  );
}
