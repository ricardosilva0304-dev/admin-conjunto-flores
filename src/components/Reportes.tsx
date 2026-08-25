"use client";
import { useState, useRef, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { calcularValorDeudaHoy, formatearUnidad, hexToRgba } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { Printer, Loader2, PieChart, Landmark, Banknote, ArrowUpRight, TrendingDown, FileDown, Share2, Mail, Check, ChevronDown, Search, X, Users, Car, CalendarClock, RotateCcw } from "lucide-react";
import { compartirDocumento, enviarPorCorreo } from "@/lib/documentActions";
import jsPDF from "jspdf";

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
type ReporteData = ReporteFinancieroData | ReporteCarteraData | ReporteCensoData | ReporteVehiculosData | null;

const MESES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];

// Catálogo de reportes disponibles: alimenta el nuevo selector con ícono, descripción y
// categoría — esto es lo que permite agrupar/filtrar en el desplegable personalizado.
const REPORTES = [
  { value: "General", label: "Balance Consolidado", desc: "Resumen financiero completo del período", icon: PieChart, categoria: "Financieros" },
  { value: "Solo Ingresos", label: "Libro de Ingresos", desc: "Detalle de todos los pagos recibidos", icon: ArrowUpRight, categoria: "Financieros" },
  { value: "Solo Egresos", label: "Libro de Gastos", desc: "Detalle de todos los egresos realizados", icon: TrendingDown, categoria: "Financieros" },
  { value: "Estado Cartera", label: "Estado de Cartera", desc: "Residentes con saldos pendientes de pago", icon: Landmark, categoria: "Cartera" },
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

  /* Fila de ingreso con concepto detallado (varios items por recibo) */
  tr.ingreso-row td { padding-top: 7px; padding-bottom: 7px; vertical-align: top; }
  .rpt-concepto-list { display: flex; flex-direction: column; gap: 3px; }
  .rpt-concepto-item { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
  .rpt-concepto-item .cn { color: #334155 !important; text-transform: uppercase; font-size: 8.5px; }
  .rpt-concepto-item .cv { color: #64748b !important; font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; font-size: 8.5px; }
`;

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
  const [busquedaReporte, setBusquedaReporte] = useState("");
  const [indiceActivo, setIndiceActivo] = useState(0);
  const selectorRef = useRef<HTMLDivElement>(null);
  const buscadorInputRef = useRef<HTMLInputElement>(null);

  const reportesFiltrados = useMemo(() => {
    const q = busquedaReporte.trim().toLowerCase();
    if (!q) return REPORTES;
    return REPORTES.filter((r) => r.label.toLowerCase().includes(q) || r.desc.toLowerCase().includes(q) || r.categoria.toLowerCase().includes(q));
  }, [busquedaReporte]);

  const categoriasFiltradas = useMemo(() => {
    const cats: string[] = [];
    reportesFiltrados.forEach((r) => { if (!cats.includes(r.categoria)) cats.push(r.categoria); });
    return cats;
  }, [reportesFiltrados]);

  const reporteActivo = REPORTES.find((r) => r.value === tipoReporte) ?? REPORTES[0];

  const seleccionarReporte = (value: string) => {
    setTipoReporte(value);
    setDatosReporte(null);
    setSelectorAbierto(false);
    setBusquedaReporte("");
  };

  // Cierra el desplegable al hacer clic fuera de él
  useEffect(() => {
    if (!selectorAbierto) return;
    const onClickFuera = (e: MouseEvent) => {
      if (selectorRef.current && !selectorRef.current.contains(e.target as Node)) {
        setSelectorAbierto(false);
        setBusquedaReporte("");
      }
    };
    document.addEventListener("mousedown", onClickFuera);
    return () => document.removeEventListener("mousedown", onClickFuera);
  }, [selectorAbierto]);

  // Enfoca el buscador y resetea el índice activo al abrir
  useEffect(() => {
    if (selectorAbierto) {
      setIndiceActivo(Math.max(0, reportesFiltrados.findIndex((r) => r.value === tipoReporte)));
      setTimeout(() => buscadorInputRef.current?.focus(), 30);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectorAbierto]);

  const onKeyDownSelector = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { setSelectorAbierto(false); setBusquedaReporte(""); return; }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndiceActivo((i) => Math.min(i + 1, reportesFiltrados.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndiceActivo((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const r = reportesFiltrados[indiceActivo];
      if (r) seleccionarReporte(r.value);
    }
  };

  // Atajos rápidos de período
  const hoy = new Date();
  const mesActualStr = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
  const mesAnteriorDate = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  const mesAnteriorStr = `${mesAnteriorDate.getFullYear()}-${String(mesAnteriorDate.getMonth() + 1).padStart(2, "0")}`;

  const fmt = (n: number) => `$${Math.abs(n).toLocaleString("es-CO")}`;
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
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed"; iframe.style.bottom = "0";
    iframe.style.width = "0"; iframe.style.height = "0"; iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) return;
    doc.write(`<!DOCTYPE html><html><head><title>Reporte Administrativo</title>
      <style>${ESTILOS_IMPRESION}</style>
    </head><body>${content.innerHTML}</body>
    <script>window.onload=()=>{window.print();setTimeout(()=>{try{document.body.removeChild(window.frameElement);}catch(e){}},500);};<\/script></html>`);
    doc.close();
  };

  const [guardandoPDF, setGuardandoPDF] = useState(false);
  const [ultimoPDF, setUltimoPDF] = useState<File | null>(null);
  const [compartiendo, setCompartiendo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const mostrarAviso = (texto: string) => {
    setAviso(texto);
    setTimeout(() => setAviso(null), 2200);
  };

  const handleGuardarPDF = async () => {
    const content = printRef.current;
    if (!content) return;
    setGuardandoPDF(true);
    const nombreArchivo = `Reporte-${tipoReporte.replace(/\s+/g, "-")}${mes ? `-${mes}` : ""}`;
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

  const resumenReporte = `Reporte: ${tipoReporte}${mes ? `\nPeriodo: ${mes}` : ""}\nGenerado: ${new Date().toLocaleDateString("es-CO")}`;

  const handleCompartir = async () => {
    setCompartiendo(true);
    try {
      const resultado = await compartirDocumento({ titulo: `Reporte ${tipoReporte}`, resumen: resumenReporte }, ultimoPDF);
      mostrarAviso(resultado === "compartido" ? "Compartido ✓" : "Abriendo WhatsApp…");
    } finally {
      setCompartiendo(false);
    }
  };

  const handleCorreo = () => {
    enviarPorCorreo({ titulo: `Reporte ${tipoReporte}`, resumen: resumenReporte });
    mostrarAviso("Abriendo tu correo…");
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
          fetchAllRows<any>(() => supabase.from("deudas_residentes").select("residente_id, saldo_pendiente, precio_m1, precio_m2, precio_m3, total_abonado, monto_original, fecha_vencimiento, causaciones_globales(mes_causado, tipo_cobro)")),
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

  const needsMes = tipoReporte === "General" || tipoReporte.includes("Solo") || tipoReporte === "Estado Cartera";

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

  const SecTitle = ({ dot, children }: { dot?: "green" | "red" | "blue"; children: React.ReactNode }) => (
    <h3 className="text-[9px] font-black uppercase text-slate-900 tracking-widest mb-2 pb-2 border-b-2 border-slate-900 flex items-center gap-2">
      {dot && (
        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${dot === "green" ? "bg-green-600" : dot === "red" ? "bg-red-600" : "bg-blue-600"}`} />
      )}
      {children}
    </h3>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-4 sm:space-y-6 pb-24 font-sans text-slate-800 px-0" style={{ ["--accent" as any]: acento }}>

      {/* ── PANEL DE CONTROLES ── */}
      <section className="no-print bg-[#111114] p-4 sm:p-6 rounded-lg sm:rounded-lg shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: hexToRgba(acento, 0.15), borderColor: hexToRgba(acento, 0.3) }}>
            <PieChart size={17} style={{ color: acento }} />
          </div>
          <div className="min-w-0">
            <h2 className="text-white font-black text-base sm:text-lg tracking-tight uppercase leading-none truncate">Centro de Reportes</h2>
            <p className="text-slate-400 text-[10px] sm:text-[11px] font-semibold mt-1.5">Informes y estadísticas de la propiedad horizontal</p>
          </div>
        </div>
        <div className="flex flex-col gap-2.5 sm:gap-2 sm:flex-row">
          {/* ── Selector de tipo de reporte (personalizado) ── */}
          <div className="relative w-full sm:flex-1" ref={selectorRef} onKeyDown={onKeyDownSelector}>
            <button
              type="button"
              onClick={() => setSelectorAbierto((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={selectorAbierto}
              className="w-full bg-slate-800 border border-white/10 text-white p-3.5 sm:p-3 rounded-lg text-xs font-black outline-none focus:ring-2 transition-all flex items-center gap-2.5"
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
              <div className="absolute z-30 mt-2 w-full sm:min-w-[340px] bg-[#111114] border border-white/10 rounded-xl shadow-2xl overflow-hidden animate-[fadeIn_0.12s_ease-out]">
                {/* Buscador / filtro de reportes */}
                <div className="p-2.5 border-b border-white/10 bg-white/[0.02]">
                  <div className="relative">
                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      ref={buscadorInputRef}
                      value={busquedaReporte}
                      onChange={(e) => { setBusquedaReporte(e.target.value); setIndiceActivo(0); }}
                      placeholder="Buscar reporte..."
                      className="w-full bg-slate-800/80 border border-white/10 text-white placeholder:text-slate-500 rounded-lg py-2 pl-8 pr-7 text-[11px] font-semibold outline-none focus:ring-2 transition-all"
                      style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.5) }}
                    />
                    {busquedaReporte && (
                      <button type="button" onClick={() => setBusquedaReporte("")}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors">
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Listado agrupado por categoría */}
                <div role="listbox" className="max-h-80 overflow-y-auto py-1.5">
                  {categoriasFiltradas.length === 0 && (
                    <p className="text-center text-slate-500 text-[11px] font-semibold py-6">Sin resultados para "{busquedaReporte}"</p>
                  )}
                  {categoriasFiltradas.map((cat) => (
                    <div key={cat} className="mb-1 last:mb-0">
                      <p className="px-3.5 pt-2.5 pb-1 text-[9px] font-black uppercase tracking-widest text-slate-500">{cat}</p>
                      {reportesFiltrados.filter((r) => r.categoria === cat).map((r) => {
                        const idxGlobal = reportesFiltrados.indexOf(r);
                        const activo = idxGlobal === indiceActivo;
                        const seleccionado = r.value === tipoReporte;
                        const Icon = r.icon;
                        return (
                          <button
                            key={r.value}
                            type="button"
                            role="option"
                            aria-selected={seleccionado}
                            onMouseEnter={() => setIndiceActivo(idxGlobal)}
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
                  ))}
                </div>
              </div>
            )}
          </div>

          {needsMes && (
            <div className="flex gap-2 w-full sm:w-auto">
              <input type="month" value={mes}
                className="w-full sm:w-44 bg-slate-800 border border-white/10 text-white p-3.5 sm:p-3 rounded-lg text-xs font-black outline-none focus:ring-2 transition-all"
                style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.5) }}
                onChange={(e) => { setMes(e.target.value); setDatosReporte(null); }}
              />
              {/* Atajos rápidos de período */}
              <div className="hidden md:flex items-center gap-1.5 flex-shrink-0">
                <button type="button" title="Mes actual"
                  onClick={() => { setMes(mesActualStr); setDatosReporte(null); }}
                  className="p-3 rounded-lg border border-white/10 bg-slate-800 text-slate-300 hover:text-white transition-colors"
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = hexToRgba(acento, 0.18); e.currentTarget.style.borderColor = hexToRgba(acento, 0.4); }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = ""; e.currentTarget.style.borderColor = ""; }}>
                  <CalendarClock size={14} />
                </button>
                {mes && (
                  <button type="button" title="Limpiar período"
                    onClick={() => { setMes(""); setDatosReporte(null); }}
                    className="p-3 rounded-lg border border-white/10 bg-slate-800 text-slate-300 hover:text-white transition-colors"
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = hexToRgba(acento, 0.18); e.currentTarget.style.borderColor = hexToRgba(acento, 0.4); }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = ""; e.currentTarget.style.borderColor = ""; }}>
                    <RotateCcw size={14} />
                  </button>
                )}
              </div>
            </div>
          )}
          <button onClick={generarReporte} disabled={loading}
            className="w-full sm:w-auto text-slate-900 px-6 py-3.5 sm:py-3 rounded-lg text-xs font-black uppercase tracking-widest active:scale-95 disabled:opacity-30 flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
            style={{ backgroundColor: acento }}>
            {loading ? <Loader2 className="animate-spin" size={16} /> : "GENERAR"}
          </button>
        </div>
        {mes && needsMes && (
          <p className="mt-2.5 text-[10px] font-bold text-slate-400 flex items-center gap-1.5">
            <CalendarClock size={11} style={{ color: acento }} />
            Período seleccionado: <span className="text-white">{periodoLabel(mes)}</span>
          </p>
        )}
      </section>

      {/* ── RESULTADO ── */}
      {datosReporte && (
        <div className="flex justify-center px-2 sm:px-0">
          <div className="w-full max-w-4xl bg-white shadow-2xl rounded-lg overflow-hidden border border-slate-100">

            {/* Acciones del documento */}
            <div className="no-print px-4 sm:px-6 py-3 bg-slate-50 border-b border-slate-100 flex justify-end items-center gap-2 flex-wrap relative">
              <button onClick={handlePrint}
                className="text-white px-4 sm:px-5 py-2.5 sm:py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 active:scale-95 hover:opacity-90"
                style={{ backgroundColor: acento }}>
                <Printer size={13} /> Imprimir
              </button>
              <button onClick={handleGuardarPDF} disabled={guardandoPDF}
                className="bg-[#111114] hover:bg-black text-white px-4 sm:px-5 py-2.5 sm:py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 active:scale-95 disabled:opacity-50">
                {guardandoPDF ? <Loader2 size={13} className="animate-spin" /> : <FileDown size={13} />} Guardar PDF
              </button>
              <button onClick={handleCompartir} disabled={compartiendo}
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-4 sm:px-5 py-2.5 sm:py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 active:scale-95 disabled:opacity-50">
                <Share2 size={13} /> Compartir
              </button>
              <button onClick={handleCorreo}
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-4 sm:px-5 py-2.5 sm:py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 active:scale-95">
                <Mail size={13} /> Correo
              </button>
              {aviso && (
                <div className="absolute -bottom-2 right-4 translate-y-full flex items-center gap-1.5 bg-slate-900 border border-white/10 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg shadow-xl z-20">
                  <Check size={12} style={{ color: acento }} />
                  {aviso}
                </div>
              )}
            </div>

            {/* ══ CONTENIDO IMPRIMIBLE ══
                IMPORTANTE: Las clases CSS aquí son las de Tailwind (para la vista web).
                Los estilos de impresión usan las clases "rpt-*", "kpi-*", etc. del ESTILOS_IMPRESION,
                inyectadas SOLO dentro del iframe de impresión — las clases Tailwind (grid-cols-*,
                overflow-x-auto, etc.) de aquí abajo son 100% seguras de tocar para el responsive
                de pantalla porque nunca llegan al PDF impreso. */}
            <div ref={printRef} className="bg-white text-slate-900 p-4 xs:p-5 sm:p-10">

              {/* ── CABECERA COMÚN ── */}
              <header className="rpt-header flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 pb-5 border-b-[2.5px] border-slate-900 mb-8">
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                  <img src={config.logoUrl} alt="Logo" className="w-11 h-11 sm:w-14 sm:h-14 object-contain flex-shrink-0" />
                  <div className="min-w-0">
                    <h1 className="rpt-empresa text-[13px] sm:text-sm font-black uppercase leading-tight text-slate-900 break-words">
                      {config.nombreConjunto}
                    </h1>
                    <p className="rpt-nit text-[9px] font-bold text-slate-600 uppercase tracking-widest mt-0.5">
                      NIT {config.nit} · {config.ciudad}
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right flex-shrink-0">
                  <span className="rpt-tipo-badge bg-[#111114] text-white px-3 py-1.5 rounded text-[10px] font-black uppercase tracking-widest inline-block mb-1">
                    {tipoReporte === "General" ? "Balance Consolidado"
                      : tipoReporte === "Solo Ingresos" ? "Libro de Ingresos"
                        : tipoReporte === "Solo Egresos" ? "Libro de Gastos"
                          : tipoReporte}
                  </span>
                  {mes && (
                    <p className="rpt-periodo text-[9px] font-bold text-slate-600 uppercase tracking-wider">
                      Periodo: {periodoLabel(mes)}
                    </p>
                  )}
                  <p className="rpt-fecha-gen text-[8.5px] text-slate-500 font-semibold mt-0.5">
                    Generado: {new Date().toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" })}
                  </p>
                </div>
              </header>

              {/* ══════════════════════════════════════════
                  BALANCE CONSOLIDADO
              ══════════════════════════════════════════ */}
              {datosReporte.tipo === 'FINANCIERO' && tipoReporte === "General" && (
                <div className="space-y-8">

                  {/* Tarjeta principal: Efectivo en Caja */}
                  <div className={`efvo-card rounded-lg p-6 border-2 relative overflow-hidden
                    ${neg(datosReporte.summary.efectivoAcumulado) ? 'efvo-card-red bg-red-50 border-red-600' : 'bg-green-50 border-green-600'}`}>
                    <div className={`absolute -bottom-10 -right-10 w-44 h-44 rounded-full opacity-10
                      ${neg(datosReporte.summary.efectivoAcumulado) ? 'bg-red-400' : 'bg-green-400'}`} />
                    <div className="relative z-10">
                      <div className="flex items-center gap-2 mb-3">
                        <div className={`p-2 rounded-lg ${neg(datosReporte.summary.efectivoAcumulado) ? 'bg-red-100' : 'bg-green-100'}`}>
                          <Banknote size={18} className={neg(datosReporte.summary.efectivoAcumulado) ? 'text-red-600' : 'text-green-700'} />
                        </div>
                        <div>
                          <p className={`efvo-title text-[9px] font-black uppercase tracking-widest
                            ${neg(datosReporte.summary.efectivoAcumulado) ? 'efvo-title-red text-red-700' : 'text-green-800'}`}>
                            Efectivo en Caja — Acumulado histórico
                          </p>
                          <p className="text-[8.5px] text-slate-600 font-semibold uppercase tracking-wider">Dinero físico disponible</p>
                        </div>
                      </div>
                      <p className={`efvo-val text-5xl font-black tabular-nums leading-none mb-3
                        ${neg(datosReporte.summary.efectivoAcumulado) ? 'efvo-val-red text-red-800' : 'text-green-900'}`}>
                        {neg(datosReporte.summary.efectivoAcumulado) ? "−" : ""}{fmt(datosReporte.summary.efectivoAcumulado)}
                      </p>
                      <div className="flex flex-wrap gap-x-5 gap-y-1">
                        <span className="efvo-meta text-[10px] text-slate-700 font-semibold">
                          ↑ Ingresó este mes: <strong>{fmt(datosReporte.summary.ingresosEfectivoBruto)}</strong>
                        </span>
                        <span className={`efvo-meta text-[10px] font-semibold ${neg(datosReporte.summary.efectivoAcumulado) ? 'efvo-meta-red text-red-700' : 'text-slate-700'}`}>
                          ↓ Gastos efectivo: <strong>{fmt(datosReporte.summary.gastosEfectivo)}</strong>
                        </span>
                        {(datosReporte.summary.totalEgresos - datosReporte.summary.gastosEfectivo) > 0 && (
                          <span className="efvo-meta text-[10px] text-slate-600 font-semibold">
                            🏦 Gastos transf.: <strong>{fmt(datosReporte.summary.totalEgresos - datosReporte.summary.gastosEfectivo)}</strong>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* KPIs secundarios: Bancos + Bruto + Egresos */}
                  <div className="kpi-grid kpi-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="kpi-card mini-card rounded-lg border border-slate-200 bg-slate-50 px-5 py-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Landmark size={14} className="text-blue-600 flex-shrink-0" />
                        <p className="kpi-label mini-label text-[8px] font-black uppercase tracking-widest text-slate-700">Bancos · Transferencias</p>
                      </div>
                      <p className="kpi-val mini-val mini-val-blue text-xl font-black tabular-nums text-blue-900">{fmt(datosReporte.summary.ingresosBanco)}</p>
                    </div>
                    <div className="kpi-card-dark rounded-lg bg-[#111114] px-5 py-4">
                      <div className="flex items-center gap-2 mb-2">
                        <ArrowUpRight size={14} className="flex-shrink-0" style={{ color: acento }} />
                        <p className="kpi-label kpi-label-dark text-[8px] font-black uppercase tracking-widest text-slate-400">Ingresos Brutos del Mes</p>
                      </div>
                      <p className="kpi-val kpi-val-white text-xl font-black tabular-nums text-white">{fmt(datosReporte.summary.totalIngresos)}</p>
                    </div>
                    <div className="kpi-card-red rounded-lg border-2 border-red-600 bg-red-50 px-5 py-4">
                      <div className="flex items-center gap-2 mb-2">
                        <TrendingDown size={14} className="text-red-700 flex-shrink-0" />
                        <p className="kpi-label text-[8px] font-black uppercase tracking-widest text-red-800">Total Egresos del Mes</p>
                      </div>
                      <p className="kpi-val kpi-val-red text-xl font-black tabular-nums text-red-900">{fmt(datosReporte.summary.totalEgresos)}</p>
                    </div>
                  </div>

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

                  {/* KPIs */}
                  <div className="kpi-grid kpi-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="kpi-card-green rounded-lg border-2 border-green-600 bg-green-50 px-5 py-4">
                      <p className="kpi-label text-[8px] font-black uppercase tracking-widest text-green-800 mb-0.5">Total Ingresos</p>
                      <p className="kpi-sublabel text-[7.5px] font-semibold uppercase text-green-700 mb-2">Todos los métodos</p>
                      <p className="kpi-val kpi-val-green text-xl font-black tabular-nums text-green-900">{fmt(datosReporte.summary.totalIngresos)}</p>
                    </div>
                    <div className="kpi-card rounded-lg border border-slate-200 bg-slate-50 px-5 py-4">
                      <p className="kpi-label text-[8px] font-black uppercase tracking-widest text-slate-700 mb-0.5">Efectivo</p>
                      <p className="kpi-sublabel text-[7.5px] font-semibold uppercase text-slate-600 mb-2">Pagos en efectivo</p>
                      <p className="kpi-val text-xl font-black tabular-nums text-slate-900">{fmt(datosReporte.summary.ingresosEfectivoBruto)}</p>
                    </div>
                    <div className="kpi-card-dark rounded-lg bg-[#111114] px-5 py-4">
                      <p className="kpi-label kpi-label-dark text-[8px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Transferencias</p>
                      <p className="kpi-sublabel kpi-sublabel-dark text-[7.5px] font-semibold uppercase text-slate-500 mb-2">Pagos bancarios</p>
                      <p className="kpi-val kpi-val-white text-xl font-black tabular-nums text-white">{fmt(datosReporte.summary.ingresosBanco)}</p>
                    </div>
                  </div>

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

                  {/* KPIs */}
                  <div className="kpi-grid kpi-2 grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                    <div className="kpi-card-red rounded-lg border-2 border-red-600 bg-red-50 px-5 py-5">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="bg-red-100 p-2 rounded-lg"><TrendingDown size={18} className="text-red-700" /></div>
                        <div>
                          <p className="kpi-label text-[9px] font-black tracking-widest uppercase text-red-800">Gastos del Periodo</p>
                          <p className="kpi-sublabel text-[8px] text-red-600 font-semibold uppercase tracking-wider">Total egresos registrados</p>
                        </div>
                      </div>
                      <p className="kpi-val kpi-val-red text-4xl font-black tabular-nums text-red-900">{fmt(datosReporte.summary.totalEgresos)}</p>
                    </div>
                    <div className="kpi-card rounded-lg border border-slate-200 bg-slate-50 px-5 py-5 flex flex-col justify-center">
                      <p className="kpi-label text-[8.5px] font-black uppercase tracking-widest text-slate-700 mb-0.5">Facturas Registradas</p>
                      <p className="kpi-val text-4xl font-black tabular-nums text-slate-900">{datosReporte.summary.numEgresos}</p>
                      <p className="text-[8.5px] text-slate-600 font-semibold mt-1 uppercase tracking-wide">comprobantes de egreso</p>
                    </div>
                  </div>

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

                  {/* KPIs */}
                  <div className="kpi-grid kpi-2 grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                    <div className="kpi-card-red rounded-lg border-2 border-red-600 bg-red-50 px-5 py-4">
                      <p className="kpi-label text-[8.5px] font-black uppercase tracking-widest text-red-800 mb-0.5">Cartera Morosa Total</p>
                      <p className="kpi-sublabel text-[8px] text-red-600 font-semibold uppercase mb-2">Deuda acumulada con mora</p>
                      <p className="kpi-val kpi-val-red text-3xl font-black tabular-nums text-red-900">{fmt(datosReporte.summary.totalEnMora)}</p>
                    </div>
                    <div className="kpi-card-red rounded-lg border-2 border-red-600 bg-red-50 px-5 py-4 flex flex-col justify-between">
                      <p className="kpi-label text-[8.5px] font-black uppercase tracking-widest text-red-800 mb-0.5">Unidades en Mora</p>
                      <p className="kpi-sublabel text-[8px] text-red-600 font-semibold uppercase mb-2">Apartamentos con saldo pendiente</p>
                      <p className="kpi-val kpi-val-red text-3xl font-black tabular-nums text-red-900">{datosReporte.summary.unidadesEnMora}</p>
                    </div>
                  </div>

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
                    <div className="kpi-grid kpi-2 grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                      <div className="kpi-card rounded-lg border border-slate-200 bg-slate-50 px-5 py-4">
                        <p className="kpi-label text-[8.5px] font-black uppercase tracking-widest text-slate-700 mb-0.5">Total Residentes</p>
                        <p className="kpi-val text-3xl font-black tabular-nums text-slate-900">{datosReporte.residentes.length}</p>
                      </div>
                      <div className="kpi-card rounded-lg border border-slate-200 bg-slate-50 px-5 py-4">
                        <p className="kpi-label text-[8.5px] font-black uppercase tracking-widest text-slate-700 mb-0.5">Torres</p>
                        <p className="kpi-val text-3xl font-black text-slate-900">5 · 6 · 7 · 8</p>
                      </div>
                    </div>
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
                    {/* KPIs resumen */}
                    <div className="kpi-grid kpi-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="kpi-card rounded-lg border-2 border-blue-300 bg-blue-50 px-5 py-4">
                        <p className="kpi-label text-[8.5px] font-black uppercase tracking-widest text-blue-800 mb-1">Carros</p>
                        <p className="kpi-val text-3xl font-black tabular-nums text-blue-900">{datosReporte.totalCarros}</p>
                      </div>
                      <div className="kpi-card rounded-lg border-2 border-amber-400 bg-amber-50 px-5 py-4">
                        <p className="kpi-label text-[8.5px] font-black uppercase tracking-widest text-amber-900 mb-1">Motos</p>
                        <p className="kpi-val text-3xl font-black tabular-nums text-amber-900">{datosReporte.totalMotos}</p>
                      </div>
                      <div className="kpi-card rounded-lg border-2 border-green-500 bg-green-50 px-5 py-4">
                        <p className="kpi-label text-[8.5px] font-black uppercase tracking-widest text-green-900 mb-1">Bicicletas</p>
                        <p className="kpi-val text-3xl font-black tabular-nums text-green-900">{datosReporte.totalBicis}</p>
                      </div>
                    </div>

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