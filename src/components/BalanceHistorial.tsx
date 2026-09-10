"use client";
import { useState, useRef } from "react";
import { supabase } from "@/lib/supabase";
import {
  Landmark, Banknote, Calendar, Loader2, Wallet,
  ArrowDownLeft, Printer, FileDown, Share2, Mail, Check
} from "lucide-react";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { formatearUnidad } from "@/lib/utils";
import { compartirDocumento, enviarPorCorreo } from "@/lib/documentActions";
import jsPDF from "jspdf";

export default function BalanceHistorial() {
  const { config } = useConfigGlobal();
  const [loading, setLoading] = useState(false);
  const [periodo, setPeriodo] = useState("");
  const [resumen, setResumen] = useState<any>(null);
  const printRef = useRef<HTMLDivElement>(null);

  async function cargarBalance() {
    if (!periodo) return;
    setLoading(true);

    const [anio, mesNum] = periodo.split("-").map(Number);
    const primerDia = `${periodo}-01`;
    const ultimoDia = `${periodo}-${new Date(anio, mesNum, 0).getDate()}`;

    try {
      const [recaudado, egresos] = await Promise.all([
        supabase.from("pagos")
          .select("numero_recibo, fecha_pago, monto_total, metodo_pago, concepto_texto, residentes(nombre, torre, apartamento)")
          .gte("fecha_pago", primerDia)
          .lte("fecha_pago", ultimoDia),
        supabase.from("egresos")
          .select("monto, concepto, pagado_a, fecha, metodo_pago")
          .gte("fecha", primerDia)
          .lte("fecha", ultimoDia)
      ]);

      const totalRecaudado = recaudado.data?.reduce((acc, p) => acc + Number(p.monto_total), 0) || 0;
      const totalGastos = egresos.data?.reduce((acc, e) => acc + Number(e.monto), 0) || 0;

      const listaEgresosEfectivo = (egresos.data || []).filter(e => e.metodo_pago === 'Efectivo' || !e.metodo_pago);
      const listaEgresosTransferencia = (egresos.data || []).filter(e => e.metodo_pago === 'Transferencia');

      const gastosEfectivo = listaEgresosEfectivo.reduce((acc, e) => acc + Number(e.monto), 0);
      const gastosTransferencia = listaEgresosTransferencia.reduce((acc, e) => acc + Number(e.monto), 0);

      const listaIngresosEfectivo = (recaudado.data || []).filter(p => p.metodo_pago === 'Efectivo');

      const ingresosBanco = recaudado.data?.filter(p => p.metodo_pago === 'Transferencia').reduce((acc, p) => acc + Number(p.monto_total), 0) || 0;
      const ingresosEfectivoBruto = listaIngresosEfectivo.reduce((acc, p) => acc + Number(p.monto_total), 0);
      const efectivoNetoMes = ingresosEfectivoBruto - gastosEfectivo;

      const [pagosAnteriores, egresosAnteriores] = await Promise.all([
        supabase.from("pagos")
          .select("monto_total, metodo_pago")
          .eq("metodo_pago", "Efectivo")
          .lt("fecha_pago", primerDia),
        supabase.from("egresos")
          .select("monto, metodo_pago")
          .lt("fecha", primerDia)
      ]);

      const efectivoAcumuladoAnterior =
        (pagosAnteriores.data?.reduce((acc, p) => acc + Number(p.monto_total), 0) || 0)
        - (egresosAnteriores.data?.filter(e => e.metodo_pago === 'Efectivo' || !e.metodo_pago).reduce((acc, e) => acc + Number(e.monto), 0) || 0);

      const efectivoAcumulado = efectivoNetoMes + efectivoAcumuladoAnterior;

      setResumen({
        total: totalRecaudado,
        banco: ingresosBanco,
        efectivo: efectivoAcumulado,
        efectivoBruto: ingresosEfectivoBruto,
        gastos: totalGastos,
        gastosEfectivo,
        gastosTransferencia,
        listaEgresosEfectivo,
        listaEgresosTransferencia,
        listaIngresosEfectivo,
      });
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }

  const fmt = (n: number) => `$${Math.abs(n).toLocaleString("es-CO")}`;
  const neg = (n: number) => n < 0;

  // Convierte el texto crudo de concepto ("NOMBRE|$VALOR||NOMBRE|$VALOR")
  // en una lista de items { nombre, valor } lista para mostrar de forma detallada.
  function parseConceptos(concepto: string | null | undefined, montoTotal?: number) {
    if (!concepto) return [];
    if (concepto.includes("|")) {
      return concepto.split("||").map((item) => {
        const [nombre, precio] = item.split("|");
        return {
          nombre: (nombre || "").trim(),
          valor: precio ? precio.replace("$", "").trim() : null,
        };
      });
    }
    return [{ nombre: concepto, valor: montoTotal != null ? montoTotal.toLocaleString("es-CO") : null }];
  }

  const periodoLabel = (() => {
    if (!periodo) return "";
    const meses = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
    const [y, m] = periodo.split("-");
    return `${meses[parseInt(m) - 1]} ${y}`;
  })();

  function handlePrint() {
    const content = printRef.current;
    if (!content) return;

    // Pestaña nueva en vez de iframe oculto: window.print() bloquea el hilo
    // de JS de toda la pestaña, así que imprimir en una pestaña aparte evita
    // que el modal se congele mientras el equipo procesa la impresión.
    const html = `<!DOCTYPE html>
<html>
<head>
<title>Cierre de Caja - ${periodoLabel}</title>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  @page { size: letter; margin: 12mm; }
  body {
    margin: 0; padding: 0;
    background: #ffffff;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
    color: #111111;
  }
  .rpt-container { width: 100%; }

  /* El contenido clonado trae la clase "hidden" de Tailwind (display:none).
     La forzamos a visible solo para los bloques exclusivos de impresión. */
  .hidden.rpt-block { display: block !important; }
  .hidden.rpt-flex { display: flex !important; }
  .no-print { display: none !important; }

  .doc-header {
    display: flex; justify-content: space-between; align-items: center;
    border-bottom: 3px solid #111114; padding-bottom: 12px; margin-bottom: 18px;
  }
  .doc-header-left { display: flex; align-items: center; gap: 14px; }
  .doc-header-left img { width: 56px; height: auto; object-fit: contain; }
  .doc-title { font-size: 14pt; font-weight: 800; color: #111114; text-transform: uppercase; margin: 0; letter-spacing: -0.2px; }
  .doc-subtitle { font-size: 9pt; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.08em; margin: 2px 0 0 0; }
  .doc-badge { text-align: right; }
  .doc-badge .tag { display: inline-block; background: #111114; color: #ffffff; font-size: 10pt; font-weight: 800; text-transform: uppercase; padding: 5px 12px; border-radius: 4px; }
  .doc-badge .period { font-size: 9.5pt; font-weight: 800; color: #111114; text-transform: uppercase; margin-top: 6px; }

  .rpt-summary-grid { display: grid; grid-template-columns: 1.6fr 1fr; gap: 12px; margin-bottom: 20px; }
  .rpt-summary-card { border-radius: 10px; padding: 14px 16px; border: 1.5px solid; }
  .rpt-summary-card.rpt-cash { background: #ecfdf5; border-color: #059669; }
  .rpt-summary-card.rpt-cash.rpt-negative { background: #fef2f2; border-color: #dc2626; }
  .rpt-summary-card.rpt-bank { background: #eff6ff; border-color: #2563eb; }
  .rpt-summary-label { font-size: 8.5pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; margin: 0 0 6px 0; }
  .rpt-summary-card.rpt-cash .rpt-summary-label { color: #047857; }
  .rpt-summary-card.rpt-cash.rpt-negative .rpt-summary-label { color: #b91c1c; }
  .rpt-summary-card.rpt-bank .rpt-summary-label { color: #1d4ed8; }
  .rpt-summary-value { font-size: 22pt; font-weight: 800; margin: 0; letter-spacing: -0.5px; }
  .rpt-summary-card.rpt-cash .rpt-summary-value { color: #047857; }
  .rpt-summary-card.rpt-cash.rpt-negative .rpt-summary-value { color: #b91c1c; }
  .rpt-summary-card.rpt-bank .rpt-summary-value { color: #1d4ed8; }
  .rpt-summary-detail { font-size: 8.5pt; font-weight: 700; color: #334155; margin-top: 8px; display: flex; gap: 14px; flex-wrap: wrap; }
  .rpt-summary-detail b { color: #111114; }

  .rpt-section-block { margin-bottom: 22px; }
  .rpt-section-head { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #111114; padding-bottom: 6px; margin-bottom: 10px; }
  .rpt-section-head h3 { font-size: 11pt; font-weight: 800; text-transform: uppercase; color: #111114; margin: 0; letter-spacing: 0.02em; }
  .rpt-count { font-size: 9pt; font-weight: 800; color: #ffffff; background: #111114; padding: 3px 10px; border-radius: 12px; }
  .rpt-count.rpt-cash-tag { background: #047857; }
  .rpt-count.rpt-bank-tag { background: #1d4ed8; }

  .rpt-egresos-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 0 18px; }
  .rpt-egreso-row {
    display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;
    padding: 7px 0; border-bottom: 1px solid #cbd5e1;
    break-inside: avoid;
  }
  .rpt-egreso-row .rpt-info { min-width: 0; }
  .rpt-pagado-a { font-size: 9.5pt; font-weight: 800; color: #111114; text-transform: uppercase; margin: 0; line-height: 1.25; }
  .rpt-conceptos { margin: 2px 0 0 0; }
  .rpt-concepto-item { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; padding: 0.5px 0; }
  .rpt-concepto-nombre { font-size: 8.3pt; color: #475569; font-style: italic; line-height: 1.3; }
  .rpt-concepto-valor { font-size: 8.3pt; color: #334155; font-weight: 800; white-space: nowrap; }
  .rpt-fecha { font-size: 8pt; color: #64748b; font-weight: 700; margin-top: 2px; }
  .rpt-monto { font-size: 10pt; font-weight: 800; color: #b91c1c; white-space: nowrap; flex-shrink: 0; }
  .rpt-monto-ingreso { font-size: 10pt; font-weight: 800; color: #047857; white-space: nowrap; flex-shrink: 0; }

  .rpt-empty-msg { padding: 14px 0; text-align: center; font-size: 9pt; color: #64748b; font-style: italic; grid-column: 1 / -1; }

  .rpt-subtotal-bar { display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; margin-top: 4px; border-radius: 6px; font-weight: 800; }
  .rpt-subtotal-bar.rpt-cash-bar { background: #d1fae5; }
  .rpt-subtotal-bar.rpt-bank-bar { background: #dbeafe; }
  .rpt-lbl { font-size: 8.5pt; text-transform: uppercase; color: #111114; letter-spacing: 0.04em; }
  .rpt-val { font-size: 11pt; }
  .rpt-subtotal-bar.rpt-cash-bar .rpt-val { color: #047857; }
  .rpt-subtotal-bar.rpt-bank-bar .rpt-val { color: #1d4ed8; }

  .doc-footer { margin-top: 26px; padding-top: 10px; border-top: 2px solid #111114; display: flex; justify-content: space-between; font-size: 8pt; color: #475569; font-weight: 700; text-transform: uppercase; }
</style>
</head>
<body>
<div class="rpt-container">${content.innerHTML}</div>
<script>
  window.onload = function() {
    window.focus();
    window.print();
  };
  window.onafterprint = function() {
    window.close();
  };
</script>
</body>
</html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const ventana = window.open(url, "_blank");
    if (!ventana) console.warn("El navegador bloqueó la ventana de impresión (popup).");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  const [guardandoPDF, setGuardandoPDF] = useState(false);
  const [ultimoPDF, setUltimoPDF] = useState<File | null>(null);
  const [compartiendo, setCompartiendo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const acento = config.colorAcento;

  const mostrarAviso = (texto: string) => {
    setAviso(texto);
    setTimeout(() => setAviso(null), 2200);
  };

  const handleGuardarPDF = async () => {
    const content = printRef.current;
    if (!content) return;
    setGuardandoPDF(true);
    const nombreArchivo = `Cierre-Caja-${periodo}`;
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

  const resumenTexto = `Cierre de Caja ${periodoLabel}\nSaldo efectivo: $${Number(resumen?.efectivo ?? 0).toLocaleString()}`;

  const handleCompartir = async () => {
    setCompartiendo(true);
    try {
      const resultado = await compartirDocumento({ titulo: `Cierre de Caja ${periodoLabel}`, resumen: resumenTexto }, ultimoPDF);
      mostrarAviso(resultado === "compartido" ? "Compartido ✓" : "Abriendo WhatsApp…");
    } finally {
      setCompartiendo(false);
    }
  };

  const handleCorreo = () => {
    enviarPorCorreo({ titulo: `Cierre de Caja ${periodoLabel}`, resumen: resumenTexto });
    mostrarAviso("Abriendo tu correo…");
  };

  return (
    <div className="w-full font-sans">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">

        {/* ── HEADER ── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold tracking-[0.25em] text-slate-500 uppercase mb-0.5">Finanzas</p>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Cierre de Caja
            </h1>
          </div>

          {/* Selector + acciones */}
          <div className="flex items-center gap-2 flex-wrap relative">
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" size={15} />
              <input
                type="month"
                className="pl-9 pr-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-slate-900/15 transition-all shadow-sm"
                onChange={(e) => { setPeriodo(e.target.value); setResumen(null); }}
              />
            </div>
            <button
              onClick={cargarBalance}
              disabled={loading || !periodo}
              className="bg-[#111114] text-white px-5 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest hover:bg-slate-800 active:scale-95 disabled:opacity-30 transition-all shadow-sm flex items-center gap-2 whitespace-nowrap"
            >
              {loading ? <Loader2 className="animate-spin" size={14} /> : "Consultar"}
            </button>
            {resumen && (
              <>
                <button
                  onClick={handlePrint}
                  className="text-white px-5 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest active:scale-95 transition-all shadow-sm flex items-center gap-2 whitespace-nowrap hover:opacity-90"
                  style={{ backgroundColor: acento }}
                >
                  <Printer size={14} />
                  <span className="hidden sm:inline">Imprimir Reporte</span>
                  <span className="sm:hidden">Imprimir</span>
                </button>
                <button
                  onClick={handleGuardarPDF}
                  disabled={guardandoPDF}
                  className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest active:scale-95 transition-all shadow-sm flex items-center gap-2 whitespace-nowrap disabled:opacity-50"
                >
                  {guardandoPDF ? <Loader2 className="animate-spin" size={14} /> : <FileDown size={14} />}
                  <span className="hidden sm:inline">Guardar PDF</span>
                </button>
                <button
                  onClick={handleCompartir}
                  disabled={compartiendo}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-4 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest active:scale-95 transition-all shadow-sm flex items-center gap-2 whitespace-nowrap disabled:opacity-50"
                >
                  <Share2 size={14} />
                  <span className="hidden sm:inline">Compartir</span>
                </button>
                <button
                  onClick={handleCorreo}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-4 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest active:scale-95 transition-all shadow-sm flex items-center gap-2 whitespace-nowrap"
                >
                  <Mail size={14} />
                  <span className="hidden sm:inline">Correo</span>
                </button>
              </>
            )}
            {aviso && (
              <div className="absolute -bottom-2 right-0 translate-y-full flex items-center gap-1.5 bg-slate-900 border border-white/10 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg shadow-xl z-20">
                <Check size={12} style={{ color: acento }} />
                {aviso}
              </div>
            )}
          </div>
        </div>

        {/* ── RESULTADOS ── */}
        {resumen ? (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-3 duration-500">

            {/* Contenido que se imprime */}
            <div ref={printRef}>

              {/* Encabezado solo visible al imprimir */}
              <div className="hidden rpt-block doc-header">
                <div className="doc-header-left">
                  <img src={config.logoUrl} alt="Logo" />
                  <div>
                    <p className="doc-title">{config.nombreConjunto}</p>
                    <p className="doc-subtitle">NIT. {config.nit} · {config.ciudad}</p>
                  </div>
                </div>
                <div className="doc-badge">
                  <span className="tag">Cierre de Caja</span>
                  <p className="period">{periodoLabel}</p>
                </div>
              </div>

              {/* ── TARJETAS RESUMEN ── */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rpt-summary-grid">

                {/* EFECTIVO EN CAJA */}
                <div className={`md:col-span-2 rounded-lg p-6 sm:p-8 flex flex-col justify-between border-2 shadow-sm relative overflow-hidden rpt-summary-card rpt-cash ${neg(resumen.efectivo) ? 'rpt-negative' : ''}
                  ${neg(resumen.efectivo)
                    ? 'bg-rose-50 border-rose-300'
                    : 'bg-emerald-50 border-emerald-300'}`}>
                  <div className={`absolute -bottom-10 -right-10 w-48 h-48 rounded-full opacity-10 no-print
                    ${neg(resumen.efectivo) ? 'bg-rose-400' : 'bg-emerald-400'}`} />

                  <div className="relative z-10">
                    <div className="flex items-center gap-2 mb-4">
                      <div className={`p-2 rounded-lg no-print ${neg(resumen.efectivo) ? 'bg-rose-100' : 'bg-emerald-100'}`}>
                        <Banknote size={18} className={neg(resumen.efectivo) ? 'text-rose-600' : 'text-emerald-700'} />
                      </div>
                      <div>
                        <p className={`text-[11px] font-black tracking-[0.2em] uppercase rpt-summary-label
                          ${neg(resumen.efectivo) ? 'text-rose-600' : 'text-emerald-700'}`}>
                          Efectivo en Caja
                        </p>
                        <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
                          Dinero físico acumulado
                        </p>
                      </div>
                    </div>

                    <p className={`text-4xl sm:text-5xl font-black tabular-nums tracking-tight leading-none mb-3 rpt-summary-value
                      ${neg(resumen.efectivo) ? 'text-rose-700' : 'text-emerald-800'}`}>
                      {neg(resumen.efectivo) ? "−" : ""}{fmt(resumen.efectivo)}
                    </p>

                    <div className="flex flex-wrap gap-x-4 gap-y-1.5 rpt-summary-detail">
                      <span className="text-[11px] text-slate-600 font-semibold">
                        ↑ Ingresó&nbsp;<span className="text-slate-800 font-black">{fmt(resumen.efectivoBruto)}</span>
                      </span>
                      <span className="text-[11px] text-slate-600 font-semibold">
                        ↓ Gastos efectivo&nbsp;<span className="text-rose-600 font-black">{fmt(resumen.gastosEfectivo)}</span>
                      </span>
                      {resumen.gastosTransferencia > 0 && (
                        <span className="text-[11px] text-slate-600 font-semibold">
                          🏦 Gastos transferencia&nbsp;<span className="text-blue-700 font-black">{fmt(resumen.gastosTransferencia)}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* INGRESOS POR BANCO */}
                <div className="rounded-lg p-6 flex flex-col justify-between border-2 border-blue-300 bg-blue-50 shadow-sm relative overflow-hidden rpt-summary-card rpt-bank">
                  <div className="absolute -bottom-10 -right-10 w-40 h-40 rounded-full opacity-10 bg-blue-400 no-print" />
                  <div className="relative z-10">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="p-2 rounded-lg bg-blue-100 no-print">
                        <Landmark size={18} className="text-blue-700" />
                      </div>
                      <div>
                        <p className="text-[11px] font-black tracking-[0.2em] uppercase text-blue-700 rpt-summary-label">
                          Ingresos por Banco
                        </p>
                        <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
                          Vía transferencia
                        </p>
                      </div>
                    </div>
                    <p className="text-3xl font-black tabular-nums tracking-tight leading-none text-blue-800 rpt-summary-value">
                      {fmt(resumen.banco)}
                    </p>
                    <div className="mt-3 rpt-summary-detail">
                      <span className="text-[11px] text-slate-600 font-semibold">
                        ↓ Gastos transferencia&nbsp;<span className="text-rose-600 font-black">{fmt(resumen.gastosTransferencia)}</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* ── INGRESOS EN EFECTIVO ── */}
              <div className="bg-white rounded-lg border-2 border-slate-200 shadow-sm overflow-hidden mt-4 rpt-section-block">
                <div className="px-5 sm:px-6 py-4 border-b-2 border-slate-200 flex items-center justify-between rpt-section-head">
                  <div className="flex items-center gap-2">
                    <Banknote size={15} className="text-emerald-600 no-print" />
                    <h3 className="text-xs font-black uppercase tracking-widest text-slate-700">
                      Ingresos en Efectivo
                    </h3>
                  </div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-100 px-3 py-1 rounded-lg border border-emerald-300 rpt-count rpt-cash-tag">
                    {resumen.listaIngresosEfectivo.length} {resumen.listaIngresosEfectivo.length === 1 ? 'registro' : 'registros'} · +{fmt(resumen.efectivoBruto)}
                  </span>
                </div>

                {/* Grid de dos columnas: ingresos en efectivo */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 px-5 sm:px-6 py-2 rpt-egresos-cols">
                  {resumen.listaIngresosEfectivo.length === 0 ? (
                    <p className="col-span-1 sm:col-span-2 py-10 text-center text-slate-500 text-sm italic rpt-empty-msg">
                      Sin ingresos en efectivo en este periodo
                    </p>
                  ) : (
                    resumen.listaIngresosEfectivo.map((p: any, i: number) => (
                      <div key={i} className="flex items-start justify-between gap-3 py-3 border-b border-slate-200 rpt-egreso-row">
                        <div className="min-w-0 rpt-info">
                          <p className="text-[13px] font-black text-slate-900 uppercase leading-snug rpt-pagado-a">
                            {p.residentes?.nombre || "Residente"}
                            {(p.residentes?.torre || p.residentes?.apartamento) && (
                              <span className="text-slate-400 font-semibold normal-case text-[11px]">
                                {" "}({formatearUnidad(p.residentes?.torre || "", p.residentes?.apartamento || "", config.formatoUnidad)})
                              </span>
                            )}
                          </p>
                          <div className="mt-1 space-y-0.5 rpt-conceptos">
                            {parseConceptos(p.concepto_texto, Number(p.monto_total)).map((c, ci) => (
                              <div key={ci} className="flex items-baseline justify-between gap-2 rpt-concepto-item">
                                <span className="text-[11.5px] text-slate-600 italic leading-snug rpt-concepto-nombre">– {c.nombre}</span>
                                {c.valor && (
                                  <span className="text-[11px] font-bold text-slate-700 tabular-nums flex-shrink-0 rpt-concepto-valor">${c.valor}</span>
                                )}
                              </div>
                            ))}
                          </div>
                          <p className="text-[11px] font-bold text-slate-500 uppercase mt-1 tracking-wide rpt-fecha">
                            RC-{p.numero_recibo} · {p.fecha_pago}
                          </p>
                        </div>
                        <p className="text-sm font-black text-emerald-700 tabular-nums flex-shrink-0 rpt-monto-ingreso">
                          +{fmt(Number(p.monto_total))}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                {/* Subtotal ingresos efectivo */}
                <div className="flex justify-between items-center px-5 sm:px-6 py-3 bg-emerald-100 border-t-2 border-emerald-300 mx-5 sm:mx-6 mb-5 sm:mb-6 rounded-lg rpt-subtotal-bar rpt-cash-bar">
                  <span className="text-[11px] font-black text-emerald-800 uppercase tracking-widest rpt-lbl">
                    Total Ingresos en Efectivo
                  </span>
                  <span className="font-black text-emerald-800 tabular-nums text-base rpt-val">
                    +{fmt(resumen.efectivoBruto)}
                  </span>
                </div>
              </div>

              {/* ── EGRESOS EN EFECTIVO ── */}
              <div className="bg-white rounded-lg border-2 border-slate-200 shadow-sm overflow-hidden mt-4 rpt-section-block">
                <div className="px-5 sm:px-6 py-4 border-b-2 border-slate-200 flex items-center justify-between rpt-section-head">
                  <div className="flex items-center gap-2">
                    <ArrowDownLeft size={15} className="text-rose-500 no-print" />
                    <h3 className="text-xs font-black uppercase tracking-widest text-slate-700">
                      Egresos en Efectivo
                    </h3>
                  </div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-rose-700 bg-rose-100 px-3 py-1 rounded-lg border border-rose-300 rpt-count rpt-cash-tag">
                    {resumen.listaEgresosEfectivo.length} {resumen.listaEgresosEfectivo.length === 1 ? 'registro' : 'registros'} · -{fmt(resumen.gastosEfectivo)}
                  </span>
                </div>

                {/* Grid de dos columnas: efectivo */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 px-5 sm:px-6 py-2 rpt-egresos-cols">
                  {resumen.listaEgresosEfectivo.length === 0 ? (
                    <p className="col-span-1 sm:col-span-2 py-10 text-center text-slate-500 text-sm italic rpt-empty-msg">
                      Sin gastos en efectivo en este periodo
                    </p>
                  ) : (
                    resumen.listaEgresosEfectivo.map((e: any, i: number) => (
                      <div key={i} className="flex items-start justify-between gap-3 py-3 border-b border-slate-200 rpt-egreso-row">
                        <div className="min-w-0 rpt-info">
                          <p className="text-[13px] font-black text-slate-900 uppercase leading-snug rpt-pagado-a">{e.pagado_a}</p>
                          <div className="mt-1 space-y-0.5 rpt-conceptos">
                            {parseConceptos(e.concepto, Number(e.monto)).map((c, ci) => (
                              <div key={ci} className="flex items-baseline justify-between gap-2 rpt-concepto-item">
                                <span className="text-[11.5px] text-slate-600 italic leading-snug rpt-concepto-nombre">– {c.nombre}</span>
                                {c.valor && (
                                  <span className="text-[11px] font-bold text-slate-700 tabular-nums flex-shrink-0 rpt-concepto-valor">${c.valor}</span>
                                )}
                              </div>
                            ))}
                          </div>
                          <p className="text-[11px] font-bold text-slate-500 uppercase mt-1 tracking-wide rpt-fecha">{e.fecha}</p>
                        </div>
                        <p className="text-sm font-black text-rose-700 tabular-nums flex-shrink-0 rpt-monto">
                          -{fmt(Number(e.monto))}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                {/* Subtotal efectivo */}
                <div className="flex justify-between items-center px-5 sm:px-6 py-3 bg-emerald-100 border-t-2 border-emerald-300 mx-5 sm:mx-6 mb-5 sm:mb-6 rounded-lg rpt-subtotal-bar rpt-cash-bar">
                  <span className="text-[11px] font-black text-emerald-800 uppercase tracking-widest rpt-lbl">
                    Total Egresos en Efectivo
                  </span>
                  <span className="font-black text-emerald-800 tabular-nums text-base rpt-val">
                    -{fmt(resumen.gastosEfectivo)}
                  </span>
                </div>
              </div>

              {/* ── EGRESOS POR TRANSFERENCIA ── */}
              <div className="bg-white rounded-lg border-2 border-slate-200 shadow-sm overflow-hidden mt-4 rpt-section-block">
                <div className="px-5 sm:px-6 py-4 border-b-2 border-slate-200 flex items-center justify-between rpt-section-head">
                  <div className="flex items-center gap-2">
                    <Landmark size={15} className="text-blue-600 no-print" />
                    <h3 className="text-xs font-black uppercase tracking-widest text-slate-700">
                      Egresos por Transferencia
                    </h3>
                  </div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-blue-700 bg-blue-100 px-3 py-1 rounded-lg border border-blue-300 rpt-count rpt-bank-tag">
                    {resumen.listaEgresosTransferencia.length} {resumen.listaEgresosTransferencia.length === 1 ? 'registro' : 'registros'} · -{fmt(resumen.gastosTransferencia)}
                  </span>
                </div>

                {/* Grid de dos columnas: transferencia */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 px-5 sm:px-6 py-2 rpt-egresos-cols">
                  {resumen.listaEgresosTransferencia.length === 0 ? (
                    <p className="col-span-1 sm:col-span-2 py-10 text-center text-slate-500 text-sm italic rpt-empty-msg">
                      Sin gastos por transferencia en este periodo
                    </p>
                  ) : (
                    resumen.listaEgresosTransferencia.map((e: any, i: number) => (
                      <div key={i} className="flex items-start justify-between gap-3 py-3 border-b border-slate-200 rpt-egreso-row">
                        <div className="min-w-0 rpt-info">
                          <p className="text-[13px] font-black text-slate-900 uppercase leading-snug rpt-pagado-a">{e.pagado_a}</p>
                          <div className="mt-1 space-y-0.5 rpt-conceptos">
                            {parseConceptos(e.concepto, Number(e.monto)).map((c, ci) => (
                              <div key={ci} className="flex items-baseline justify-between gap-2 rpt-concepto-item">
                                <span className="text-[11.5px] text-slate-600 italic leading-snug rpt-concepto-nombre">– {c.nombre}</span>
                                {c.valor && (
                                  <span className="text-[11px] font-bold text-slate-700 tabular-nums flex-shrink-0 rpt-concepto-valor">${c.valor}</span>
                                )}
                              </div>
                            ))}
                          </div>
                          <p className="text-[11px] font-bold text-slate-500 uppercase mt-1 tracking-wide rpt-fecha">{e.fecha}</p>
                        </div>
                        <p className="text-sm font-black text-rose-700 tabular-nums flex-shrink-0 rpt-monto">
                          -{fmt(Number(e.monto))}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                {/* Subtotal transferencia */}
                <div className="flex justify-between items-center px-5 sm:px-6 py-3 bg-blue-100 border-t-2 border-blue-300 mx-5 sm:mx-6 mb-5 sm:mb-6 rounded-lg rpt-subtotal-bar rpt-bank-bar">
                  <span className="text-[11px] font-black text-blue-800 uppercase tracking-widest rpt-lbl">
                    Total Egresos por Transferencia
                  </span>
                  <span className="font-black text-blue-800 tabular-nums text-base rpt-val">
                    -{fmt(resumen.gastosTransferencia)}
                  </span>
                </div>
              </div>

              {/* Pie solo visible al imprimir */}
              <div className="hidden rpt-flex doc-footer">
                <span>Reporte generado el {new Date().toLocaleDateString("es-CO")}</span>
                <span>Ingresos efectivo: {fmt(resumen.efectivoBruto)} · Total egresos del periodo: {fmt(resumen.gastos)}</span>
              </div>

            </div>

          </div>
        ) : (
          /* Estado vacío */
          <div className="py-28 sm:py-36 text-center bg-white border-2 border-dashed border-slate-300 rounded-lg">
            <Wallet className="mx-auto text-slate-300 mb-4" size={36} />
            <p className="text-slate-500 text-[11px] font-black uppercase tracking-[0.3em]">
              Seleccione un periodo para consultar
            </p>
          </div>
        )}

      </div>
    </div>
  );
}