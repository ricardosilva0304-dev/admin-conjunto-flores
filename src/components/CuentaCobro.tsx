"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { hoyCol, hexToRgba } from "@/lib/utils";
import { numeroALetras, calcularValorDeudaHoy, formatPeriodo, formatearUnidad, periodoOrdenDeuda, limpiarNombreInteresDuplicado } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { cssFuenteImpresion, SCRIPT_IMPRIMIR_CON_FUENTE } from "@/lib/fuenteImpresion";
import { categoriaConcepto } from "@/lib/carteraReportes";
import DocumentToolbar from "@/components/ui/DocumentToolbar";
import { Banknote, Check, ChevronDown, SlidersHorizontal } from "lucide-react";

// ── Selector de conceptos ────────────────────────────────────────────────────
// Permite cobrar solo una parte de la deuda del apto (por ejemplo, solo
// administración, o solo parqueadero de motos) cuando en la unidad vive el
// propietario o un arrendatario. Las deudas siguen siendo del apto.
type ClaveConcepto = "ADM" | "MOT" | "CAR" | "BIC" | "OTR";

const OPCIONES_CONCEPTO: { clave: ClaveConcepto; etiqueta: string }[] = [
  { clave: "ADM", etiqueta: "Administración" },
  { clave: "MOT", etiqueta: "Parqueadero motos" },
  { clave: "CAR", etiqueta: "Parqueadero carros" },
  { clave: "BIC", etiqueta: "Parqueadero bicicletas" },
  { clave: "OTR", etiqueta: "Otros conceptos" },
];

// Mismas categorías que usan los reportes de cartera (carteraReportes.ts).
const CLAVE_POR_CATEGORIA: Record<string, ClaveConcepto> = {
  "Administración": "ADM",
  "Parqueadero de motos": "MOT",
  "Parqueadero de carros": "CAR",
  "Parqueadero de bicicletas": "BIC",
};

// Los intereses de mora van con su concepto padre:
// "INTERÉS DE MORA - ADMINISTRACIÓN (MAYO 2025)" cuenta como Administración.
interface DeudaCobro {
  id?: number;
  concepto_nombre?: string;
  es_interes?: boolean;
  causaciones_globales?: { concepto_nombre?: string } | null;
  [campo: string]: unknown;
}

function claveDeConcepto(d: DeudaCobro): ClaveConcepto {
  const nombre = d.es_interes
    ? String(d.concepto_nombre || "").replace(/^\s*INTER[ÉE]S DE MORA\s*-\s*/i, "")
    : (d.causaciones_globales?.concepto_nombre || d.concepto_nombre);
  return CLAVE_POR_CATEGORIA[categoriaConcepto(nombre)] ?? "OTR";
}

// Texto blanco u oscuro según el contraste con el color de acento.
function colorTextoSobre(hex: string): string {
  let h = (hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  if (h.length !== 6) return "#ffffff";
  const [r, g, b] = [0, 2, 4]
    .map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#111114" : "#ffffff";
}

// Botón "Conceptos" de la barra (mismo estilo que Imprimir) + menú desplegable.
// El menú se dibuja en el body para que la barra (overflow oculto) no lo recorte.
function SelectorConceptos({
  opciones, seleccionados, excluidos, onToggle, onTodos, acento, txt,
}: {
  opciones: { clave: ClaveConcepto; etiqueta: string; valor: number }[];
  seleccionados: ClaveConcepto[];
  excluidos: ClaveConcepto[];
  onToggle: (clave: ClaveConcepto) => void;
  onTodos: () => void;
  acento: string;
  txt: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const parcial = seleccionados.length < opciones.length;

  const alternar = () => {
    if (!abierto && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const ancho = 256;
      setPos({
        top: r.bottom + 8,
        left: Math.min(Math.max(8, r.left), window.innerWidth - ancho - 8),
      });
    }
    setAbierto(v => !v);
  };

  // Se cierra con clic afuera, Escape, scroll o cambio de tamaño.
  useEffect(() => {
    if (!abierto) return;
    const cerrar = () => setAbierto(false);
    const clicAfuera = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !btnRef.current?.contains(t)) cerrar();
    };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") cerrar(); };
    document.addEventListener("mousedown", clicAfuera);
    document.addEventListener("keydown", tecla);
    document.addEventListener("scroll", cerrar, true);
    window.addEventListener("resize", cerrar);
    return () => {
      document.removeEventListener("mousedown", clicAfuera);
      document.removeEventListener("keydown", tecla);
      document.removeEventListener("scroll", cerrar, true);
      window.removeEventListener("resize", cerrar);
    };
  }, [abierto]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={alternar}
        aria-haspopup="menu"
        aria-expanded={abierto}
        className="h-11 px-4 sm:px-5 rounded-xl flex items-center gap-2 text-xs font-black uppercase tracking-widest whitespace-nowrap active:scale-[0.98] hover:brightness-110 transition-all"
        style={{ backgroundColor: acento, color: txt, boxShadow: `0 6px 18px -6px ${hexToRgba(acento, 0.6)}` }}
      >
        <SlidersHorizontal size={15} className="shrink-0" />
        <span>Conceptos</span>
        <span
          className="px-1.5 py-0.5 rounded-md text-[10px] leading-none tabular-nums"
          style={{ backgroundColor: "rgba(0,0,0,0.18)" }}
        >
          {parcial ? `${seleccionados.length}/${opciones.length}` : "Todos"}
        </span>
        <ChevronDown size={15} className={`shrink-0 transition-transform duration-200 ${abierto ? "rotate-180" : ""}`} />
      </button>

      {abierto && createPortal(
        <div
          ref={panelRef}
          role="menu"
          className="fixed z-[320] w-64 rounded-2xl border border-white/10 bg-black p-2 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.8)]"
          style={{ top: pos.top, left: pos.left }}
        >
          <div className="flex items-center justify-between px-2.5 pt-1 pb-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Conceptos a incluir</span>
            {excluidos.length > 0 && (
              <button
                type="button"
                onClick={onTodos}
                className="text-[10px] font-black uppercase tracking-wider hover:brightness-125"
                style={{ color: acento }}
              >
                Todos
              </button>
            )}
          </div>

          <div className="space-y-0.5">
            {opciones.map(o => {
              const activo = seleccionados.includes(o.clave);
              return (
                <button
                  key={o.clave}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={activo}
                  onClick={() => onToggle(o.clave)}
                  className="w-full flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-left hover:bg-white/[0.06] transition-colors"
                >
                  <span
                    className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0"
                    style={activo
                      ? { backgroundColor: acento, borderColor: acento, color: txt }
                      : { borderColor: "rgba(255,255,255,0.2)" }}
                  >
                    {activo && <Check size={13} strokeWidth={3} />}
                  </span>
                  <span className="flex-1 min-w-0 truncate text-[11px] font-bold uppercase tracking-wide text-white">
                    {o.etiqueta}
                  </span>
                  <span className={`text-xs font-bold tabular-nums ${activo ? "text-slate-200" : "text-slate-500"}`}>
                    ${o.valor.toLocaleString()}
                  </span>
                </button>
              );
            })}
          </div>

          {seleccionados.length === 0 && (
            <p className="px-2.5 pt-2 pb-1 text-[11px] font-bold text-rose-400">
              Marca al menos un concepto para imprimir.
            </p>
          )}
        </div>,
        document.body
      )}
    </>
  );
}

export default function CuentaCobro({ residente, deudas, onClose }: any) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const txtAcento = colorTextoSobre(acento);
  const printRef = useRef<HTMLDivElement>(null);

  const deudasConSaldo = useMemo(() => {
    return [...deudas]
      .filter(d => calcularValorDeudaHoy(d) > 0)
      .map(d => d.es_interes ? { ...d, concepto_nombre: limpiarNombreInteresDuplicado(d.concepto_nombre) } : d)
      .sort((a, b) => periodoOrdenDeuda(b).localeCompare(periodoOrdenDeuda(a)));
  }, [deudas]);

  // Solo los conceptos que tienen saldo para este apto, con su valor.
  const opcionesConcepto = useMemo(() => {
    return OPCIONES_CONCEPTO
      .map(o => {
        const delConcepto = deudasConSaldo.filter(d => claveDeConcepto(d) === o.clave);
        return {
          ...o,
          cantidad: delConcepto.length,
          valor: delConcepto.reduce((acc: number, d: DeudaCobro) => acc + calcularValorDeudaHoy(d), 0),
        };
      })
      .filter(o => o.cantidad > 0);
  }, [deudasConSaldo]);

  // Se guardan los conceptos DESACTIVADOS: por defecto entra todo, así que
  // la cuenta sale igual que antes si no se toca el selector.
  const [excluidos, setExcluidos] = useState<ClaveConcepto[]>([]);
  const seleccionados = opcionesConcepto.filter(o => !excluidos.includes(o.clave)).map(o => o.clave);
  const esParcial = seleccionados.length < opcionesConcepto.length;

  const toggleConcepto = (clave: ClaveConcepto) => {
    setExcluidos(prev => prev.includes(clave) ? prev.filter(c => c !== clave) : [...prev, clave]);
  };

  const deudasOrdenadas = deudasConSaldo.filter(d => seleccionados.includes(claveDeConcepto(d)));
  const total = deudasOrdenadas.reduce((acc: number, d: DeudaCobro) => acc + calcularValorDeudaHoy(d), 0);

  // Si la cuenta es parcial, el número lleva el sufijo de lo incluido
  // (ej. 202612-501-ADM) para no repetir número con otra cuenta del mismo mes.
  const sufijo = esParcial && seleccionados.length > 0 ? `-${seleccionados.join("-")}` : "";
  const numeroDoc = `${hoyCol().getFullYear()}${String(hoyCol().getMonth() + 1).padStart(2, '0')}-${residente.apartamento}${sufijo}`;

  const handlePrint = () => {
    const content = printRef.current;
    if (!content || deudasOrdenadas.length === 0) return;
    // Pestaña nueva en vez de iframe oculto: window.print() bloquea el hilo
    // de JS de toda la pestaña, así que imprimir en una pestaña aparte evita
    // que el modal se congele mientras el equipo procesa la impresión.
    const html = `
      <html>
        <head>
          <meta charset="utf-8" />
          <base href="${window.location.origin}/" />
          <title>CuentaCobro-${residente.apartamento}${sufijo}</title>
          <style>
            @page { size: letter; margin: 16mm; }
            * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; box-sizing: border-box; }
            body { margin: 0; color: #1e293b; line-height: 1.4; }
            table.main-container { width: 100%; border-collapse: collapse; }
            thead { display: table-header-group; }
            tfoot { display: table-footer-group; }
            .header-box { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1.5px solid #111114; padding-bottom: 12px; margin-bottom: 16px; }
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
            th { text-align: left; padding: 6px 4px; border-bottom: 1.5px solid #111114; font-size: 8px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #64748b; }
            td { padding: 7px 4px; border-bottom: 0.5px solid #f1f5f9; font-size: 10px; vertical-align: top; }
            .text-right { text-align: right; }
            tr { page-break-inside: avoid; }
            .letras-box { border-left: 2px solid #111114; padding-left: 10px; margin: 18px 0; font-size: 9.5px; font-style: italic; text-transform: uppercase; color: #475569; }
            .footer-instructions { border: 1px solid #e2e8f0; padding: 12px 14px; font-size: 8.5px; }
            .footer-instructions .lbl { font-size: 7.5px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #111114; display: block; margin-bottom: 5px; }
            .signature-area { margin-top: 40px; text-align: center; border-top: 1px solid #111114; width: 190px; margin-left: auto; padding-top: 5px; font-size: 9.5px; font-weight: 700; text-transform: uppercase; }
            ${cssFuenteImpresion()}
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
                <td colspan="2" class="text-right" style="border-top: 1.5px solid #111114; border-bottom:none; padding-top:9px;">TOTAL A PAGAR:</td>
                <td class="text-right" style="font-size: 13px; border-top: 1.5px solid #111114; border-bottom:none; padding-top:9px;">$${total.toLocaleString()}</td>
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
          <script>${SCRIPT_IMPRIMIR_CON_FUENTE}<\/script>
        </body>
      </html>
    `;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const ventana = window.open(url, "_blank");
    if (!ventana) console.warn("El navegador bloqueó la ventana de impresión (popup).");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[300] flex flex-col items-center overflow-y-auto p-3 sm:p-6 md:p-8">

      {/* ── TOOLBAR (tema oscuro + color de acento) ── */}
      <DocumentToolbar
        acento={acento}
        icon={<Banknote size={17} />}
        titulo="Documento de Cobro"
        subtitulo={formatearUnidad(`T${residente.torre.slice(-1)}`, residente.apartamento, config.formatoUnidad)}
        onPrint={handlePrint}
        onClose={onClose}
        fondo="#000"
        extra={
          opcionesConcepto.length > 1 ? (
            <SelectorConceptos
              opciones={opcionesConcepto}
              seleccionados={seleccionados}
              excluidos={excluidos}
              onToggle={toggleConcepto}
              onTodos={() => setExcluidos([])}
              acento={acento}
              txt={txtAcento}
            />
          ) : undefined
        }
      />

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