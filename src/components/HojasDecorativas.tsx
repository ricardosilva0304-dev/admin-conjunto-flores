"use client";
import { hexToRgba } from "@/lib/utils";

// Decoración botánica compartida (tarjetas de cartera, buscador de Ingresos, botones).
// Son ramas con tallo y hojas anchas con nervadura, como en "Efectivo en caja".

// Versión más oscura del color de acento (para textos y badges legibles)
export function oscurecerHex(hex: string): string {
    const limpio = (hex || "").replace("#", "");
    const valido = /^[0-9A-Fa-f]{6}$/.test(limpio) ? limpio : "10b981";
    const base = [15, 45, 38];
    const mezcla = [0, 2, 4].map((i, k) => Math.round(parseInt(valido.substring(i, i + 2), 16) * 0.55 + base[k] * 0.45));
    return `rgb(${mezcla[0]}, ${mezcla[1]}, ${mezcla[2]})`;
}

const HOJAS_RAMA: { x: number; y: number; rot: number; len: number; wid: number; tono: "a" | "b" }[] = [
    { x: 150, y: 4, rot: 196, len: 58, wid: 19, tono: "a" },
    { x: 132, y: 22, rot: 146, len: 50, wid: 16, tono: "b" },
    { x: 122, y: 48, rot: 214, len: 52, wid: 17, tono: "a" },
    { x: 104, y: 70, rot: 150, len: 44, wid: 14, tono: "b" },
    { x: 150, y: -6, rot: 300, len: 38, wid: 12, tono: "b" },
    { x: 88, y: 92, rot: 210, len: 38, wid: 12, tono: "a" },
];

const leafPath = (L: number, W: number) =>
    `M0 0 C ${L * 0.3} ${-W} ${L * 0.78} ${-W * 0.8} ${L} 0 C ${L * 0.78} ${W * 0.8} ${L * 0.3} ${W} 0 0 Z`;

// Rama grande para una esquina de una tarjeta (detrás del contenido).
// `escala` reduce el tamaño (p. ej. 0.5 para filas pequeñas).
export function HojasTarjeta({ color, posicion, escala = 1 }: {
    color: string; posicion: "arriba-der" | "abajo-izq"; escala?: number;
}) {
    const abajo = posicion === "abajo-izq";
    return (
        <svg
            width={222 * escala} height={174 * escala} viewBox="0 0 150 118" aria-hidden="true"
            className="absolute pointer-events-none z-0"
            style={{
                top: abajo ? undefined : 0,
                bottom: abajo ? 0 : undefined,
                right: abajo ? undefined : 0,
                left: abajo ? 0 : undefined,
                transform: abajo ? "rotate(180deg) scale(0.62)" : undefined,
                opacity: 0.95,
            }}
        >
            <path d="M160 -4 C 132 22, 106 58, 66 118" fill="none" stroke={hexToRgba(color, 0.5)} strokeWidth="1.5" strokeLinecap="round" />
            {HOJAS_RAMA.map((h, i) => (
                <g key={i} transform={`translate(${h.x} ${h.y}) rotate(${h.rot})`}>
                    <path d={leafPath(h.len, h.wid)} fill={hexToRgba(color, h.tono === "a" ? 0.36 : 0.26)} stroke={hexToRgba(color, 0.35)} strokeWidth="0.7" />
                    <path d={`M4 0 L ${h.len * 0.8} 0`} stroke={hexToRgba(color, 0.5)} strokeWidth="0.8" fill="none" />
                </g>
            ))}
        </svg>
    );
}

// Ramita pequeña de adorno para botones (muy sutil). `className` controla la posición.
export function HojaMini({ color, className = "absolute -right-5 -bottom-4" }: { color: string; className?: string }) {
    return (
        <svg width="64" height="46" viewBox="0 0 64 46" aria-hidden="true"
            className={`pointer-events-none transition-opacity duration-300 ${className}`}>
            <path d="M60 2 C 48 14, 36 28, 18 46" fill="none" stroke={hexToRgba(color, 0.55)} strokeWidth="1.1" strokeLinecap="round" />
            <g transform="translate(46 12) rotate(196)">
                <path d={leafPath(22, 8)} fill={hexToRgba(color, 0.26)} stroke={hexToRgba(color, 0.22)} strokeWidth="0.5" />
            </g>
            <g transform="translate(34 26) rotate(150)">
                <path d={leafPath(18, 7)} fill={hexToRgba(color, 0.18)} stroke={hexToRgba(color, 0.18)} strokeWidth="0.5" />
            </g>
        </svg>
    );
}