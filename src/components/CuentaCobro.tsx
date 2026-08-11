"use client";
import React, { useMemo, useRef } from "react";
import { X, Printer } from "lucide-react";
import { hoyCol, hexToRgba } from "@/lib/utils";
import { numeroALetras, calcularValorDeudaHoy, formatPeriodo, formatearUnidad } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";

export default function CuentaCobro({ residente, deudas, onClose }: any) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const printRef = useRef<HTMLDivElement>(null);

  const deudasOrdenadas = useMemo(() => {
    return [...deudas]
      .filter(d => calcularValorDeudaHoy(d) > 0)
      .sort((a, b) => {
        const fechaA = a.causaciones_globales?.mes_causado || a.fecha_vencimiento || "0000-00";
        const fechaB = b.causaciones_globales?.mes_causado || b.fecha_vencimiento || "0000-00";
        return fechaA.localeCompare(fechaB);
      });
  }, [deudas]);

  const total = deudasOrdenadas.reduce((acc: number, d: any) => acc + calcularValorDeudaHoy(d), 0);
  const numeroDoc = `${hoyCol().getFullYear()}${String(hoyCol().getMonth() + 1).padStart(2, '0')}-${residente.apartamento}`;

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed"; iframe.style.bottom = "0";
    iframe.style.width = "0"; iframe.style.height = "0"; iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    doc.write(`
      <html>
        <head>
          <title>CuentaCobro-${residente.apartamento}</title>
          <style>
            @page { size: letter; margin: 16mm; }
            * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; box-sizing: border-box; }
            body { font-family: Arial, Helvetica, sans-serif; margin: 0; color: #1e293b; line-height: 1.4; }
            table.main-container { width: 100%; border-collapse: collapse; }
            thead { display: table-header-group; }
            tfoot { display: table-footer-group; }
            .header-box { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1.5px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; }
            .logo { width: 46px; height: auto; margin-right: 12px; }
            .co-name { font-size: 13px; margin: 0; text-transform: uppercase; font-weight: 700; }
            .co-meta { font-size: 8px; margin: 2px 0; color: #94a3b8; text-transform: uppercase; }
            .doc-badge { border: 1px solid #94a3b8; padding: 5px 12px; text-align: right; }
            .doc-badge .lbl { font-size: 7px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #94a3b8; margin: 0 0 2px 0; }
            .doc-badge .num { font-size: 13px; font-weight: 700; margin: 0; }
            .split { display: grid; grid-template-columns: 1fr 1fr; border-bottom: 1px solid #e2e8f0; padding: 14px 0; margin-bottom: 18px; }
            .split .lbl { font-size: 7.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.14em; color: #94a3b8; margin: 0 0 3px 0; }
            .split .name { font-size: 12px; font-weight: 700; text-transform: uppercase; }
            .split .r { text-align: right; }
            .total-amount { font-size: 24px; font-weight: 300; margin: 0; font-variant-numeric: tabular-nums; }
            th { text-align: left; padding: 6px 4px; border-bottom: 1.5px solid #0f172a; font-size: 8px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #64748b; }
            td { padding: 7px 4px; border-bottom: 0.5px solid #f1f5f9; font-size: 10px; vertical-align: top; }
            .text-right { text-align: right; }
            tr { page-break-inside: avoid; }
            .letras-box { border-left: 2px solid #0f172a; padding-left: 10px; margin: 18px 0; font-size: 9.5px; font-style: italic; text-transform: uppercase; color: #475569; }
            .footer-instructions { border: 1px solid #e2e8f0; padding: 12px 14px; font-size: 8.5px; }
            .footer-instructions .lbl { font-size: 7.5px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #0f172a; display: block; margin-bottom: 5px; }
            .signature-area { margin-top: 40px; text-align: center; border-top: 1px solid #0f172a; width: 190px; margin-left: auto; padding-top: 5px; font-size: 9.5px; font-weight: 700; text-transform: uppercase; }
          </style>
        </head>
        <body>
          <table class="main-container">
            <thead>
              <tr>
                <td colspan="3" style="border:none; padding:0;">
                  <div class="header-box">
                    <div style="display: flex; align-items: center;">
                      <img src="${config.logoUrl}" class="logo" />
                      <div>
                        <p class="co-name">${config.nombreConjunto}</p>
                        <p class="co-meta">NIT. ${config.nit} · ${config.ciudad}</p>
                      </div>
                    </div>
                    <div class="doc-badge">
                      <p class="lbl">Cuenta de Cobro</p>
                      <p class="num">N° ${numeroDoc}</p>
                    </div>
                  </div>
                  <div class="split">
                    <div>
                      <p class="lbl">Deudor</p>
                      <p class="name">${residente.nombre || 'PROPIETARIO'}</p>
                      <p style="font-size:9.5px;color:#64748b;margin-top:2px;">Unidad ${formatearUnidad(`T${residente.torre.slice(-1)}`, residente.apartamento, config.formatoUnidad)}</p>
                    </div>
                    <div class="r">
                      <p class="lbl">Saldo a la Fecha</p>
                      <p class="total-amount">$${total.toLocaleString()}</p>
                    </div>
                  </div>
                </td>
              </tr>
              <tr>
                <th style="width: 20%">Periodo</th>
                <th style="width: 60%">Concepto Detallado</th>
                <th style="width: 20%" class="text-right">Valor</th>
              </tr>
            </thead>
            <tbody>
              ${deudasOrdenadas.map(d => `
                <tr>
                  <td>${formatPeriodo(d)}</td>
                  <td style="text-transform: uppercase;">${d.causaciones_globales?.concepto_nombre || d.concepto_nombre}</td>
                  <td class="text-right"><b>$${calcularValorDeudaHoy(d).toLocaleString()}</b></td>
                </tr>
              `).join('')}
              <tr style="font-weight: 700;">
                <td colspan="2" class="text-right" style="border-top: 1.5px solid #0f172a; border-bottom:none; padding-top:9px;">TOTAL A PAGAR:</td>
                <td class="text-right" style="font-size: 13px; border-top: 1.5px solid #0f172a; border-bottom:none; padding-top:9px;">$${total.toLocaleString()}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3" style="border:none; padding: 0;">
                  <div class="letras-box"><b>Son:</b> ${numeroALetras(total)}</div>
                  <div style="display: flex; justify-content: space-between; align-items: flex-end;">
                    <div class="footer-instructions">
                      <span class="lbl">Instrucciones de Pago</span>
                      Banco: Caja Social · Cuenta Ahorros: 24511819298<br/>
                      Convenio: 15939402 · Referencia: ${residente.apartamento}
                    </div>
                    <div class="signature-area">Administración / Tesorería</div>
                  </div>
                  <p style="text-align: center; font-size: 7px; color: #cbd5e1; margin-top: 26px; letter-spacing: 3px; text-transform: uppercase;">
                    Original: Administración · Copia: Residente
                  </p>
                </td>
              </tr>
            </tfoot>
          </table>
          <script>window.onload=()=>{window.print();setTimeout(()=>window.frameElement.remove(),200);};<\/script>
        </body>
      </html>
    `);
    doc.close();
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[300] flex flex-col items-center overflow-y-auto p-3 sm:p-6 md:p-8">

      {/* ── TOOLBAR (tema oscuro + color de acento) ── */}
      <div
        className="no-print sticky top-0 w-full max-w-3xl p-3 sm:p-4 mb-4 sm:mb-6 flex justify-between items-center rounded-2xl shadow-2xl z-50"
        style={{ background: "linear-gradient(135deg, #0b1120, #1e293b)" }}
      >
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-white flex-shrink-0 shadow-lg font-black text-xs"
            style={{ background: `linear-gradient(135deg, ${acento}, ${hexToRgba(acento, 0.7)})`, boxShadow: `0 4px 14px -4px ${hexToRgba(acento, 0.5)}` }}
          >
            N°
          </div>
          <div className="min-w-0">
            <h2 className="text-white font-black text-xs sm:text-sm uppercase leading-tight truncate">
              Documento de Cobro
            </h2>
            <p className="text-[9px] text-slate-400 font-bold tracking-widest">
              {formatearUnidad(`T${residente.torre.slice(-1)}`, residente.apartamento, config.formatoUnidad)}
            </p>
          </div>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <button
            onClick={handlePrint}
            className="text-white rounded-xl font-black uppercase tracking-widest transition-all shadow-lg flex items-center gap-1.5 px-4 py-2.5 text-[9px] sm:px-6 sm:py-2.5 sm:text-xs"
            style={{ background: `linear-gradient(135deg, ${acento}, ${hexToRgba(acento, 0.75)})`, boxShadow: `0 4px 14px -4px ${hexToRgba(acento, 0.5)}` }}
          >
            <Printer size={13} />
            IMPRIMIR
          </button>
          <button onClick={onClose} className="text-slate-300 hover:text-rose-400 bg-white/10 hover:bg-white/20 p-2.5 rounded-xl transition-all">
            <X size={18} />
          </button>
        </div>
      </div>

      {/* ── DOCUMENTO — estilo factura formal, minimalista ── */}
      <div
        ref={printRef}
        className="w-full max-w-3xl bg-white text-slate-800 flex flex-col border border-slate-200 shadow-sm mb-10 p-5 sm:p-10 md:p-12"
      >
        {/* HEADER */}
        <div className="flex justify-between items-start border-b border-slate-900 pb-3 sm:pb-4 mb-5 sm:mb-6 gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <img src={config.logoUrl} alt="Logo" className="w-9 sm:w-12 h-auto object-contain flex-shrink-0" />
            <div className="min-w-0">
              <h1 className="text-[11px] sm:text-sm font-bold uppercase leading-tight truncate">
                {config.nombreConjunto}
              </h1>
              <p className="text-[7.5px] sm:text-[9px] text-slate-400 uppercase tracking-wide mt-0.5">NIT. {config.nit} · {config.ciudad}</p>
            </div>
          </div>
          <div className="border border-slate-300 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-right flex-shrink-0">
            <p className="text-[7px] sm:text-[8px] font-bold uppercase tracking-[0.2em] text-slate-400">Cuenta de Cobro</p>
            <p className="text-[11px] sm:text-sm font-bold text-slate-900">N° {numeroDoc}</p>
          </div>
        </div>

        {/* RESUMEN DEUDOR — grid dividido */}
        <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 py-4 sm:py-5 border-b border-slate-100 mb-6 sm:mb-8">
          <div className="pb-3 sm:pb-0">
            <p className="text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase tracking-[0.14em] mb-1">Deudor</p>
            <h2 className="text-sm sm:text-base font-bold uppercase leading-tight">{residente.nombre || "PROPIETARIO"}</h2>
            <p className="text-[9px] sm:text-[10px] text-slate-500 mt-0.5">
              Unidad {formatearUnidad(`T${residente.torre.slice(-1)}`, residente.apartamento, config.formatoUnidad)}
            </p>
          </div>
          <div className="pt-3 sm:pt-0 sm:pl-6 text-left sm:text-right">
            <p className="text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase tracking-[0.14em] mb-1">Saldo a la Fecha</p>
            <h2 className="text-2xl sm:text-3xl font-light text-slate-900 tabular-nums">
              ${total.toLocaleString()}
            </h2>
          </div>
        </div>

        {/* TABLA DEUDAS */}
        {/* Móvil: filas planas */}
        <div className="sm:hidden space-y-0 mb-5">
          <div className="grid grid-cols-3 gap-2 pb-2 border-b border-slate-900">
            <p className="text-[8px] font-bold text-slate-400 uppercase tracking-wide">Periodo</p>
            <p className="text-[8px] font-bold text-slate-400 uppercase tracking-wide">Concepto</p>
            <p className="text-[8px] font-bold text-slate-400 uppercase tracking-wide text-right">Valor</p>
          </div>
          {deudasOrdenadas.map((d: any) => (
            <div key={d.id} className="grid grid-cols-3 gap-2 py-2.5 border-b border-slate-50 items-start">
              <p className="text-[10px] text-slate-500 leading-tight">{formatPeriodo(d)}</p>
              <p className="text-[10px] uppercase text-slate-700 leading-tight">{d.causaciones_globales?.concepto_nombre || d.concepto_nombre}</p>
              <p className="text-[10px] font-bold text-right tabular-nums">${calcularValorDeudaHoy(d).toLocaleString()}</p>
            </div>
          ))}
          <div className="grid grid-cols-3 gap-2 pt-3 mt-1 border-t-2 border-slate-900">
            <p className="col-span-2 text-[9px] font-bold text-slate-500 uppercase text-right">Total a Pagar:</p>
            <p className="text-sm font-bold text-slate-900 text-right tabular-nums">${total.toLocaleString()}</p>
          </div>
        </div>

        {/* Desktop: tabla */}
        <table className="hidden sm:table w-full text-xs mb-2">
          <thead>
            <tr className="border-b-2 border-slate-900">
              <th className="py-2 px-1 w-1/5 text-left text-[9px] font-bold text-slate-400 uppercase tracking-wide">Periodo</th>
              <th className="py-2 px-1 text-left text-[9px] font-bold text-slate-400 uppercase tracking-wide">Concepto</th>
              <th className="py-2 px-1 text-right w-1/5 text-[9px] font-bold text-slate-400 uppercase tracking-wide">Valor</th>
            </tr>
          </thead>
          <tbody>
            {deudasOrdenadas.map((d: any) => (
              <tr key={d.id} className="border-b border-slate-100">
                <td className="py-2.5 px-1 text-slate-500">{formatPeriodo(d)}</td>
                <td className="py-2.5 px-1 uppercase text-slate-700">{d.causaciones_globales?.concepto_nombre || d.concepto_nombre}</td>
                <td className="py-2.5 px-1 text-right font-bold text-slate-900">${calcularValorDeudaHoy(d).toLocaleString()}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={2} className="pt-3 px-1 text-right text-[10px] font-bold text-slate-500 uppercase border-t-2 border-slate-900">Total a Pagar:</td>
              <td className="pt-3 px-1 text-right text-base font-bold text-slate-900 border-t-2 border-slate-900">${total.toLocaleString()}</td>
            </tr>
          </tbody>
        </table>

        {/* EN LETRAS */}
        <div className="pl-3 sm:pl-4 border-l-2 border-slate-900 text-[9px] sm:text-[10px] uppercase italic text-slate-500 my-5 sm:my-7 py-0.5">
          <b className="text-slate-800 not-italic">Son:</b> {numeroALetras(total)}
        </div>

        {/* FOOTER */}
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4 mt-auto pt-4 sm:pt-6">
          <div className="border border-slate-200 p-3 sm:p-4 text-[8px] sm:text-[9px] space-y-1 max-w-xs">
            <p className="font-bold text-slate-900 uppercase tracking-wide border-b border-slate-100 pb-1.5 mb-1.5">
              Instrucciones de Pago
            </p>
            <p className="text-slate-500">Banco: <b className="text-slate-700">Caja Social</b> · Ahorros</p>
            <p className="text-slate-500">Cuenta: <b className="text-slate-700">24511819298</b></p>
            <p className="text-slate-500">Convenio: <b className="text-slate-700">15939402</b> · Ref: <b className="text-slate-700">{residente.torre.slice(-1)}{residente.apartamento}</b></p>
          </div>
          <div className="text-center sm:text-right">
            <div className="w-36 sm:w-44 border-t border-slate-900 sm:ml-auto mb-1"></div>
            <p className="text-[9px] sm:text-[10px] font-bold uppercase">Administración</p>
          </div>
        </div>
      </div>
    </div>
  );
}