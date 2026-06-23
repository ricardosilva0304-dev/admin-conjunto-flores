"use client";
import React, { useMemo, useRef } from "react";
import { X, FileText, Printer } from "lucide-react";
import { hoyCol, fechaColStr } from "@/lib/utils";
import { numeroALetras, calcularValorDeudaHoy, formatPeriodo } from "@/lib/utils";

interface Props { residente: any; deudas: any[]; onClose: () => void; }

const UMBRAL_DOS_COLUMNAS = 10;

export default function CuentaCobro({ residente, deudas, onClose }: Props) {
  const printRef = useRef<HTMLDivElement>(null);

  // Solo deudas con valor POSITIVO (excluye saldos a favor)
  const deudasOrdenadas = useMemo(() => {
    return [...deudas]
      .filter(d => calcularValorDeudaHoy(d) > 0) // ← FILTRO: solo deudas reales
      .sort((a, b) => {
        const fechaA = a.causaciones_globales?.mes_causado || a.fecha_vencimiento || "0000-00";
        const fechaB = b.causaciones_globales?.mes_causado || b.fecha_vencimiento || "0000-00";
        return fechaA.localeCompare(fechaB);
      });
  }, [deudas]);

  // Total solo de deudas positivas
  const total = deudasOrdenadas.reduce((acc: number, d: any) => acc + calcularValorDeudaHoy(d), 0);
  const dosColumnas = deudasOrdenadas.length > UMBRAL_DOS_COLUMNAS;

  const torreNum = residente.torre?.slice(-1) || "";
  const fechaEmision = fechaColStr().split("-").reverse().join("/");
  const numeroCuenta = `${hoyCol().getFullYear()}${String(hoyCol().getMonth() + 1).padStart(2, '0')}-${residente.apartamento}`;

  function handlePrint() {
    const content = printRef.current;
    if (!content) return;

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.bottom = "0";
    iframe.style.right = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    doc.write(`<!DOCTYPE html>
<html>
<head>
<title>Cuenta de Cobro - T${torreNum} ${residente.apartamento}</title>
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
  .hidden.rpt-block { display: block !important; }
  .hidden.rpt-flex { display: flex !important; }
  .no-print { display: none !important; }

  .doc-header {
    display: flex; justify-content: space-between; align-items: center;
    border-bottom: 3px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px;
  }
  .doc-header-left { display: flex; align-items: center; gap: 14px; }
  .doc-header-left img { width: 58px; height: auto; object-fit: contain; }
  .doc-title { font-size: 13.5pt; font-weight: 800; color: #0f172a; text-transform: uppercase; margin: 0; letter-spacing: -0.2px; }
  .doc-subtitle { font-size: 9pt; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.06em; margin: 2px 0 0 0; }
  .doc-badge { text-align: right; }
  .doc-badge .tag { display: inline-block; background: #0f172a; color: #ffffff; font-size: 10pt; font-weight: 800; text-transform: uppercase; padding: 5px 12px; border-radius: 4px; }
  .doc-badge .num { font-size: 11pt; font-weight: 800; color: #0f172a; margin-top: 6px; }
  .doc-badge .emision { font-size: 8.5pt; font-weight: 800; color: #334155; text-transform: uppercase; margin-top: 2px; }

  .rpt-unit-row { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 18px; gap: 12px; padding: 12px 0; border-top: 1.5px solid #cbd5e1; border-bottom: 1.5px solid #cbd5e1; }
  .rpt-unit-label { font-size: 8.5pt; font-weight: 800; color: #475569; text-transform: uppercase; margin: 0 0 2px; }
  .rpt-unit-name { font-size: 13pt; font-weight: 800; color: #0f172a; text-transform: uppercase; margin: 0; line-height: 1.2; }
  .rpt-unit-tag { font-size: 9.5pt; font-weight: 800; color: #475569; text-transform: uppercase; margin: 2px 0 0; }
  .rpt-total-box { text-align: right; }
  .rpt-total-label { font-size: 8.5pt; font-weight: 800; text-transform: uppercase; margin: 0 0 4px; color: #475569; }
  .rpt-total-value { font-size: 22pt; font-weight: 800; margin: 0; color: #b91c1c; }

  .rpt-debt-cols { display: grid; grid-template-columns: 1fr; gap: 0 20px; margin-bottom: 14px; }
  .rpt-debt-cols.rpt-two-col { grid-template-columns: 1fr 1fr; }
  .rpt-debt-row {
    display: flex; justify-content: space-between; align-items: flex-start; gap: 10px;
    padding: 7px 0; border-bottom: 1px solid #cbd5e1;
    break-inside: avoid;
  }
  .rpt-debt-concepto { font-size: 9.5pt; font-weight: 800; color: #0f172a; text-transform: uppercase; margin: 0; line-height: 1.25; }
  .rpt-debt-periodo { font-size: 8.5pt; color: #64748b; font-weight: 700; margin-top: 2px; }
  .rpt-debt-valor { font-size: 10pt; font-weight: 800; color: #b91c1c; white-space: nowrap; flex-shrink: 0; }

  .rpt-subtotal-bar { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; border-radius: 8px; background: #fee2e2; margin-top: 4px; margin-bottom: 16px; }
  .rpt-subtotal-label { font-size: 10pt; font-weight: 800; text-transform: uppercase; color: #7f1d1d; letter-spacing: 0.04em; }
  .rpt-subtotal-value { font-size: 14pt; font-weight: 800; color: #b91c1c; }

  .rpt-letras-box { background: #f1f5f9; border-left: 4px solid #0f172a; padding: 12px 14px; font-size: 9.5pt; font-style: italic; text-transform: uppercase; font-weight: 700; color: #1e293b; margin-bottom: 18px; border-radius: 0 8px 8px 0; }
  .rpt-letras-box b { font-style: normal; color: #0f172a; }

  .doc-footer { margin-top: auto; padding-top: 14px; display: flex; flex-direction: column; gap: 14px; }
  .rpt-pay-box { background: #0f172a; color: #ffffff; padding: 14px 16px; border-radius: 10px; font-size: 9pt; line-height: 1.6; }
  .rpt-pay-box .rpt-pay-title { color: #34d399; font-weight: 800; text-transform: uppercase; display: block; margin-bottom: 6px; font-size: 9.5pt; border-bottom: 1px solid #334155; padding-bottom: 6px; }
  .rpt-sign-row { display: flex; justify-content: flex-end; }
  .rpt-sign-box { text-align: center; }
  .rpt-sign-line { width: 200px; border-top: 1.5px solid #0f172a; margin-bottom: 4px; }
  .rpt-sign-label { font-size: 9.5pt; font-weight: 800; text-transform: uppercase; color: #0f172a; margin: 0; }
  .rpt-copy-note { text-align: center; font-size: 7.5pt; color: #94a3b8; margin-top: 16px; letter-spacing: 0.2em; font-weight: 700; text-transform: uppercase; }
</style>
</head>
<body>
<div class="rpt-container">${content.innerHTML}</div>
<script>
  window.onload = function() {
    window.focus();
    window.print();
    setTimeout(function() {
      window.frameElement && window.frameElement.remove();
    }, 300);
  };
</script>
</body>
</html>`);
    doc.close();
  }

  return (
    <div className="fixed inset-0 z-[300] flex flex-col items-center overflow-y-auto p-2 sm:p-6 md:p-8" style={{ WebkitOverflowScrolling: "touch" }}>
      {/* Capa de fondo fija e independiente del scroll: evita el bug de iOS Safari
          donde backdrop-filter + overflow-y-auto recorta visualmente el contenido
          que excede la altura inicial del viewport. */}
      <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md -z-10" />

      {/* ── TOOLBAR ──────────────────────────────────────────── */}
      <div className="no-print sticky top-0 w-full max-w-5xl bg-white p-3 sm:p-4 mb-3 sm:mb-6 flex justify-between items-center rounded-2xl shadow-2xl border border-slate-100 z-10">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 bg-amber-500 rounded-xl flex items-center justify-center text-white flex-shrink-0">
            <FileText size={17} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase text-slate-500 leading-none">Cuenta de Cobro</p>
            <h2 className="text-xs sm:text-sm font-black uppercase text-slate-900 truncate">
              T{torreNum} - {residente.apartamento}
            </h2>
          </div>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <button
            onClick={handlePrint}
            className="bg-slate-900 hover:bg-emerald-600 text-white rounded-xl font-black uppercase tracking-widest transition-all shadow-lg flex items-center gap-1.5 px-3 py-2.5 text-[10px] sm:px-6 sm:py-3 sm:text-xs"
          >
            <Printer size={13} />
            <span className="hidden sm:inline">IMPRIMIR</span>
            <span className="sm:hidden">Imprimir</span>
          </button>
          <button onClick={onClose} className="p-2.5 bg-slate-100 text-slate-500 hover:text-rose-600 rounded-xl transition-all">
            <X size={20} />
          </button>
        </div>
      </div>

      {/* ── DOCUMENTO PREVIEW ─────────────────────────────────── */}
      <div
        ref={printRef}
        className="w-full max-w-5xl bg-white shadow-2xl text-slate-800 flex flex-col border border-slate-200 mb-10 rounded-2xl sm:rounded-3xl p-3.5 sm:p-8 md:p-14 min-h-[60vh] relative"
        style={{ transform: "translateZ(0)" }}
      >
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center border-b-2 border-slate-900 pb-4 sm:pb-6 mb-4 sm:mb-6 gap-3 doc-header">
          <div className="flex items-center gap-3 sm:gap-5 doc-header-left">
            <img src="/logo.png" alt="Logo" className="w-11 h-auto sm:w-20 object-contain flex-shrink-0" />
            <div>
              <h1 className="text-[13px] sm:text-lg font-black text-slate-900 uppercase leading-tight doc-title">
                Agrupación Res. El Parque de las Flores
              </h1>
              <p className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5 doc-subtitle">
                NIT. 832.011.421-3 · Soacha, Cundinamarca
              </p>
            </div>
          </div>
          <div className="flex sm:flex-col sm:text-right items-center sm:items-end gap-2 sm:gap-1 doc-badge">
            <div className="bg-slate-900 text-white px-2.5 py-1 rounded text-[10px] sm:text-xs font-black uppercase tag">
              Cuenta de Cobro
            </div>
            <p className="text-sm sm:text-base font-black text-slate-900 num">Nº {numeroCuenta}</p>
            <p className="text-[9px] sm:text-[10px] font-bold text-slate-600 uppercase emision">
              Emisión: {fechaEmision}
            </p>
          </div>
        </div>

        {/* RESUMEN DEUDOR */}
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end py-3 sm:py-4 border-y-2 border-slate-200 mb-5 sm:mb-6 gap-3 rpt-unit-row">
          <div>
            <p className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase mb-0.5 rpt-unit-label">Responsable</p>
            <h2 className="text-base sm:text-lg font-black text-slate-900 uppercase leading-tight rpt-unit-name">{residente.nombre || "PROPIETARIO"}</h2>
            <p className="text-[10px] sm:text-xs font-bold text-slate-600 mt-0.5 rpt-unit-tag">
              Unidad T{torreNum} - Apto {residente.apartamento}
            </p>
          </div>
          <div className="text-left sm:text-right rpt-total-box">
            <p className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase mb-0.5 rpt-total-label">Total a Pagar</p>
            <h2 className="text-2xl sm:text-3xl font-black text-rose-700 tabular-nums rpt-total-value">
              ${total.toLocaleString()}
            </h2>
          </div>
        </div>

        {/* DETALLE DE OBLIGACIONES */}
        <div className={`grid grid-cols-1 ${dosColumnas ? 'sm:grid-cols-2' : ''} gap-x-6 rpt-debt-cols ${dosColumnas ? 'rpt-two-col' : ''}`}>
          {deudasOrdenadas.map((d: any) => (
            <div key={d.id} className="flex justify-between items-start gap-3 py-2.5 sm:py-3 border-b border-slate-200 rpt-debt-row">
              <div className="min-w-0">
                <p className="text-[13px] sm:text-sm font-black text-slate-900 uppercase leading-snug rpt-debt-concepto">
                  {d.causaciones_globales?.concepto_nombre || d.concepto_nombre}
                </p>
                <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 mt-0.5 rpt-debt-periodo">{formatPeriodo(d)}</p>
              </div>
              <p className="text-sm sm:text-[15px] font-black text-rose-700 tabular-nums flex-shrink-0 rpt-debt-valor">
                ${calcularValorDeudaHoy(d).toLocaleString()}
              </p>
            </div>
          ))}
        </div>

        {/* TOTAL */}
        <div className="flex justify-between items-center mt-3 mb-5 sm:mb-6 px-4 py-3 rounded-xl bg-rose-100 rpt-subtotal-bar">
          <p className="text-[11px] sm:text-xs font-black text-rose-800 uppercase rpt-subtotal-label">Total a Pagar</p>
          <p className="text-lg sm:text-xl font-black text-rose-700 tabular-nums rpt-subtotal-value">${total.toLocaleString()}</p>
        </div>

        {/* EN LETRAS */}
        <div className="p-3 sm:p-4 bg-slate-100 border-l-4 border-slate-900 text-[10px] sm:text-[11px] uppercase font-bold italic mb-5 sm:mb-6 rounded-r-lg rpt-letras-box">
          <b className="text-slate-900 not-italic">Son:</b> {numeroALetras(total)}
        </div>

        {/* FOOTER */}
        <div className="mt-auto flex flex-col gap-4 sm:gap-5 pt-2 doc-footer">
          <div className="bg-slate-900 text-white p-3 sm:p-4 rounded-xl text-[9px] sm:text-[10px] space-y-1 rpt-pay-box">
            <p className="font-black text-emerald-400 uppercase border-b border-slate-700 pb-1.5 mb-1.5 rpt-pay-title">
              Instrucciones de Pago — Caja Social
            </p>
            <p>Cuenta Ahorros: <b>24511819298</b></p>
            <p>Convenio: <b>15939402</b> · Referencia: <b>{torreNum}{residente.apartamento}</b></p>
          </div>
          <div className="flex justify-center sm:justify-end rpt-sign-row">
            <div className="text-center rpt-sign-box">
              <div className="w-44 sm:w-52 border-t-2 border-slate-900 mb-1 rpt-sign-line"></div>
              <p className="text-[10px] sm:text-[11px] font-black uppercase rpt-sign-label">Administración / Tesorería</p>
            </div>
          </div>
          <p className="hidden rpt-block text-center text-[8px] text-slate-400 tracking-[0.3em] font-bold uppercase rpt-copy-note">
            Original: Administración · Copia: Residente
          </p>
        </div>
      </div>
    </div>
  );
}