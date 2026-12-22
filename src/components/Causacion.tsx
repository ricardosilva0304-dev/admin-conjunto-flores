"use client";
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { cargarTarifas, conceptoDelMes } from "@/lib/tarifas";
import { calcularValorDeudaHoy, formatearUnidad, hexToRgba } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import {
  Zap, History, Trash2, Eye, X, Loader2,
  Check, Search, ChevronDown, ChevronUp, Printer,
  Car, Bike, Users, TrendingUp, UserCheck, UserPlus, ArrowRight,
  Percent, ShieldOff, ClipboardList, Layers, Settings
} from "lucide-react";
import { HeaderLeaves } from "./ui/BrandDecor";
import { CargandoInline } from "@/components/ui/PantallaCarga";

// Mismo oscuro del AppHeader / Sidebar / Centro de Recaudo de Ingresos.
const FONDO_OSCURO = "#000"; // negro puro, igual que el resto de cabeceras
// Negro puro (motor de causación y encabezados de mes), igual que Recaudo.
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

// Texto legible (blanco u oscuro) sobre el color de acento que elija el usuario.
function textoSobre(hex: string): string {
  let h = (hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  if (h.length !== 6) return "#ffffff";
  const [r, g, b] = [0, 2, 4]
    .map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#111114" : "#ffffff";
}

// Tarjeta de cada paso del generador (1, 2, 3). Se marca con ✓ cuando ya tiene valor.
function PasoOscuro({ n, label, listo, acento, children, className = "" }: { n: number; label: string; listo: boolean; acento: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl bg-white/[0.05] border border-white/[0.08] p-2.5 sm:p-3 min-w-0 ${className}`}>
      <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
        <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 transition-colors"
          style={listo ? { backgroundColor: acento, color: textoSobre(acento) } : { backgroundColor: "rgba(255,255,255,0.08)", color: "#94a3b8" }}>
          {listo ? <Check size={11} strokeWidth={3} /> : n}
        </span>
        <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide truncate">{label}</span>
      </div>
      {children}
    </div>
  );
}

// ── IMPRESIÓN ─────────────────────────────────────────────────────────────────
function imprimirCausacion(causacionActiva: any, deudasDetalle: any[], calcFn: (d: any) => number, formato: string = "guion", acento: string = "#7c3aed") {
  const hoy = new Date();
  const fechaStr = hoy.toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" });
  const esc = (t: any) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const fmt = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;
  const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;

  const torreIndex = (unidad: string) => {
    const letra = unidad?.charAt(1);
    const orden: Record<string, number> = { "5": 0, "6": 1, "7": 2, "8": 3 };
    return orden[letra] ?? 99;
  };
  const torreNombre = (unidad: string) => {
    const m = unidad?.match(/^T?(\d+)-/i);
    return m ? `Torre ${m[1]}` : "Otras";
  };
  const unidadFmt = (unidad: string) => {
    const m = unidad?.match(/^T?(\d+)-(.+)$/i);
    if (!m) return unidad || "";
    return formatearUnidad(`T${m[1]}`, m[2], formato);
  };

  const sinPagar = [...deudasDetalle]
    .filter(d => Number(d.saldo_pendiente) > 0)
    .sort((a, b) => {
      const ti = torreIndex(a.unidad) - torreIndex(b.unidad);
      return ti !== 0 ? ti : (a.unidad || "").localeCompare(b.unidad || "", "es", { numeric: true });
    });
  const abonados = sinPagar.filter(d => Number(d.monto_original) > Number(d.saldo_pendiente));
  const pendientes = sinPagar.filter(d => Number(d.monto_original) <= Number(d.saldo_pendiente));

  const abonadoDe = (d: any) => Number(d.monto_original) - Number(d.saldo_pendiente);
  const totalPorCobrar = sinPagar.reduce((acc, d) => acc + calcFn(d), 0);
  const totalPagado = deudasDetalle.reduce((acc, d) => acc + abonadoDe(d), 0);
  const totalUnidades = deudasDetalle.length;
  const totalPagadas = deudasDetalle.filter(d => Number(d.saldo_pendiente) === 0).length;
  const pct = totalUnidades ? Math.round((totalPagadas / totalUnidades) * 100) : 0;

  // Filas agrupadas por torre, con subtotal en el encabezado de cada grupo
  const filas = (lista: any[], conAbono: boolean) => {
    const porTorre = new Map<string, any[]>();
    lista.forEach(d => {
      const t = torreNombre(d.unidad);
      if (!porTorre.has(t)) porTorre.set(t, []);
      porTorre.get(t)!.push(d);
    });
    let html = "";
    porTorre.forEach((items, torre) => {
      const sub = items.reduce((a, d) => a + calcFn(d), 0);
      html += `<tr class="torre"><td colspan="${conAbono ? 4 : 3}"><b>${esc(torre)}</b><span>${plural(items.length, "unidad", "unidades")} · ${fmt(sub)}</span></td></tr>`;
      html += items.map(d => `<tr>
        <td class="uni"><span class="chip">${esc(unidadFmt(d.unidad))}</span></td>
        <td class="nom">${esc(d.residentes?.nombre || "—")}</td>
        ${conAbono ? `<td class="num muted">${fmt(abonadoDe(d))}</td>` : ""}
        <td class="num debe">${fmt(calcFn(d))}</td>
      </tr>`).join("");
    });
    return html;
  };

  const tabla = (lista: any[], conAbono: boolean) => {
    const sumSaldo = lista.reduce((a, d) => a + calcFn(d), 0);
    const sumAbono = lista.reduce((a, d) => a + abonadoDe(d), 0);
    return `<table>
      <thead><tr><th style="width:96px">Unidad</th><th>Residente</th>${conAbono ? `<th class="num" style="width:110px">Abonado</th>` : ""}<th class="num" style="width:120px">Saldo a pagar</th></tr></thead>
      <tbody>${filas(lista, conAbono)}</tbody>
      <tfoot><tr><td colspan="2">Total · ${plural(lista.length, "unidad", "unidades")}</td>${conAbono ? `<td class="num">${fmt(sumAbono)}</td>` : ""}<td class="num">${fmt(sumSaldo)}</td></tr></tfoot>
    </table>`;
  };

  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"/>
  <title>${esc(causacionActiva?.concepto_nombre)} — Saldos pendientes</title>
  <style>
    @page { margin: 14mm 14mm 16mm; size: letter; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    :root { --acc: ${acento}; --ink: #151c27; }
    body { font-family: "Segoe UI", Arial, sans-serif; font-size: 9pt; color: var(--ink); background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }

    .top { border-top: 4px solid var(--acc); padding-top: 12px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; padding-bottom: 12px; border-bottom: 1px solid #e5e7eb; }
    .eyebrow { font-size: 6.5pt; font-weight: 800; letter-spacing: 2.2px; text-transform: uppercase; color: #94a3b8; }
    h1 { font-size: 20pt; font-weight: 900; letter-spacing: -0.6px; line-height: 1.05; margin-top: 3px; }
    .top .right { text-align: right; }
    .concepto { font-size: 10.5pt; font-weight: 800; text-transform: uppercase; line-height: 1.2; }
    .fecha { font-size: 7.5pt; color: #94a3b8; font-weight: 600; margin-top: 4px; }

    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 14px; }
    .kpi { padding: 9px 11px; border-radius: 8px; border: 1px solid #e5e7eb; border-top: 3px solid #cbd5e1; background: #fafafa; }
    .kpi .lbl { font-size: 6.5pt; font-weight: 800; text-transform: uppercase; letter-spacing: 1.2px; color: #6b7280; }
    .kpi .val { font-size: 15pt; font-weight: 900; margin-top: 3px; line-height: 1; }
    .kpi .sub { font-size: 6.5pt; color: #9ca3af; font-weight: 600; margin-top: 3px; }
    .kpi.azul { border-top-color: #3b82f6; background: #f5f9ff; } .kpi.azul .val { color: #1d4ed8; }
    .kpi.verde { border-top-color: #16a34a; background: #f4fbf6; } .kpi.verde .val { color: #15803d; }
    .kpi.rojo { border-top-color: #e11d48; background: #fff5f6; } .kpi.rojo .val { color: #be123c; }
    .kpi.gris { border-top-color: var(--ink); background: #f8fafc; } .kpi.gris .val { color: var(--ink); font-size: 13pt; }

    .avance { margin-top: 10px; display: flex; align-items: center; gap: 12px; }
    .avance .barra { flex: 1; height: 8px; background: #e5e7eb; border-radius: 99px; overflow: hidden; }
    .avance .barra i { display: block; height: 100%; width: ${pct}%; background: var(--acc); border-radius: 99px; }
    .avance .txt { font-size: 7.5pt; font-weight: 700; color: #475569; white-space: nowrap; }
    .avance .txt b { color: var(--ink); font-weight: 900; }

    .nota { font-size: 7pt; color: #9ca3af; margin: 8px 0 4px; font-style: italic; }

    .sec { display: flex; align-items: center; gap: 8px; margin: 16px 0 6px; page-break-after: avoid; }
    .sec i { width: 4px; height: 14px; border-radius: 2px; }
    .sec h2 { font-size: 8.5pt; font-weight: 900; text-transform: uppercase; letter-spacing: 1.4px; }
    .sec span { font-size: 7.5pt; font-weight: 700; color: #94a3b8; }
    .sec.abono i { background: #d97706; } .sec.abono h2 { color: #b45309; }
    .sec.pend i { background: #e11d48; } .sec.pend h2 { color: #be123c; }

    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }
    th { font-size: 6.5pt; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #94a3b8; padding: 5px 8px; text-align: left; border-bottom: 1.5px solid #e5e7eb; }
    th.num { text-align: right; }
    td { font-size: 8.5pt; padding: 5px 8px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
    tr { page-break-inside: avoid; }
    tbody tr:nth-child(even):not(.torre) td { background: #fbfcfd; }
    tr.torre td { background: #f1f5f9 !important; border-bottom: 1px solid #e2e8f0; padding: 4px 8px; font-size: 7.5pt; }
    tr.torre b { font-weight: 900; text-transform: uppercase; letter-spacing: 1.2px; color: #334155; }
    tr.torre span { float: right; color: #64748b; font-weight: 700; }
    .chip { display: inline-block; min-width: 58px; text-align: center; background: var(--ink); color: #fff; font-weight: 900; font-size: 7.5pt; padding: 2px 8px; border-radius: 5px; white-space: nowrap; }
    td.nom { font-weight: 600; text-transform: uppercase; }
    td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    td.debe { font-weight: 900; color: #dc2626; }
    td.muted { color: #6b7280; font-weight: 600; }
    tfoot td { font-size: 8.5pt; font-weight: 900; padding: 7px 8px; border-top: 1.5px solid var(--ink); border-bottom: none; background: #fff; }
    tfoot td.num:last-child { color: #dc2626; }

    .footer { margin-top: 22px; padding-top: 8px; border-top: 1px solid #e5e7eb; display: flex; justify-content: space-between; gap: 12px; }
    .footer p { font-size: 6.5pt; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 1.6px; }
    .ok { margin: 18px 0; padding: 14px; text-align: center; border: 1px dashed #86efac; background: #f4fbf6; color: #15803d; font-weight: 800; border-radius: 8px; }
  </style></head><body>
  <div class="top">
    <div>
      <div class="eyebrow">Agrupación Residencial El Parque de las Flores</div>
      <h1>Saldos pendientes</h1>
    </div>
    <div class="right">
      <div class="concepto">${esc(causacionActiva?.concepto_nombre)}</div>
      <div class="fecha">Impreso el ${esc(fechaStr)}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi azul"><div class="lbl">Total unidades</div><div class="val">${totalUnidades}</div></div>
    <div class="kpi verde"><div class="lbl">Ya pagaron</div><div class="val">${totalPagadas}</div><div class="sub">${pct}% de las unidades</div></div>
    <div class="kpi rojo"><div class="lbl">Sin pagar</div><div class="val">${sinPagar.length}</div><div class="sub">${abonados.length} con abono · ${pendientes.length} sin pago</div></div>
    <div class="kpi gris"><div class="lbl">Por cobrar</div><div class="val">${fmt(totalPorCobrar)}</div></div>
  </div>

  <div class="avance">
    <div class="barra"><i></i></div>
    <div class="txt">Recaudado <b>${fmt(totalPagado)}</b> · ${totalPagadas} de ${totalUnidades} unidades al día</div>
  </div>
  <p class="nota">Este documento muestra únicamente las unidades con saldo pendiente; las ${totalPagadas} que ya cancelaron no aparecen.</p>

  ${sinPagar.length === 0 ? `<div class="ok">Todas las unidades están al día.</div>` : ""}
  ${abonados.length > 0 ? `<div class="sec abono"><i></i><h2>Con abono — saldo parcial</h2><span>${plural(abonados.length, "unidad", "unidades")}</span></div>${tabla(abonados, true)}` : ""}
  ${pendientes.length > 0 ? `<div class="sec pend"><i></i><h2>Sin ningún pago</h2><span>${plural(pendientes.length, "unidad", "unidades")}</span></div>${tabla(pendientes, false)}` : ""}

  <div class="footer"><p>Admin · Parque de las Flores</p><p>Recaudado ${fmt(totalPagado)} · Por cobrar ${fmt(totalPorCobrar)}</p></div>
  </body></html>`;
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.onload = () => { win.focus(); win.print(); };
}

export default function Causacion({ role }: { role?: string }) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  // "T5-101" -> "Torre 5 - 101" o "5101" según el formato elegido en Configuración
  const dispUnidad = (unidad: string | null | undefined) => {
    const m = unidad?.match(/^T?(\d+)-(.+)$/i);
    if (!m) return unidad || "";
    return formatearUnidad(`T${m[1]}`, m[2], config.formatoUnidad);
  };
  const [conceptos, setConceptos] = useState<any[]>([]);
  const [residentes, setResidentes] = useState<any[]>([]);
  const [historial, setHistorial] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [generando, setGenerando] = useState(false);
  const [showDetalles, setShowDetalles] = useState(false);
  const [causacionActiva, setCausacionActiva] = useState<any>(null);
  const [deudasDetalle, setDeudasDetalle] = useState<any[]>([]);
  const [loadingDetalle, setLoadingDetalle] = useState(false);
  const [busquedaDetalle, setBusquedaDetalle] = useState("");
  const [filtroModal, setFiltroModal] = useState<"TODOS" | "PENDIENTE" | "ABONO" | "PAGADO">("TODOS");
  const [conceptoId, setConceptoId] = useState("");
  const [mesDeuda, setMesDeuda] = useState("");
  const [fechaLimite, setFechaLimite] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("TODOS");
  const [mesesAbiertos, setMesesAbiertos] = useState<Record<string, boolean>>({});
  const [menuConceptos, setMenuConceptos] = useState(false);

  // ── NUEVO: modo selección de residentes ──
  const [modoSeleccion, setModoSeleccion] = useState(false);   // false = todos, true = elegir
  const [residentesSeleccionados, setResidentesSeleccionados] = useState<Set<number>>(new Set());
  const [busquedaResidente, setBusquedaResidente] = useState("");

  // ── Agregar residente a causación manual ──
  const [showAgregarResidente, setShowAgregarResidente] = useState(false);
  const [residentesParaAgregar, setResidentesParaAgregar] = useState<Set<number>>(new Set());
  const [busquedaAgregar, setBusquedaAgregar] = useState("");
  const [agregando, setAgregando] = useState(false);

  useEffect(() => {
    cargarDatos();
    const canal = supabase.channel("causacion-rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "causaciones_globales" }, cargarDatos)
      .on("postgres_changes", { event: "*", schema: "public", table: "deudas_residentes" }, cargarDatos)
      .subscribe();
    return () => { supabase.removeChannel(canal); };
  }, []);

  async function cargarDatos() {
    setLoading(true);
    try {
      const [c, r, h] = await Promise.all([
        supabase.from("conceptos_pago").select("*"),
        supabase.from("residentes").select("*"),
        supabase.from("causaciones_globales").select("*").order("mes_causado", { ascending: false })
      ]);
      if (c.data) setConceptos(c.data);
      if (r.data) setResidentes(r.data);
      if (h.data) {
        setHistorial(h.data);
        if (h.data.length > 0) setMesesAbiertos({ [h.data[0].mes_causado]: true });
      }
    } catch (e) {
      console.error("Error cargando causaciones:", e);
    } finally {
      setLoading(false);
    }
  }

  const historialAgrupado = useMemo(() => {
    const grupos: Record<string, any[]> = {};
    historial.forEach(h => {
      if (!grupos[h.mes_causado]) grupos[h.mes_causado] = [];
      grupos[h.mes_causado].push(h);
    });
    return grupos;
  }, [historial]);

  const mesesOrdenados = Object.keys(historialAgrupado).sort().reverse();

  // Residentes filtrados por vehículo
  // En modo masivo (General/Carros/Motos/Bicis): Torre 1 excluida
  // En modo selección manual: todas las torres disponibles
  const residentesPorTipo = useMemo(() => residentes.filter(r => {
    const esTorre1 = r.torre === "Torre 1";
    if (!modoSeleccion && esTorre1) return false;
    if (filtroTipo === "TODOS") return true;
    if (filtroTipo === "CARRO") return (r.carros || 0) > 0;
    if (filtroTipo === "MOTO") return (r.motos || 0) > 0;
    if (filtroTipo === "BICI") return (r.bicis || 0) > 0;
    return false;
  }), [residentes, filtroTipo, modoSeleccion]);

  // Residentes que finalmente se van a causar
  const residentesAfectados = useMemo(() => {
    if (!modoSeleccion) return residentesPorTipo;
    return residentesPorTipo.filter(r => residentesSeleccionados.has(r.id));
  }, [residentesPorTipo, modoSeleccion, residentesSeleccionados]);

  // Residentes visibles en el selector (con búsqueda y orden 5,6,7,8,1)
  const ORDEN_TORRES: Record<string, number> = { "Torre 5": 0, "Torre 6": 1, "Torre 7": 2, "Torre 8": 3, "Torre 1": 4 };

  const residentesFiltradosSelector = useMemo(() => {
    const q = busquedaResidente.toLowerCase().replace(/[-\s]/g, ""); // normaliza "5-101" → "5101"
    const lista = residentesPorTipo.filter(r => {
      if (!q) return true;
      const torreNum = r.torre?.replace(/\D/g, "") || "";           // "Torre 5" → "5"
      const apto = r.apartamento || "";
      const codigoUnido = `${torreNum}${apto}`;                     // "5101"
      return (
        codigoUnido.includes(q) ||
        r.nombre?.toLowerCase().includes(q) ||
        r.torre?.toLowerCase().includes(q)
      );
    });
    // Ordenar: 5, 6, 7, 8, 1 y dentro de cada torre por apartamento
    return lista.sort((a, b) => {
      const oa = ORDEN_TORRES[a.torre] ?? 9;
      const ob = ORDEN_TORRES[b.torre] ?? 9;
      if (oa !== ob) return oa - ob;
      return (a.apartamento || "").localeCompare(b.apartamento || "");
    });
  }, [residentesPorTipo, busquedaResidente]);

  function toggleResidente(id: number) {
    setResidentesSeleccionados(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  function seleccionarTodos() {
    setResidentesSeleccionados(new Set(residentesPorTipo.map(r => r.id)));
  }

  function limpiarSeleccion() {
    setResidentesSeleccionados(new Set());
  }

  const deudasFiltradas = useMemo(() => {
    let lista = deudasDetalle.filter(d =>
      d.unidad?.toLowerCase().includes(busquedaDetalle.toLowerCase()) ||
      d.residentes?.nombre?.toLowerCase().includes(busquedaDetalle.toLowerCase())
    );
    if (filtroModal === "PENDIENTE") lista = lista.filter(d => Number(d.saldo_pendiente) > 0 && Number(d.monto_original) <= Number(d.saldo_pendiente));
    if (filtroModal === "ABONO") lista = lista.filter(d => Number(d.saldo_pendiente) > 0 && Number(d.monto_original) > Number(d.saldo_pendiente));
    if (filtroModal === "PAGADO") lista = lista.filter(d => Number(d.saldo_pendiente) === 0);
    return lista;
  }, [deudasDetalle, busquedaDetalle, filtroModal]);

  const cntPagado = useMemo(() => deudasDetalle.filter(d => Number(d.saldo_pendiente) === 0).length, [deudasDetalle]);
  const cntAbono = useMemo(() => deudasDetalle.filter(d => Number(d.saldo_pendiente) > 0 && Number(d.monto_original) > Number(d.saldo_pendiente)).length, [deudasDetalle]);
  const cntPendiente = useMemo(() => deudasDetalle.filter(d => Number(d.saldo_pendiente) > 0 && Number(d.monto_original) <= Number(d.saldo_pendiente)).length, [deudasDetalle]);

  async function cambiarModo(id: number, nuevoModo: string) {
    if (role === "contador") return alert("No tienes permiso para modificar causaciones.");
    setHistorial(prev => prev.map(h => h.id === id ? { ...h, tipo_cobro: nuevoModo } : h));
    await supabase.from("causaciones_globales").update({ tipo_cobro: nuevoModo }).eq("id", id);
  }

  async function verDetalles(causacion: any) {
    setCausacionActiva(causacion);
    setShowDetalles(true);
    setLoadingDetalle(true);
    setBusquedaDetalle("");
    setFiltroModal("TODOS");
    const { data } = await supabase
      .from("deudas_residentes")
      .select("*, residentes(nombre), causaciones_globales(mes_causado, tipo_cobro)")
      .eq("causacion_id", causacion.id)
      .order("unidad", { ascending: true });
    if (data) setDeudasDetalle(data);
    setLoadingDetalle(false);
  }

  // ── AGREGAR RESIDENTE A CAUSACIÓN MANUAL ──
  async function agregarResidentesACausacion() {
    if (!causacionActiva || residentesParaAgregar.size === 0) return;
    setAgregando(true);
    // Obtener concepto de la causación activa para calcular montos
    const residentesExistentes = new Set(deudasDetalle.map((d: any) => d.residente_id));
    const nuevos = residentes.filter(r => residentesParaAgregar.has(r.id) && !residentesExistentes.has(r.id));
    if (nuevos.length === 0) { setAgregando(false); return; }
    const deudasAInsertar = nuevos.map(res => ({
      causacion_id: causacionActiva.id,
      residente_id: res.id,
      unidad: `T${res.torre.slice(-1)}-${res.apartamento}`,
      concepto_nombre: causacionActiva.concepto_nombre,
      monto_original: causacionActiva.monto_ref || 0,
      precio_m1: causacionActiva.monto_ref || 0,
      precio_m2: causacionActiva.monto_ref || 0,
      precio_m3: causacionActiva.monto_ref || 0,
      saldo_pendiente: causacionActiva.monto_ref || 0,
      fecha_vencimiento: causacionActiva.fecha_limite,
      estado: "PENDIENTE",
    }));
    // Usar monto del primer registro existente como referencia
    const montoRef = deudasDetalle[0] ? Number(deudasDetalle[0].monto_original) : 0;
    const deudasConMonto = deudasAInsertar.map(d => ({
      ...d,
      monto_original: montoRef,
      precio_m1: montoRef,
      precio_m2: montoRef,
      precio_m3: montoRef,
      saldo_pendiente: montoRef,
    }));
    await supabase.from("deudas_residentes").insert(deudasConMonto);
    // Actualizar total_residentes en la causacion
    await supabase.from("causaciones_globales")
      .update({ total_residentes: deudasDetalle.length + nuevos.length })
      .eq("id", causacionActiva.id);
    // Refrescar
    const { data } = await supabase
      .from("deudas_residentes")
      .select("*, residentes(nombre), causaciones_globales(mes_causado, tipo_cobro)")
      .eq("causacion_id", causacionActiva.id)
      .order("unidad", { ascending: true });
    if (data) setDeudasDetalle(data);
    setShowAgregarResidente(false);
    setResidentesParaAgregar(new Set());
    setBusquedaAgregar("");
    setAgregando(false);
    await cargarDatos();
  }

  async function generarCausacion() {
    if (role === "contador") return alert("No tienes permiso para generar causaciones.");
    if (!conceptoId || !mesDeuda || !fechaLimite) return;
    const conceptoBase = conceptos.find(c => c.id === parseInt(conceptoId));
    let concepto: any;
    try { concepto = conceptoBase && conceptoDelMes(conceptoBase, mesDeuda, await cargarTarifas()); }
    catch (e: any) { return alert(e.message); }
    if (!concepto || !confirm(`¿Confirmar cobros para ${residentesAfectados.length} unidades?`)) return;
    setGenerando(true);
    try {
      const [anio, mesNum] = mesDeuda.split("-");
      const MESES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
      const periodoTexto = `${MESES[parseInt(mesNum) - 1]} ${anio}`;
      const nombreConPeriodo = `${concepto.nombre.trim().toUpperCase()} (${periodoTexto})`;
      const nombreAnticipo = `ANTICIPO - ${concepto.nombre.trim().toUpperCase()} (${periodoTexto})`;
      const { data: anticiposExistentes } = await supabase.from("deudas_residentes").select("id, residente_id, saldo_pendiente, precio_m1, monto_original, total_abonado").eq("concepto_nombre", nombreAnticipo).eq("estado", "ANTICIPO");
      const anticiposPorResidente: Record<number, any> = {};
      (anticiposExistentes || []).forEach(a => { anticiposPorResidente[a.residente_id] = a; });
      const { data: lote, error: errLote } = await supabase.from("causaciones_globales")
        .insert([{ mes_causado: mesDeuda, concepto_nombre: nombreConPeriodo, total_residentes: residentesAfectados.length, fecha_limite: fechaLimite, tipo_cobro: modoSeleccion ? "MANUAL" : "NORMAL" }])
        .select().single();
      if (errLote) throw errLote;
      const deudasAInsertar: any[] = [];
      const anticiposAActualizar: Array<{ id: number; nuevoSaldo: number }> = [];
      for (const res of residentesAfectados) {
        let factor = 1;
        const nombreC = concepto.nombre.toUpperCase();
        if (concepto.cobro_por_vehiculo) {
          if (nombreC.includes("CARRO")) factor = Number(res.carros) || 0;
          else if (nombreC.includes("MOTO")) factor = Number(res.motos) || 0;
          else if (nombreC.includes("BICI")) factor = Number(res.bicis) || 0;
        }
        if (factor === 0) continue;
        const montoBase = (Number(concepto.monto_1_10) || 0) * factor;
        const montoM2 = (Number(concepto.monto_11_20) || montoBase) * factor;
        const montoM3 = (Number(concepto.monto_21_adelante) || montoBase) * factor;
        const anticipo = anticiposPorResidente[res.id];
        if (anticipo) {
          // Flujo legacy: crédito directo → saldo_pendiente negativo (valor a favor tal cual).
          // Flujo nuevo: lo realmente abonado se lee directo de total_abonado
          // (se acumula solo con pagos reales, nunca se reconstruye), así que
          // no depende de qué tarifa estuviera vigente cuando se pagó.
          const saldoAnticipo = Number(anticipo.saldo_pendiente) || 0;
          let valorPagado: number;
          if (saldoAnticipo < 0) {
            valorPagado = Math.abs(saldoAnticipo);
          } else {
            valorPagado = Number(anticipo.total_abonado) || 0;
          }
          if (valorPagado >= montoBase) {
            deudasAInsertar.push({ causacion_id: lote.id, residente_id: res.id, unidad: `T${res.torre.slice(-1)}-${res.apartamento}`, concepto_nombre: nombreConPeriodo, monto_original: montoM2, precio_m1: montoBase, precio_m2: montoM2, precio_m3: montoM3, saldo_pendiente: 0, fecha_vencimiento: fechaLimite, estado: "PAGADO", corte1: concepto.corte1, corte2: concepto.corte2 });
            anticiposAActualizar.push({ id: anticipo.id, nuevoSaldo: 0 });
          } else {
            const diferencia = montoBase - valorPagado;
            deudasAInsertar.push({ causacion_id: lote.id, residente_id: res.id, unidad: `T${res.torre.slice(-1)}-${res.apartamento}`, concepto_nombre: nombreConPeriodo, monto_original: montoM2, precio_m1: diferencia, precio_m2: montoM2 - valorPagado, precio_m3: montoM3 - valorPagado, saldo_pendiente: diferencia, fecha_vencimiento: fechaLimite, estado: "PENDIENTE", corte1: concepto.corte1, corte2: concepto.corte2 });
            anticiposAActualizar.push({ id: anticipo.id, nuevoSaldo: 0 });
          }
        } else {
          deudasAInsertar.push({ causacion_id: lote.id, residente_id: res.id, unidad: `T${res.torre.slice(-1)}-${res.apartamento}`, concepto_nombre: nombreConPeriodo, monto_original: montoM2, precio_m1: montoBase, precio_m2: montoM2, precio_m3: montoM3, saldo_pendiente: montoM2, fecha_vencimiento: fechaLimite, estado: "PENDIENTE", corte1: concepto.corte1, corte2: concepto.corte2 });
        }
      }
      if (deudasAInsertar.length > 0) await supabase.from("deudas_residentes").insert(deudasAInsertar);
      for (const { id, nuevoSaldo } of anticiposAActualizar) {
        await supabase.from("deudas_residentes").update({ saldo_pendiente: nuevoSaldo, estado: "APLICADO" }).eq("id", id);
      }
      await cargarDatos();
      setConceptoId("");
      setModoSeleccion(false);
      setResidentesSeleccionados(new Set());
      alert(`Causación completada.\n· ${deudasAInsertar.length - anticiposAActualizar.length} cobros normales\n${anticiposAActualizar.length > 0 ? `· ${anticiposAActualizar.length} anticipos aplicados` : ""}`);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setGenerando(false);
    }
  }

  const MESES_NOMBRES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
  const fmt = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;
  // Conteo para badges: siempre excluye Torre 1 (modo masivo)
  const conteoFiltro = (key: string) => residentes.filter(r => {
    if (r.torre === "Torre 1") return false;
    if (key === "TODOS") return true;
    if (key === "CARRO") return (r.carros || 0) > 0;
    if (key === "MOTO") return (r.motos || 0) > 0;
    if (key === "BICI") return (r.bicis || 0) > 0;
    return false;
  }).length;

  if (loading) return (
    <div className="flex h-64 items-center justify-center">
      <CargandoInline acento={acento} mensaje="Cargando causaciones" />
    </div>
  );

  const filtroTabs = [
    { key: "TODOS", label: "General", icon: <Users size={14} />, count: conteoFiltro("TODOS") },
    { key: "CARRO", label: "Carros", icon: <Car size={14} />, count: conteoFiltro("CARRO") },
    { key: "MOTO", label: "Motos", icon: <Zap size={14} />, count: conteoFiltro("MOTO") },
    { key: "BICI", label: "Bicis", icon: <Bike size={14} />, count: conteoFiltro("BICI") },
  ];

  const listoParaGenerar = !!conceptoId && !!mesDeuda && !!fechaLimite && (!modoSeleccion || residentesSeleccionados.size > 0);

  const txtAcento = textoSobre(acento);
  const conceptoSel = conceptos.find(c => String(c.id) === conceptoId);
  const campoOscuro = "h-10 rounded-lg bg-white/[0.04] border border-white/10 px-3 flex items-center gap-2 focus-within:border-[var(--accent)] transition-colors";
  const pl = (n: number, s: string, p: string) => (n === 1 ? s : p);
  const faltante = !conceptoId ? "Elige un concepto"
    : !mesDeuda ? "Elige el periodo a causar"
      : !fechaLimite ? "Define la fecha límite"
        : modoSeleccion && residentesSeleccionados.size === 0 ? "Selecciona al menos un residente"
          : "";
  const nombreFiltro = modoSeleccion ? "Selección manual" : (filtroTabs.find(t => t.key === filtroTipo)?.label || "General");

  return (
    <div className="w-full max-w-none space-y-4 sm:space-y-6 pb-24 font-sans text-slate-800" style={{ ["--accent" as any]: acento }}>

      {/* ══════════════════════════════════════════════════════════════
          MOTOR DE CAUSACIÓN — panel oscuro, flujo en 3 pasos
      ══════════════════════════════════════════════════════════════ */}
      <section className={`relative rounded-2xl ${SOMBRA_OSCURA}`} style={{ background: FONDO_PANEL }}>

        <div className="relative overflow-hidden rounded-t-2xl flex items-center gap-3 sm:gap-3.5 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.08]">
          <HojasMarca color={acento} className="bottom-0 right-0 h-[80%] sm:h-full opacity-60" />
          <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
            <Layers size={19} style={{ color: txtAcento }} strokeWidth={2.3} />
          </div>
          <span className="relative w-px h-8 bg-white/10 shrink-0 hidden sm:block" />
          <div className="relative min-w-0 flex-1">
            <h2 className="text-white font-bold text-[15px] sm:text-lg tracking-normal leading-tight">Motor de Causación</h2>
            <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-1 truncate">
              Genera cobros masivos en tres pasos · los anticipos se aplican solos
            </p>
          </div>
        </div>

        <div className="relative p-2.5 sm:p-3 space-y-2">

          {/* Los 3 pasos: concepto arriba y periodo + fecha lado a lado en celular */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            <PasoOscuro n={1} label="Concepto" listo={!!conceptoId} acento={acento} className="col-span-2 md:col-span-1">
              <div className="relative">
                <button type="button" onClick={() => setMenuConceptos(v => !v)}
                  className={`${campoOscuro} w-full text-left cursor-pointer`}
                  style={menuConceptos ? { borderColor: acento } : undefined}>
                  <span className={`min-w-0 flex-1 truncate text-[13px] font-bold ${conceptoSel ? "text-white" : "text-slate-400"}`}>
                    {conceptoSel ? conceptoSel.nombre : "Seleccionar…"}
                  </span>
                  <ChevronDown size={15} className={`text-slate-400 shrink-0 transition-transform ${menuConceptos ? "rotate-180" : ""}`} />
                </button>

                {menuConceptos && (
                  <>
                    <div className="fixed inset-0 z-20" onClick={() => setMenuConceptos(false)} />
                    <div className="absolute z-30 left-0 right-0 mt-2 rounded-xl border border-white/10 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150"
                      style={{ background: "#0d1117" }}>
                      <div className="max-h-64 overflow-y-auto py-1.5">
                        {conceptos.length === 0 ? (
                          <p className="text-center py-6 text-[10px] font-black text-slate-500 uppercase tracking-widest">Sin conceptos</p>
                        ) : conceptos.map(c => {
                          const sel = String(c.id) === conceptoId;
                          return (
                            <button key={c.id} type="button"
                              onClick={() => { setConceptoId(String(c.id)); setMenuConceptos(false); }}
                              className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-white/[0.06] transition-colors"
                              style={sel ? { backgroundColor: hexToRgba(acento, 0.16) } : undefined}>
                              <span className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all"
                                style={sel ? { backgroundColor: acento, borderColor: acento } : { borderColor: "rgba(255,255,255,0.18)" }}>
                                {sel && <Check size={12} strokeWidth={3} style={{ color: txtAcento }} />}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-[12px] sm:text-[13px] font-bold text-white truncate">{c.nombre}</span>
                                {c.cobro_por_vehiculo && <span className="block text-[10px] text-slate-400 font-medium mt-0.5">Cobro por vehículo</span>}
                              </span>
                              {Number(c.monto_1_10) > 0 && (
                                <span className="text-[11px] font-black tabular-nums text-slate-300 shrink-0">{fmt(Number(c.monto_1_10))}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </PasoOscuro>

            <PasoOscuro n={2} label="Periodo a causar" listo={!!mesDeuda} acento={acento}>
              <div className={campoOscuro}>
                <input type="month" value={mesDeuda} onChange={e => setMesDeuda(e.target.value)}
                  className="min-w-0 w-full h-full bg-transparent text-[13px] font-bold text-white outline-none"
                  style={{ colorScheme: "dark" }} />
              </div>
            </PasoOscuro>

            <PasoOscuro n={3} label="Fecha límite" listo={!!fechaLimite} acento={acento}>
              <div className={campoOscuro}>
                <input type="date" value={fechaLimite} onChange={e => setFechaLimite(e.target.value)}
                  className="min-w-0 w-full h-full bg-transparent text-[13px] font-bold text-white outline-none"
                  style={{ colorScheme: "dark" }} />
              </div>
            </PasoOscuro>
          </div>

          {/* Aplicar a */}
          <div className="rounded-xl bg-white/[0.05] border border-white/[0.08] p-2.5 sm:p-3">
            <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1.5 sm:mb-2">Aplicar a</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
              {filtroTabs.map(({ key, label, icon, count }) => {
                const activo = filtroTipo === key;
                return (
                  <button key={key}
                    onClick={() => { setFiltroTipo(key); setResidentesSeleccionados(new Set()); }}
                    className="h-10 flex items-center justify-between gap-2 px-2.5 sm:px-3 rounded-lg font-black text-[11px] sm:text-xs border transition-all active:scale-[0.97]"
                    style={activo
                      ? { backgroundColor: hexToRgba(acento, 0.2), borderColor: acento, color: "#fff" }
                      : { backgroundColor: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.08)", color: "#cbd5e1" }}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="shrink-0" style={activo ? { color: acento } : undefined}>{icon}</span>
                      <span className="uppercase tracking-wide truncate">{label}</span>
                    </span>
                    <span className="text-[10px] font-black tabular-nums px-1.5 py-0.5 rounded-md leading-none shrink-0"
                      style={activo ? { backgroundColor: acento, color: txtAcento } : { backgroundColor: "rgba(255,255,255,0.08)", color: "#94a3b8" }}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selección manual */}
          <div className="rounded-xl bg-white/[0.05] border border-white/[0.08] overflow-hidden">
            <button
              onClick={() => { setModoSeleccion(!modoSeleccion); setResidentesSeleccionados(new Set()); }}
              className="w-full flex items-center gap-3 px-2.5 sm:px-3 py-2 sm:py-2.5 text-left"
            >
              <span className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ring-1"
                style={{ backgroundColor: hexToRgba(acento, 0.18), color: acento, ["--tw-ring-color" as any]: hexToRgba(acento, 0.35) }}>
                <UserCheck size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] sm:text-sm font-bold text-white leading-tight">
                  {modoSeleccion ? "Selección manual activa" : "¿Elegir residentes específicos?"}
                </span>
                <span className="block text-[10px] sm:text-[11px] text-slate-400 font-medium mt-0.5 leading-snug truncate">
                  {modoSeleccion ? "Incluye todas las torres, también la Torre 1" : "Por defecto se cobra a todas las unidades (sin Torre 1)"}
                </span>
              </span>
              <ChevronDown size={16} className={`text-slate-400 shrink-0 transition-transform ${modoSeleccion ? "rotate-180" : ""}`} />
            </button>

            {modoSeleccion && (
              <div className="border-t border-white/[0.08] p-2.5 sm:p-3 space-y-2 animate-in slide-in-from-top-2 duration-300">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-slate-300">
                    {residentesSeleccionados.size === 0 ? "Ninguno seleccionado" : `${residentesSeleccionados.size} ${pl(residentesSeleccionados.size, "seleccionado", "seleccionados")}`}
                  </p>
                  <div className="flex gap-1.5">
                    <button onClick={seleccionarTodos}
                      className="h-8 px-3 rounded-lg text-[9px] sm:text-[10px] font-black uppercase tracking-widest active:scale-95 transition"
                      style={{ backgroundColor: hexToRgba(acento, 0.2), color: acento }}>
                      Todos
                    </button>
                    <button onClick={limpiarSeleccion}
                      className="h-8 px-3 rounded-lg text-[9px] sm:text-[10px] font-black uppercase tracking-widest bg-white/[0.08] text-slate-300 hover:bg-white/[0.12] active:scale-95 transition">
                      Limpiar
                    </button>
                  </div>
                </div>

                <div className={`${campoOscuro} h-10 sm:h-11`}>
                  <Search size={14} className="text-slate-400 shrink-0" />
                  <input type="text" placeholder="Buscar residente, torre, apto…" value={busquedaResidente}
                    onChange={e => setBusquedaResidente(e.target.value)}
                    className="min-w-0 w-full h-full bg-transparent text-xs sm:text-[13px] font-semibold text-white placeholder:text-slate-500 placeholder:font-normal outline-none" />
                </div>

                <div className="max-h-60 overflow-y-auto rounded-xl bg-white divide-y divide-slate-100">
                  {residentesFiltradosSelector.map(r => {
                    const sel = residentesSeleccionados.has(r.id);
                    return (
                      <button key={r.id} onClick={() => toggleResidente(r.id)}
                        className="w-full flex items-center gap-3 px-3 sm:px-4 py-2.5 text-left transition-colors hover:bg-slate-50"
                        style={sel ? { backgroundColor: hexToRgba(acento, 0.1) } : undefined}>
                        <span className="w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-all"
                          style={sel ? { backgroundColor: acento, borderColor: acento } : { backgroundColor: "#fff", borderColor: "#cbd5e1" }}>
                          {sel && <Check size={12} strokeWidth={3} style={{ color: txtAcento }} />}
                        </span>
                        <span className="text-[10px] font-black px-2 py-1 rounded-lg shrink-0 bg-[#111114] text-white">
                          {formatearUnidad(`T${r.torre?.slice(-1)}`, r.apartamento, config.formatoUnidad)}
                        </span>
                        <span className="text-[12px] font-semibold text-slate-700 truncate">{r.nombre}</span>
                      </button>
                    );
                  })}
                  {residentesFiltradosSelector.length === 0 && (
                    <p className="text-center py-8 text-[10px] font-black text-slate-300 uppercase tracking-widest">Sin resultados</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Resumen + procesar */}
          <div className="rounded-xl bg-white/[0.05] border border-white/[0.08] p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 ring-1"
                style={{ backgroundColor: hexToRgba(acento, 0.18), color: acento, ["--tw-ring-color" as any]: hexToRgba(acento, 0.35) }}>
                <ClipboardList size={16} />
              </span>
              <span className="hidden sm:block w-px h-8 bg-white/10 shrink-0" />
              <div className="min-w-0">
                <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight">Se generarán cobros para</p>
                <p className="text-white font-extrabold text-lg sm:text-xl tabular-nums leading-tight">
                  {residentesAfectados.length}{" "}
                  <span className="text-xs sm:text-sm font-bold text-slate-400">{pl(residentesAfectados.length, "unidad", "unidades")}</span>
                </p>
                <p className={`text-[10px] sm:text-[11px] font-semibold mt-0.5 ${faltante ? "text-amber-300" : "text-slate-500"}`}>
                  {faltante || nombreFiltro}
                </p>
              </div>
            </div>

            <button
              onClick={generarCausacion}
              disabled={generando || !listoParaGenerar}
              className="h-11 w-full sm:w-auto px-5 sm:px-6 rounded-xl font-black text-[11px] sm:text-xs uppercase tracking-widest active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-2 shrink-0 transition-all hover:opacity-90"
              style={{ backgroundColor: acento, color: txtAcento, boxShadow: listoParaGenerar ? `0 12px 24px -10px ${hexToRgba(acento, 0.55)}` : undefined }}
            >
              {generando
                ? <><Loader2 className="animate-spin" size={15} /><span>Procesando…</span></>
                : <><Settings size={15} /><span>Procesar causación</span><ArrowRight size={15} strokeWidth={2.5} /></>}
            </button>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
          HISTORIAL — tarjeta clara con meses desplegables
      ══════════════════════════════════════════════════════════════ */}
      <section className="relative bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <HojasMarca color={acento} className="top-0 right-0 h-[72px] sm:h-[96px] rotate-180 opacity-70" />

        <div className="relative flex items-start gap-3 sm:gap-4 p-4 sm:p-6 pb-3 sm:pb-4">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.16) }}>
            <History size={22} style={{ color: acento }} />
          </div>
          <div className="min-w-0">
            <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Registro de cobros</p>
            <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight leading-tight mt-0.5">Historial de causaciones</h3>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="w-5 h-[3px] rounded-full shrink-0" style={{ backgroundColor: acento }} />
              <p className="text-[11px] sm:text-xs text-slate-400 font-semibold">
                {mesesOrdenados.length} {pl(mesesOrdenados.length, "periodo", "periodos")} · {historial.length} {pl(historial.length, "causación", "causaciones")}
              </p>
            </div>
          </div>
        </div>

        <div className="relative px-3 sm:px-6 pb-4 sm:pb-6 space-y-3">
          {mesesOrdenados.length === 0 ? (
            <div className="py-14 text-center border-2 border-dashed border-slate-200 rounded-2xl">
              <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <TrendingUp className="text-slate-300" size={24} />
              </div>
              <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.3em]">Sin causaciones registradas</p>
            </div>
          ) : mesesOrdenados.map(mesKey => {
            const [anio, mesNum] = mesKey.split("-");
            const nombreMes = `${MESES_NOMBRES[parseInt(mesNum) - 1]} ${anio}`;
            const abierto = mesesAbiertos[mesKey] ?? false;
            const items = historialAgrupado[mesKey];
            return (
              <div key={mesKey} className="rounded-2xl overflow-hidden border border-slate-200">
                <button
                  onClick={() => setMesesAbiertos(prev => ({ ...prev, [mesKey]: !prev[mesKey] }))}
                  className="relative w-full overflow-hidden flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 text-left"
                  style={{ background: FONDO_PANEL }}
                >
                  <HojasMarca color={acento} className="bottom-0 right-10 h-full opacity-40" />
                  <div className="relative flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <span className="w-1 h-5 rounded-full shrink-0" style={{ backgroundColor: acento }} />
                    <span className="font-extrabold text-white text-sm sm:text-base uppercase tracking-tight truncate">{nombreMes}</span>
                    <span className="text-[9px] sm:text-[10px] font-bold text-slate-300 bg-white/10 px-2.5 py-1 rounded-full shrink-0">
                      {items.length} {pl(items.length, "concepto", "conceptos")}
                    </span>
                  </div>
                  <span className="relative w-8 h-8 rounded-lg flex items-center justify-center transition-all shrink-0"
                    style={abierto ? { backgroundColor: acento, color: txtAcento } : { backgroundColor: "rgba(255,255,255,0.08)", color: "#94a3b8" }}>
                    {abierto ? <ChevronUp size={15} strokeWidth={2.5} /> : <ChevronDown size={15} strokeWidth={2.5} />}
                  </span>
                </button>

                {abierto && (
                  <div className="bg-white divide-y divide-slate-100">
                    {items.map(h => {
                      const modoActual = h.tipo_cobro || "NORMAL";
                      return (
                        <div key={h.id} className="flex flex-col lg:flex-row lg:items-center gap-3 px-4 sm:px-5 py-3.5 hover:bg-slate-50/60 transition-colors">

                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12) }}>
                              <History size={15} style={{ color: acento }} />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="font-black text-[11px] sm:text-xs text-slate-800 uppercase leading-tight">{h.concepto_nombre}</p>
                                {h.generado_automatico && (
                                  <span className="text-[8px] px-1.5 py-0.5 rounded-md font-black bg-emerald-50 text-emerald-600 shrink-0">AUTO</span>
                                )}
                              </div>
                              <p className="text-[10px] sm:text-[11px] font-semibold text-slate-400 mt-0.5">{h.total_residentes} unidades</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 lg:shrink-0">
                            <div className="grid grid-cols-3 flex-1 lg:flex lg:flex-none bg-slate-100 p-0.5 rounded-xl gap-0.5">
                              {[
                                { key: "M1", label: "Desc.", icon: <Percent size={10} /> },
                                { key: "M2", label: "S/D.", icon: <ShieldOff size={10} /> },
                                { key: "NORMAL", label: "Auto", icon: null },
                              ].map(({ key, label, icon }) => {
                                const active = modoActual === key;
                                const styleActive = key === "M1"
                                  ? { backgroundColor: acento, color: txtAcento }
                                  : key === "M2"
                                    ? { backgroundColor: "#e11d48", color: "#fff" }
                                    : { backgroundColor: "#111114", color: "#fff" };
                                return (
                                  <button key={key} onClick={() => cambiarModo(h.id, key)}
                                    className={`h-9 flex items-center justify-center gap-1 px-3 rounded-[10px] text-[10px] font-black transition-all duration-150 ${active ? "shadow-sm" : "text-slate-400 hover:text-slate-700 hover:bg-white"}`}
                                    style={active ? styleActive : undefined}>
                                    {icon}{label}
                                  </button>
                                );
                              })}
                            </div>

                            <button onClick={() => verDetalles(h)} title="Ver detalle"
                              className="w-10 h-10 shrink-0 bg-white border border-slate-200 text-slate-400 rounded-xl flex items-center justify-center transition-all active:scale-95 hover:bg-[var(--accent)] hover:border-[var(--accent)] hover:text-white">
                              <Eye size={15} />
                            </button>
                            <button
                              onClick={async () => {
                                if (role === "contador") return alert("Sin permiso.");
                                if (confirm("¿Borrar esta causación y sus deudas?")) {
                                  await supabase.from("deudas_residentes").delete().eq("causacion_id", h.id);
                                  await supabase.from("causaciones_globales").delete().eq("id", h.id);
                                  cargarDatos();
                                }
                              }}
                              title="Eliminar"
                              className="w-10 h-10 shrink-0 bg-white border border-slate-200 text-slate-300 rounded-xl flex items-center justify-center hover:bg-rose-500 hover:border-rose-500 hover:text-white transition-all active:scale-95">
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ── MODAL DETALLE ─────────────────────────────────────────────── */}
      {showDetalles && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md z-[500] flex flex-col items-center justify-end sm:justify-center p-0 sm:p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full sm:max-w-3xl rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden max-h-[92dvh] sm:max-h-[85vh] animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300">

            <div className="relative overflow-hidden flex items-center justify-between gap-3 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.08] shrink-0" style={{ background: FONDO_OSCURO }}>
              <HojasMarca color={acento} className="bottom-0 right-0 h-full opacity-50" />
              <div className="relative flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
                  <Eye size={17} style={{ color: txtAcento }} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-white text-sm sm:text-base leading-tight">Detalle de causación</h3>
                  <p className="text-[10px] sm:text-[11px] text-slate-400 font-medium mt-0.5 truncate">{causacionActiva?.concepto_nombre}</p>
                </div>
              </div>
              <div className="relative flex items-center gap-1.5 sm:gap-2 shrink-0">
                {causacionActiva?.tipo_cobro === "MANUAL" && role !== "contador" && (
                  <button
                    onClick={() => { setShowAgregarResidente(true); setResidentesParaAgregar(new Set()); setBusquedaAgregar(""); }}
                    aria-label="Agregar residente"
                    className="h-10 w-10 sm:w-auto sm:px-4 flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/15 border border-white/10 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95"
                  >
                    <UserPlus size={15} />
                    <span className="hidden sm:inline">Agregar</span>
                  </button>
                )}
                <button
                  onClick={() => imprimirCausacion(causacionActiva, deudasDetalle, calcularValorDeudaHoy, config.formatoUnidad, acento)}
                  aria-label="Imprimir"
                  className="h-10 w-10 sm:w-auto sm:px-4 flex items-center justify-center gap-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:opacity-90 transition-all active:scale-95 whitespace-nowrap"
                  style={{ backgroundColor: acento, color: txtAcento }}
                >
                  <Printer size={15} />
                  <span className="hidden sm:inline">Imprimir</span>
                </button>
                <button onClick={() => setShowDetalles(false)} aria-label="Cerrar"
                  className="h-10 w-10 flex items-center justify-center text-slate-300 hover:text-white bg-white/10 hover:bg-white/15 rounded-xl transition-all">
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 p-3 sm:p-4 border-b border-slate-100 shrink-0">
              <div className="rounded-xl p-2.5 sm:p-3.5 border min-w-0" style={{ backgroundColor: hexToRgba(acento, 0.07), borderColor: hexToRgba(acento, 0.25) }}>
                <p className="text-[8px] sm:text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Pagado</p>
                <p className="font-black text-[13px] sm:text-xl tabular-nums leading-none truncate" style={{ color: acento }}>
                  {fmt(deudasDetalle.reduce((acc, d) => acc + (Number(d.monto_original) - Number(d.saldo_pendiente)), 0))}
                </p>
              </div>
              <div className="rounded-xl p-2.5 sm:p-3.5 border border-rose-100 bg-rose-50 min-w-0">
                <p className="text-[8px] sm:text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Por cobrar</p>
                <p className="font-black text-[13px] sm:text-xl tabular-nums leading-none text-rose-600 truncate">
                  {fmt(deudasDetalle.reduce((acc, d) => acc + Number(d.saldo_pendiente), 0))}
                </p>
              </div>
              <div className="rounded-xl p-2.5 sm:p-3.5 border border-slate-100 bg-slate-50 min-w-0">
                <p className="text-[8px] sm:text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Unidades</p>
                <p className="font-black text-[13px] sm:text-xl tabular-nums leading-none text-slate-700">{deudasDetalle.length}</p>
              </div>
            </div>

            {/* Buscador + tabs */}
            <div className="px-3 sm:px-4 py-3 border-b border-slate-100 space-y-2.5 shrink-0">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                <input
                  placeholder="Buscar unidad o nombre..."
                  className="w-full bg-slate-50 border border-slate-200 h-11 pl-10 pr-3 rounded-xl text-sm font-medium text-slate-700 outline-none focus:border-[var(--accent)] focus:bg-white transition-all"
                  value={busquedaDetalle}
                  onChange={e => setBusquedaDetalle(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
                {[
                  { key: "TODOS", label: "Todos", count: deudasDetalle.length, style: { backgroundColor: "#111114", color: "#fff" } },
                  { key: "PENDIENTE", label: "Sin pago", count: cntPendiente, style: { backgroundColor: "#e11d48", color: "#fff" } },
                  { key: "ABONO", label: "Abono", count: cntAbono, style: { backgroundColor: "#d97706", color: "#fff" } },
                  { key: "PAGADO", label: "Pagados", count: cntPagado, style: { backgroundColor: acento, color: txtAcento } },
                ].map(({ key, label, count, style }) => (
                  <button key={key} onClick={() => setFiltroModal(key as any)}
                    className="py-2 rounded-lg text-[9px] sm:text-[10px] font-black transition-all flex items-center justify-center gap-1"
                    style={filtroModal === key ? style : { color: "#94a3b8" }}>
                    <span>{label}</span>
                    <span className={`tabular-nums ${filtroModal === key ? "opacity-70" : ""}`}>{count}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Lista (filas, sin scroll horizontal en celular) */}
            <div className="flex-1 overflow-y-auto">
              {loadingDetalle ? (
                <div className="flex items-center justify-center h-40">
                  <CargandoInline acento={acento} tamano={44} mensaje="Cargando detalle" />
                </div>
              ) : deudasFiltradas.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="text-xs font-black text-slate-300 uppercase tracking-widest">Sin coincidencias</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {deudasFiltradas.map(d => {
                    const pagado = Number(d.saldo_pendiente) === 0;
                    const abono = !pagado && Number(d.monto_original) > Number(d.saldo_pendiente);
                    const abonadoAmt = Number(d.monto_original) - Number(d.saldo_pendiente);
                    return (
                      <div key={d.id} className={`flex items-center gap-3 px-4 sm:px-6 py-3 hover:bg-slate-50 transition-colors ${pagado ? "opacity-60" : ""}`}>
                        <span className="shrink-0 min-w-[64px] text-center font-black text-[10px] sm:text-[11px] px-2.5 py-1.5 rounded-lg"
                          style={{ backgroundColor: pagado ? acento : "#111114", color: pagado ? txtAcento : "#fff" }}>
                          {dispUnidad(d.unidad)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-xs sm:text-sm text-slate-800 leading-tight truncate">{d.residentes?.nombre}</p>
                          {abono && <p className="text-[9px] sm:text-[10px] font-black text-amber-500 mt-0.5">Abonó {fmt(abonadoAmt)}</p>}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-black text-xs sm:text-sm tabular-nums leading-tight"
                            style={{ color: pagado ? acento : abono ? "#d97706" : "#e11d48" }}>
                            {pagado ? fmt(Number(d.monto_original)) : fmt(calcularValorDeudaHoy(d))}
                          </p>
                          <p className="text-[8px] sm:text-[9px] font-black uppercase tracking-widest mt-0.5"
                            style={{ color: pagado ? hexToRgba(acento, 0.8) : abono ? "#fbbf24" : "#fb7185" }}>
                            {pagado ? "PAGADO" : abono ? "PARCIAL" : "PENDIENTE"}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL AGREGAR RESIDENTE A CAUSACIÓN MANUAL ───────────────── */}
      {showAgregarResidente && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-[600] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl w-full sm:max-w-md animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 flex flex-col max-h-[88dvh] sm:max-h-[85vh] overflow-hidden">
            <div className="relative overflow-hidden flex items-center justify-between gap-3 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.08] shrink-0" style={{ background: FONDO_OSCURO }}>
              <HojasMarca color={acento} className="bottom-0 right-0 h-full opacity-50" />
              <div className="relative flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
                  <UserPlus size={17} style={{ color: txtAcento }} />
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-white text-sm sm:text-base leading-tight">Agregar residente</p>
                  <p className="text-[10px] sm:text-[11px] text-slate-400 font-medium mt-0.5 truncate">{causacionActiva?.concepto_nombre}</p>
                </div>
              </div>
              <button onClick={() => setShowAgregarResidente(false)} aria-label="Cerrar"
                className="relative h-10 w-10 shrink-0 flex items-center justify-center bg-white/10 hover:bg-white/15 rounded-xl text-slate-300 hover:text-white transition-colors">
                <X size={18} />
              </button>
            </div>

            <div className="px-4 sm:px-5 pt-4 pb-3 shrink-0">
              <div className="relative">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar por nombre, 5101 o 5-101..."
                  value={busquedaAgregar}
                  onChange={e => setBusquedaAgregar(e.target.value)}
                  className="w-full h-11 pl-10 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 outline-none focus:border-[var(--accent)] focus:bg-white transition"
                />
              </div>
              {residentesParaAgregar.size > 0 && (
                <p className="text-[10px] font-black mt-2 ml-1" style={{ color: acento }}>
                  {residentesParaAgregar.size} {pl(residentesParaAgregar.size, "residente seleccionado", "residentes seleccionados")}
                </p>
              )}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-2">
              {(() => {
                const yaEnCausacion = new Set(deudasDetalle.map((d: any) => d.residente_id));
                const q = busquedaAgregar.toLowerCase().replace(/[-\s]/g, "");
                const disponibles = residentes
                  .filter(r => {
                    if (yaEnCausacion.has(r.id)) return false;
                    if (!q) return true;
                    const torreNum = r.torre?.replace(/\D/g, "") || "";
                    const codigoUnido = `${torreNum}${r.apartamento || ""}`;
                    return codigoUnido.includes(q) || r.nombre?.toLowerCase().includes(busquedaAgregar.toLowerCase());
                  })
                  .sort((a, b) => {
                    const orden: Record<string, number> = { "Torre 5": 0, "Torre 6": 1, "Torre 7": 2, "Torre 8": 3, "Torre 1": 4 };
                    const oa = orden[a.torre] ?? 9;
                    const ob = orden[b.torre] ?? 9;
                    if (oa !== ob) return oa - ob;
                    return (a.apartamento || "").localeCompare(b.apartamento || "");
                  });
                if (disponibles.length === 0) return (
                  <p className="text-center py-8 text-[10px] font-black text-slate-300 uppercase tracking-widest">
                    {busquedaAgregar ? "Sin resultados" : "Todos los residentes ya están en esta causación"}
                  </p>
                );
                return disponibles.map(r => {
                  const sel = residentesParaAgregar.has(r.id);
                  return (
                    <button key={r.id} onClick={() => {
                      setResidentesParaAgregar(prev => {
                        const n = new Set(prev);
                        n.has(r.id) ? n.delete(r.id) : n.add(r.id);
                        return n;
                      });
                    }}
                      className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-colors hover:bg-slate-50"
                      style={sel ? { backgroundColor: hexToRgba(acento, 0.1) } : undefined}>
                      <span className="w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-all"
                        style={sel ? { backgroundColor: acento, borderColor: acento } : { backgroundColor: "#fff", borderColor: "#cbd5e1" }}>
                        {sel && <Check size={12} strokeWidth={3} style={{ color: txtAcento }} />}
                      </span>
                      <span className="text-[10px] font-black px-2 py-1 rounded-lg shrink-0 bg-[#111114] text-white">
                        {formatearUnidad(`T${r.torre?.slice(-1)}`, r.apartamento, config.formatoUnidad)}
                      </span>
                      <span className="text-[12px] font-semibold text-slate-700 truncate">{r.nombre}</span>
                    </button>
                  );
                });
              })()}
            </div>

            <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-t border-slate-100 flex gap-3 shrink-0">
              <button onClick={() => setShowAgregarResidente(false)}
                className="flex-1 h-12 rounded-xl border border-slate-200 text-slate-500 font-black text-[11px] uppercase tracking-widest hover:bg-slate-50 transition active:scale-95">
                Cancelar
              </button>
              <button onClick={agregarResidentesACausacion} disabled={agregando || residentesParaAgregar.size === 0}
                className="flex-1 h-12 rounded-xl font-black text-[11px] uppercase tracking-widest transition active:scale-95 disabled:opacity-40 flex items-center justify-center gap-2 hover:opacity-90"
                style={{ backgroundColor: acento, color: txtAcento }}>
                {agregando ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
                {agregando ? "Agregando..." : `Agregar${residentesParaAgregar.size > 0 ? ` (${residentesParaAgregar.size})` : ""}`}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}