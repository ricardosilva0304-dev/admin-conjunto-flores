"use client";
import type { ReactNode, ComponentType, ButtonHTMLAttributes } from "react";
import { X, Loader2 } from "lucide-react";
import { hexToRgba } from "@/lib/utils";

// Negro puro, igual que Recaudo.
export const FONDO_PANEL = "#000";

export function textoSobre(hex: string): string {
  let h = (hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  if (h.length !== 6) return "#ffffff";
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#111114" : "#ffffff";
}

export const inputCls = "w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 outline-none focus:border-[var(--accent)] focus:ring-4 focus:ring-[color:var(--accent-soft)] placeholder:font-normal placeholder:text-slate-400 disabled:bg-slate-100 disabled:text-slate-500";
export const textareaCls = inputCls.replace("h-10", "py-2 min-h-[4.5rem] resize-y");

export function Card({ children, className = "", pad = true }: { children: ReactNode; className?: string; pad?: boolean }) {
  return <section className={`bg-white rounded-2xl border border-slate-200 shadow-sm ${pad ? "p-3.5 sm:p-4" : ""} ${className}`}>{children}</section>;
}

export function Titulo({ icono: Icono, children, derecha, sub }: { icono?: ComponentType<{ size?: number }>; children: ReactNode; derecha?: ReactNode; sub?: string }) {
  return (
    <div className="flex items-center gap-3 mb-3">
      {Icono && <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-[color:var(--accent-soft)] text-[color:var(--accent-tinta)]"><Icono size={16} /></span>}
      <div className="min-w-0 flex-1"><h3 className="text-sm sm:text-[15px] font-extrabold text-slate-800 leading-tight">{children}</h3>{sub && <p className="text-xs text-slate-500 font-medium mt-0.5">{sub}</p>}</div>
      {derecha}
    </div>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variante?: "primario" | "suave" | "peligro" | "fantasma" | "ok"; acento?: string; cargando?: boolean; chico?: boolean };
export function Btn({ variante = "suave", acento = "#10b981", cargando, chico, className = "", children, disabled, style, ...rest }: BtnProps) {
  const base = `inline-flex items-center justify-center gap-2 rounded-lg font-bold transition-all active:scale-[0.97] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap ${chico ? "h-8 px-3 text-xs" : "h-10 px-4 text-sm"}`;
  const v: Record<string, { cls: string; st?: React.CSSProperties }> = {
    primario: { cls: "hover:brightness-105 shadow-sm", st: { backgroundColor: acento, color: textoSobre(acento) } },
    ok: { cls: "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm" },
    suave: { cls: "bg-slate-100 text-slate-700 hover:bg-slate-200" },
    fantasma: { cls: "text-slate-600 hover:bg-slate-100" },
    peligro: { cls: "bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200" },
  };
  return <button {...rest} disabled={disabled || cargando} className={`${base} ${v[variante].cls} ${className}`} style={{ ...v[variante].st, ...style }}>{cargando && <Loader2 size={15} className="animate-spin" />}{children}</button>;
}

export function Chip({ color = "#64748b", children, className = "" }: { color?: string; children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wide px-2 py-1 rounded-lg whitespace-nowrap ${className}`} style={{ backgroundColor: hexToRgba(color, 0.12), color, border: `1px solid ${hexToRgba(color, 0.3)}` }}>{children}</span>;
}

export function Campo({ label, hint, children, className = "" }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block space-y-1 ${className}`}>
      <span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500">{label}</span>
      {children}
      {hint && <span className="block text-xs text-slate-500 font-medium leading-snug">{hint}</span>}
    </label>
  );
}

export function Interruptor({ activo, onChange, etiqueta, acento, desc }: { activo: boolean; onChange: (v: boolean) => void; etiqueta: string; acento: string; desc?: string }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <div className="min-w-0 flex-1"><p className="text-sm font-bold text-slate-800">{etiqueta}</p>{desc && <p className="text-xs text-slate-500 font-medium leading-snug mt-0.5">{desc}</p>}</div>
      <button type="button" role="switch" aria-checked={activo} aria-label={etiqueta} onClick={() => onChange(!activo)}
        className="relative w-11 h-6 rounded-full transition-colors shrink-0 mt-0.5 active:scale-95" style={{ backgroundColor: activo ? acento : "#cbd5e1" }}>
        <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${activo ? "translate-x-5" : ""}`} />
      </button>
    </div>
  );
}

export function Modal({ titulo, onClose, children, ancho = "max-w-2xl", pie }: { titulo: string; onClose: () => void; children: ReactNode; ancho?: string; pie?: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm sm:p-6" onClick={onClose}>
      <div role="dialog" aria-label={titulo} onClick={e => e.stopPropagation()} className={`w-full ${ancho} max-h-[94dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl`}>
        <div className="shrink-0 px-4 sm:px-5 py-3 flex items-center gap-3 border-b border-slate-200">
          <h2 className="flex-1 text-base sm:text-lg font-extrabold text-slate-800">{titulo}</h2>
          <button onClick={onClose} aria-label="Cerrar" className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"><X size={19} /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">{children}</div>
        {pie && <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-slate-200 flex flex-wrap justify-end gap-2.5">{pie}</div>}
      </div>
    </div>
  );
}

export function Kpi({ icono: Icono, color, label, valor, sub }: { icono: ComponentType<{ size?: number }>; color: string; label: string; valor: ReactNode; sub?: string }) {
  return (
    <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-3 min-w-0 flex items-center gap-3">
      <span className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(color, 0.14), color }}><Icono size={18} /></span>
      <div className="min-w-0"><p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 truncate">{label}</p>
        <p className="text-lg sm:text-xl font-extrabold text-slate-800 tabular-nums leading-tight truncate">{valor}</p>
        {sub && <p className="text-[11px] text-slate-500 font-semibold truncate">{sub}</p>}</div>
    </div>
  );
}

export function Barra({ pct, color, marca, alto = "h-3" }: { pct: number; color: string; marca?: number; alto?: string }) {
  return (
    <div className={`relative ${alto} rounded-full bg-slate-200 overflow-hidden`}>
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, Math.max(0, pct))}%`, backgroundColor: color }} />
      {marca != null && <span className="absolute top-0 bottom-0 w-0.5 bg-slate-800/70" style={{ left: `${Math.min(100, marca)}%` }} />}
    </div>
  );
}

export function Vacio({ icono: Icono, titulo, texto, accion }: { icono: ComponentType<{ size?: number }>; titulo: string; texto?: string; accion?: ReactNode }) {
  return (
    <div className="py-9 px-6 text-center">
      <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-400"><Icono size={26} /></div>
      <p className="text-sm font-extrabold text-slate-600">{titulo}</p>
      {texto && <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto leading-snug">{texto}</p>}
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  );
}

export function oscurecer(hex: string, f = 0.62): string {
  const h = (hex || "#10b981").replace("#", "");
  const v = h.length === 3 ? h.split("").map(c => c + c).join("") : h;
  if (v.length !== 6) return "#047857";
  const c = [0, 2, 4].map(i => Math.round(parseInt(v.slice(i, i + 2), 16) * f).toString(16).padStart(2, "0"));
  return `#${c.join("")}`;
}