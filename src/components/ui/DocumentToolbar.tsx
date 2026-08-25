"use client";
import React, { useState } from "react";
import { X, Printer, FileDown, Share2, Mail, Loader2, Check } from "lucide-react";
import { hexToRgba } from "@/lib/utils";
import { compartirDocumento, enviarPorCorreo, type DatosCompartir } from "@/lib/documentActions";

interface DocumentToolbarProps {
  acento: string;
  icon: React.ReactNode;
  titulo: string;
  subtitulo?: string;
  onPrint: () => void;
  onGuardarPDF: () => Promise<File | void | null> | File | void | null;
  onClose: () => void;
  compartirDatos: DatosCompartir;
}

/**
 * Barra de acciones oscura + color de acento, reutilizada en todos los
 * documentos imprimibles (Recibo de Caja, Comprobante de Egreso, Estado de
 * Cuenta, Cuenta de Cobro, Paz y Salvo, Multa, etc). Además de Imprimir y
 * Guardar PDF, agrega Compartir (nativo/WhatsApp) y Correo — funcionalidades
 * reales que se ejecutan al instante, no solo visuales.
 */
export default function DocumentToolbar({
  acento, icon, titulo, subtitulo, onPrint, onGuardarPDF, onClose, compartirDatos,
}: DocumentToolbarProps) {
  const [guardando, setGuardando] = useState(false);
  const [ultimoPDF, setUltimoPDF] = useState<File | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [compartiendo, setCompartiendo] = useState(false);

  const mostrarAviso = (texto: string) => {
    setAviso(texto);
    setTimeout(() => setAviso(null), 2200);
  };

  const handleGuardarPDF = async () => {
    setGuardando(true);
    try {
      const resultado = await onGuardarPDF();
      if (resultado instanceof File) setUltimoPDF(resultado);
      mostrarAviso("PDF guardado ✓");
    } catch (err) {
      console.error("Error al guardar PDF:", err);
      mostrarAviso("No se pudo generar el PDF");
    } finally {
      setGuardando(false);
    }
  };

  const handleCompartir = async () => {
    setCompartiendo(true);
    try {
      const resultado = await compartirDocumento(compartirDatos, ultimoPDF);
      mostrarAviso(resultado === "compartido" ? "Compartido ✓" : "Abriendo WhatsApp…");
    } finally {
      setCompartiendo(false);
    }
  };

  const handleCorreo = () => {
    enviarPorCorreo(compartirDatos);
    mostrarAviso("Abriendo tu correo…");
  };

  return (
    <div
      className="no-print w-full max-w-4xl p-3 sm:p-4 mb-4 sm:mb-6 flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center rounded-lg shadow-2xl sticky top-0 z-10 relative"
      style={{ background: "linear-gradient(135deg, #0b1120, #1e293b)" }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-white flex-shrink-0 shadow-lg"
          style={{ background: `linear-gradient(135deg, ${acento}, ${hexToRgba(acento, 0.7)})`, boxShadow: `0 4px 14px -4px ${hexToRgba(acento, 0.5)}` }}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <h2 className="text-xs sm:text-sm font-black uppercase text-white truncate leading-tight">{titulo}</h2>
          {subtitulo && <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 truncate">{subtitulo}</p>}
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
        <button
          onClick={onPrint}
          className="flex items-center gap-1.5 text-white rounded-lg font-black uppercase tracking-widest transition-all shadow-lg px-3 py-2.5 text-[9px] sm:px-4 sm:py-2.5 sm:text-[10px] active:scale-95"
          style={{ background: `linear-gradient(135deg, ${acento}, ${hexToRgba(acento, 0.75)})`, boxShadow: `0 4px 14px -4px ${hexToRgba(acento, 0.5)}` }}
        >
          <Printer size={13} />
          <span className="hidden sm:inline">Imprimir</span>
        </button>

        <button
          onClick={handleGuardarPDF}
          disabled={guardando}
          className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg font-black uppercase tracking-widest transition-all px-3 py-2.5 text-[9px] sm:px-4 sm:py-2.5 sm:text-[10px] active:scale-95 disabled:opacity-50"
        >
          {guardando ? <Loader2 size={13} className="animate-spin" /> : <FileDown size={13} />}
          <span className="hidden sm:inline">Guardar PDF</span>
        </button>

        <button
          onClick={handleCompartir}
          disabled={compartiendo}
          title="Compartir por WhatsApp o de forma nativa"
          className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg font-black uppercase tracking-widest transition-all px-3 py-2.5 text-[9px] sm:px-4 sm:py-2.5 sm:text-[10px] active:scale-95 disabled:opacity-50"
        >
          <Share2 size={13} />
          <span className="hidden sm:inline">Compartir</span>
        </button>

        <button
          onClick={handleCorreo}
          title="Enviar por correo"
          className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg font-black uppercase tracking-widest transition-all px-3 py-2.5 text-[9px] sm:px-4 sm:py-2.5 sm:text-[10px] active:scale-95"
        >
          <Mail size={13} />
          <span className="hidden sm:inline">Correo</span>
        </button>

        <button onClick={onClose} className="p-2.5 bg-white/10 text-slate-300 hover:text-rose-400 hover:bg-white/20 rounded-lg transition-all">
          <X size={18} />
        </button>
      </div>

      {aviso && (
        <div className="absolute -bottom-3 right-3 translate-y-full flex items-center gap-1.5 bg-slate-900 border border-white/10 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg shadow-xl z-20 animate-in fade-in slide-in-from-top-1 duration-200">
          <Check size={12} style={{ color: acento }} />
          {aviso}
        </div>
      )}
    </div>
  );
}
