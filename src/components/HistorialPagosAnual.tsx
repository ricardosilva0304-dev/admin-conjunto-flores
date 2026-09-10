"use client";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { fechaColStr, formatearUnidad, hexToRgba } from "@/lib/utils";
import { Printer, Loader2, History, Receipt, ChevronLeft, ChevronRight as ChevronRightIcon, FileDown, Share2, Mail, Check, X } from "lucide-react";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { compartirDocumento, enviarPorCorreo } from "@/lib/documentActions";
import jsPDF from "jspdf";

interface Props { residente: any; onClose: () => void; }

interface ConceptoLinea { nombre: string; valor: number; }
interface Pago {
  id: number;
  numero_recibo: string | number;
  fecha_pago: string;
  monto_total: number;
  metodo_pago?: string;
  concepto_texto?: string;
  comprobante?: string;
}

function parseConceptos(pago: Pago): ConceptoLinea[] {
  if (!pago.concepto_texto || !pago.concepto_texto.trim()) {
    return [{ nombre: "Pago de Cartera", valor: Number(pago.monto_total) || 0 }];
  }
  const lineas = pago.concepto_texto.split("||").map(s => s.trim()).filter(Boolean);
  const items = lineas.map(l => {
    const partes = l.split("|");
    const nombre = (partes[0] || "").trim();
    const valorStr = (partes[1] || "").replace(/[^0-9]/g, "");
    const valor = valorStr ? parseInt(valorStr, 10) : 0;
    return { nombre: nombre || "Concepto", valor };
  });
  return items.length ? items : [{ nombre: "Pago de Cartera", valor: Number(pago.monto_total) || 0 }];
}

function formatFecha(fechaStr: string) {
  if (!fechaStr) return "";
  const partes = fechaStr.substring(0, 10).split("-");
  if (partes.length !== 3) return fechaStr;
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

export default function HistorialPagosAnual({ residente, onClose }: Props) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [loading, setLoading] = useState(true);
  const anioActual = fechaColStr().slice(0, 4);
  const [anio, setAnio] = useState<string>(anioActual);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let activo = true;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("pagos")
        .select("id, numero_recibo, fecha_pago, monto_total, metodo_pago, concepto_texto, comprobante")
        .eq("residente_id", residente.id)
        .order("fecha_pago", { ascending: true })
        .order("id", { ascending: true });
      if (activo) {
        setPagos(data || []);
        setLoading(false);
      }
    })();
    return () => { activo = false; };
  }, [residente]);

  const aniosDisponibles = useMemo(() => {
    const set = new Set<string>();
    set.add(anioActual);
    pagos.forEach(p => { if (p.fecha_pago) set.add(p.fecha_pago.slice(0, 4)); });
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [pagos, anioActual]);

  const pagosDelAnio = useMemo(() => {
    return pagos
      .filter(p => p.fecha_pago?.slice(0, 4) === anio)
      .sort((a, b) => {
        const f = (a.fecha_pago || "").localeCompare(b.fecha_pago || "");
        if (f !== 0) return f;
        return Number(a.id) - Number(b.id);
      });
  }, [pagos, anio]);

  const totalAnio = pagosDelAnio.reduce((acc, p) => acc + (Number(p.monto_total) || 0), 0);

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;
    // Pestaña nueva en vez de iframe oculto: window.print() bloquea el hilo
    // de JS de toda la pestaña, así que imprimir en una pestaña aparte evita
    // que el modal se congele mientras el equipo procesa la impresión.
    const styles = Array.from(document.querySelectorAll("style, link[rel='stylesheet']")).map(s => s.outerHTML).join("");
    const html = `<html><head><meta charset="utf-8" /><base href="${window.location.origin}/" /><title>Historial de Pagos ${anio} - ${residente.torre?.slice(-1)}${residente.apartamento}</title>${styles}<style>
      @page { size: letter; margin: 12mm; }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; box-sizing: border-box; }
      body { background: #fff; margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #1e293b; font-size: 8.5pt; }
      .print-container { width: 100%; height: auto; }
      table { width: 100%; border-collapse: collapse; }
      th { text-align: left; padding: 5px 3px; font-size: 6.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #94a3b8; border-bottom: 1px solid #cbd5e1; }
      td { padding: 5px 3px; border-bottom: 0.5px solid #f1f5f9; font-size: 7.5pt; vertical-align: top; word-wrap: break-word; line-height: 1.25; }
      .text-right { text-align: right; }
      .no-print { display: none !important; }

      /* ── Compactación exclusiva para impresión ─────────────────────── */
      .doc-root { padding: 0 !important; border: none !important; box-shadow: none !important; }
      .doc-header { padding-bottom: 6px !important; margin-bottom: 10px !important; }
      .doc-header img { width: 28px !important; }
      .doc-header h1 { font-size: 10pt !important; line-height: 1.15 !important; }
      .doc-header p { font-size: 6pt !important; margin-top: 1px !important; }

      .doc-summary { margin-bottom: 10px !important; gap: 8px !important; }
      .doc-summary h2 { font-size: 10pt !important; }
      .doc-summary h3 { font-size: 16pt !important; }
      .doc-summary p { font-size: 6.5pt !important; }

      .recibo-row { break-inside: avoid; page-break-inside: avoid; }

      .doc-grand-total { margin-bottom: 10px !important; padding-top: 6px !important; }
      .doc-grand-total p { font-size: 6.5pt !important; }
      .doc-grand-total .doc-grand-total-value { font-size: 14pt !important; }

      .doc-footer { margin-top: 8px !important; padding-top: 5px !important; gap: 8px !important; }
      .doc-footer p { font-size: 5.5pt !important; }
    </style></head><body><div class="print-container">${content.innerHTML}</div>
    <script>
      window.onload = () => { window.focus(); window.print(); };
      window.onafterprint = () => { window.close(); };
    <\/script>
    </body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const ventana = window.open(url, "_blank");
    if (!ventana) console.warn("El navegador bloqueó la ventana de impresión (popup).");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const [guardandoPDF, setGuardandoPDF] = useState(false);
  const [ultimoPDF, setUltimoPDF] = useState<File | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [compartiendo, setCompartiendo] = useState(false);

  const mostrarAviso = (texto: string) => {
    setAviso(texto);
    setTimeout(() => setAviso(null), 2200);
  };

  const handleGuardarPDF = async () => {
    const content = printRef.current;
    if (!content) return;
    setGuardandoPDF(true);
    const nombreArchivo = `Historial-Pagos-${anio}-${residente.torre?.slice(-1)}${residente.apartamento}`;
    try {
      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(content, {
        scale: 2.2, useCORS: true, backgroundColor: "#ffffff", logging: false, allowTaint: false,
      });
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" });
      const pageW = pdf.internal.pageSize.getWidth();
      const margin = 10;
      const usableW = pageW - margin * 2;
      const imgH = (canvas.height * usableW) / canvas.width;
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", margin, margin, usableW, imgH);
      pdf.save(`${nombreArchivo}.pdf`);
      const blob = pdf.output("blob");
      setUltimoPDF(new File([blob], `${nombreArchivo}.pdf`, { type: "application/pdf" }));
      mostrarAviso("PDF guardado ✓");
    } catch (err) {
      console.error("Error generando PDF:", err);
      mostrarAviso("No se pudo generar el PDF");
    } finally {
      setGuardandoPDF(false);
    }
  };

  const resumenCompartir = `Unidad: ${formatearUnidad(`T${residente.torre?.slice(-1)}`, residente.apartamento, config.formatoUnidad)}\nAño: ${anio}\nTotal pagado: $${totalAnio.toLocaleString()}`;

  const handleCompartir = async () => {
    setCompartiendo(true);
    try {
      const resultado = await compartirDocumento({ titulo: `Historial de Pagos ${anio}`, resumen: resumenCompartir, email: residente.email, telefono: residente.celular || residente.telefono }, ultimoPDF);
      mostrarAviso(resultado === "compartido" ? "Compartido ✓" : "Abriendo WhatsApp…");
    } finally {
      setCompartiendo(false);
    }
  };

  const handleCorreo = () => {
    enviarPorCorreo({ titulo: `Historial de Pagos ${anio}`, resumen: resumenCompartir, email: residente.email });
    mostrarAviso("Abriendo tu correo…");
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[300] flex flex-col items-center overflow-y-auto no-scrollbar p-3 sm:p-6 md:p-10">

      {/* ── BARRA DE ACCIONES (tema oscuro + color de acento) ── */}
      <div
        className="no-print w-full max-w-4xl p-3 sm:p-4 mb-4 sm:mb-6 flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center rounded-lg shadow-2xl sticky top-0 z-10 relative"
        style={{ background: "linear-gradient(135deg, #0b1120, #1e293b)" }}
      >
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-white flex-shrink-0 shadow-lg"
              style={{ background: `linear-gradient(135deg, ${acento}, ${hexToRgba(acento, 0.7)})`, boxShadow: `0 4px 14px -4px ${hexToRgba(acento, 0.5)}` }}
            >
              <History size={17} />
            </div>
            <div>
              <p className="text-[9px] font-black uppercase text-slate-400 leading-none">Historial de Pagos</p>
              <h2 className="text-xs sm:text-sm font-black uppercase text-white">
                {formatearUnidad(`T${residente.torre?.slice(-1)}`, residente.apartamento, config.formatoUnidad)}
              </h2>
            </div>
          </div>
          <button onClick={onClose} className="sm:hidden p-2.5 bg-white/10 text-slate-300 hover:text-rose-400 rounded-lg transition-all">
            <X size={20} />
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {/* Selector de año */}
          <div className="flex items-center gap-1 bg-white/10 border border-white/10 rounded-lg px-1 py-1">
            <button
              type="button"
              onClick={() => {
                const idx = aniosDisponibles.indexOf(anio);
                const next = aniosDisponibles[Math.min(idx + 1, aniosDisponibles.length - 1)];
                if (next) setAnio(next);
              }}
              disabled={aniosDisponibles.indexOf(anio) >= aniosDisponibles.length - 1}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent transition-all"
            >
              <ChevronLeft size={14} />
            </button>
            <select
              value={anio}
              onChange={(e) => setAnio(e.target.value)}
              className="bg-transparent font-black text-sm text-white outline-none px-1 cursor-pointer"
            >
              {aniosDisponibles.map(a => (
                <option key={a} value={a} className="text-slate-900">{a}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const idx = aniosDisponibles.indexOf(anio);
                const next = aniosDisponibles[Math.max(idx - 1, 0)];
                if (next) setAnio(next);
              }}
              disabled={aniosDisponibles.indexOf(anio) <= 0}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent transition-all"
            >
              <ChevronRightIcon size={14} />
            </button>
          </div>

          <button
            onClick={handlePrint}
            className="text-white rounded-lg font-black uppercase tracking-widest transition-all shadow-lg flex items-center gap-1.5 px-3 py-2.5 text-[9px] sm:px-4 sm:py-2.5 sm:text-[10px] flex-shrink-0"
            style={{ background: `linear-gradient(135deg, ${acento}, ${hexToRgba(acento, 0.75)})`, boxShadow: `0 4px 14px -4px ${hexToRgba(acento, 0.5)}` }}
          >
            <Printer size={13} />
            <span className="hidden sm:inline">Imprimir</span>
          </button>
          <button
            onClick={handleGuardarPDF}
            disabled={guardandoPDF}
            className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg font-black uppercase tracking-widest transition-all px-3 py-2.5 text-[9px] sm:px-4 sm:py-2.5 sm:text-[10px] active:scale-95 disabled:opacity-50"
          >
            {guardandoPDF ? <Loader2 size={13} className="animate-spin" /> : <FileDown size={13} />}
            <span className="hidden sm:inline">Guardar PDF</span>
          </button>
          <button
            onClick={handleCompartir}
            disabled={compartiendo}
            className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg font-black uppercase tracking-widest transition-all px-3 py-2.5 text-[9px] sm:px-4 sm:py-2.5 sm:text-[10px] active:scale-95 disabled:opacity-50"
          >
            <Share2 size={13} />
            <span className="hidden sm:inline">Compartir</span>
          </button>
          <button
            onClick={handleCorreo}
            className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg font-black uppercase tracking-widest transition-all px-3 py-2.5 text-[9px] sm:px-4 sm:py-2.5 sm:text-[10px] active:scale-95"
          >
            <Mail size={13} />
            <span className="hidden sm:inline">Correo</span>
          </button>
          <button onClick={onClose} className="hidden sm:block p-2.5 bg-white/10 text-slate-300 hover:text-rose-400 rounded-lg transition-all">
            <X size={20} />
          </button>
        </div>

        {aviso && (
          <div className="absolute -bottom-3 right-3 translate-y-full flex items-center gap-1.5 bg-slate-900 border border-white/10 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg shadow-xl z-20">
            <Check size={12} style={{ color: acento }} />
            {aviso}
          </div>
        )}
      </div>

      {/* ── DOCUMENTO — tabla continua, estilo minimalista ── */}
      <div ref={printRef} className="doc-root w-full max-w-4xl bg-white text-slate-800 flex flex-col border border-slate-200 shadow-sm mb-10 p-5 sm:p-10 md:p-14">

        {/* HEADER */}
        <div className="doc-header flex justify-between items-end border-b border-slate-900 pb-3 sm:pb-4 mb-6 sm:mb-8 gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <img src={config.logoUrl} alt="Logo" className="w-9 h-auto sm:w-12 object-contain flex-shrink-0" />
            <div className="min-w-0">
              <h1 className="text-[11px] sm:text-sm font-bold text-slate-900 uppercase leading-tight truncate">
                {config.nombreConjunto}
              </h1>
              <p className="text-[7.5px] sm:text-[9px] text-slate-400 uppercase tracking-wide mt-0.5">
                NIT. {config.nit} · {config.ciudad}
              </p>
            </div>
          </div>
          <div className="text-right flex-shrink-0">
            <p className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.2em] text-slate-400">
              Historial de Pagos {anio}
            </p>
            <p className="text-[7.5px] sm:text-[9px] text-slate-400 mt-1">
              Emisión: {fechaColStr().split("-").reverse().join("/")}
            </p>
          </div>
        </div>

        {/* RESUMEN UNIDAD */}
        <div className="doc-summary flex flex-col sm:flex-row sm:justify-between sm:items-end mb-8 sm:mb-11 gap-4">
          <div>
            <p className="text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase tracking-[0.14em] mb-1">Residente</p>
            <h2 className="text-sm sm:text-lg font-bold text-slate-900 uppercase leading-tight">{residente.nombre || "PROPIETARIO"}</h2>
            <p className="text-[9px] sm:text-[10px] text-slate-500 uppercase mt-1">
              Unidad {formatearUnidad(`T${residente.torre?.slice(-1)}`, residente.apartamento, config.formatoUnidad)}
              <span className="text-slate-300 mx-1.5">·</span>
              {pagosDelAnio.length} recibo{pagosDelAnio.length !== 1 ? "s" : ""} en {anio}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.14em] mb-1 text-slate-400">Total Pagado {anio}</p>
            <h3 className="text-3xl sm:text-4xl font-light tabular-nums text-slate-900">
              ${totalAnio.toLocaleString("es-CO")}
            </h3>
          </div>
        </div>

        {/* TABLA DE RECIBOS */}
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin text-slate-300" size={30} />
          </div>
        ) : pagosDelAnio.length === 0 ? (
          <div className="text-center py-16">
            <Receipt size={26} className="mx-auto mb-3 text-slate-300" />
            <p className="text-xs sm:text-sm font-bold text-slate-500">No se registraron pagos en {anio}</p>
          </div>
        ) : (
          <div className="mb-8 sm:mb-11">
            <p className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.14em] text-slate-900 border-b border-slate-200 pb-2 mb-1">
              Recibos Registrados en {anio}
            </p>

            {/* Desktop: tabla continua */}
            <table className="hidden sm:table w-full table-fixed">
              <colgroup>
                <col className="w-[11%]" />
                <col className="w-[12%]" />
                <col className="w-[45%]" />
                <col className="w-[14%]" />
                <col className="w-[18%]" />
              </colgroup>
              <thead>
                <tr>
                  <th className="text-left text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400 pt-3 pb-2 pr-3">Recibo</th>
                  <th className="text-left text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400 pt-3 pb-2 pr-3">Fecha</th>
                  <th className="text-left text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400 pt-3 pb-2 pr-4">Concepto</th>
                  <th className="text-left text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400 pt-3 pb-2 pr-3">Método</th>
                  <th className="text-right text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400 pt-3 pb-2">Total</th>
                </tr>
              </thead>
              <tbody>
                {pagosDelAnio.map((p, idx) => {
                  const conceptos = parseConceptos(p);
                  return (
                    <tr key={p.id} className={`recibo-row ${idx % 2 !== 0 ? "bg-slate-50/60" : ""}`}>
                      <td className="align-top py-2.5 pr-3 text-[10.5px] font-bold text-slate-500 border-b border-slate-100">RC-{p.numero_recibo}</td>
                      <td className="align-top py-2.5 pr-3 text-[10.5px] text-slate-500 border-b border-slate-100">{formatFecha(p.fecha_pago)}</td>
                      <td className="align-top py-2.5 pr-4 border-b border-slate-100">
                        <div className="flex flex-col gap-0.5">
                          {conceptos.map((c, ci) => (
                            <div key={ci} className="flex justify-between gap-3 text-[10px] text-slate-600 uppercase">
                              <span className="truncate">{c.nombre}</span>
                              <span className="text-slate-400 tabular-nums flex-shrink-0">${c.valor.toLocaleString("es-CO")}</span>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="align-top py-2.5 pr-3 text-[9px] text-slate-400 uppercase border-b border-slate-100">{p.metodo_pago || "—"}</td>
                      <td className="align-top py-2.5 text-right text-[11px] font-bold text-slate-900 tabular-nums border-b border-slate-100">
                        ${Number(p.monto_total).toLocaleString("es-CO")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Móvil: bloques planos separados por línea */}
            <div className="sm:hidden">
              {pagosDelAnio.map((p) => {
                const conceptos = parseConceptos(p);
                return (
                  <div key={p.id} className="recibo-row py-3 border-b border-slate-100">
                    <div className="flex justify-between items-baseline mb-1.5">
                      <span className="text-[10px] font-bold text-slate-500">RC-{p.numero_recibo}</span>
                      <div className="flex items-center gap-2">
                        {p.metodo_pago && <span className="text-[8px] text-slate-400 uppercase">{p.metodo_pago}</span>}
                        <span className="text-[9px] text-slate-400">{formatFecha(p.fecha_pago)}</span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-0.5 mb-1.5">
                      {conceptos.map((c, ci) => (
                        <div key={ci} className="flex justify-between gap-3 text-[10px] text-slate-600 uppercase">
                          <span>{c.nombre}</span>
                          <span className="text-slate-400 tabular-nums flex-shrink-0">${c.valor.toLocaleString("es-CO")}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-end">
                      <span className="text-xs font-bold text-slate-900 tabular-nums">${Number(p.monto_total).toLocaleString("es-CO")}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TOTAL GENERAL */}
        {pagosDelAnio.length > 0 && (
          <div className="doc-grand-total flex justify-between items-end pt-4 sm:pt-5 border-t-2 border-slate-900 mb-8 sm:mb-11">
            <div>
              <p className="text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase tracking-[0.14em]">
                Total Pagado en {anio}
              </p>
              <p className="text-[8px] sm:text-[9px] text-slate-400 mt-0.5">
                {pagosDelAnio.length} recibo{pagosDelAnio.length !== 1 ? "s" : ""} registrado{pagosDelAnio.length !== 1 ? "s" : ""}
              </p>
            </div>
            <p className="doc-grand-total-value text-2xl sm:text-3xl font-light tabular-nums text-slate-900">
              ${totalAnio.toLocaleString("es-CO")}
            </p>
          </div>
        )}

        {/* FOOTER */}
        <div className="doc-footer mt-auto pt-5 sm:pt-8 border-t border-slate-200 flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4">
          <div className="text-[8px] sm:text-[9px] text-slate-400 uppercase space-y-1">
            <p>Banco: <span className="font-semibold text-slate-600">Caja Social</span> · Ahorros · <span className="font-semibold text-slate-600">24511819298</span></p>
            <p>Convenio: <span className="font-semibold text-slate-600">15939402</span> · Referencia: <span className="font-semibold text-slate-600">{residente.torre?.slice(-1)}{residente.apartamento}</span></p>
          </div>
          <div className="text-left sm:text-right">
            <div className="w-28 sm:w-36 border-t border-slate-400 sm:ml-auto mb-1"></div>
            <p className="text-[9px] sm:text-[10px] font-bold uppercase text-slate-900">Administración</p>
            <p className="text-[7px] sm:text-[8px] text-slate-300 uppercase tracking-widest mt-0.5">Este documento no es una factura legal</p>
          </div>
        </div>
      </div>
    </div>
  );
}