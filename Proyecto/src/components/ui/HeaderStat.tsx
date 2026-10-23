"use client";
import { ReactNode } from "react";
import { hexToRgba } from "@/lib/utils";

interface HeaderStatProps {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  colorAcento?: string;
  tone?: "accent" | "neutral" | "positive" | "warning" | "negative";
}

const TONE_COLORS: Record<string, string> = {
  neutral: "#94a3b8",
  positive: "#34d399",
  warning: "#fbbf24",
  negative: "#fb7185",
};

/** Mini-chip de KPI usado dentro de PageHeader (fila oscura inferior). */
export default function HeaderStat({ label, value, icon, colorAcento = "#10b981", tone = "accent" }: HeaderStatProps) {
  const color = tone === "accent" ? colorAcento : TONE_COLORS[tone];
  return (
    <div className="flex items-center gap-3 min-w-0">
      {icon && (
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
          style={{ backgroundColor: hexToRgba(color, 0.14), color }}
        >
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <p className="text-[9px] font-black uppercase tracking-[0.14em] text-white/35 leading-none mb-1 truncate">
          {label}
        </p>
        <p className="text-sm sm:text-base font-black text-white leading-none truncate">{value}</p>
      </div>
    </div>
  );
}
