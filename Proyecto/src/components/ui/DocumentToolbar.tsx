"use client";
import React from "react";
import { X, Printer } from "lucide-react";
import { hexToRgba } from "@/lib/utils";
import { HeaderLeaves } from "@/components/ui/BrandDecor";

interface DocumentToolbarProps {
  acento: string;
  icon: React.ReactNode;
  titulo: string;
  subtitulo?: string;
  onPrint: () => void;
  onClose: () => void;
  /** Controles extra (ej. selector de año) que se muestran antes del botón Imprimir. */
  extra?: React.ReactNode;
}

// Mismo oscuro del AppHeader / Sidebar / Centro de Documentos.
const FONDO_OSCURO = "linear-gradient(135deg, #1c2430 0%, #151c27 100%)";

// Texto legible (blanco u oscuro) sobre el color de acento que elija el usuario.
function textoSobre(hex: string): string {
  let h = (hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6) return "#ffffff";
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#111114" : "#ffffff";
}

/**
 * Barra de acciones de todos los documentos imprimibles (Recibo de Caja,
 * Comprobante de Egreso, Estado de Cuenta, Cuenta de Cobro, Paz y Salvo,
 * Multas y demás plantillas). Panel oscuro con las hojas de la marca, igual
 * que el encabezado del programa. Solo expone Imprimir y Cerrar.
 *
 * IMPORTANTE: la barra lleva `shrink-0`. Los modales de documentos son una
 * columna flex de altura fija y esta barra tiene `overflow-hidden`; sin
 * `shrink-0` el navegador la aplasta a ~0 px cuando el documento es alto y
 * los botones quedan recortados (se veía solo una franja oscura vacía).
 *
 * Celular: título + cerrar arriba, y el botón Imprimir a todo el ancho abajo
 * (más fácil de tocar). PC: todo en una sola fila.
 */
export default function DocumentToolbar({
  acento, icon, titulo, subtitulo, onPrint, onClose, extra,
}: DocumentToolbarProps) {
  const txt = textoSobre(acento);

  return (
    <div
      className="no-print overflow-hidden w-full max-w-4xl shrink-0 sticky top-0 z-10 mt-2 sm:mt-3 mb-3 sm:mb-5 rounded-2xl border border-white/[0.06] shadow-[0_10px_30px_-12px_rgba(0,0,0,0.65)]"
      style={{ background: FONDO_OSCURO }}
    >
      {/* Hojas de la marca (misma proporción 150×56 del AppHeader, nunca se recortan) */}
      <div
        aria-hidden="true"
        className="absolute top-0 sm:top-auto sm:bottom-0 right-0 h-[66px] sm:h-full rotate-180 sm:rotate-0 aspect-[150/56] opacity-50 sm:opacity-45 pointer-events-none select-none"
      >
        <HeaderLeaves color={acento} className="w-full h-full" />
      </div>

      <div className="relative flex flex-wrap sm:flex-nowrap items-center gap-x-3 sm:gap-x-4 gap-y-3 px-4 sm:px-6 py-3.5 sm:py-4">
        {/* Ícono del documento */}
        <div
          className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: acento, color: txt }}
        >
          {icon}
        </div>

        <span className="w-px h-9 bg-white/10 shrink-0 hidden sm:block" />

        {/* Título + subtítulo */}
        <div className="min-w-0 flex-1">
          <h2 className="text-white font-bold text-[15px] sm:text-lg leading-tight truncate">{titulo}</h2>
          {subtitulo && (
            <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-0.5 sm:mt-1 truncate">{subtitulo}</p>
          )}
        </div>

        {extra && (
          <div className="order-last basis-full sm:order-none sm:basis-auto shrink-0 flex justify-center">{extra}</div>
        )}

        {/* Imprimir: en celular pasa a una segunda fila, a todo el ancho */}
        <button
          onClick={onPrint}
          className="order-last basis-full sm:order-none sm:basis-auto shrink-0 h-12 sm:h-11 px-6 rounded-xl flex items-center justify-center gap-2 text-[13px] sm:text-xs font-black uppercase tracking-widest whitespace-nowrap active:scale-[0.98] hover:brightness-110 transition-all"
          style={{
            backgroundColor: acento,
            color: txt,
            boxShadow: `0 6px 18px -6px ${hexToRgba(acento, 0.6)}`,
          }}
        >
          <Printer size={16} className="shrink-0" />
          <span>Imprimir</span>
        </button>

        {/* Cerrar */}
        <button
          onClick={onClose}
          aria-label="Cerrar"
          className="h-10 w-10 sm:h-11 sm:w-11 shrink-0 flex items-center justify-center bg-white/10 hover:bg-white/15 rounded-xl text-slate-300 hover:text-white transition-colors"
        >
          <X size={18} />
        </button>
      </div>
    </div>
  );
}