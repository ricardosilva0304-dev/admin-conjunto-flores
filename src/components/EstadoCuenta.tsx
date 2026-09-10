"use client";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { calcularValorDeudaHoy, esVisibleEnConsulta, fechaColStr, formatearUnidad, hexToRgba, periodoOrdenDeuda, limpiarNombreInteresDuplicado } from "@/lib/utils";
import { Loader2, Wallet, CheckCircle2 } from "lucide-react";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import DocumentToolbar from "@/components/ui/DocumentToolbar";
import jsPDF from "jspdf";

interface Props { residente: any; deudas: any[]; onClose: () => void; }

interface ConceptoLinea { nombre: string; valor: number; }

function parseConceptos(pago: any): ConceptoLinea[] {
  if (!pago.concepto_texto || !pago.concepto_texto.trim()) {
    return [{ nombre: "Pago de Cartera", valor: Number(pago.monto_total) || 0 }];
  }
  const lineas = pago.concepto_texto.split("||").map((s: string) => s.trim()).filter(Boolean);
  const items = lineas.map((l: string) => {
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

export default function EstadoCuenta({ residente, deudas, onClose }: Props) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const [pagos, setPagos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchPagos = async () => {
      const { data } = await supabase.from("pagos").select("*").eq("residente_id", residente.id).order("fecha_pago", { ascending: false });
      if (data) setPagos(data);
      setLoading(false);
    };
    fetchPagos();
  }, [residente]);

  const anticipos = useMemo(() => {
    return deudas
      .filter(d => calcularValorDeudaHoy(d) < 0)
      .sort((a, b) => {
        const fechaA = a.fecha_vencimiento?.substring(0, 7) || "0000-00";
        const fechaB = b.fecha_vencimiento?.substring(0, 7) || "0000-00";
        return fechaA.localeCompare(fechaB);
      });
  }, [deudas]);

  const deudasPendientes = useMemo(() => {
    return deudas
      .filter(d => calcularValorDeudaHoy(d) > 0 && esVisibleEnConsulta(d))
      .map(d => d.es_interes ? { ...d, concepto_nombre: limpiarNombreInteresDuplicado(d.concepto_nombre) } : d)
      .sort((a, b) => periodoOrdenDeuda(b).localeCompare(periodoOrdenDeuda(a)));
  }, [deudas]);

  const totalAnticipos = anticipos.reduce((acc, d) => acc + calcularValorDeudaHoy(d), 0);
  const totalDeuda = deudasPendientes.reduce((acc, d) => acc + calcularValorDeudaHoy(d), 0) + totalAnticipos;

  const ultimosPagos = useMemo(() => pagos.slice(0, 10), [pagos]);

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;
    // Pestaña nueva en vez de iframe oculto: window.print() bloquea el hilo
    // de JS de toda la pestaña, así que imprimir en una pestaña aparte evita
    // que el modal se congele mientras el equipo procesa la impresión.
    const styles = Array.from(document.querySelectorAll("style, link[rel='stylesheet']")).map(s => s.outerHTML).join("");
    const html = `<html><head><meta charset="utf-8" /><base href="${window.location.origin}/" /><title>Estado de Cuenta - ${residente.apartamento}</title>${styles}<style>
      @page { size: letter; margin: 14mm; }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; box-sizing: border-box; }
      body { background: #fff; margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #1e293b; }
      .doc { width: 100%; }
      .row { display: flex; justify-content: space-between; align-items: flex-start; }
      .lbl { font-size: 7.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.14em; color: #94a3b8; margin: 0 0 3px 0; }
      .hdr { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 1.5px solid #111114; padding-bottom: 10px; margin-bottom: 22px; }
      .hdr img { width: 44px; margin-right: 10px; }
      .hdr h1 { font-size: 12px; margin: 0; text-transform: uppercase; letter-spacing: 0.02em; }
      .hdr .meta { font-size: 7.5px; color: #94a3b8; margin-top: 2px; }
      .summary { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 26px; }
      .summary h2 { font-size: 13px; margin: 0; text-transform: uppercase; font-weight: 700; }
      .summary .unidad { font-size: 9px; color: #64748b; text-transform: uppercase; margin-top: 2px; }
      .total-val { font-size: 26px; font-weight: 300; font-variant-numeric: tabular-nums; }
      .sec { margin-bottom: 22px; }
      .sec-title { font-size: 8px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.14em; color: #111114; border-bottom: 1px solid #cbd5e1; padding-bottom: 5px; margin-bottom: 2px; }
      table { width: 100%; border-collapse: collapse; }
      td { padding: 6px 0; border-bottom: 0.5px solid #f1f5f9; font-size: 9.5px; vertical-align: top; }
      .r { text-align: right; }
      .tot-row td { border-top: 1.5px solid #111114; border-bottom: none; padding-top: 7px; font-weight: 700; font-size: 10.5px; }
      .concepto-line { display: flex; justify-content: space-between; gap: 8px; font-size: 8.5px; color: #475569; padding: 1px 0; }
      .no-print { display: none !important; }
    </style></head><body><div class="doc">${content.innerHTML}</div>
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

  const handleGuardarPDF = async () => {
    const content = printRef.current;
    if (!content) return null;
    const nombreArchivo = `Estado-Cuenta-${residente.apartamento}`;
    try {
      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(content, {
        scale: 2.5, useCORS: true, backgroundColor: "#ffffff", logging: false, allowTaint: false,
      });
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" });
      const pageW = pdf.internal.pageSize.getWidth();
      const margin = 10;
      const usableW = pageW - margin * 2;
      const imgH = (canvas.height * usableW) / canvas.width;
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", margin, margin, usableW, imgH);
      pdf.save(`${nombreArchivo}.pdf`);
      const blob = pdf.output("blob");
      return new File([blob], `${nombreArchivo}.pdf`, { type: "application/pdf" });
    } catch (err) {
      console.error("Error generando PDF:", err);
      return null;
    }
  };

  const resumenCompartir = [
    `Unidad: ${formatearUnidad(`T${residente.torre.slice(-1)}`, residente.apartamento, config.formatoUnidad)}`,
    `Deuda total: $${totalDeuda.toLocaleString()}`,
    `Residente: ${residente.nombre || ""}`,
  ].join("\n");

  if (loading) return (
    <div className="fixed inset-0 bg-white/90 z-[400] flex items-center justify-center">
      <Loader2 className="animate-spin text-slate-300" size={36} />
    </div>
  );

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[300] flex flex-col items-center overflow-y-auto no-scrollbar p-3 sm:p-6 md:p-10">

      {/* ── BARRA DE ACCIONES (tema oscuro + color de acento) ── */}
      <DocumentToolbar
        acento={acento}
        icon={<Wallet size={17} />}
        titulo="Estado de Cuenta"
        subtitulo={formatearUnidad(`T${residente.torre.slice(-1)}`, residente.apartamento, config.formatoUnidad)}
        onPrint={handlePrint}
        onGuardarPDF={handleGuardarPDF}
        onClose={onClose}
        compartirDatos={{
          titulo: `Estado de Cuenta - ${formatearUnidad(`T${residente.torre.slice(-1)}`, residente.apartamento, config.formatoUnidad)}`,
          resumen: resumenCompartir,
          email: residente.email,
          telefono: residente.celular || residente.telefono,
        }}
      />

      {/* ── DOCUMENTO — minimalista, sin acento, sin tarjetas ── */}
      <div ref={printRef} className="w-full max-w-3xl bg-white text-slate-800 flex flex-col border border-slate-200 shadow-sm mb-10 p-5 sm:p-10 md:p-14">

        {/* HEADER */}
        <div className="flex justify-between items-end border-b border-slate-900 pb-3 sm:pb-4 mb-6 sm:mb-8 gap-3">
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
            <p className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.2em] text-slate-400">Estado de Cuenta</p>
            <p className="text-[7.5px] sm:text-[9px] text-slate-400 mt-1">{fechaColStr().split("-").reverse().join("/")}</p>
          </div>
        </div>

        {/* RESUMEN UNIDAD */}
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end mb-8 sm:mb-11 gap-4">
          <div>
            <p className="text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase tracking-[0.14em] mb-1">Responsable</p>
            <h2 className="text-sm sm:text-lg font-bold text-slate-900 uppercase leading-tight">{residente.nombre || 'PROPIETARIO'}</h2>
            <p className="text-[9px] sm:text-[10px] text-slate-500 uppercase mt-1">
              Unidad {formatearUnidad(`T${residente.torre.slice(-1)}`, residente.apartamento, config.formatoUnidad)}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className={`text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.14em] mb-1 ${totalDeuda < 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
              {totalDeuda < 0 ? 'Saldo a Favor (CR)' : 'Total a Pagar'}
            </p>
            <h3 className={`text-3xl sm:text-4xl font-light tabular-nums ${totalDeuda < 0 ? 'text-emerald-600' : 'text-slate-900'}`}>
              ${Math.abs(totalDeuda).toLocaleString()}
            </h3>
          </div>
        </div>

        {/* OBLIGACIONES PENDIENTES */}
        <div className="mb-8 sm:mb-11">
          <p className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.14em] text-slate-900 border-b border-slate-200 pb-2 mb-1">
            Obligaciones Pendientes
          </p>
          {deudasPendientes.length > 0 ? (
            <>
              {deudasPendientes.map((d: any) => {
                const valor = calcularValorDeudaHoy(d);
                return (
                  <div key={d.id} className="flex justify-between items-baseline gap-3 py-2 sm:py-2.5 border-b border-slate-50">
                    <p className="text-[11px] sm:text-xs text-slate-700 uppercase leading-tight">
                      {d.concepto_nombre}
                    </p>
                    <p className={`text-[11px] sm:text-xs font-semibold tabular-nums flex-shrink-0 ${valor < 0 ? 'text-emerald-600' : 'text-slate-800'}`}>
                      ${Math.abs(valor).toLocaleString()}{valor < 0 ? ' CR' : ''}
                    </p>
                  </div>
                );
              })}
              <div className="flex justify-between items-baseline pt-3 mt-1 border-t-2 border-slate-900">
                <p className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-wide">Saldo Consolidado</p>
                <p className={`text-base sm:text-lg font-bold tabular-nums ${totalDeuda < 0 ? 'text-emerald-600' : 'text-slate-900'}`}>
                  ${Math.abs(totalDeuda).toLocaleString()}
                </p>
              </div>
            </>
          ) : (
            <div className="py-8 sm:py-10 text-center">
              <CheckCircle2 size={26} className="text-emerald-500 mx-auto mb-2" />
              <p className="font-bold text-slate-700 uppercase text-xs sm:text-sm">La unidad se encuentra al día</p>
            </div>
          )}
        </div>

        {/* PAGOS ANTICIPADOS */}
        {anticipos.length > 0 && (
          <div className="mb-8 sm:mb-11">
            <p className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.14em] text-slate-900 border-b border-slate-200 pb-2 mb-1">
              Pagos Anticipados / Créditos a Favor
            </p>
            {anticipos.map((d: any) => {
              const valor = Math.abs(calcularValorDeudaHoy(d));
              const [year, month] = (d.fecha_vencimiento?.substring(0, 7) || "").split("-");
              const meses = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
              const periodoLabel = year && month ? `${meses[parseInt(month) - 1]} ${year}` : "";
              return (
                <div key={d.id} className="flex justify-between items-baseline gap-3 py-2 sm:py-2.5 border-b border-slate-50">
                  <p className="text-[11px] sm:text-xs text-slate-700 uppercase leading-tight">
                    {d.concepto_nombre}
                    {periodoLabel && <span className="ml-2 text-amber-500 text-[9px] sm:text-[10px] normal-case">· aplica {periodoLabel.toLowerCase()}</span>}
                  </p>
                  <p className="text-[11px] sm:text-xs font-semibold text-amber-600 tabular-nums flex-shrink-0">
                    ${valor.toLocaleString()} CR
                  </p>
                </div>
              );
            })}
            <div className="flex justify-between items-baseline pt-3 mt-1 border-t-2 border-slate-900">
              <p className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-wide">Total Créditos a Favor</p>
              <p className="text-base sm:text-lg font-bold text-amber-600 tabular-nums">${Math.abs(totalAnticipos).toLocaleString()} CR</p>
            </div>
          </div>
        )}

        {/* ÚLTIMOS MOVIMIENTOS — tabla compacta, un concepto por línea */}
        {ultimosPagos.length > 0 && (
          <div className="mb-8 sm:mb-11">
            <p className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.14em] text-slate-900 border-b border-slate-200 pb-2 mb-1">
              Últimos Movimientos Registrados
            </p>

            {/* Desktop: tabla continua */}
            <table className="hidden sm:table w-full table-fixed">
              <colgroup>
                <col className="w-[13%]" />
                <col className="w-[14%]" />
                <col className="w-[52%]" />
                <col className="w-[21%]" />
              </colgroup>
              <thead>
                <tr>
                  <th className="text-left text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400 pt-3 pb-2 pr-3">Recibo</th>
                  <th className="text-left text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400 pt-3 pb-2 pr-3">Fecha</th>
                  <th className="text-left text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400 pt-3 pb-2 pr-4">Concepto</th>
                  <th className="text-right text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400 pt-3 pb-2">Total</th>
                </tr>
              </thead>
              <tbody>
                {ultimosPagos.map((p, idx) => {
                  const conceptos = parseConceptos(p);
                  return (
                    <tr key={p.id} className={idx % 2 !== 0 ? "bg-slate-50/60" : ""}>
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
                      <td className="align-top py-2.5 text-right text-[11px] font-bold text-slate-900 tabular-nums border-b border-slate-100">
                        ${Number(p.monto_total).toLocaleString("es-CO")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Móvil: bloques planos separados por línea, sin cajas */}
            <div className="sm:hidden">
              {ultimosPagos.map((p) => {
                const conceptos = parseConceptos(p);
                return (
                  <div key={p.id} className="py-3 border-b border-slate-100">
                    <div className="flex justify-between items-baseline mb-1.5">
                      <span className="text-[10px] font-bold text-slate-500">RC-{p.numero_recibo}</span>
                      <span className="text-[9px] text-slate-400">{formatFecha(p.fecha_pago)}</span>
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

        {/* FOOTER */}
        <div className="mt-auto pt-5 sm:pt-8 border-t border-slate-200 flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4">
          <div className="text-[8px] sm:text-[9px] text-slate-400 uppercase space-y-1">
            <p>Banco: <span className="font-semibold text-slate-600">Caja Social</span> · Ahorros · <span className="font-semibold text-slate-600">24511819298</span></p>
            <p>Convenio: <span className="font-semibold text-slate-600">15939402</span> · Referencia: <span className="font-semibold text-slate-600">{residente.torre.slice(-1)}{residente.apartamento}</span></p>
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