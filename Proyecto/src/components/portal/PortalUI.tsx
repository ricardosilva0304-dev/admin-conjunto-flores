"use client";
import type { ReactNode } from "react";
import { usePortal, type TemaPortal } from "./PortalContext";
import { HeaderLeaves } from "../ui/BrandDecor";
import { hexToRgba } from "@/lib/utils";

// ─────────────────────────────────────────────────────────────────────────────
// Piezas visuales compartidas del portal de residentes.
//
// Reglas de este portal (distintas al panel de administración):
//  · Dos temas (claro/oscuro) → los colores salen de las variables --portal-*
//    y de los "tonos" de abajo, nunca de colores fijos pensados solo para oscuro.
//  · Tamaño de letra accesible → todo en unidades rem (text-xs, text-sm… y
//    medidas h-12, p-4…). Se evita text-[10px] y similares porque NO escalan.
//  · Botones y zonas táctiles de al menos 3rem (h-12) de alto.
// ─────────────────────────────────────────────────────────────────────────────

// Fondo oscuro de marca (mismo del encabezado y el Centro de Recaudo del panel).
export const FONDO_HERO = "linear-gradient(135deg, #1c2430 0%, #151c27 100%)";

// Hojas del encabezado a su proporción real (150×56) para que nunca se recorten.
export function HojasMarca({ color, className = "" }: { color: string; className?: string }) {
    return (
        <div aria-hidden="true" className={`absolute pointer-events-none select-none aspect-[150/56] ${className}`}>
            <HeaderLeaves color={color} className="w-full h-full" />
        </div>
    );
}

// Texto legible (blanco u oscuro) sobre el color de acento que elija el residente.
export function textoSobre(hex: string): string {
    let h = (hex || "").replace("#", "");
    if (h.length === 3) h = h.split("").map(c => c + c).join("");
    if (h.length !== 6) return "#ffffff";
    const [r, g, b] = [0, 2, 4]
        .map(i => parseInt(h.slice(i, i + 2), 16) / 255)
        .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#111114" : "#ffffff";
}

// ── Tonos de estado (legibles en tema claro y oscuro) ────────────────────────
export interface Tono { fg: string; bg: string; borde: string; dot: string }
export type NombreTono = "exito" | "alerta" | "error" | "info" | "violeta";

export function tonosDe(tema: TemaPortal): Record<NombreTono, Tono> {
    const oscuro = tema === "oscuro";
    return {
        exito: oscuro
            ? { fg: "#6ee7b7", bg: "rgba(16,185,129,0.12)", borde: "rgba(16,185,129,0.30)", dot: "#34d399" }
            : { fg: "#047857", bg: "#ecfdf5", borde: "#a7e8cd", dot: "#10b981" },
        alerta: oscuro
            ? { fg: "#fcd34d", bg: "rgba(245,158,11,0.12)", borde: "rgba(245,158,11,0.32)", dot: "#fbbf24" }
            : { fg: "#b45309", bg: "#fffbeb", borde: "#fde68a", dot: "#f59e0b" },
        error: oscuro
            ? { fg: "#fda4af", bg: "rgba(244,63,94,0.12)", borde: "rgba(244,63,94,0.32)", dot: "#fb7185" }
            : { fg: "#be123c", bg: "#fff1f2", borde: "#fecdd3", dot: "#f43f5e" },
        info: oscuro
            ? { fg: "#93c5fd", bg: "rgba(59,130,246,0.12)", borde: "rgba(59,130,246,0.32)", dot: "#60a5fa" }
            : { fg: "#1d4ed8", bg: "#eff6ff", borde: "#bfdbfe", dot: "#3b82f6" },
        violeta: oscuro
            ? { fg: "#c4b5fd", bg: "rgba(139,92,246,0.12)", borde: "rgba(139,92,246,0.32)", dot: "#a78bfa" }
            : { fg: "#6d28d9", bg: "#f5f3ff", borde: "#ddd6fe", dot: "#8b5cf6" },
    };
}

// Atajo para los componentes: acento del residente, texto sobre el acento y tonos del tema activo.
export function usePortalUI() {
    const { colorAcento, tema } = usePortal();
    return { acento: colorAcento, txt: textoSobre(colorAcento), tono: tonosDe(tema), tema };
}

// ── Hero oscuro con hojas (cabecera de cada página del portal) ───────────────
export function Hero({ acento, children, className = "" }: { acento: string; children: ReactNode; className?: string }) {
    return (
        <section
            className={`relative overflow-hidden rounded-3xl border border-white/10 p-5 sm:p-6 shadow-[0_14px_36px_-16px_rgba(0,0,0,0.55)] ${className}`}
            style={{ background: FONDO_HERO }}
        >
            <HojasMarca color={acento} className="top-0 right-0 w-44 sm:w-56 opacity-60" />
            <div className="relative">{children}</div>
        </section>
    );
}

// Etiqueta pequeña en mayúsculas dentro del hero
export function EtiquetaHero({ children }: { children: ReactNode }) {
    return <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">{children}</p>;
}

// ── Tarjeta contenedora ──────────────────────────────────────────────────────
export function Tarjeta({ children, className = "", borde }: { children: ReactNode; className?: string; borde?: string }) {
    return (
        <section
            className={`bg-[var(--portal-card)] rounded-3xl border border-[var(--portal-border-strong)] overflow-hidden ${className}`}
            style={borde ? { borderColor: borde } : undefined}
        >
            {children}
        </section>
    );
}

// Encabezado de tarjeta: icono en cuadrado tintado + título/subtítulo + contenido a la derecha
export function EncabezadoTarjeta({ acento, icono, titulo, subtitulo, derecha }: {
    acento: string; icono: ReactNode; titulo: string; subtitulo?: string; derecha?: ReactNode;
}) {
    return (
        <div className="px-4 sm:px-5 py-4 border-b border-[var(--portal-border)] flex items-center gap-3.5">
            <span
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: hexToRgba(acento, 0.16), color: acento }}
            >
                {icono}
            </span>
            <div className="min-w-0 flex-1">
                <h3 className="text-base font-extrabold text-[var(--portal-text)] leading-tight">{titulo}</h3>
                {subtitulo && <p className="text-sm text-[var(--portal-text-faint)] mt-0.5 leading-snug">{subtitulo}</p>}
            </div>
            {derecha && <div className="shrink-0">{derecha}</div>}
        </div>
    );
}

// Contador redondeado (por ejemplo "3" junto a un título)
export function Contador({ acento, children }: { acento: string; children: ReactNode }) {
    return (
        <span
            className="min-w-[1.75rem] h-7 px-2 rounded-full text-sm font-extrabold tabular-nums flex items-center justify-center"
            style={{ backgroundColor: hexToRgba(acento, 0.16), color: acento }}
        >
            {children}
        </span>
    );
}

// Píldora de estado con un tono semántico
export function Pastilla({ tono, children, icono }: { tono: Tono; children: ReactNode; icono?: ReactNode }) {
    return (
        <span
            className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide px-2.5 py-1 rounded-lg border whitespace-nowrap"
            style={{ backgroundColor: tono.bg, color: tono.fg, borderColor: tono.borde }}
        >
            {icono ?? <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: tono.dot }} />}
            {children}
        </span>
    );
}

// Aviso (éxito / error / alerta / info) con icono a la izquierda
export function Aviso({ tono, icono, children }: { tono: Tono; icono: ReactNode; children: ReactNode }) {
    return (
        <div
            role="status"
            className="flex items-start gap-3 rounded-2xl px-4 py-3.5 border"
            style={{ backgroundColor: tono.bg, borderColor: tono.borde, color: tono.fg }}
        >
            <span className="shrink-0 mt-0.5">{icono}</span>
            <div className="text-sm font-semibold leading-snug">{children}</div>
        </div>
    );
}

// Estado vacío
export function Vacio({ icono, titulo, texto }: { icono: ReactNode; titulo: string; texto?: string }) {
    return (
        <div className="py-14 px-6 text-center">
            <div className="w-16 h-16 rounded-3xl bg-[var(--portal-surface)] flex items-center justify-center mx-auto mb-4 text-[var(--portal-text-dim)]">
                {icono}
            </div>
            <p className="text-base font-extrabold text-[var(--portal-text-muted)]">{titulo}</p>
            {texto && <p className="text-sm text-[var(--portal-text-faint)] mt-1">{texto}</p>}
        </div>
    );
}

// ── Campos de formulario ─────────────────────────────────────────────────────
export const CLASE_CAMPO =
    "w-full bg-[var(--portal-input-bg)] border-2 border-[var(--portal-input-border)] text-[var(--portal-text)] font-semibold text-base px-4 rounded-2xl outline-none transition-all placeholder:text-[var(--portal-text-dim)] placeholder:font-normal focus:border-[var(--portal-accent)] focus:ring-4";

// Color del aro de enfoque (usa el acento del residente)
export function estiloFoco(acento: string): React.CSSProperties {
    return { ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) };
}

export function EtiquetaCampo({ icono, children }: { icono?: ReactNode; children: ReactNode }) {
    return (
        <label className="flex items-center gap-2 text-xs font-extrabold text-[var(--portal-text-muted)] uppercase tracking-wider">
            {icono}{children}
        </label>
    );
}

// Botón principal (acento del residente, texto legible sobre él)
export function estiloBotonPrimario(acento: string, txt: string): React.CSSProperties {
    return {
        backgroundColor: acento,
        color: txt,
        boxShadow: `0 14px 26px -14px ${hexToRgba(acento, 0.7)}`,
    };
}