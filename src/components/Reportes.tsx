"use client";
import { useState, useRef, useEffect, createContext, useContext } from "react";
import { supabase } from "@/lib/supabase";
import { calcularValorDeudaHoy, formatearUnidad, hexToRgba } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { construirCartera, type CarteraAgrupada } from "@/lib/carteraReportes";
import { Printer, Loader2, PieChart, Landmark, Banknote, ArrowUpRight, ArrowDownRight, TrendingDown, Check, ChevronDown, ChevronLeft, ChevronRight, Users, Car, CalendarClock, Wallet, Coins, CreditCard, Receipt, Building2, AlertTriangle, Layers } from "lucide-react";
import { CarIcon, MotoIcon, BikeIcon } from "./vehicleIcons";
import { HeaderLeaves } from "./ui/BrandDecor";

// Mismo oscuro del AppHeader / Sidebar / Centro de Recaudo de Ingresos.
const FONDO_OSCURO = "#000"; // negro puro, igual que el resto de cabeceras
// Negro puro del panel de controles del Centro de Reportes (igual que Recaudo).
const FONDO_PANEL = "#000";
const SOMBRA_OSCURA = "shadow-[0_10px_30px_-12px_rgba(15,23,42,0.5)]";

// Hojas del AppHeader a su proporción real (150×56) para que nunca se recorten.
function HojasMarca({ color, className = "" }: { color: string; className?: string }) {
  return (
    <div aria-hidden="true" className={`absolute pointer-events-none select-none aspect-[150/56] ${className}`}>
      <HeaderLeaves color={color} className="w-full h-full" />
    </div>
  );
}

interface ReporteFinancieroData {
  tipo: 'FINANCIERO';
  ingresos: any[];
  egresos: any[];
  summary: {
    totalIngresos: number; totalEgresos: number; saldoNeto: number;
    ingresosBanco: number; ingresosEfectivo: number;
    ingresosEfectivoBruto: number; gastosEfectivo: number; numIngresos: number; numEgresos: number;
    efectivoAcumulado: number;
  };
}
interface ReporteCarteraData {
  tipo: 'CARTERA';
  enMora: any[];
  summary: { totalEnMora: number; unidadesEnMora: number; };
}
interface ReporteCensoData { tipo: 'CENSO'; residentes: any[]; }
interface ReporteVehiculosData {
  tipo: 'VEHICULOS';
  carros: any[];
  motos: any[];
  bicis: any[];
  totalCarros: number;
  totalMotos: number;
  totalBicis: number;
}
interface ReporteCarteraConceptoData { tipo: 'CARTERA_CONCEPTO'; datos: CarteraAgrupada; }
interface ReporteCarteraTorreData { tipo: 'CARTERA_TORRE'; datos: CarteraAgrupada; }
type ReporteData = ReporteFinancieroData | ReporteCarteraData | ReporteCarteraConceptoData | ReporteCarteraTorreData | ReporteCensoData | ReporteVehiculosData | null;

const MESES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];

// Catálogo de reportes disponibles: alimenta el nuevo selector con ícono, descripción y
// categoría — esto es lo que permite agrupar/filtrar en el desplegable personalizado.
const REPORTES = [
  { value: "General", label: "Balance Consolidado", desc: "Resumen financiero completo del período", icon: PieChart, categoria: "Financieros" },
  { value: "Solo Ingresos", label: "Libro de Ingresos", desc: "Detalle de todos los pagos recibidos", icon: ArrowUpRight, categoria: "Financieros" },
  { value: "Solo Egresos", label: "Libro de Gastos", desc: "Detalle de todos los egresos realizados", icon: TrendingDown, categoria: "Financieros" },
  { value: "Estado Cartera", label: "Estado de Cartera", desc: "Residentes con saldos pendientes de pago", icon: Landmark, categoria: "Cartera" },
  { value: "Cartera por Concepto", label: "Cartera por Concepto", desc: "Por torre y apartamento: qué debe cada unidad y su saldo", icon: Layers, categoria: "Cartera" },
  { value: "Cartera por Torre", label: "Cartera por Torre", desc: "Saldo y morosidad de cada torre", icon: Building2, categoria: "Cartera" },
  { value: "Directorio Residentes", label: "Censo Residentes", desc: "Directorio completo de residentes", icon: Users, categoria: "Directorio" },
  { value: "Vehículos", label: "Reporte de Vehículos", desc: "Carros, motos y bicicletas registrados", icon: Car, categoria: "Directorio" },
] as const;

function periodoLabel(mes: string) {
  if (!mes) return "";
  const [anio, m] = mes.split("-");
  return `${MESES[parseInt(m) - 1]} ${anio}`;
}

/**
 * Supabase/PostgREST limita cada consulta a un máximo de filas por defecto
 * (normalmente 1000). Para tablas que crecen con el tiempo (como deudas_residentes
 * o pagos) eso puede truncar los resultados silenciosamente. Esta función pagina
 * automáticamente con .range() hasta traer TODAS las filas que cumplan el filtro.
 */
async function fetchAllRows<T>(buildQuery: () => any, pageSize = 1000): Promise<T[]> {
  let allRows: T[] = [];
  let from = 0;
  while (true) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    allRows = allRows.concat(data as T[]);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return allRows;
}

// Estilos inyectados al imprimir — optimizados para que todo quede oscuro y legible en papel
const ESTILOS_IMPRESION = `
  @page { size: letter portrait; margin: 13mm 15mm; }
  body { margin: 0; padding: 0; background: #fff !important; font-family: Arial, Helvetica, sans-serif; color: #111 !important; font-size: 9.5px; }
  .no-print { display: none !important; }
  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }

  /* Tipografía general */
  p, td, th, span, li, div { color: inherit; }

  /* Cabecera */
  .rpt-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2.5px solid #111114; padding-bottom: 10px; margin-bottom: 14px; }
  .rpt-empresa { font-size: 12px; font-weight: 900; text-transform: uppercase; color: #111114 !important; }
  .rpt-nit { font-size: 8px; font-weight: 700; text-transform: uppercase; color: #334155 !important; letter-spacing: 0.08em; margin-top: 2px; }
  .rpt-tipo-badge { display: inline-block; background: #111114 !important; color: #fff !important; border-radius: 4px; padding: 3px 10px; font-size: 9px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.1em; }
  .rpt-periodo { font-size: 8px; font-weight: 700; color: #334155 !important; text-transform: uppercase; letter-spacing: 0.07em; margin-top: 3px; }
  .rpt-fecha-gen { font-size: 8px; color: #475569 !important; font-weight: 600; margin-top: 2px; }

  /* Logo: tamaño fijo pequeño en impresión — evita que el logo decorativo llene la hoja */
  img { max-width: 48px !important; max-height: 48px !important; width: auto !important; height: auto !important; object-fit: contain !important; display: block; }

  /* KPI cards */
  .kpi-grid { display: grid; gap: 10px; margin-bottom: 14px; }
  .kpi-4 { grid-template-columns: 1fr 1fr 1fr 1fr; }
  .kpi-3 { grid-template-columns: 1fr 1fr 1fr; }
  .kpi-2 { grid-template-columns: 1fr 1fr; }
  .kpi-card { border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 10px 13px; background: #f8fafc !important; }
  .kpi-card-green { border: 2px solid #16a34a !important; background: #f0fdf4 !important; border-radius: 8px; padding: 10px 13px; }
  .kpi-card-red { border: 2px solid #dc2626 !important; background: #fff1f2 !important; border-radius: 8px; padding: 10px 13px; }
  .kpi-card-dark { border: 2px solid #111114 !important; background: #111114 !important; border-radius: 8px; padding: 10px 13px; }
  .kpi-label { font-size: 7.5px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.1em; color: #334155 !important; margin-bottom: 1px; }
  .kpi-sublabel { font-size: 7px; font-weight: 600; text-transform: uppercase; color: #64748b !important; letter-spacing: 0.06em; margin-bottom: 4px; }
  .kpi-label-dark { color: #94a3b8 !important; }
  .kpi-sublabel-dark { color: #64748b !important; }
  .kpi-val { font-size: 18px; font-weight: 900; color: #111114 !important; font-variant-numeric: tabular-nums; line-height: 1; }
  .kpi-val-green { color: #14532d !important; }
  .kpi-val-red { color: #7f1d1d !important; }
  .kpi-val-white { color: #fff !important; }
  .kpi-val-sm { font-size: 14px; font-weight: 900; color: #111114 !important; font-variant-numeric: tabular-nums; }

  /* Tarjeta efectivo grande (balance consolidado) */
  .efvo-card { border: 2px solid #15803d; background: #f0fdf4 !important; border-radius: 10px; padding: 14px 16px; margin-bottom: 14px; }
  .efvo-card-red { border-color: #dc2626 !important; background: #fff1f2 !important; }
  .efvo-title { font-size: 8px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.14em; color: #15803d !important; margin-bottom: 2px; }
  .efvo-title-red { color: #b91c1c !important; }
  .efvo-val { font-size: 32px; font-weight: 900; color: #14532d !important; line-height: 1; margin-bottom: 6px; font-variant-numeric: tabular-nums; }
  .efvo-val-red { color: #7f1d1d !important; }
  .efvo-meta { font-size: 8px; font-weight: 600; color: #334155 !important; }
  .efvo-meta-red { color: #b91c1c !important; }

  /* Section titles */
  .sec-title { font-size: 8px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.13em; color: #111114 !important; border-bottom: 2px solid #111114; padding-bottom: 4px; margin-bottom: 7px; display: flex; align-items: center; gap: 5px; }
  .dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
  .dot-green { background: #16a34a !important; }
  .dot-red { background: #dc2626 !important; }
  .dot-blue { background: #2563eb !important; }

  /* Tablas */
  table { border-collapse: collapse; width: 100%; }
  thead tr { background: #111114 !important; }
  th { padding: 5px 6px; font-size: 7.5px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.1em; color: #fff !important; text-align: left; }
  th.r { text-align: right; }
  td { padding: 4px 6px; font-size: 9px; color: #1e293b !important; border-bottom: 1px solid #e2e8f0; }
  td.r { text-align: right; }
  td.mono { font-variant-numeric: tabular-nums; }
  tr.alt td { background: #f8fafc !important; }
  tfoot td { border-top: 2px solid #111114 !important; border-bottom: none; padding-top: 6px; font-weight: 900; font-size: 9.5px; }
  .td-bold { font-weight: 900; color: #111114 !important; }
  .td-green { color: #14532d !important; font-weight: 900; }
  .td-red { color: #7f1d1d !important; font-weight: 900; }
  .td-blue { color: #1e3a8a !important; font-weight: 900; }
  .td-muted { color: #475569 !important; }
  .badge-unit { display: inline-block; background: #111114 !important; color: #fff !important; border-radius: 4px; padding: 1px 6px; font-size: 8px; font-weight: 900; }

  /* Layout */
  .space { margin-bottom: 14px; }
  .mt { margin-top: 14px; }

  /* Vehículos header */
  .veh-header { display: flex; justify-content: space-between; align-items: center; border-radius: 8px; padding: 7px 12px; margin-bottom: 8px; }
  .veh-header-cars { background: #eff6ff !important; border: 1.5px solid #3b82f6; }
  .veh-header-motos { background: #fffbeb !important; border: 1.5px solid #d97706; }
  .veh-header-bicis { background: #f0fdf4 !important; border: 1.5px solid #16a34a; }
  .veh-title { font-size: 9px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.1em; color: #111114 !important; }
  .veh-count { font-size: 9px; font-weight: 900; color: #111114 !important; }

  /* Pie */
  .rpt-footer { border-top: 1.5px solid #94a3b8; padding-top: 10px; margin-top: 16px; display: flex; justify-content: space-between; align-items: flex-end; }
  .rpt-footer-note { font-size: 7.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #475569 !important; }
  .firma-linea { border-top: 1.5px solid #475569; width: 140px; margin-bottom: 3px; margin-left: auto; }
  .firma-nombre { font-size: 9px; font-weight: 900; text-transform: uppercase; color: #111114 !important; text-align: right; }
  .firma-cargo { font-size: 7.5px; font-weight: 700; text-transform: uppercase; color: #475569 !important; text-align: right; letter-spacing: 0.08em; }

  /* Tarjeta secundaria */
  .mini-card { border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 9px 12px; background: #f8fafc !important; }
  .mini-label { font-size: 7.5px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.09em; color: #334155 !important; margin-bottom: 2px; }
  .mini-val { font-size: 15px; font-weight: 900; color: #111114 !important; font-variant-numeric: tabular-nums; }
  .mini-val-red { color: #7f1d1d !important; }
  .mini-val-blue { color: #1e3a8a !important; }

  /* Cartera por Concepto: cada torre arranca en hoja nueva; el encabezado de la tabla se repite en cada hoja */
  .rpt-torre-bloque + .rpt-torre-bloque { break-before: page; page-break-before: always; }
  .rpt-cartera-det thead { display: table-header-group; }
  .rpt-cartera-det tfoot { display: table-row-group; }
  .rpt-cartera-det tr { break-inside: avoid; page-break-inside: avoid; }
  .rpt-cartera-det td { vertical-align: top; }
  .rpt-cartera-det th.rpt-torre-th { background: #e2e8f0 !important; color: #111114 !important; font-size: 10px; letter-spacing: 0.14em; padding: 6px 8px; border-bottom: 2px solid #111114; }
  .rpt-cartera-det th.rpt-torre-th span { color: #475569 !important; font-weight: 700; letter-spacing: 0.06em; }

  /* Fila de ingreso con concepto detallado (varios items por recibo) */
  tr.ingreso-row td { padding-top: 7px; padding-bottom: 7px; vertical-align: top; }
  .rpt-concepto-list { display: flex; flex-direction: column; gap: 3px; }
  .rpt-concepto-item { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
  .rpt-concepto-item .cn { color: #334155 !important; text-transform: uppercase; font-size: 8.5px; }
  .rpt-concepto-item .cv { color: #64748b !important; font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; font-size: 8.5px; }
`;

// ══ ENCABEZADO DE REPORTES — estilos + componentes ═══════════════════════════
const ESTILOS_ENCABEZADO = `
/* ══ ENCABEZADO DE REPORTES (rh-*) ══════════════════════════════════════
   Hoja propia que viaja DENTRO del reporte: así se ve igual en pantalla,
   al imprimir (se copia con innerHTML) y en el PDF (html2canvas).
   El layout se adapta al ancho real de la tarjeta (container queries). */
.rh-wrap { container-type: inline-size; container-name: rh; margin-bottom: 24px; }
.rh-card { position: relative; overflow: hidden; border: 1px solid #e2e8f0; border-radius: 22px; padding: 20px 22px 22px; background: linear-gradient(180deg, #ffffff 0%, var(--rh-wash) 100%); }
.rh-card::before { content: ""; position: absolute; right: -70px; top: -90px; width: 360px; height: 210px; border-radius: 50%; background: rgba(var(--rh-leaf), 0.12); pointer-events: none; }
.rh-card::after { content: ""; position: absolute; left: -60px; bottom: -80px; width: 240px; height: 160px; border-radius: 50%; background: rgba(var(--rh-leaf), 0.07); pointer-events: none; }
.rh-card > * { position: relative; z-index: 1; }

.rh-t-green  { --rh-ink: #0b5d3b; --rh-main: #1f8a5b; --rh-soft: #e4f3ea; --rh-border: #c6e4d1; --rh-wash: #f3faf6; --rh-badge: #165c43; --rh-dot: #7ee2a8; --rh-leaf: 76,175,125; }
.rh-t-blue   { --rh-ink: #1e3a8a; --rh-main: #2563eb; --rh-soft: #e3edfd; --rh-border: #c3d6f7; --rh-wash: #f3f7fe; --rh-badge: #1e3a8a; --rh-dot: #93c5fd; --rh-leaf: 96,148,235; }
.rh-t-red    { --rh-ink: #8a1c1c; --rh-main: #dc4a4a; --rh-soft: #fde8e8; --rh-border: #f6c6c6; --rh-wash: #fff6f6; --rh-badge: #7f1d1d; --rh-dot: #fca5a5; --rh-leaf: 235,120,120; }
.rh-t-amber  { --rh-ink: #8a4a05; --rh-main: #d98a0b; --rh-soft: #fdf0d8; --rh-border: #f4d9a6; --rh-wash: #fffaf1; --rh-badge: #78350f; --rh-dot: #fcd34d; --rh-leaf: 235,170,60; }
.rh-t-violet { --rh-ink: #4c1d95; --rh-main: #7c4dd6; --rh-soft: #ede7fb; --rh-border: #d6c8f4; --rh-wash: #f9f6fe; --rh-badge: #4c1d95; --rh-dot: #c4b5fd; --rh-leaf: 150,120,230; }
.rh-t-teal   { --rh-ink: #115e59; --rh-main: #0f9488; --rh-soft: #dcf3f0; --rh-border: #b6e3de; --rh-wash: #f2fbfa; --rh-badge: #134e4a; --rh-dot: #5eead4; --rh-leaf: 60,180,170; }

/* Cabecera */
.rh-head { display: flex; align-items: center; gap: 16px; margin-bottom: 16px; }
.rh-logo { display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.rh-logo img { width: 56px !important; height: 56px !important; max-width: 56px !important; max-height: 56px !important; object-fit: contain !important; }
.rh-sep { width: 1px; height: 52px; background: #cbd5e1; flex-shrink: 0; }
.rh-id { min-width: 0; flex: 1; }
.rh-empresa { margin: 0; font-size: 17px; font-weight: 900; text-transform: uppercase; line-height: 1.2; color: #1c2f4a; letter-spacing: 0.01em; }
.rh-nit { margin: 5px 0 0; font-size: 12.5px; font-weight: 500; color: #64748b; }
.rh-meta { text-align: right; flex-shrink: 0; }
.rh-badge { display: inline-flex; align-items: center; gap: 8px; background: var(--rh-badge); color: #ffffff !important; border-radius: 999px; padding: 7px 16px; font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; }
.rh-dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; background: var(--rh-dot); font-style: normal; }
.rh-periodo { margin: 9px 0 0; font-size: 12px; font-weight: 800; color: #475569; }
.rh-gen { margin: 3px 0 0; font-size: 11px; font-weight: 500; color: #94a3b8; }

/* Ilustraciones (SVG inline) */
.rh-ill { position: absolute; pointer-events: none; display: block; max-width: none !important; max-height: none !important; object-fit: fill !important; }
.rh-ill-rama { right: -8px; bottom: -6px; width: 200px !important; height: 182px !important; }
.rh-ill-ramita { right: 33%; bottom: -8px; width: 150px !important; height: 112px !important; transform: scaleX(-1); }
.rh-ill-olas { left: 0; bottom: 0; width: 46% !important; height: 60px !important; }
.rh-ill-k-izq { right: 34px; bottom: -16px; width: 84px !important; height: 62px !important; transform: scaleX(-1); }
.rh-ill-k-der { right: -4px; bottom: -16px; width: 84px !important; height: 62px !important; }
.rh-ill-k-olas { right: 0; bottom: 0; width: 70% !important; height: 44px !important; }

/* Tarjeta principal */
.rh-hero { position: relative; overflow: hidden; display: flex; align-items: stretch; border: 1px solid var(--rh-border); border-radius: 18px; background: linear-gradient(120deg, var(--rh-soft) 0%, #ffffff 95%); }
.rh-hero:not(:last-child) { margin-bottom: 12px; }
.rh-hero-main { position: relative; z-index: 1; flex: 1; min-width: 0; display: flex; align-items: center; gap: 18px; padding: 22px 24px; }
.rh-hero-ico { width: 62px; height: 62px; border-radius: 50%; background: var(--rh-main); color: #ffffff; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.rh-hero-txt { min-width: 0; }
.rh-hero-label { margin: 0; font-size: 12px; font-weight: 900; letter-spacing: 0.16em; text-transform: uppercase; color: var(--rh-ink); line-height: 1.35; }
.rh-hero-sub { margin: 3px 0 0; font-size: 12.5px; font-weight: 500; color: #64748b; }
.rh-hero-val { margin: 8px 0 0; font-size: 40px; font-weight: 900; line-height: 1; color: var(--rh-ink); font-variant-numeric: tabular-nums; }

.rh-stats { position: relative; z-index: 1; width: 34%; min-width: 215px; border-left: 1px solid var(--rh-border); padding: 14px 20px; display: flex; flex-direction: column; justify-content: center; gap: 11px; }
.rh-stat { display: flex; align-items: center; gap: 11px; min-width: 0; }
.rh-stat-ico { width: 34px; height: 34px; border-radius: 50%; background: var(--s-bg); border: 1px solid var(--s-bd); color: var(--s-ink); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.rh-stat-l { margin: 0; font-size: 12px; font-weight: 500; color: #475569; line-height: 1.2; }
.rh-stat-v { margin: 2px 0 0; font-size: 15px; font-weight: 900; color: var(--s-ink); font-variant-numeric: tabular-nums; line-height: 1.1; }
.rh-s-green { --s-ink: #0f6b43; --s-bg: #e6f6ee; --s-bd: #bfe3cf; }
.rh-s-red   { --s-ink: #a31d1d; --s-bg: #fdeaea; --s-bd: #f6c4c4; }
.rh-s-blue  { --s-ink: #1d4ed8; --s-bg: #e6eefd; --s-bd: #c3d4f6; }
.rh-s-amber { --s-ink: #92500a; --s-bg: #fdf1dc; --s-bd: #f3d9a8; }
.rh-s-slate { --s-ink: #1e293b; --s-bg: #eef1f6; --s-bd: #d5dbe5; }

/* Tarjetas secundarias */
.rh-kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.rh-k { position: relative; overflow: hidden; display: flex; align-items: center; gap: 13px; padding: 15px 16px; border-radius: 18px; border: 1px solid var(--k-border); background: linear-gradient(135deg, var(--k-bg1), var(--k-bg2)); }
.rh-k > :not(.rh-ill) { position: relative; z-index: 1; }
.rh-k-ico { width: 46px; height: 46px; border-radius: 50%; background: var(--k-ico); color: var(--k-icoc); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.rh-k-txt { min-width: 0; flex: 1; }
.rh-k-label { margin: 0; font-size: 10.5px; font-weight: 900; letter-spacing: 0.13em; text-transform: uppercase; color: var(--k-ink); line-height: 1.3; }
.rh-k-val { margin: 5px 0 0; font-size: 20px; font-weight: 900; color: var(--k-ink); font-variant-numeric: tabular-nums; line-height: 1; white-space: nowrap; }
.rh-k-chev { color: var(--k-icoc); flex-shrink: 0; display: flex; }
.rh-k-blue  { --k-bg1: #eef5ff; --k-bg2: #dbeafe; --k-border: #bcd5f7; --k-ink: #0b4dc4; --k-ico: #cfe2fb; --k-icoc: #1d63d8; --k-blob: rgba(147,187,245,0.35); }
.rh-k-slate { --k-bg1: #f1f2f9; --k-bg2: #e3e5f2; --k-border: #cdd0e4; --k-ink: #1e293b; --k-ico: #3c4a68; --k-icoc: #3c4a68; --k-blob: rgba(120,130,175,0.22); }
.rh-k-slate .rh-k-ico { color: #ffffff; }
.rh-k-red   { --k-bg1: #fff2f2; --k-bg2: #fde0e0; --k-border: #f6c2c2; --k-ink: #9b1c1c; --k-ico: #f8c9c9; --k-icoc: #d93636; --k-blob: rgba(244,150,150,0.30); }

@container rh (min-width: 860px) {
  .rh-hero-val { font-size: 50px; }
  .rh-k-val { font-size: 26px; }
  .rh-k-ico { width: 54px; height: 54px; }
}
@container rh (min-width: 641px) and (max-width: 800px) {
  .rh-k { padding: 13px 12px; gap: 10px; }
  .rh-k-ico { width: 38px; height: 38px; }
  .rh-k-ico svg { width: 18px; height: 18px; }
  .rh-k-label { letter-spacing: 0.06em; font-size: 9.5px; }
  .rh-k-val { font-size: 18px; }
  .rh-k-chev { display: none; }
  .rh-ill-ramita { right: 35%; width: 110px !important; height: 82px !important; }
}
@container rh (max-width: 640px) {
  .rh-card { padding: 16px; }
  .rh-head { flex-wrap: wrap; gap: 12px; }
  .rh-sep { display: none; }
  .rh-logo img { width: 46px !important; height: 46px !important; max-width: 46px !important; max-height: 46px !important; }
  .rh-id { flex: 1 1 0; }
  .rh-empresa { font-size: 14px; }
  .rh-meta { width: 100%; text-align: left; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; }
  .rh-periodo, .rh-gen { margin: 0; }
  .rh-hero { flex-direction: column; }
  .rh-hero-main { padding: 18px 16px; gap: 14px; }
  .rh-hero-ico { width: 52px; height: 52px; }
  .rh-hero-val { font-size: 34px; }
  .rh-ill-ramita { display: none; }
  .rh-ill-rama { width: 150px !important; height: 136px !important; }
  .rh-ill-olas { width: 70% !important; }
  .rh-stats { width: auto; min-width: 0; border-left: 0; border-top: 1px solid var(--rh-border); padding: 14px 16px; }
    .rh-kpis { grid-template-columns: 1fr; }
  .rh-k-val { font-size: 24px; }
}
@container rh (max-width: 420px) {
  .rh-logo img { width: 40px !important; height: 40px !important; max-width: 40px !important; max-height: 40px !important; }
  .rh-hero-main { gap: 12px; padding: 16px 14px; }
  .rh-hero-ico { width: 44px; height: 44px; }
  .rh-hero-label { letter-spacing: 0.1em; font-size: 11px; }
  .rh-hero-val { font-size: 30px; }
}
`;

const MESES_CAP = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
function periodoBonito(mes: string) {
  if (!mes) return "";
  const [anio, m] = mes.split("-");
  return `${MESES_CAP[parseInt(m) - 1]} ${anio}`;
}
function fechaGeneracion() {
  const d = new Date();
  return `${d.getDate()} de ${MESES_CAP[d.getMonth()]} de ${d.getFullYear()}`;
}


// ── Ilustraciones botánicas ─────────────────────────────────────────────────
// Se generan como SVG y se incrustan como <img src="data:image/svg+xml,...">:
// así se ven igual en pantalla, al imprimir y en el PDF (html2canvas solo dibuja
// de forma fiable este formato; los <svg> inline repetidos los ignora).
const RGB_TEMA: Record<string, string> = {
  green: "76,175,125", blue: "96,148,235", red: "235,120,120",
  amber: "235,170,60", violet: "150,120,230", teal: "60,180,170", slate: "110,120,170",
};
const HOJA = "M50 200 C 4 150, -2 70, 50 0 C 102 70, 96 150, 50 200 Z";

const hojaSvg = (x: number, y: number, r: number, s: number) =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s}) translate(-50 -200)">` +
  `<path d="${HOJA}" fill="url(#g)"/>` +
  `<path d="M50 198 L50 14" stroke="rgba(255,255,255,0.7)" stroke-width="4" fill="none" stroke-linecap="round"/>` +
  `<path d="M50 152 L24 118 M50 152 L76 118 M50 108 L27 76 M50 108 L73 76 M50 64 L35 40 M50 64 L65 40" stroke="rgba(255,255,255,0.45)" stroke-width="3" fill="none" stroke-linecap="round"/>` +
  `</g>`;

const degradadoSvg = (rgb: string) =>
  `<defs><linearGradient id="g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="rgb(${rgb})" stop-opacity="0.55"/><stop offset="1" stop-color="rgb(${rgb})" stop-opacity="0.16"/></linearGradient></defs>`;

const envolverSvg = (w: number, h: number, cuerpo: string, par = "xMaxYMax meet") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="${par}">${cuerpo}</svg>`;

const _cacheIlu = new Map<string, string>();
function ilustracion(clave: string, construir: () => string) {
  let uri = _cacheIlu.get(clave);
  if (!uri) {
    uri = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(construir());
    _cacheIlu.set(clave, uri);
  }
  return uri;
}

function RhIlu({ src, className }: { src: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`rh-ill ${className || ""}`} src={src} alt="" aria-hidden="true" />;
}

/** Rama grande con 7 hojas (zona derecha de la tarjeta principal) */
function RhRama({ rgb, className }: { rgb: string; className?: string }) {
  const src = ilustracion("rama" + rgb, () => envolverSvg(220, 200,
    degradadoSvg(rgb) +
    `<path d="M205 205 C 190 150, 170 100, 120 30" stroke="rgba(${rgb},0.55)" stroke-width="2.5" fill="none" stroke-linecap="round"/>` +
    hojaSvg(120, 30, -8, 0.24) + hojaSvg(150, 72, 58, 0.3) + hojaSvg(142, 78, -42, 0.32) +
    hojaSvg(176, 118, 62, 0.32) + hojaSvg(168, 124, -36, 0.34) +
    hojaSvg(196, 166, 52, 0.27) + hojaSvg(191, 170, -28, 0.29)));
  return <RhIlu src={src} className={className} />;
}

/** Ramita con 6 hojas (junto al divisor y en las esquinas de las tarjetas) */
function RhRamita({ rgb, className }: { rgb: string; className?: string }) {
  const src = ilustracion("ramita" + rgb, () => envolverSvg(120, 90,
    degradadoSvg(rgb) +
    `<path d="M114 92 C 102 62, 82 42, 38 18" stroke="rgba(${rgb},0.55)" stroke-width="2" fill="none" stroke-linecap="round"/>` +
    hojaSvg(38, 18, -12, 0.17) + hojaSvg(62, 33, 46, 0.21) + hojaSvg(59, 39, -48, 0.23) +
    hojaSvg(87, 53, 50, 0.21) + hojaSvg(83, 59, -42, 0.23) + hojaSvg(105, 74, 46, 0.17)));
  return <RhIlu src={src} className={className} />;
}

/** Colinas suaves de fondo */
function RhOlas({ rgb, className }: { rgb: string; className?: string }) {
  const src = ilustracion("olas" + rgb, () => envolverSvg(200, 60,
    `<path d="M0 60 C 30 14, 78 52, 120 26 S 178 22, 200 60 Z" fill="rgba(${rgb},0.20)"/>` +
    `<path d="M0 60 C 50 30, 110 64, 200 60 Z" fill="rgba(${rgb},0.14)"/>`, "none"));
  return <RhIlu src={src} className={className} />;
}

type TemaRh = "green" | "blue" | "red" | "amber" | "violet" | "teal";
type TonoRh = "green" | "red" | "blue" | "amber" | "slate";
interface StatRh { icon: React.ReactNode; label: string; value: string; tone: TonoRh; }

const RhTemaCtx = createContext<TemaRh>("green");

function RhEncabezado({ tema, logoUrl, nombre, nit, ciudad, titulo, periodo, generado, children }: {
  tema: TemaRh; logoUrl: string; nombre: string; nit: string; ciudad: string;
  titulo: string; periodo: string; generado: string; children?: React.ReactNode;
}) {
  return (
    <div className="rh-wrap">
      <RhTemaCtx.Provider value={tema}>
        <div className={`rh-card rh-t-${tema}`}>
          <header className="rh-head">
            <div className="rh-logo"><img src={logoUrl} alt="Logo" /></div>
            <span className="rh-sep" />
            <div className="rh-id">
              <h1 className="rh-empresa">{nombre}</h1>
              <p className="rh-nit">NIT {nit} · {ciudad}</p>
            </div>
            <div className="rh-meta">
              <span className="rh-badge"><span className="rh-dot" />{titulo}</span>
              {periodo && <p className="rh-periodo">Periodo: {periodo}</p>}
              <p className="rh-gen">Generado: {generado}</p>
            </div>
          </header>
          {children}
        </div>
      </RhTemaCtx.Provider>
    </div>
  );
}

function RhHero({ icon, label, sub, value, stats, tema }: {
  icon: React.ReactNode; label: string; sub: string; value: string; stats?: StatRh[]; tema?: TemaRh;
}) {
  const temaCtx = useContext(RhTemaCtx);
  const rgb = RGB_TEMA[tema ?? temaCtx];
  return (
    <div className={`rh-hero ${tema ? `rh-t-${tema}` : ""}`}>
      <RhOlas rgb={rgb} className="rh-ill-olas" />
      <RhRamita rgb={rgb} className="rh-ill-ramita" />
      <RhRama rgb={rgb} className="rh-ill-rama" />
      <div className="rh-hero-main">
        <span className="rh-hero-ico">{icon}</span>
        <div className="rh-hero-txt">
          <p className="rh-hero-label">{label}</p>
          <p className="rh-hero-sub">{sub}</p>
          <p className="rh-hero-val">{value}</p>
        </div>
      </div>
      {stats && stats.length > 0 && (
        <div className="rh-stats">
          {stats.map((st, i) => (
            <div key={i} className={`rh-stat rh-s-${st.tone}`}>
              <span className="rh-stat-ico">{st.icon}</span>
              <div>
                <p className="rh-stat-l">{st.label}:</p>
                <p className="rh-stat-v">{st.value}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RhKpi({ tone, icon, label, value, deco }: {
  tone: "blue" | "slate" | "red"; icon: React.ReactNode; label: string; value: string;
  deco: "rama-izq" | "olas" | "rama-der";
}) {
  const rgb = RGB_TEMA[tone];
  return (
    <div className={`rh-k rh-k-${tone}`}>
      {deco === "rama-izq" && <RhRamita rgb={rgb} className="rh-ill-k-izq" />}
      {deco === "rama-der" && <RhRamita rgb={rgb} className="rh-ill-k-der" />}
      {deco === "olas" && <RhOlas rgb={rgb} className="rh-ill-k-olas" />}
      <span className="rh-k-ico">{icon}</span>
      <div className="rh-k-txt">
        <p className="rh-k-label">{label}</p>
        <p className="rh-k-val">{value}</p>
      </div>
      <span className="rh-k-chev"><ChevronRight size={18} /></span>
    </div>
  );
}

export default function Reportes() {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const [tipoReporte, setTipoReporte] = useState("General");
  const [mes, setMes] = useState("");
  const [loading, setLoading] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const [datosReporte, setDatosReporte] = useState<ReporteData>(null);

  // ── Selector de reporte personalizado (reemplaza el <select> nativo) ──
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const [indiceActivo, setIndiceActivo] = useState(0);
  const selectorRef = useRef<HTMLDivElement>(null);

  const reporteActivo = REPORTES.find((r) => r.value === tipoReporte) ?? REPORTES[0];

  const seleccionarReporte = (value: string) => {
    setTipoReporte(value);
    setDatosReporte(null);
    setSelectorAbierto(false);
  };

  // Cierra el desplegable al hacer clic fuera de él
  useEffect(() => {
    if (!selectorAbierto) return;
    const onClickFuera = (e: MouseEvent) => {
      if (selectorRef.current && !selectorRef.current.contains(e.target as Node)) {
        setSelectorAbierto(false);
      }
    };
    document.addEventListener("mousedown", onClickFuera);
    return () => document.removeEventListener("mousedown", onClickFuera);
  }, [selectorAbierto]);

  // Resetea el índice activo (para navegación con teclado) al abrir
  useEffect(() => {
    if (selectorAbierto) {
      setIndiceActivo(Math.max(0, REPORTES.findIndex((r) => r.value === tipoReporte)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectorAbierto]);

  const onKeyDownSelector = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { setSelectorAbierto(false); return; }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndiceActivo((i) => Math.min(i + 1, REPORTES.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndiceActivo((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const r = REPORTES[indiceActivo];
      if (r) seleccionarReporte(r.value);
    }
  };

  const hoy = new Date();

  // ── Selector de período (mes/año) personalizado ──
  const [selectorMesAbierto, setSelectorMesAbierto] = useState(false);
  const [pickerAnio, setPickerAnio] = useState(hoy.getFullYear());
  const mesPickerRef = useRef<HTMLDivElement>(null);

  const abrirSelectorMes = () => {
    setPickerAnio(mes ? parseInt(mes.split("-")[0], 10) : hoy.getFullYear());
    setSelectorMesAbierto((v) => !v);
  };

  const elegirMes = (indiceMes: number) => {
    const valor = `${pickerAnio}-${String(indiceMes + 1).padStart(2, "0")}`;
    setMes(valor);
    setDatosReporte(null);
    setSelectorMesAbierto(false);
  };

  // Cierra el selector de mes al hacer clic fuera de él
  useEffect(() => {
    if (!selectorMesAbierto) return;
    const onClickFuera = (e: MouseEvent) => {
      if (mesPickerRef.current && !mesPickerRef.current.contains(e.target as Node)) {
        setSelectorMesAbierto(false);
      }
    };
    document.addEventListener("mousedown", onClickFuera);
    return () => document.removeEventListener("mousedown", onClickFuera);
  }, [selectorMesAbierto]);


  const fmt = (n: number) => `$${Math.abs(n).toLocaleString("es-CO")}`;
  // Porcentaje con un decimal y coma ("12,5%"); "—" si no hay con qué comparar
  const pct1 = (parte: number, total: number) => (total > 0 ? `${((parte / total) * 100).toFixed(1).replace(".", ",")}%` : "—");
  const anchoPct = (parte: number, total: number) => (total > 0 ? Math.min(100, (parte / total) * 100) : 0);
  const neg = (n: number) => n < 0;

  // Convierte "NOMBRE|$VALOR||NOMBRE|$VALOR" en una lista de items { nombre, valor }
  function parseConceptos(concepto: string | null | undefined, montoTotal?: number) {
    if (!concepto) return [];
    if (concepto.includes("|")) {
      return concepto.split("||").map((item) => {
        const [nombre, precio] = item.split("|");
        return { nombre: (nombre || "").trim(), valor: precio ? precio.replace("$", "").trim() : null };
      });
    }
    return [{ nombre: concepto, valor: montoTotal != null ? montoTotal.toLocaleString("es-CO") : null }];
  }

  // "T7-401" -> "7 - 401" o "7401", según el formato elegido en Configuración
  function formatUnidad(unidad: string | null | undefined) {
    if (!unidad) return "";
    const m = unidad.match(/^T?(\d+)-(.+)$/i);
    if (!m) return unidad;
    const [, torreNum, apto] = m;
    return formatearUnidad(torreNum, apto, config.formatoUnidad);
  }

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;

    // Misma tipografía que la vista previa: se copian a la pestaña de impresión
    // las reglas @font-face de la fuente del programa (con URL absoluta, porque la
    // pestaña se abre desde un blob: y las rutas relativas no resolverían).
    const familia = getComputedStyle(content).fontFamily;
    const nombresFuente = familia.split(",").map(f => f.trim().replace(/^["']|["']$/g, ""));
    let fontFaces = "";
    try {
      for (const hoja of Array.from(document.styleSheets)) {
        let reglas: CSSRuleList;
        try { reglas = hoja.cssRules; } catch { continue; } // hojas de otro dominio: no legibles
        for (const regla of Array.from(reglas)) {
          if (!(regla instanceof CSSFontFaceRule)) continue;
          const fam = regla.style.getPropertyValue("font-family").trim().replace(/^["']|["']$/g, "");
          if (!nombresFuente.includes(fam)) continue;
          fontFaces += regla.cssText.replace(/url\((["']?)([^)"']+)\1\)/g, (_m, _q, u) => {
            try { return `url("${new URL(u, hoja.href || document.baseURI).href}")`; } catch { return _m; }
          }) + "\n";
        }
      }
    } catch (err) {
      console.warn("No se pudieron copiar las fuentes a la impresión:", err);
    }

    // Pestaña nueva en vez de iframe oculto: window.print() bloquea el hilo
    // de JS de toda la pestaña, así que imprimir en una pestaña aparte evita
    // que el modal se congele mientras el equipo procesa la impresión.
    // Se espera a que la fuente termine de cargar antes de abrir el diálogo.
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8" /><title>Reporte Administrativo</title>
      <style>${fontFaces}</style>
      <style>${ESTILOS_IMPRESION}</style>
      <style>body { font-family: ${familia}; }</style>
    </head><body>${content.innerHTML}
    <script>
      window.onload = () => {
        const fuentes = document.fonts ? Promise.all(Array.from(document.fonts).map(f => f.load().catch(() => null))) : Promise.resolve();
        const listo = () => { window.focus(); window.print(); };
        fuentes.then(() => (document.fonts ? document.fonts.ready : null)).then(() => setTimeout(listo, 150), () => setTimeout(listo, 150));
      };
      window.onafterprint = () => { window.close(); };
    <\/script>
    </body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const ventana = window.open(url, "_blank");
    if (!ventana) console.warn("El navegador bloqueó la ventana de impresión (popup).");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  async function generarReporte() {
    setLoading(true);
    setDatosReporte(null);
    const TORRES_REQUERIDAS = ['Torre 5', 'Torre 6', 'Torre 7', 'Torre 8'];
    try {
      if (tipoReporte === "General" || tipoReporte === "Solo Ingresos" || tipoReporte === "Solo Egresos") {
        if (!mes) { setLoading(false); return alert("Selecciona un mes"); }
        const [anio, mesNum] = mes.split("-").map(Number);
        const primerDia = `${mes}-01`;
        const ultimoDia = `${mes}-${new Date(anio, mesNum, 0).getDate().toString().padStart(2, '0')}`;

        const [resIng, resEgr, pagosAnteriores, egresosAnteriores] = await Promise.all([
          supabase.from("pagos").select("*, residentes(nombre)").gte("fecha_pago", primerDia).lte("fecha_pago", ultimoDia).order('fecha_pago'),
          supabase.from("egresos").select("*").gte("fecha", primerDia).lte("fecha", ultimoDia).order('fecha'),
          supabase.from("pagos").select("monto_total").eq("metodo_pago", "Efectivo").lt("fecha_pago", primerDia),
          supabase.from("egresos").select("monto, metodo_pago").lt("fecha", primerDia),
        ]);

        const ingresos = resIng.data || [];
        const egresos = resEgr.data || [];
        const totalIngresos = ingresos.reduce((s, i) => s + Number(i.monto_total), 0);
        const totalEgresos = egresos.reduce((s, e) => s + Number(e.monto), 0);
        const ingresosBanco = ingresos.filter(i => i.metodo_pago === 'Transferencia').reduce((s, i) => s + Number(i.monto_total), 0);
        const ingresosEfectivoBruto = ingresos.filter(i => i.metodo_pago === 'Efectivo').reduce((s, i) => s + Number(i.monto_total), 0);
        const gastosEfectivo = egresos.filter(e => e.metodo_pago === 'Efectivo' || !e.metodo_pago).reduce((s, e) => s + Number(e.monto), 0);
        const efectivoAntAnterior =
          (pagosAnteriores.data?.reduce((s, p) => s + Number(p.monto_total), 0) || 0)
          - (egresosAnteriores.data?.filter(e => e.metodo_pago === 'Efectivo' || !e.metodo_pago).reduce((s, e) => s + Number(e.monto), 0) || 0);
        const efectivoAcumulado = (ingresosEfectivoBruto - gastosEfectivo) + efectivoAntAnterior;

        setDatosReporte({
          tipo: 'FINANCIERO', ingresos, egresos,
          summary: {
            totalIngresos, totalEgresos, saldoNeto: totalIngresos - totalEgresos,
            ingresosBanco, ingresosEfectivo: ingresosEfectivoBruto - gastosEfectivo,
            ingresosEfectivoBruto, gastosEfectivo,
            numIngresos: ingresos.length, numEgresos: egresos.length,
            efectivoAcumulado,
          }
        });
      } else if (tipoReporte === "Estado Cartera") {
        if (!mes) { setLoading(false); return alert("Selecciona un mes"); }
        const [anioC, mesNumC] = mes.split("-").map(Number);
        const ultimoDiaCorte = `${mes}-${new Date(anioC, mesNumC, 0).getDate().toString().padStart(2, '0')}`;

        const [resRes, deudasData] = await Promise.all([
          supabase.from("residentes").select("*").in('torre', TORRES_REQUERIDAS),
          fetchAllRows<any>(() => supabase.from("deudas_residentes").select("residente_id, saldo_pendiente, precio_m1, precio_m2, precio_m3, corte1, corte2, total_abonado, monto_original, fecha_vencimiento, causaciones_globales(mes_causado, tipo_cobro)")),
        ]);

        // Saldo pendiente a la fecha de corte = para cada deuda CAUSADA hasta ese mes
        // (inclusive), se toma su saldo_pendiente real (vía calcularValorDeudaHoy, la misma
        // fuente de verdad que usa la sección Deudores). Esto respeta los pagos ya aplicados
        // y los descuentos por pronto pago (tarifa m1) que reducen saldo_pendiente sin pasar
        // por monto_original — usar monto_original (que siempre guarda la tarifa m2/tardía)
        // generaba un "saldo fantasma" en quienes pagaban a tiempo.
        const saldoPorResidente: Record<number, number> = {};
        deudasData.forEach((d: any) => {
          const mesCausado = d.causaciones_globales?.mes_causado;
          const fechaPertenece = mesCausado ? `${mesCausado}-01` : d.fecha_vencimiento;
          if (fechaPertenece && fechaPertenece > ultimoDiaCorte) return; // aún no se había causado a la fecha de corte
          const saldoHoy = calcularValorDeudaHoy(d);
          if (saldoHoy > 0) {
            saldoPorResidente[d.residente_id] = (saldoPorResidente[d.residente_id] || 0) + saldoHoy;
          }
        });

        const enMora = (resRes.data || []).map(r => ({ ...r, saldoReal: saldoPorResidente[r.id] || 0 }))
          .filter(r => r.saldoReal > 0).sort((a, b) => a.torre.localeCompare(b.torre) || parseInt(a.apartamento) - parseInt(b.apartamento));

        setDatosReporte({ tipo: 'CARTERA', enMora, summary: { totalEnMora: enMora.reduce((acc, r) => acc + r.saldoReal, 0), unidadesEnMora: enMora.length } });
      } else if (tipoReporte === "Cartera por Concepto" || tipoReporte === "Cartera por Torre") {
        if (!mes) { setLoading(false); return alert("Selecciona un mes"); }
        const [anioK, mesNumK] = mes.split("-").map(Number);
        const ultimoDiaCorteK = `${mes}-${new Date(anioK, mesNumK, 0).getDate().toString().padStart(2, '0')}`;

        // Mismos datos y mismo criterio de saldo que "Estado de Cartera" (ver lib/carteraReportes.ts),
        // así el total de estos reportes coincide con el de ese.
        const [resK, deudasK] = await Promise.all([
          supabase.from("residentes").select("id, torre, apartamento, nombre").in('torre', TORRES_REQUERIDAS),
          fetchAllRows<any>(() => supabase.from("deudas_residentes").select("residente_id, concepto_nombre, es_interes, saldo_pendiente, precio_m1, precio_m2, precio_m3, corte1, corte2, total_abonado, monto_original, fecha_vencimiento, causaciones_globales(mes_causado, tipo_cobro, concepto_nombre)").order("id")),
        ]);
        if (resK.error) throw resK.error;
        const datos = construirCartera(deudasK, resK.data || [], ultimoDiaCorteK);
        setDatosReporte(tipoReporte === "Cartera por Concepto" ? { tipo: 'CARTERA_CONCEPTO', datos } : { tipo: 'CARTERA_TORRE', datos });
      } else if (tipoReporte === "Directorio Residentes") {
        const { data } = await supabase.from("residentes").select("*").in('torre', TORRES_REQUERIDAS).order('torre').order('apartamento');
        setDatosReporte({ tipo: 'CENSO', residentes: data || [] });
      } else if (tipoReporte === "Vehículos") {
        const ORDEN_TORRES: Record<string, number> = { "Torre 5": 0, "Torre 6": 1, "Torre 7": 2, "Torre 8": 3, "Torre 1": 4 };
        const { data } = await supabase.from("residentes").select("*").order('torre').order('apartamento');
        const todos = (data || []).sort((a, b) => {
          const oa = ORDEN_TORRES[a.torre] ?? 9;
          const ob = ORDEN_TORRES[b.torre] ?? 9;
          if (oa !== ob) return oa - ob;
          return parseInt(a.apartamento) - parseInt(b.apartamento);
        });
        const carros: any[] = [];
        const motos: any[] = [];
        const bicis: any[] = [];
        todos.forEach(r => {
          const unidad = `T${r.torre.slice(-1)}-${r.apartamento}`;
          for (let i = 0; i < (r.carros || 0); i++) carros.push({ ...r, unidad, vehiculo_num: i + 1 });
          for (let i = 0; i < (r.motos || 0); i++) motos.push({ ...r, unidad, vehiculo_num: i + 1 });
          for (let i = 0; i < (r.bicis || 0); i++) bicis.push({ ...r, unidad, vehiculo_num: i + 1 });
        });
        setDatosReporte({
          tipo: 'VEHICULOS', carros, motos, bicis,
          totalCarros: carros.length, totalMotos: motos.length, totalBicis: bicis.length,
        });
      }
    } catch (e) { alert("Error: " + (e as Error).message); }
    finally { setLoading(false); }
  }

  const needsMes = tipoReporte === "General" || tipoReporte.includes("Solo") || tipoReporte === "Estado Cartera" || tipoReporte === "Cartera por Concepto" || tipoReporte === "Cartera por Torre";

  // Encabezado de cada reporte: cabecera del conjunto + tarjetas de resumen
  const renderEncabezado = (d: NonNullable<ReporteData>) => {
    const comunes = {
      logoUrl: config.logoUrl, nombre: config.nombreConjunto, nit: config.nit, ciudad: config.ciudad,
      titulo: reporteActivo.label, periodo: mes ? periodoBonito(mes) : "", generado: fechaGeneracion(),
    };

    if (d.tipo === 'FINANCIERO' && tipoReporte === "General") {
      const sm = d.summary;
      const esNeg = neg(sm.efectivoAcumulado);
      const gastosTransf = sm.totalEgresos - sm.gastosEfectivo;
      const stats: StatRh[] = [
        { icon: <ArrowUpRight size={17} />, label: "Ingresos este mes", value: fmt(sm.ingresosEfectivoBruto), tone: "green" },
        { icon: <ArrowDownRight size={17} />, label: "Gastos efectivo", value: fmt(sm.gastosEfectivo), tone: "red" },
        ...(gastosTransf > 0 ? [{ icon: <CreditCard size={17} />, label: "Gastos transf.", value: fmt(gastosTransf), tone: "blue" as TonoRh }] : []),
      ];
      return (
        <RhEncabezado tema="green" {...comunes}>
          <RhHero
            tema={esNeg ? "red" : undefined}
            icon={<Wallet size={28} />}
            label="Efectivo en caja — acumulado histórico"
            sub="Dinero físico disponible"
            value={`${esNeg ? "−" : ""}${fmt(sm.efectivoAcumulado)}`}
            stats={stats}
          />
          <div className="rh-kpis">
            <RhKpi deco="rama-izq" tone="blue" icon={<Landmark size={22} />} label="Bancos · Transferencias" value={fmt(sm.ingresosBanco)} />
            <RhKpi deco="olas" tone="slate" icon={<Coins size={22} />} label="Ingresos brutos del mes" value={fmt(sm.totalIngresos)} />
            <RhKpi deco="rama-der" tone="red" icon={<TrendingDown size={22} />} label="Total egresos del mes" value={fmt(sm.totalEgresos)} />
          </div>
        </RhEncabezado>
      );
    }

    if (d.tipo === 'FINANCIERO' && tipoReporte === "Solo Ingresos") {
      const sm = d.summary;
      return (
        <RhEncabezado tema="blue" {...comunes}>
          <RhHero
            icon={<Coins size={28} />}
            label="Total ingresos — todos los métodos"
            sub="Pagos recibidos en el periodo"
            value={fmt(sm.totalIngresos)}
            stats={[
              { icon: <Banknote size={17} />, label: "Pagos en efectivo", value: fmt(sm.ingresosEfectivoBruto), tone: "green" },
              { icon: <Landmark size={17} />, label: "Transferencias", value: fmt(sm.ingresosBanco), tone: "blue" },
              { icon: <Receipt size={17} />, label: "Recibos emitidos", value: String(sm.numIngresos), tone: "slate" },
            ]}
          />
        </RhEncabezado>
      );
    }

    if (d.tipo === 'FINANCIERO' && tipoReporte === "Solo Egresos") {
      const sm = d.summary;
      return (
        <RhEncabezado tema="red" {...comunes}>
          <RhHero
            icon={<TrendingDown size={28} />}
            label="Gastos del periodo"
            sub="Total egresos registrados"
            value={fmt(sm.totalEgresos)}
            stats={[
              { icon: <Receipt size={17} />, label: "Comprobantes de egreso", value: String(sm.numEgresos), tone: "slate" },
              { icon: <Banknote size={17} />, label: "Gastos en efectivo", value: fmt(sm.gastosEfectivo), tone: "green" },
              { icon: <CreditCard size={17} />, label: "Gastos transf.", value: fmt(sm.totalEgresos - sm.gastosEfectivo), tone: "blue" },
            ]}
          />
        </RhEncabezado>
      );
    }

    if (d.tipo === 'CARTERA') {
      return (
        <RhEncabezado tema="amber" {...comunes}>
          <RhHero
            icon={<AlertTriangle size={28} />}
            label="Cartera morosa total"
            sub="Deuda acumulada con mora"
            value={fmt(d.summary.totalEnMora)}
            stats={[
              { icon: <Building2 size={17} />, label: "Unidades en mora", value: String(d.summary.unidadesEnMora), tone: "amber" },
            ]}
          />
        </RhEncabezado>
      );
    }

    if (d.tipo === 'CARTERA_CONCEPTO') {
      const { total, detalle, unidadesEnMora, obligaciones } = d.datos;
      return (
        <RhEncabezado tema="amber" {...comunes}>
          <RhHero
            icon={<Layers size={28} />}
            label="Cartera total por concepto"
            sub="Detalle de lo que debe cada unidad, por torre"
            value={fmt(total)}
            stats={[
              { icon: <Layers size={17} />, label: "Torres con deuda", value: String(detalle.filter((t) => t.unidades.length > 0).length), tone: "amber" },
              { icon: <Building2 size={17} />, label: "Unidades en mora", value: String(unidadesEnMora), tone: "slate" },
              { icon: <Receipt size={17} />, label: "Obligaciones pendientes", value: String(obligaciones), tone: "red" },
            ]}
          />
        </RhEncabezado>
      );
    }

    if (d.tipo === 'CARTERA_TORRE') {
      const { total, porTorre, unidadesEnMora, unidadesTotales } = d.datos;
      const mayor = [...porTorre].sort((a, b) => b.saldo - a.saldo)[0];
      return (
        <RhEncabezado tema="amber" {...comunes}>
          <RhHero
            icon={<Building2 size={28} />}
            label="Cartera total por torre"
            sub="Saldo pendiente de cada torre"
            value={fmt(total)}
            stats={[
              { icon: <AlertTriangle size={17} />, label: "Torre con mayor cartera", value: mayor && mayor.saldo > 0 ? mayor.torre : "—", tone: "red" },
              { icon: <Building2 size={17} />, label: "Unidades en mora", value: `${unidadesEnMora} de ${unidadesTotales}`, tone: "amber" },
              { icon: <Layers size={17} />, label: "Morosidad global", value: pct1(unidadesEnMora, unidadesTotales), tone: "slate" },
            ]}
          />
        </RhEncabezado>
      );
    }

    if (d.tipo === 'CENSO') {
      return (
        <RhEncabezado tema="violet" {...comunes}>
          <RhHero
            icon={<Users size={28} />}
            label="Total residentes"
            sub="Directorio completo de residentes"
            value={String(d.residentes.length)}
            stats={[
              { icon: <Building2 size={17} />, label: "Torres", value: "5 · 6 · 7 · 8", tone: "slate" },
            ]}
          />
        </RhEncabezado>
      );
    }

    // VEHICULOS
    if (d.tipo !== 'VEHICULOS') return null;
    return (
      <RhEncabezado tema="teal" {...comunes}>
        <RhHero
          icon={<Car size={28} />}
          label="Vehículos registrados"
          sub="Carros, motos y bicicletas"
          value={String(d.totalCarros + d.totalMotos + d.totalBicis)}
          stats={[
            { icon: <CarIcon size={17} />, label: "Carros", value: String(d.totalCarros), tone: "blue" },
            { icon: <MotoIcon size={17} />, label: "Motos", value: String(d.totalMotos), tone: "amber" },
            { icon: <BikeIcon size={17} />, label: "Bicicletas", value: String(d.totalBicis), tone: "green" },
          ]}
        />
      </RhEncabezado>
    );
  };

  /* ── Sub-componentes reutilizables (solo para la vista web) ── */
  const WebTableHead = ({ cols }: { cols: { label: string; right?: boolean }[] }) => (
    <thead>
      <tr className="bg-[#111114]">
        {cols.map((c, i) => (
          <th key={i} className={`py-2 px-2 text-[8px] font-black uppercase tracking-widest text-white ${c.right ? "text-right" : ""}`}>
            {c.label}
          </th>
        ))}
      </tr>
    </thead>
  );

  // Igual que WebTableHead, pero marca las columnas numéricas con la clase "r": en la hoja impresa
  // solo llegan los estilos "rpt-*" (no los de Tailwind), y ahí "r" es lo que alinea a la derecha.
  const CabeceraTabla = ({ cols }: { cols: { label: string; right?: boolean }[] }) => (
    <thead>
      <tr className="bg-[#111114]">
        {cols.map((c, i) => (
          <th key={i} className={`py-2 px-2 text-[8px] font-black uppercase tracking-widest text-white ${c.right ? "text-right r" : ""}`}>
            {c.label}
          </th>
        ))}
      </tr>
    </thead>
  );

  // Barrita de participación (usa estilos en línea para que también salga al imprimir)
  const BarraPct = ({ parte, total }: { parte: number; total: number }) => (
    <div style={{ height: 3, marginTop: 3, marginLeft: "auto", width: "100%", maxWidth: 90, background: "#e2e8f0" }}>
      <div style={{ height: 3, width: `${anchoPct(parte, total)}%`, background: "#111114" }} />
    </div>
  );

  const SecTitle = ({ dot, children }: { dot?: "green" | "red" | "blue"; children: React.ReactNode }) => (
    <h3 className="text-[9px] font-black uppercase text-slate-900 tracking-widest mb-2 pb-2 border-b-2 border-slate-900 flex items-center gap-2">
      {dot && (
        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${dot === "green" ? "bg-green-600" : dot === "red" ? "bg-red-600" : "bg-blue-600"}`} />
      )}
      {children}
    </h3>
  );

  return (
    <div className="w-full max-w-none space-y-4 sm:space-y-6 pb-24 font-sans text-slate-800" style={{ ["--accent" as any]: acento }}>

      {/* ── PANEL DE CONTROLES ── */}
      <section className={`no-print relative rounded-2xl ${SOMBRA_OSCURA}`} style={{ background: FONDO_PANEL }}>
        {/* Encabezado (las hojas nacen del borde inferior, igual que en Ingresos) */}
        <div className="relative overflow-hidden rounded-t-2xl flex items-center gap-3 sm:gap-3.5 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.08]">
          <HojasMarca color={acento} className="bottom-0 right-0 h-[80%] sm:h-full opacity-60" />
          <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
            <PieChart size={19} className="text-[#111114]" />
          </div>
          <span className="relative w-px h-8 bg-white/10 shrink-0 hidden sm:block" />
          <div className="relative min-w-0">
            <h2 className="text-white font-bold text-[15px] sm:text-lg tracking-normal leading-tight truncate">Centro de Reportes</h2>
            <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-1 truncate">Informes y estadísticas de la propiedad horizontal</p>
          </div>
        </div>

        {/* Filtros */}
        <div className="relative p-2.5 sm:p-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            {/* ── Selector de tipo de reporte (personalizado) ── */}
            <div className="relative w-full sm:flex-1" ref={selectorRef} onKeyDown={onKeyDownSelector}>
              <button
                type="button"
                onClick={() => setSelectorAbierto((v) => !v)}
                aria-haspopup="listbox"
                aria-expanded={selectorAbierto}
                className="w-full h-11 sm:h-10 bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.07] text-white px-3.5 sm:px-3 rounded-xl text-xs font-black outline-none focus:ring-2 transition-all flex items-center gap-2.5"
                style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.5) }}
              >
                <span className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: hexToRgba(acento, 0.18), color: acento }}>
                  <reporteActivo.icon size={13} />
                </span>
                <span className="flex-1 text-left truncate">{reporteActivo.label}</span>
                <ChevronDown size={15} className={`flex-shrink-0 text-slate-400 transition-transform duration-200 ${selectorAbierto ? "rotate-180" : ""}`} />
              </button>

              {selectorAbierto && (
                <div className="absolute z-30 mt-2 w-full sm:min-w-[340px] border border-white/10 rounded-xl shadow-2xl overflow-hidden animate-[fadeIn_0.12s_ease-out]" style={{ background: "#0d1117" }}>
                  <div role="listbox" className="max-h-80 overflow-y-auto py-1.5">
                    {REPORTES.map((r, idx) => {
                      const activo = idx === indiceActivo;
                      const seleccionado = r.value === tipoReporte;
                      const Icon = r.icon;
                      return (
                        <button
                          key={r.value}
                          type="button"
                          role="option"
                          aria-selected={seleccionado}
                          onMouseEnter={() => setIndiceActivo(idx)}
                          onClick={() => seleccionarReporte(r.value)}
                          className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left transition-colors duration-100"
                          style={activo ? { backgroundColor: acento } : undefined}
                        >
                          <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors"
                            style={activo
                              ? { backgroundColor: "rgba(0,0,0,0.18)", color: "#111114" }
                              : { backgroundColor: hexToRgba(acento, 0.15), color: acento }}>
                            <Icon size={15} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className={`block text-[11.5px] font-black truncate ${activo ? "text-slate-900" : "text-white"}`}>{r.label}</span>
                            <span className={`block text-[10px] font-medium truncate ${activo ? "text-slate-900/70" : "text-slate-400"}`}>{r.desc}</span>
                          </span>
                          {seleccionado && (
                            <Check size={15} className="flex-shrink-0" style={{ color: activo ? "#111114" : acento }} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-2 sm:contents">
              {needsMes && (
                <div className="static sm:relative flex-1 sm:flex-none" ref={mesPickerRef}>
                  <button
                    type="button"
                    onClick={abrirSelectorMes}
                    aria-haspopup="dialog"
                    aria-expanded={selectorMesAbierto}
                    className="w-full sm:w-auto h-11 sm:h-10 flex items-center justify-center gap-2 px-3 sm:px-5 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-widest active:scale-95 transition-opacity hover:opacity-90 whitespace-nowrap"
                    style={{ backgroundColor: acento, color: "#111114" }}
                  >
                    <CalendarClock size={15} />
                    {mes ? periodoLabel(mes) : "Elegir mes"}
                  </button>

                  {selectorMesAbierto && (
                    <div className="absolute z-30 mt-2 inset-x-2.5 sm:inset-x-auto sm:left-0 sm:w-64 border border-white/10 rounded-xl shadow-2xl p-3 animate-[fadeIn_0.12s_ease-out]" style={{ background: "#0d1117" }}>
                      <div className="flex items-center justify-between mb-3 px-1">
                        <button type="button" onClick={() => setPickerAnio((a) => a - 1)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors">
                          <ChevronLeft size={16} />
                        </button>
                        <span className="text-white font-black text-sm tabular-nums">{pickerAnio}</span>
                        <button type="button" onClick={() => setPickerAnio((a) => a + 1)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors">
                          <ChevronRight size={16} />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {MESES.map((m, i) => {
                          const valor = `${pickerAnio}-${String(i + 1).padStart(2, "0")}`;
                          const seleccionado = mes === valor;
                          return (
                            <button
                              key={m}
                              type="button"
                              onClick={() => elegirMes(i)}
                              className="py-2 rounded-lg text-[10px] font-black uppercase transition-colors"
                              style={seleccionado ? { backgroundColor: acento, color: "#111114" } : { backgroundColor: "rgba(255,255,255,0.05)", color: "#cbd5e1" }}
                              onMouseEnter={(e) => { if (!seleccionado) e.currentTarget.style.backgroundColor = hexToRgba(acento, 0.25); }}
                              onMouseLeave={(e) => { if (!seleccionado) e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.05)"; }}
                            >
                              {m.slice(0, 3)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <button onClick={generarReporte} disabled={loading}
                className="flex-1 sm:flex-none sm:w-auto h-11 sm:h-10 text-slate-900 px-5 sm:px-6 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-widest active:scale-95 disabled:opacity-30 flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
                style={{ backgroundColor: acento }}>
                {loading ? <Loader2 className="animate-spin" size={16} /> : "GENERAR"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── RESULTADO ── */}
      {datosReporte && (
        <div className="w-full">
          <div className={`w-full bg-white rounded-2xl overflow-hidden border border-slate-100 ${SOMBRA_OSCURA}`}>

            {/* Barra de acciones: solo Imprimir */}
            <div className="no-print relative overflow-hidden flex items-center justify-between gap-3 px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-white/[0.08]" style={{ background: FONDO_OSCURO }}>
              <HojasMarca color={acento} className="bottom-0 right-0 h-full opacity-50" />
              <div className="relative flex items-center gap-2.5 min-w-0">
                <span className="w-1 h-4 rounded-full shrink-0" style={{ backgroundColor: acento }} />
                <p className="text-[12px] sm:text-sm font-bold text-white truncate">{reporteActivo.label}</p>
              </div>
              <button onClick={handlePrint}
                className="relative shrink-0 px-4 sm:px-5 h-10 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 active:scale-95 hover:opacity-90"
                style={{ backgroundColor: acento, color: "#111114" }}>
                <Printer size={14} /> Imprimir
              </button>
            </div>

            {/* ══ CONTENIDO IMPRIMIBLE ══
                IMPORTANTE: Las clases CSS aquí son las de Tailwind (para la vista web).
                Los estilos de impresión usan las clases "rpt-*", "kpi-*", etc. del ESTILOS_IMPRESION,
                inyectadas SOLO dentro del iframe de impresión — las clases Tailwind (grid-cols-*,
                overflow-x-auto, etc.) de aquí abajo son 100% seguras de tocar para el responsive
                de pantalla porque nunca llegan al PDF impreso. */}
            <div ref={printRef} className="bg-white text-slate-900 p-4 xs:p-5 sm:p-10">

              {/* ── ENCABEZADO (cabecera + resumen) ── */}
              <style dangerouslySetInnerHTML={{ __html: ESTILOS_ENCABEZADO }} />
              {renderEncabezado(datosReporte)}

              {/* ══════════════════════════════════════════
                  BALANCE CONSOLIDADO
              ══════════════════════════════════════════ */}
              {datosReporte.tipo === 'FINANCIERO' && tipoReporte === "General" && (
                <div className="space-y-8">

                  {/* Ingresos en Efectivo, luego Egresos — una sola columna */}
                  <div className="space-y-7">

                    {/* Ingresos en Efectivo */}
                    <div>
                      <div className="sec-title">
                        <span className="dot dot-green w-2 h-2 rounded-full bg-green-600" />
                        Ingresos en Efectivo
                      </div>
                      <div className="overflow-x-auto -mx-1 sm:mx-0">
                        <table className="w-full min-w-[560px] text-left border-collapse">
                          <WebTableHead cols={[{ label: "Recibo" }, { label: "Unidad" }, { label: "Titular" }, { label: "Concepto" }, { label: "Monto", right: true }]} />
                          <tbody>
                            {datosReporte.ingresos.filter(i => i.metodo_pago === 'Efectivo').length === 0 ? (
                              <tr><td colSpan={5} className="py-4 text-center text-[9.5px] text-slate-500 italic">Sin ingresos en efectivo</td></tr>
                            ) : (
                              [...datosReporte.ingresos]
                                .filter(i => i.metodo_pago === 'Efectivo')
                                .sort((a, b) => Number(a.numero_recibo) - Number(b.numero_recibo))
                                .map((i, idx) => (
                                  <tr key={i.id} className={`ingreso-row ${idx % 2 !== 0 ? 'alt bg-slate-50' : ''}`}>
                                    <td className="py-2 px-2 text-[9px] font-bold text-slate-600">RC-{i.numero_recibo}</td>
                                    <td className="py-2 px-2 text-[9px] font-black text-slate-900">{formatUnidad(i.unidad)}</td>
                                    <td className="py-2 px-2 text-[9px] uppercase text-slate-700">{i.residentes?.nombre}</td>
                                    <td className="py-2 px-2">
                                      <div className="rpt-concepto-list flex flex-col gap-1">
                                        {parseConceptos(i.concepto_texto, Number(i.monto_total)).map((c, ci) => (
                                          <div key={ci} className="rpt-concepto-item flex items-baseline justify-between gap-2.5">
                                            <span className="cn text-[9px] text-slate-700 uppercase">{c.nombre}</span>
                                            {c.valor && <span className="cv text-[9px] text-slate-500 font-bold tabular-nums flex-shrink-0">${c.valor}</span>}
                                          </div>
                                        ))}
                                      </div>
                                    </td>
                                    <td className="py-2 px-2 text-[9px] font-black text-green-900 tabular-nums text-right">{fmt(Number(i.monto_total))}</td>
                                  </tr>
                                ))
                            )}
                          </tbody>
                          <tfoot>
                            <tr className="border-t-2 border-slate-900">
                              <td colSpan={4} className="pt-2 px-2 text-[8px] font-black uppercase text-slate-700 tracking-widest text-right">Subtotal Efectivo:</td>
                              <td className="pt-2 px-2 text-[10px] font-black text-green-900 tabular-nums text-right">
                                {fmt(datosReporte.ingresos.filter(i => i.metodo_pago === 'Efectivo').reduce((s, i) => s + Number(i.monto_total), 0))}
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>

                    {/* Egresos */}
                    <div>
                      <div className="sec-title">
                        <span className="dot dot-red w-2 h-2 rounded-full bg-red-600" />
                        Egresos del Periodo
                      </div>
                      <div className="overflow-x-auto -mx-1 sm:mx-0">
                        <table className="w-full min-w-[560px] text-left border-collapse">
                          <WebTableHead cols={[{ label: "No." }, { label: "Fecha" }, { label: "Tercero" }, { label: "Descripción" }, { label: "Monto", right: true }]} />
                          <tbody>
                            {datosReporte.egresos.length === 0 ? (
                              <tr><td colSpan={5} className="py-4 text-center text-[9.5px] text-slate-500 italic">Sin egresos en este periodo</td></tr>
                            ) : (
                              [...datosReporte.egresos]
                                .sort((a, b) => Number(a.recibo_n) - Number(b.recibo_n))
                                .map((e, idx) => (
                                  <tr key={e.id} className={`ingreso-row ${idx % 2 !== 0 ? 'alt bg-slate-50' : ''}`}>
                                    <td className="py-2 px-2 text-[9px] font-bold text-slate-600">CE-{e.recibo_n}</td>
                                    <td className="py-2 px-2 text-[9px] text-slate-600">{e.fecha}</td>
                                    <td className="py-2 px-2 text-[9px] font-black text-slate-900 uppercase">{e.pagado_a}</td>
                                    <td className="py-2 px-2">
                                      <div className="rpt-concepto-list flex flex-col gap-1">
                                        {parseConceptos(e.concepto, Number(e.monto)).map((c, ci) => (
                                          <div key={ci} className="rpt-concepto-item flex items-baseline justify-between gap-2.5">
                                            <span className="cn text-[9px] text-slate-700 uppercase italic">{c.nombre}</span>
                                            {c.valor && <span className="cv text-[9px] text-slate-500 font-bold tabular-nums flex-shrink-0">${c.valor}</span>}
                                          </div>
                                        ))}
                                      </div>
                                    </td>
                                    <td className="py-2 px-2 text-[9px] font-black text-red-900 tabular-nums text-right">{fmt(Number(e.monto))}</td>
                                  </tr>
                                ))
                            )}
                          </tbody>
                          <tfoot>
                            <tr className="border-t-2 border-slate-900">
                              <td colSpan={4} className="pt-2 px-2 text-[8px] font-black uppercase text-slate-700 tracking-widest text-right">Total Egresos:</td>
                              <td className="pt-2 px-2 text-[10px] font-black text-red-900 tabular-nums text-right">{fmt(datosReporte.summary.totalEgresos)}</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ══════════════════════════════════════════
                  SOLO INGRESOS
              ══════════════════════════════════════════ */}
              {datosReporte.tipo === 'FINANCIERO' && tipoReporte === "Solo Ingresos" && (
                <div className="space-y-7">

                  {/* Efectivo, luego Transferencias — una sola columna */}
                  <div className="space-y-7">
                    <div>
                      <div className="sec-title">
                        <span className="dot dot-green w-2 h-2 rounded-full bg-green-600" />
                        Ingresos en Efectivo
                      </div>
                      <div className="overflow-x-auto -mx-1 sm:mx-0">
                        <table className="w-full min-w-[560px] text-left border-collapse">
                          <WebTableHead cols={[{ label: "Recibo" }, { label: "Unidad" }, { label: "Titular" }, { label: "Concepto" }, { label: "Monto", right: true }]} />
                          <tbody>
                            {datosReporte.ingresos.filter(i => i.metodo_pago === 'Efectivo').length === 0 ? (
                              <tr><td colSpan={5} className="py-4 text-center text-[9.5px] text-slate-500 italic">Sin registros</td></tr>
                            ) : (
                              [...datosReporte.ingresos]
                                .filter(i => i.metodo_pago === 'Efectivo')
                                .sort((a, b) => Number(a.numero_recibo) - Number(b.numero_recibo))
                                .map((i, idx) => (
                                  <tr key={i.id} className={`ingreso-row ${idx % 2 !== 0 ? 'alt bg-slate-50' : ''}`}>
                                    <td className="py-2 px-2 text-[9px] font-bold text-slate-600">RC-{i.numero_recibo}</td>
                                    <td className="py-2 px-2 text-[9px] font-black text-slate-900">{formatUnidad(i.unidad)}</td>
                                    <td className="py-2 px-2 text-[9px] uppercase text-slate-700">{i.residentes?.nombre}</td>
                                    <td className="py-2 px-2">
                                      <div className="rpt-concepto-list flex flex-col gap-1">
                                        {parseConceptos(i.concepto_texto, Number(i.monto_total)).map((c, ci) => (
                                          <div key={ci} className="rpt-concepto-item flex items-baseline justify-between gap-2.5">
                                            <span className="cn text-[9px] text-slate-700 uppercase">{c.nombre}</span>
                                            {c.valor && <span className="cv text-[9px] text-slate-500 font-bold tabular-nums flex-shrink-0">${c.valor}</span>}
                                          </div>
                                        ))}
                                      </div>
                                    </td>
                                    <td className="py-2 px-2 text-[9px] font-black text-green-900 tabular-nums text-right">{fmt(Number(i.monto_total))}</td>
                                  </tr>
                                ))
                            )}
                          </tbody>
                          <tfoot>
                            <tr className="border-t-2 border-slate-900">
                              <td colSpan={4} className="pt-2 px-2 text-[8px] font-black uppercase text-slate-700 text-right">Subtotal:</td>
                              <td className="pt-2 px-2 text-[10px] font-black text-green-900 tabular-nums text-right">
                                {fmt(datosReporte.ingresos.filter(i => i.metodo_pago === 'Efectivo').reduce((s, i) => s + Number(i.monto_total), 0))}
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>

                    <div>
                      <div className="sec-title">
                        <span className="dot dot-blue w-2 h-2 rounded-full bg-blue-700" />
                        Ingresos por Transferencia
                      </div>
                      <div className="overflow-x-auto -mx-1 sm:mx-0">
                        <table className="w-full min-w-[560px] text-left border-collapse">
                          <WebTableHead cols={[{ label: "Recibo" }, { label: "Unidad" }, { label: "Titular" }, { label: "Concepto" }, { label: "Monto", right: true }]} />
                          <tbody>
                            {datosReporte.ingresos.filter(i => i.metodo_pago === 'Transferencia').length === 0 ? (
                              <tr><td colSpan={5} className="py-4 text-center text-[9.5px] text-slate-500 italic">Sin registros</td></tr>
                            ) : (
                              [...datosReporte.ingresos]
                                .filter(i => i.metodo_pago === 'Transferencia')
                                .sort((a, b) => Number(a.numero_recibo) - Number(b.numero_recibo))
                                .map((i, idx) => (
                                  <tr key={i.id} className={`ingreso-row ${idx % 2 !== 0 ? 'alt bg-slate-50' : ''}`}>
                                    <td className="py-2 px-2 text-[9px] font-bold text-slate-600">RC-{i.numero_recibo}</td>
                                    <td className="py-2 px-2 text-[9px] font-black text-slate-900">{formatUnidad(i.unidad)}</td>
                                    <td className="py-2 px-2 text-[9px] uppercase text-slate-700">{i.residentes?.nombre}</td>
                                    <td className="py-2 px-2">
                                      <div className="rpt-concepto-list flex flex-col gap-1">
                                        {parseConceptos(i.concepto_texto, Number(i.monto_total)).map((c, ci) => (
                                          <div key={ci} className="rpt-concepto-item flex items-baseline justify-between gap-2.5">
                                            <span className="cn text-[9px] text-slate-700 uppercase">{c.nombre}</span>
                                            {c.valor && <span className="cv text-[9px] text-slate-500 font-bold tabular-nums flex-shrink-0">${c.valor}</span>}
                                          </div>
                                        ))}
                                      </div>
                                    </td>
                                    <td className="py-2 px-2 text-[9px] font-black text-blue-900 tabular-nums text-right">{fmt(Number(i.monto_total))}</td>
                                  </tr>
                                ))
                            )}
                          </tbody>
                          <tfoot>
                            <tr className="border-t-2 border-slate-900">
                              <td colSpan={4} className="pt-2 px-2 text-[8px] font-black uppercase text-slate-700 text-right">Subtotal:</td>
                              <td className="pt-2 px-2 text-[10px] font-black text-blue-900 tabular-nums text-right">
                                {fmt(datosReporte.ingresos.filter(i => i.metodo_pago === 'Transferencia').reduce((s, i) => s + Number(i.monto_total), 0))}
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ══════════════════════════════════════════
                  SOLO EGRESOS
              ══════════════════════════════════════════ */}
              {datosReporte.tipo === 'FINANCIERO' && tipoReporte === "Solo Egresos" && (
                <div className="space-y-7">

                  {/* Tabla egresos completa */}
                  <div>
                    <div className="sec-title">
                      <span className="dot dot-red w-2 h-2 rounded-full bg-red-600" />
                      Detalle de Egresos
                    </div>
                    <div className="overflow-x-auto -mx-1 sm:mx-0">
                      <table className="w-full min-w-[680px] text-left border-collapse">
                        <WebTableHead cols={[
                          { label: "Gasto No." }, { label: "Fecha" }, { label: "Tercero" }, { label: "Descripción" }, { label: "Método" }, { label: "Monto", right: true }
                        ]} />
                        <tbody>
                          {[...datosReporte.egresos]
                            .sort((a, b) => Number(a.recibo_n) - Number(b.recibo_n))
                            .map((e, i) => (
                              <tr key={e.id} className={`ingreso-row ${i % 2 !== 0 ? 'alt bg-slate-50' : ''}`}>
                                <td className="py-2.5 px-2 text-[9px] font-bold text-slate-600">CE-{e.recibo_n}</td>
                                <td className="py-2.5 px-2 text-[9px] text-slate-600">{e.fecha}</td>
                                <td className="py-2.5 px-2 text-[9px] font-black text-slate-900 uppercase">{e.pagado_a}</td>
                                <td className="py-2.5 px-2">
                                  <div className="rpt-concepto-list flex flex-col gap-1">
                                    {parseConceptos(e.concepto, Number(e.monto)).map((c, ci) => (
                                      <div key={ci} className="rpt-concepto-item flex items-baseline justify-between gap-2.5">
                                        <span className="cn text-[9px] text-slate-700 uppercase italic">{c.nombre}</span>
                                        {c.valor && <span className="cv text-[9px] text-slate-500 font-bold tabular-nums flex-shrink-0">${c.valor}</span>}
                                      </div>
                                    ))}
                                  </div>
                                </td>
                                <td className="py-2.5 px-2 text-[9px] text-slate-600">{e.metodo_pago || 'Efectivo'}</td>
                                <td className="py-2.5 px-2 text-[9px] font-black text-red-900 tabular-nums text-right">{fmt(Number(e.monto))}</td>
                              </tr>
                            ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t-2 border-slate-900">
                            <td colSpan={5} className="pt-2 px-2 text-[8px] font-black uppercase text-slate-700 tracking-widest text-right">Total Egresos:</td>
                            <td className="pt-2 px-2 text-sm font-black text-red-900 tabular-nums text-right">{fmt(datosReporte.summary.totalEgresos)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ══════════════════════════════════════════
                  ESTADO CARTERA
              ══════════════════════════════════════════ */}
              {datosReporte.tipo === 'CARTERA' && (
                <section className="space-y-7">

                  {/* Listado completo — una sola columna */}
                  <div>
                    <div className="sec-title">
                      <span className="dot dot-red w-2 h-2 rounded-full bg-red-600" />
                      Listado de Morosos
                    </div>
                    <div className="overflow-x-auto -mx-1 sm:mx-0">
                      <table className="w-full min-w-[480px] text-left border-collapse">
                        <WebTableHead cols={[{ label: "Unidad" }, { label: "Titular" }, { label: "Teléfono" }, { label: "Deuda", right: true }]} />
                        <tbody>
                          {datosReporte.enMora.map((r, i) => (
                            <tr key={r.id} className={i % 2 !== 0 ? 'alt bg-slate-50' : ''}>
                              <td className="py-2 px-2 text-[9px] font-black text-slate-900">{formatUnidad(`T${r.torre.slice(-1)}-${r.apartamento}`)}</td>
                              <td className="py-2 px-2 text-[9px] uppercase text-slate-800">{r.nombre}</td>
                              <td className="py-2 px-2 text-[9px] text-slate-600">{r.celular || '--'}</td>
                              <td className="py-2 px-2 text-[9px] font-black text-red-900 tabular-nums text-right">${r.saldoReal.toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}

              {/* ══════════════════════════════════════════
                  CARTERA POR CONCEPTO
              ══════════════════════════════════════════ */}
              {datosReporte.tipo === 'CARTERA_CONCEPTO' && (() => {
                const { detalle, total } = datosReporte.datos;
                const torresConDeuda = detalle.filter((t) => t.unidades.length > 0);
                if (torresConDeuda.length === 0) {
                  return <p className="text-center text-[9.5px] text-slate-500 italic py-6">No hay cartera pendiente a la fecha de corte.</p>;
                }
                // Cada torre es un bloque: al imprimir, la Torre 5 ocupa una o varias hojas y la
                // siguiente arranca siempre en hoja nueva (ver .rpt-torre-bloque en ESTILOS_IMPRESION).
                return (
                  <section className="space-y-8">
                    {torresConDeuda.map((t, ti) => (
                      <div key={t.torre} className="rpt-torre-bloque">
                        <div className="overflow-x-auto -mx-1 sm:mx-0">
                          <table className="rpt-cartera-det w-full min-w-[540px] text-left border-collapse">
                            <thead>
                              <tr>
                                <th colSpan={4} className="rpt-torre-th py-2 px-2 text-[10px] font-black uppercase tracking-[0.14em] text-slate-900 bg-slate-200">
                                  {t.torre} <span className="font-bold text-slate-600 tracking-wider">· {t.unidades.length} {t.unidades.length === 1 ? "unidad" : "unidades"} en mora</span>
                                </th>
                              </tr>
                              <tr className="bg-[#111114]">
                                <th className="py-2 px-2 text-[8px] font-black uppercase tracking-widest text-white" style={{ width: "13%" }}>Torre - Apto</th>
                                <th className="py-2 px-2 text-[8px] font-black uppercase tracking-widest text-white" style={{ width: "27%" }}>Propietario</th>
                                <th className="py-2 px-2 text-[8px] font-black uppercase tracking-widest text-white" style={{ width: "42%" }}>Conceptos que debe</th>
                                <th className="r py-2 px-2 text-[8px] font-black uppercase tracking-widest text-white text-right" style={{ width: "18%" }}>Saldo total</th>
                              </tr>
                            </thead>
                            <tbody>
                              {t.unidades.map((u, i) => (
                                <tr key={u.residenteId} className={i % 2 !== 0 ? 'alt bg-slate-50' : ''}>
                                  <td className="py-2 px-2 text-[9px] font-black text-slate-900 align-top whitespace-nowrap">{formatUnidad(`T${u.torre.replace(/\D/g, "")}-${u.apartamento}`)}</td>
                                  <td className="py-2 px-2 text-[9px] uppercase text-slate-800 align-top">{u.nombre || "—"}</td>
                                  <td className="py-2 px-2 align-top">
                                    <div className="rpt-concepto-list flex flex-col gap-1">
                                      {u.lineas.map((l) => (
                                        <div key={l.concepto} className="rpt-concepto-item flex items-baseline justify-between gap-2.5">
                                          <span className="cn text-[8.5px] text-slate-700 uppercase">{l.concepto}</span>
                                          <span className="cv text-[8.5px] text-slate-500 font-bold tabular-nums flex-shrink-0">{fmt(l.saldo)}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </td>
                                  <td className="r py-2 px-2 text-[9px] font-black text-red-900 tabular-nums text-right align-top">{fmt(u.saldo)}</td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr className="border-t-2 border-slate-900">
                                <td colSpan={3} className="r py-2.5 px-2 text-[9.5px] font-black uppercase text-slate-900 text-right">Total {t.torre}</td>
                                <td className="r py-2.5 px-2 text-[9.5px] font-black text-red-900 tabular-nums text-right">{fmt(t.saldo)}</td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                        {ti === torresConDeuda.length - 1 && (
                          <div className="mt-4" style={{ breakInside: "avoid", pageBreakInside: "avoid" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", borderTop: "2px solid #111114", borderBottom: "2px solid #111114", padding: "8px 8px" }}>
                              <span style={{ fontSize: "10px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em" }}>Total cartera · {torresConDeuda.map((x) => x.torre).join(", ")}</span>
                              <span style={{ fontSize: "12px", fontWeight: 900, color: "#7f1d1d", fontVariantNumeric: "tabular-nums" }}>{fmt(total)}</span>
                            </div>
                            <p className="rpt-footer-note text-[8px] font-bold uppercase tracking-wider text-slate-500 mt-3">
                              Saldos a hoy de las obligaciones causadas hasta el cierre del mes elegido, con el mismo criterio de Estado de Cartera.
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                  </section>
                );
              })()}

              {/* ══════════════════════════════════════════
                  CARTERA POR TORRE
              ══════════════════════════════════════════ */}
              {datosReporte.tipo === 'CARTERA_TORRE' && (() => {
                const { porTorre, porConcepto, total, unidadesEnMora, unidadesTotales } = datosReporte.datos;
                const torres = porTorre.map((t) => t.torre);
                return (
                  <section className="space-y-7">
                    <div>
                      <div className="sec-title">
                        <span className="dot dot-red w-2 h-2 rounded-full bg-red-600" />
                        Resumen por torre
                      </div>
                      <div className="overflow-x-auto -mx-1 sm:mx-0">
                        <table className="w-full min-w-[640px] text-left border-collapse">
                          <CabeceraTabla cols={[{ label: "Torre" }, { label: "Unidades", right: true }, { label: "En mora", right: true }, { label: "Morosidad", right: true }, { label: "Saldo", right: true }, { label: "% de la cartera", right: true }, { label: "Prom. por unidad", right: true }]} />
                          <tbody>
                            {porTorre.map((f, i) => (
                              <tr key={f.torre} className={i % 2 !== 0 ? 'alt bg-slate-50' : ''}>
                                <td className="py-2 px-2 text-[9px] font-black uppercase text-slate-900">{f.torre}</td>
                                <td className="r py-2 px-2 text-[9px] text-slate-700 tabular-nums text-right">{f.unidadesTotales}</td>
                                <td className="r py-2 px-2 text-[9px] text-slate-700 tabular-nums text-right">{f.unidadesEnMora}</td>
                                <td className="r py-2 px-2 text-[9px] font-bold text-slate-800 tabular-nums text-right">{pct1(f.unidadesEnMora, f.unidadesTotales)}</td>
                                <td className="r py-2 px-2 text-[9px] font-black text-red-900 tabular-nums text-right">{f.saldo > 0 ? fmt(f.saldo) : "—"}</td>
                                <td className="r py-2 px-2 text-[9px] text-slate-700 tabular-nums text-right">
                                  {pct1(f.saldo, total)}
                                  <BarraPct parte={f.saldo} total={total} />
                                </td>
                                <td className="r py-2 px-2 text-[9px] text-slate-700 tabular-nums text-right">{f.unidadesEnMora > 0 ? fmt(f.saldo / f.unidadesEnMora) : "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="border-t-2 border-slate-900">
                              <td className="py-2.5 px-2 text-[9.5px] font-black uppercase text-slate-900">Total</td>
                              <td className="r py-2.5 px-2 text-[9.5px] font-black text-slate-900 tabular-nums text-right">{unidadesTotales}</td>
                              <td className="r py-2.5 px-2 text-[9.5px] font-black text-slate-900 tabular-nums text-right">{unidadesEnMora}</td>
                              <td className="r py-2.5 px-2 text-[9.5px] font-black text-slate-900 tabular-nums text-right">{pct1(unidadesEnMora, unidadesTotales)}</td>
                              <td className="r py-2.5 px-2 text-[9.5px] font-black text-red-900 tabular-nums text-right">{fmt(total)}</td>
                              <td className="r py-2.5 px-2 text-[9.5px] font-black text-slate-900 tabular-nums text-right">{total > 0 ? "100%" : "—"}</td>
                              <td className="r py-2.5 px-2 text-[9.5px] font-black text-slate-900 tabular-nums text-right">{unidadesEnMora > 0 ? fmt(total / unidadesEnMora) : "—"}</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>

                    {porConcepto.length > 0 && (
                      <div>
                        <div className="sec-title">
                          <span className="dot dot-blue w-2 h-2 rounded-full bg-blue-600" />
                          Composición por concepto y torre
                        </div>
                        <div className="overflow-x-auto -mx-1 sm:mx-0">
                          <table className="w-full min-w-[640px] text-left border-collapse">
                            <CabeceraTabla cols={[{ label: "Concepto" }, ...torres.map((t) => ({ label: t, right: true })), { label: "Total", right: true }]} />
                            <tbody>
                              {porConcepto.map((f, i) => (
                                <tr key={f.concepto} className={i % 2 !== 0 ? 'alt bg-slate-50' : ''}>
                                  <td className="py-2 px-2 text-[9px] font-black uppercase text-slate-900">{f.concepto}</td>
                                  {torres.map((t) => (
                                    <td key={t} className="r py-2 px-2 text-[9px] text-slate-700 tabular-nums text-right">{f.porTorre[t] ? fmt(f.porTorre[t]) : "—"}</td>
                                  ))}
                                  <td className="r py-2 px-2 text-[9px] font-black text-red-900 tabular-nums text-right">{fmt(f.saldo)}</td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr className="border-t-2 border-slate-900">
                                <td className="py-2.5 px-2 text-[9.5px] font-black uppercase text-slate-900">Total</td>
                                {porTorre.map((t) => (
                                  <td key={t.torre} className="r py-2.5 px-2 text-[9.5px] font-black text-slate-900 tabular-nums text-right">{t.saldo > 0 ? fmt(t.saldo) : "—"}</td>
                                ))}
                                <td className="r py-2.5 px-2 text-[9.5px] font-black text-red-900 tabular-nums text-right">{fmt(total)}</td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      </div>
                    )}
                    <p className="rpt-footer-note text-[8px] font-bold uppercase tracking-wider text-slate-500">
                      Obligaciones causadas hasta el cierre del mes elegido, con el mismo criterio de Estado de Cartera. Unidades: residentes registrados en cada torre.
                    </p>
                  </section>
                );
              })()}

              {/* ══════════════════════════════════════════
                  DIRECTORIO RESIDENTES (CENSO)
              ══════════════════════════════════════════ */}
              {datosReporte.tipo === 'CENSO' && (() => {
                const TablaCenso = ({ rows, titulo }: { rows: any[]; titulo: string }) => (
                  <div>
                    <div className="sec-title">
                      {titulo}
                    </div>
                    <div className="overflow-x-auto -mx-1 sm:mx-0">
                      <table className="w-full min-w-[520px] text-left border-collapse">
                        <WebTableHead cols={[{ label: "Unidad" }, { label: "Nombre" }, { label: "Celular" }, { label: "Vehículos" }]} />
                        <tbody>
                          {rows.map((r, i) => (
                            <tr key={r.id} className={i % 2 !== 0 ? 'alt bg-slate-50' : ''}>
                              <td className="py-2 px-2 text-[9px] font-black text-slate-900">{formatUnidad(`T${r.torre.slice(-1)}-${r.apartamento}`)}</td>
                              <td className="py-2 px-2 text-[9px] uppercase text-slate-800">{r.nombre}</td>
                              <td className="py-2 px-2 text-[9px] text-slate-600">{r.celular || '--'}</td>
                              <td className="py-2 px-2 text-[9px] text-slate-700">
                                {r.carros > 0 && <span className="mr-1.5">🚗<strong>{r.carros}</strong></span>}
                                {r.motos > 0 && <span className="mr-1.5">🏍️<strong>{r.motos}</strong></span>}
                                {r.bicis > 0 && <span>🚲<strong>{r.bicis}</strong></span>}
                                {!r.carros && !r.motos && !r.bicis && <span className="text-slate-500">—</span>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
                return (
                  <section className="space-y-6">
                    <TablaCenso rows={datosReporte.residentes} titulo="Directorio de Residentes" />
                  </section>
                );
              })()}

              {/* ══════════════════════════════════════════
                  VEHÍCULOS
              ══════════════════════════════════════════ */}
              {datosReporte.tipo === 'VEHICULOS' && (() => {
                const TablaVehiculo = ({
                  titulo, datos, color, num, dotColor,
                }: {
                  titulo: string; datos: any[]; color: string; num: number; dotColor: string;
                }) => {
                  return (
                    <div className="space-y-3">
                      {/* Header del tipo de vehículo */}
                      <div className={`flex items-center justify-between px-4 py-2.5 rounded-lg border-2 ${color}`}>
                        <h3 className="veh-title text-[11px] font-black uppercase tracking-widest text-slate-900">{titulo}</h3>
                        <span className={`text-[11px] font-black tabular-nums text-slate-900`}>{num} unidad{num !== 1 ? 'es' : ''}</span>
                      </div>
                      {datos.length === 0 ? (
                        <p className="text-center text-[9.5px] text-slate-500 italic py-3">Sin registros</p>
                      ) : (
                        <div className="overflow-x-auto -mx-1 sm:mx-0">
                          <table className="w-full min-w-[560px] text-left border-collapse">
                            <WebTableHead cols={[{ label: "#" }, { label: "Unidad" }, { label: "Torre" }, { label: "Propietario" }, { label: "Teléfono" }]} />
                            <tbody>
                              {datos.map((r, i) => (
                                <tr key={`${r.id}-${r.vehiculo_num}`} className={i % 2 !== 0 ? 'alt bg-slate-50' : ''}>
                                  <td className="py-2 px-2 text-[9px] font-bold text-slate-600 tabular-nums">
                                    {i + 1}
                                  </td>
                                  <td className="py-2 px-2">
                                    <span className="badge-unit inline-block bg-[#111114] text-white text-[8px] font-black px-2 py-0.5 rounded">
                                      {formatUnidad(r.unidad)}
                                    </span>
                                  </td>
                                  <td className="py-2 px-2 text-[9px] font-semibold text-slate-700">{r.torre}</td>
                                  <td className="py-2 px-2 text-[9px] font-black text-slate-900 uppercase">{r.nombre}</td>
                                  <td className="py-2 px-2 text-[9px] text-slate-600">{r.celular || '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                };

                return (
                  <section className="space-y-8">
                    <TablaVehiculo titulo="🚗  Carros" datos={datosReporte.carros} color="bg-blue-50 border-blue-400 text-blue-900" num={datosReporte.totalCarros} dotColor="bg-blue-600" />
                    <TablaVehiculo titulo="🏍️  Motos" datos={datosReporte.motos} color="bg-amber-50 border-amber-400 text-amber-900" num={datosReporte.totalMotos} dotColor="bg-amber-600" />
                    <TablaVehiculo titulo="🚲  Bicicletas" datos={datosReporte.bicis} color="bg-green-50 border-green-500 text-green-900" num={datosReporte.totalBicis} dotColor="bg-green-600" />
                  </section>
                );
              })()}

            </div>
          </div>
        </div>
      )}
    </div>
  );
}