"use client";
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { calcularValorDeudaHoy, formatearUnidad, hexToRgba } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import {
  Zap, History, Trash2, Eye, X, Loader2,
  CheckCircle2, Calendar, Search, ChevronDown, ChevronUp, ChevronRight, Printer,
  Car, Bike, Users, TrendingUp, UserCheck, UserPlus, ArrowRight,
  Percent, ShieldOff, ClipboardList, Layers, Settings
} from "lucide-react";

// ── IMPRESIÓN ─────────────────────────────────────────────────────────────────
function imprimirCausacion(causacionActiva: any, deudasDetalle: any[], calcFn: (d: any) => number, formato: string = "guion") {
  const hoy = new Date();
  const fechaStr = hoy.toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" }).toUpperCase();
  const torreIndex = (unidad: string) => {
    const letra = unidad?.charAt(1);
    const orden: Record<string, number> = { "5": 0, "6": 1, "7": 2, "8": 3 };
    return orden[letra] ?? 99;
  };
  const sinPagar = [...deudasDetalle]
    .filter(d => Number(d.saldo_pendiente) > 0)
    .sort((a, b) => {
      const ti = torreIndex(a.unidad) - torreIndex(b.unidad);
      return ti !== 0 ? ti : (a.unidad || "").localeCompare(b.unidad || "");
    });
  const abonados = sinPagar.filter(d => Number(d.monto_original) > Number(d.saldo_pendiente));
  const pendientes = sinPagar.filter(d => Number(d.monto_original) <= Number(d.saldo_pendiente));
  const fmt = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;
  const totalPorCobrar = sinPagar.reduce((acc, d) => acc + calcFn(d), 0);
  const totalPagado = deudasDetalle.reduce((acc, d) => acc + (Number(d.monto_original) - Number(d.saldo_pendiente)), 0);
  const totalUnidades = deudasDetalle.length;
  const totalPagadas = deudasDetalle.filter(d => Number(d.saldo_pendiente) === 0).length;
  const unidadFmt = (unidad: string) => {
    const m = unidad?.match(/^T?(\d+)-(.+)$/i);
    if (!m) return unidad || "";
    return formatearUnidad(`T${m[1]}`, m[2], formato);
  };
  const filas = (lista: any[]) => lista.map(d => {
    const abonado = Number(d.monto_original) - Number(d.saldo_pendiente);
    const saldo = calcFn(d);
    const tieneAbono = abonado > 0;
    return `<tr>
      <td class="uni">${unidadFmt(d.unidad)}</td>
      <td>${d.residentes?.nombre || "—"}</td>
      ${tieneAbono ? `<td class="num muted">Abonó: ${fmt(abonado)}</td>` : `<td></td>`}
      <td class="num debe">${fmt(saldo)}</td>
    </tr>`;
  }).join("");
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"/>
  <title>${causacionActiva?.concepto_nombre} — Saldos Pendientes</title>
  <style>
    @page { margin: 16mm 14mm; size: letter; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: "Segoe UI", Arial, sans-serif; font-size: 9pt; color: #1a1a2e; background: #fff; }
    .header { display: flex; justify-content: space-between; align-items: flex-end; padding-bottom: 10px; border-bottom: 2px solid #1a1a2e; margin-bottom: 14px; }
    .header h1 { font-size: 18pt; font-weight: 900; letter-spacing: -0.5px; line-height: 1; }
    .header .sub { font-size: 7.5pt; color: #6b7280; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; margin-top: 4px; }
    .header .right { text-align: right; }
    .header .concepto { font-size: 10pt; font-weight: 800; text-transform: uppercase; }
    .header .fecha { font-size: 7pt; color: #9ca3af; margin-top: 3px; }
    .resumen { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 16px; }
    .kpi { padding: 8px 10px; border-radius: 6px; border: 1px solid; }
    .kpi.azul  { background: #eff6ff; border-color: #bfdbfe; }
    .kpi.verde { background: #f0fdf4; border-color: #bbf7d0; }
    .kpi.rojo  { background: #fff1f2; border-color: #fecdd3; }
    .kpi.gris  { background: #f9fafb; border-color: #e5e7eb; }
    .kpi .lbl  { font-size: 6.5pt; font-weight: 800; text-transform: uppercase; letter-spacing: 1.2px; color: #6b7280; }
    .kpi .val  { font-size: 13pt; font-weight: 900; margin-top: 2px; }
    .kpi.azul  .val { color: #1d4ed8; }
    .kpi.verde .val { color: #15803d; }
    .kpi.rojo  .val { color: #be123c; }
    .kpi.gris  .val { color: #374151; }
    .sec-title { font-size: 7pt; font-weight: 800; text-transform: uppercase; letter-spacing: 2px; padding: 4px 10px; border-radius: 4px; display: inline-block; margin: 12px 0 6px; }
    .sec-title.abono    { background: #fff7ed; color: #c2410c; }
    .sec-title.pendiente { background: #fef2f2; color: #b91c1c; }
    table { width: 100%; border-collapse: collapse; }
    thead tr { border-bottom: 1.5px solid #e5e7eb; }
    th { font-size: 6.5pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: #9ca3af; padding: 4px 6px; text-align: left; }
    th.num { text-align: right; }
    td { font-size: 8.5pt; padding: 5px 6px; border-bottom: 1px solid #f3f4f6; vertical-align: middle; }
    tr:last-child td { border-bottom: none; }
    td.uni { font-weight: 900; font-size: 8pt; background: #1a1a2e; color: #fff; padding: 2px 7px; border-radius: 4px; white-space: nowrap; }
    td.num { text-align: right; }
    td.debe { font-weight: 900; color: #dc2626; }
    td.muted { color: #9ca3af; font-size: 7.5pt; }
    .nota { font-size: 7pt; color: #9ca3af; margin-bottom: 14px; font-style: italic; }
    .footer { margin-top: 18px; border-top: 1px solid #e5e7eb; padding-top: 8px; display: flex; justify-content: space-between; }
    .footer p { font-size: 6.5pt; font-weight: 700; color: #d1d5db; text-transform: uppercase; letter-spacing: 2px; }
    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style></head><body>
  <div class="header">
    <div><h1>Saldos Pendientes</h1><div class="sub">Parque de las Flores · Administración</div></div>
    <div class="right"><div class="concepto">${causacionActiva?.concepto_nombre}</div><div class="fecha">Impreso: ${fechaStr}</div></div>
  </div>
  <div class="resumen">
    <div class="kpi azul"><div class="lbl">Total unidades</div><div class="val">${totalUnidades}</div></div>
    <div class="kpi verde"><div class="lbl">Ya pagaron</div><div class="val">${totalPagadas}</div></div>
    <div class="kpi rojo"><div class="lbl">Sin pagar</div><div class="val">${sinPagar.length}</div></div>
    <div class="kpi gris"><div class="lbl">Por cobrar</div><div class="val" style="font-size:10pt">${fmt(totalPorCobrar)}</div></div>
  </div>
  <p class="nota">Este documento muestra únicamente unidades con saldo pendiente. Las ${totalPagadas} unidades que ya cancelaron no aparecen.</p>
  ${abonados.length > 0 ? `<div class="sec-title abono">Con abono — saldo parcial (${abonados.length})</div><table><thead><tr><th>Unidad</th><th>Residente</th><th class="num">Abonado</th><th class="num">Saldo debe</th></tr></thead><tbody>${filas(abonados)}</tbody></table>` : ""}
  ${pendientes.length > 0 ? `<div class="sec-title pendiente">Sin ningún pago (${pendientes.length})</div><table><thead><tr><th>Unidad</th><th>Residente</th><th></th><th class="num">Valor debe</th></tr></thead><tbody>${filas(pendientes)}</tbody></table>` : ""}
  <div class="footer"><p>Admin · Parque de las Flores</p><p>Recaudado: ${fmt(totalPagado)} / Por cobrar: ${fmt(totalPorCobrar)}</p></div>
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
    const concepto = conceptos.find(c => c.id === parseInt(conceptoId));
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
            deudasAInsertar.push({ causacion_id: lote.id, residente_id: res.id, unidad: `T${res.torre.slice(-1)}-${res.apartamento}`, concepto_nombre: nombreConPeriodo, monto_original: montoM2, precio_m1: montoBase, precio_m2: montoM2, precio_m3: montoM3, saldo_pendiente: 0, fecha_vencimiento: fechaLimite, estado: "PAGADO" });
            anticiposAActualizar.push({ id: anticipo.id, nuevoSaldo: 0 });
          } else {
            const diferencia = montoBase - valorPagado;
            deudasAInsertar.push({ causacion_id: lote.id, residente_id: res.id, unidad: `T${res.torre.slice(-1)}-${res.apartamento}`, concepto_nombre: nombreConPeriodo, monto_original: montoM2, precio_m1: diferencia, precio_m2: montoM2 - valorPagado, precio_m3: montoM3 - valorPagado, saldo_pendiente: diferencia, fecha_vencimiento: fechaLimite, estado: "PENDIENTE" });
            anticiposAActualizar.push({ id: anticipo.id, nuevoSaldo: 0 });
          }
        } else {
          deudasAInsertar.push({ causacion_id: lote.id, residente_id: res.id, unidad: `T${res.torre.slice(-1)}-${res.apartamento}`, concepto_nombre: nombreConPeriodo, monto_original: montoM2, precio_m1: montoBase, precio_m2: montoM2, precio_m3: montoM3, saldo_pendiente: montoM2, fecha_vencimiento: fechaLimite, estado: "PENDIENTE" });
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
      <Loader2 className="animate-spin" size={28} style={{ color: hexToRgba(acento, 0.5) }} />
    </div>
  );

  const filtroTabs = [
    { key: "TODOS", label: "General", icon: <Users size={14} />, count: conteoFiltro("TODOS") },
    { key: "CARRO", label: "Carros", icon: <Car size={14} />, count: conteoFiltro("CARRO") },
    { key: "MOTO", label: "Motos", icon: <Zap size={14} />, count: conteoFiltro("MOTO") },
    { key: "BICI", label: "Bicis", icon: <Bike size={14} />, count: conteoFiltro("BICI") },
  ];

  const listoParaGenerar = !!conceptoId && !!mesDeuda && !!fechaLimite && (!modoSeleccion || residentesSeleccionados.size > 0);

  return (
    <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6 pb-24 font-sans text-slate-800" style={{ ["--accent" as any]: acento }}>

      {/* ══════════════════════════════════════════════════════════════
          GENERADOR — panel oscuro tipo "consola", flujo en 3 pasos
      ══════════════════════════════════════════════════════════════ */}
      <section className="rounded-2xl overflow-hidden shadow-sm border border-slate-200">

        {/* Cabecera oscura con blobs decorativos */}
        <div className="relative bg-[#111114] px-5 sm:px-8 py-4 sm:py-5 overflow-hidden">
          <div className="absolute top-0 right-0 w-56 h-56 rounded-full pointer-events-none -translate-y-1/3 translate-x-1/4"
            style={{ background: `radial-gradient(circle, ${hexToRgba(acento, 0.35)}, transparent 70%)` }} />
          <div className="absolute top-0 right-0 w-28 h-28 rounded-full pointer-events-none -translate-y-1/4 translate-x-1/3"
            style={{ backgroundColor: hexToRgba(acento, 0.45) }} />

          <div className="relative flex items-center gap-3">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: acento }}>
              <Layers size={20} className="text-[#111114]" strokeWidth={2.3} />
            </div>
            <div className="min-w-0">
              <h2 className="text-white font-black text-sm sm:text-base tracking-tight leading-none truncate">
                Motor de <span style={{ color: acento }}>Causación</span>
              </h2>
              <p className="text-slate-400 text-[10px] sm:text-[11px] font-semibold mt-1.5 truncate">
                Genera cobros masivos <span className="text-slate-200 font-bold">en tres pasos</span> — los anticipos se aplican solos
              </p>
            </div>
          </div>
        </div>

        {/* Cuerpo */}
        <div className="relative bg-white px-4 sm:px-8 pt-5 sm:pt-6 pb-6 sm:pb-7 space-y-6 overflow-hidden">

          {/* Los 3 pasos — una sola barra continua dividida */}
          <div className="flex flex-col sm:flex-row divide-y sm:divide-y-0 sm:divide-x divide-slate-100 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            {/* Paso 1 — Concepto */}
            <div className="flex-1 p-4 sm:p-5 min-w-0">
              <div className="flex items-center gap-2 mb-2.5">
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black text-white flex-shrink-0" style={{ backgroundColor: acento }}>1</span>
                <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.15em]">Concepto</label>
              </div>
              <select
                className="w-full bg-transparent text-sm font-bold text-slate-800 outline-none appearance-none cursor-pointer"
                value={conceptoId}
                onChange={e => setConceptoId(e.target.value)}
              >
                <option value="">Seleccionar…</option>
                {conceptos.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </div>

            {/* Paso 2 — Mes */}
            <div className="flex-1 p-4 sm:p-5 min-w-0">
              <div className="flex items-center gap-2 mb-2.5">
                <span className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[11px] font-black text-slate-400 flex-shrink-0">2</span>
                <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.15em]">Periodo a causar</label>
              </div>
              <input type="month" className="w-full bg-transparent text-sm font-bold text-slate-800 outline-none rounded-lg" value={mesDeuda} onChange={e => setMesDeuda(e.target.value)} />
            </div>

            {/* Paso 3 — Fecha límite */}
            <div className="flex-1 p-4 sm:p-5 min-w-0">
              <div className="flex items-center gap-2 mb-2.5">
                <span className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[11px] font-black text-slate-400 flex-shrink-0">3</span>
                <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.15em]">Fecha límite</label>
              </div>
              <input type="date" className="w-full bg-transparent text-sm font-bold text-slate-800 outline-none rounded-lg" value={fechaLimite} onChange={e => setFechaLimite(e.target.value)} />
            </div>
          </div>

          {/* Aplicar a — tarjetas con flecha, igual en pc y celular */}
          <div>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.18em] mb-2">Aplicar a</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {filtroTabs.map(({ key, label, icon, count }) => {
                const activo = filtroTipo === key;
                return (
                  <button key={key}
                    onClick={() => { setFiltroTipo(key); setResidentesSeleccionados(new Set()); }}
                    className="flex items-center justify-between gap-2 px-3.5 py-3 rounded-2xl font-black text-xs border transition-all active:scale-95"
                    style={activo
                      ? { backgroundColor: hexToRgba(acento, 0.18), borderColor: acento, color: '#111114' }
                      : { backgroundColor: '#fff', borderColor: '#e2e8f0', color: '#475569' }
                    }
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {icon}
                      <span className="uppercase tracking-wide truncate">{label}</span>
                    </span>
                    <span className="flex items-center gap-1.5 flex-shrink-0">
                      <span
                        className="text-[10px] font-black tabular-nums px-1.5 py-0.5 rounded-lg leading-none"
                        style={activo ? { backgroundColor: hexToRgba(acento, 0.3), color: '#111114' } : { backgroundColor: '#f1f5f9', color: '#64748b' }}
                      >
                        {count}
                      </span>
                      <ChevronRight size={13} className="opacity-50" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selección manual + resumen — mismo contenedor, como en la referencia */}
          <div className="border border-slate-200 rounded-2xl p-4 sm:p-5">
            <button
              onClick={() => { setModoSeleccion(!modoSeleccion); setResidentesSeleccionados(new Set()); }}
              className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest transition-colors"
              style={{ color: modoSeleccion ? acento : '#334155' }}
            >
              <UserCheck size={14} />
              {modoSeleccion ? "Selección manual activa" : "¿Elegir residentes específicos?"}
              <ChevronDown size={13} className={`transition-transform ${modoSeleccion ? "rotate-180" : ""}`} />
            </button>

            {modoSeleccion && (
              <div className="mt-3 border border-violet-200 bg-violet-50/40 rounded-2xl overflow-hidden animate-in slide-in-from-top-2 duration-300">
                <div className="flex items-center justify-between px-4 py-2.5 bg-violet-50 border-b border-violet-100">
                  <p className="text-[10px] font-black uppercase tracking-widest text-violet-700">
                    {residentesSeleccionados.size === 0 ? "Ninguno seleccionado" : `${residentesSeleccionados.size} seleccionado${residentesSeleccionados.size !== 1 ? "s" : ""}`}
                  </p>
                  <div className="flex gap-2">
                    <button onClick={seleccionarTodos} className="text-[9px] font-black uppercase tracking-widest text-violet-600 hover:text-violet-800 px-2 py-1 hover:bg-violet-100 rounded-lg transition-colors">
                      Todos
                    </button>
                    <button onClick={limpiarSeleccion} className="text-[9px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 px-2 py-1 hover:bg-slate-100 rounded-lg transition-colors">
                      Limpiar
                    </button>
                  </div>
                </div>
                <div className="px-3 py-2.5 border-b border-violet-100">
                  <div className="relative">
                    <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Buscar residente, torre, apto…"
                      value={busquedaResidente}
                      onChange={e => setBusquedaResidente(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-[11px] font-semibold text-slate-700 outline-none focus:border-violet-400 transition"
                    />
                  </div>
                </div>
                <div className="max-h-52 overflow-y-auto divide-y divide-violet-50">
                  {residentesFiltradosSelector.map(r => {
                    const sel = residentesSeleccionados.has(r.id);
                    return (
                      <button key={r.id} onClick={() => toggleResidente(r.id)}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${sel ? "bg-violet-100/60" : "hover:bg-white/60"}`}
                      >
                        <div className={`w-4 h-4 rounded flex items-center justify-center flex-shrink-0 border transition-all ${sel ? "bg-violet-600 border-violet-600" : "border-slate-300 bg-white"}`}>
                          {sel && <CheckCircle2 size={10} className="text-white" strokeWidth={3} />}
                        </div>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-lg flex-shrink-0 ${sel ? "bg-violet-600 text-white" : "bg-slate-200 text-slate-600"}`}>
                          {formatearUnidad(`T${r.torre?.slice(-1)}`, r.apartamento, config.formatoUnidad)}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-700 truncate">{r.nombre}</span>
                        {sel && <CheckCircle2 size={14} className="text-violet-500 ml-auto flex-shrink-0" />}
                      </button>
                    );
                  })}
                  {residentesFiltradosSelector.length === 0 && (
                    <p className="text-center py-6 text-[10px] font-black text-slate-300 uppercase tracking-widest">Sin resultados</p>
                  )}
                </div>
              </div>
            )}

            {/* Resumen — tarjeta con blobs decorativos, igual a la referencia */}
            <div className="relative mt-3 bg-slate-50 border border-slate-100 rounded-xl overflow-hidden">
              <div className="absolute bottom-0 right-0 w-28 h-28 rounded-full pointer-events-none translate-y-1/3 translate-x-1/4"
                style={{ background: `radial-gradient(circle, ${hexToRgba(acento, 0.3)}, transparent 70%)` }} />
              <div className="relative flex items-center gap-2.5 px-4 py-3.5">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.18) }}>
                  <ClipboardList size={16} style={{ color: acento }} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold text-slate-500 leading-none">Se generarán cobros para</p>
                  <p className="text-sm font-black text-slate-900 tabular-nums truncate mt-1">
                    {residentesAfectados.length} unidad{residentesAfectados.length !== 1 ? "es" : ""}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Botón procesar — alineado a la derecha, como en la referencia */}
          <div className="flex justify-end">
            <button
              onClick={generarCausacion}
              disabled={generando || !listoParaGenerar}
              className="text-[#111114] py-3.5 px-6 rounded-full font-black text-xs uppercase tracking-widest active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-2 flex-shrink-0 shadow-lg transition-all hover:opacity-90"
              style={{ backgroundColor: acento, boxShadow: `0 12px 24px -8px ${hexToRgba(acento, 0.45)}` }}
            >
              {generando
                ? <><Loader2 className="animate-spin" size={14} /><span>Procesando…</span></>
                : <><Settings size={14} /><span>Procesar causación</span><ArrowRight size={14} strokeWidth={2.5} /></>}
            </button>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
          HISTORIAL — línea de tiempo vertical (orden cronológico real)
      ══════════════════════════════════════════════════════════════ */}
      {mesesOrdenados.length === 0 ? (
        <div className="py-20 text-center border-2 border-dashed border-slate-200 rounded-lg">
          <div className="w-14 h-14 bg-slate-100 rounded-lg flex items-center justify-center mx-auto mb-4">
            <TrendingUp className="text-slate-300" size={24} />
          </div>
          <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.3em]">Sin causaciones registradas</p>
        </div>
      ) : (
        <div className="relative pl-0 sm:pl-6">
          {/* Línea de tiempo — solo visible desde sm hacia arriba */}
          <div className="hidden sm:block absolute left-[9px] top-3 bottom-3 w-px bg-slate-200" />

          <div className="space-y-4">
            {mesesOrdenados.map((mesKey, mesIdx) => {
              const [anio, mesNum] = mesKey.split("-");
              const nombreMes = `${MESES_NOMBRES[parseInt(mesNum) - 1]} ${anio}`;
              const abierto = mesesAbiertos[mesKey] ?? false;
              const items = historialAgrupado[mesKey];
              return (
                <div key={mesKey} className="relative">
                  {/* Punto de la línea de tiempo */}
                  <div
                    className="hidden sm:flex absolute -left-6 top-4 w-[19px] h-[19px] rounded-full border-2 items-center justify-center bg-white flex-shrink-0"
                    style={{ borderColor: abierto ? acento : '#cbd5e1' }}
                  >
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: abierto ? acento : '#cbd5e1' }} />
                  </div>

                  <div className="bg-[#111114] border border-slate-800 rounded-lg sm:rounded-lg shadow-sm overflow-hidden">
                    <button
                      onClick={() => setMesesAbiertos(prev => ({ ...prev, [mesKey]: !prev[mesKey] }))}
                      className="w-full flex items-center justify-between px-4 sm:px-6 py-4 hover:bg-white/[0.04] transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-black text-white text-sm sm:text-base uppercase tracking-tight truncate">{nombreMes}</span>
                        <span className="text-[9px] font-black text-slate-300 bg-white/10 px-2.5 py-1 rounded-lg flex-shrink-0">
                          {items.length} concepto{items.length !== 1 ? "s" : ""}
                        </span>
                      </div>
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center transition-all flex-shrink-0"
                        style={abierto ? { backgroundColor: acento, color: '#0f172a' } : { backgroundColor: 'rgba(255,255,255,0.08)', color: '#94a3b8' }}
                      >
                        {abierto ? <ChevronUp size={13} strokeWidth={2.5} /> : <ChevronDown size={13} strokeWidth={2.5} />}
                      </div>
                    </button>

                    {/* Lista de conceptos — filas, no tarjetas 2 columnas */}
                    {abierto && (
                      <div className="bg-white border-t border-slate-100 divide-y divide-slate-50">
                        {items.map(h => {
                          const modoActual = h.tipo_cobro || "NORMAL";
                          return (
                            <div key={h.id} className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 sm:px-6 py-3.5 hover:bg-slate-50/60 transition-colors">

                              {/* Concepto */}
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className="w-8 h-8 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-center flex-shrink-0">
                                  <History size={13} className="text-slate-400" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <p className="font-black text-[11px] sm:text-xs text-slate-800 uppercase leading-tight truncate">
                                      {h.concepto_nombre}
                                    </p>
                                    {h.generado_automatico && (
                                      <span className="text-[8px] px-1.5 py-0.5 rounded-lg font-black bg-emerald-50 text-emerald-600 flex-shrink-0">
                                        AUTO
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[10px] font-semibold text-slate-400 mt-0.5">
                                    {h.total_residentes} unidades
                                  </p>
                                </div>
                              </div>

                              {/* Selector de tarifa + acciones */}
                              <div className="flex items-center justify-between sm:justify-end gap-2 flex-shrink-0">
                                <div className="flex bg-slate-50 border border-slate-200 p-0.5 rounded-lg gap-0.5">
                                  {[
                                    { key: "M1", label: "Desc.", icon: <Percent size={10} /> },
                                    { key: "M2", label: "S/D.", icon: <ShieldOff size={10} /> },
                                    { key: "NORMAL", label: "Auto", icon: null },
                                  ].map(({ key, label, icon }) => {
                                    const active = modoActual === key;
                                    const styleActive = key === "M1"
                                      ? { backgroundColor: acento, color: "#fff" }
                                      : key === "M2"
                                        ? { backgroundColor: "#e11d48", color: "#fff" }
                                        : { backgroundColor: "#111114", color: "#fff" };
                                    return (
                                      <button key={key} onClick={() => cambiarModo(h.id, key)}
                                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[9px] font-black transition-all duration-150 ${active ? "shadow-sm" : "text-slate-400 hover:text-slate-700 hover:bg-white"}`}
                                        style={active ? styleActive : undefined}
                                      >
                                        {icon}{label}
                                      </button>
                                    );
                                  })}
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <button onClick={() => verDetalles(h)} title="Ver detalle"
                                    className="w-8 h-8 bg-white border border-slate-200 text-slate-400 rounded-lg flex items-center justify-center transition-all active:scale-95 shadow-sm hover:text-white"
                                    onMouseEnter={e => { e.currentTarget.style.backgroundColor = acento; e.currentTarget.style.borderColor = acento; }}
                                    onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#fff'; e.currentTarget.style.borderColor = '#e2e8f0'; }}
                                  >
                                    <Eye size={13} />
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
                                    className="w-8 h-8 bg-white border border-slate-200 text-slate-300 rounded-lg flex items-center justify-center hover:bg-rose-500 hover:border-rose-500 hover:text-white transition-all active:scale-95 shadow-sm">
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── MODAL DETALLE ─────────────────────────────────────────────── */}
      {showDetalles && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md z-[500] flex flex-col items-center justify-end sm:justify-center p-0 sm:p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full sm:max-w-2xl rounded-t-lg sm:rounded-lg shadow-2xl flex flex-col overflow-hidden max-h-[92vh] sm:max-h-[85vh] animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300">

            {/* Header modal */}
            <div className="flex items-center justify-between px-5 sm:px-8 py-4 sm:py-5 border-b border-slate-100 flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 bg-[#111114] rounded-lg flex items-center justify-center flex-shrink-0">
                  <Eye size={15} style={{ color: acento }} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-black text-slate-900 text-sm leading-none">Detalle de causación</h3>
                  <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">{causacionActiva?.concepto_nombre}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {causacionActiva?.tipo_cobro === "MANUAL" && role !== "contador" && (
                  <button
                    onClick={() => { setShowAgregarResidente(true); setResidentesParaAgregar(new Set()); setBusquedaAgregar(""); }}
                    className="flex items-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 bg-violet-600 text-white rounded-lg text-[10px] sm:text-xs font-black hover:bg-violet-500 transition-all active:scale-95"
                  >
                    <UserPlus size={13} />
                    <span>Agregar</span>
                  </button>
                )}
                <button
                  onClick={() => imprimirCausacion(causacionActiva, deudasDetalle, calcularValorDeudaHoy, config.formatoUnidad)}
                  className="flex items-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 bg-[#111114] text-white rounded-lg text-[10px] sm:text-xs font-black hover:opacity-90 transition-all active:scale-95 whitespace-nowrap"
                >
                  <Printer size={13} />
                  <span>Imprimir</span>
                </button>
                <button onClick={() => setShowDetalles(false)}
                  className="w-9 h-9 flex items-center justify-center text-slate-300 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-all">
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-3 border-b border-slate-100 flex-shrink-0">
              <div className="px-4 sm:px-6 py-3 sm:py-4 border-r border-slate-100" style={{ backgroundColor: hexToRgba(acento, 0.06) }}>
                <p className="text-[8px] sm:text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Pagado</p>
                <p className="font-black text-base sm:text-lg tabular-nums leading-none" style={{ color: acento }}>
                  {fmt(deudasDetalle.reduce((acc, d) => acc + (Number(d.monto_original) - Number(d.saldo_pendiente)), 0))}
                </p>
              </div>
              <div className="px-4 sm:px-6 py-3 sm:py-4 border-r border-slate-100 bg-rose-50">
                <p className="text-[8px] sm:text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Por cobrar</p>
                <p className="font-black text-base sm:text-lg tabular-nums leading-none text-rose-600">
                  {fmt(deudasDetalle.reduce((acc, d) => acc + Number(d.saldo_pendiente), 0))}
                </p>
              </div>
              <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-50">
                <p className="text-[8px] sm:text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Unidades</p>
                <p className="font-black text-base sm:text-lg tabular-nums leading-none text-slate-700">{deudasDetalle.length}</p>
              </div>
            </div>

            {/* Buscador + tabs */}
            <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-100 space-y-2.5 flex-shrink-0">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={13} />
                <input
                  placeholder="Buscar unidad o nombre..."
                  className="w-full bg-slate-50 border border-slate-200 py-2.5 pl-9 pr-3 rounded-lg sm:rounded-lg text-xs sm:text-sm font-medium text-slate-700 outline-none focus:border-[var(--accent)] focus:bg-white transition-all"
                  value={busquedaDetalle}
                  onChange={e => setBusquedaDetalle(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-lg">
                {[
                  { key: "TODOS", label: "Todos", count: deudasDetalle.length, style: { backgroundColor: '#111114', color: '#fff' } },
                  { key: "PENDIENTE", label: "Sin pago", count: cntPendiente, style: { backgroundColor: '#e11d48', color: '#fff' } },
                  { key: "ABONO", label: "Abono", count: cntAbono, style: { backgroundColor: '#d97706', color: '#fff' } },
                  { key: "PAGADO", label: "Pagados", count: cntPagado, style: { backgroundColor: acento, color: '#fff' } },
                ].map(({ key, label, count, style }) => (
                  <button key={key} onClick={() => setFiltroModal(key as any)}
                    className="py-2 rounded-lg text-[9px] sm:text-[10px] font-black transition-all flex items-center justify-center gap-1"
                    style={filtroModal === key ? style : { color: '#94a3b8' }}
                  >
                    <span>{label}</span>
                    <span className={`tabular-nums ${filtroModal === key ? "opacity-70" : ""}`}>{count}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Tabla */}
            <div className="flex-1 overflow-y-auto">
              {loadingDetalle ? (
                <div className="flex items-center justify-center h-40">
                  <Loader2 className="animate-spin" size={24} style={{ color: hexToRgba(acento, 0.5) }} />
                </div>
              ) : deudasFiltradas.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="text-xs font-black text-slate-300 uppercase tracking-widest">Sin coincidencias</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[420px]">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/80">
                        <th className="px-4 sm:px-6 py-2.5 text-left text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">Unidad</th>
                        <th className="px-2 py-2.5 text-left text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">Residente</th>
                        <th className="px-4 sm:px-6 py-2.5 text-right text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {deudasFiltradas.map(d => {
                        const pagado = Number(d.saldo_pendiente) === 0;
                        const abono = !pagado && Number(d.monto_original) > Number(d.saldo_pendiente);
                        const abonadoAmt = Number(d.monto_original) - Number(d.saldo_pendiente);
                        return (
                          <tr key={d.id} className={`hover:bg-slate-50 transition-colors ${pagado ? "opacity-50" : ""}`}>
                            <td className="px-4 sm:px-6 py-3">
                              <span
                                className="inline-block font-black text-[10px] sm:text-[11px] px-2.5 py-1 rounded-lg text-white"
                                style={{ backgroundColor: pagado ? acento : '#111114' }}
                              >
                                {dispUnidad(d.unidad)}
                              </span>
                            </td>
                            <td className="px-2 py-3">
                              <p className="font-semibold text-xs sm:text-sm text-slate-800 leading-none">{d.residentes?.nombre}</p>
                              {abono && <p className="text-[9px] sm:text-[10px] font-black text-amber-500 mt-0.5">Abonó {fmt(abonadoAmt)}</p>}
                            </td>
                            <td className="px-4 sm:px-6 py-3 text-right">
                              <span
                                className="font-black text-xs sm:text-sm tabular-nums"
                                style={{ color: pagado ? acento : abono ? "#d97706" : "#e11d48" }}
                              >
                                {pagado ? fmt(Number(d.monto_original)) : fmt(calcularValorDeudaHoy(d))}
                              </span>
                              <p
                                className="text-[8px] sm:text-[9px] font-black uppercase tracking-widest mt-0.5"
                                style={{ color: pagado ? hexToRgba(acento, 0.7) : abono ? "#fbbf24" : "#fb7185" }}
                              >
                                {pagado ? "PAGADO" : abono ? "PARCIAL" : "PENDIENTE"}
                              </p>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

          </div>
        </div>
      )}

      {/* ── MODAL AGREGAR RESIDENTE A CAUSACIÓN MANUAL ───────────────── */}
      {showAgregarResidente && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-[600] flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-2xl w-full max-w-md border border-slate-100 animate-in zoom-in-95 duration-200 flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-slate-100 flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-violet-100 text-violet-600 rounded-lg flex items-center justify-center">
                  <UserPlus size={16} />
                </div>
                <div>
                  <p className="font-black text-slate-900 text-[13px]">Agregar residente</p>
                  <p className="text-[10px] text-slate-400 font-semibold truncate max-w-[200px]">{causacionActiva?.concepto_nombre}</p>
                </div>
              </div>
              <button onClick={() => setShowAgregarResidente(false)} className="p-2 hover:bg-slate-50 rounded-lg text-slate-300 transition-colors">
                <X size={18} />
              </button>
            </div>
            <div className="px-5 pt-4 pb-3 flex-shrink-0">
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar por nombre, 5101 o 5-101..."
                  value={busquedaAgregar}
                  onChange={e => setBusquedaAgregar(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-semibold text-slate-700 outline-none focus:border-violet-400 transition"
                  autoFocus
                />
              </div>
              {residentesParaAgregar.size > 0 && (
                <p className="text-[10px] font-black text-violet-600 mt-2 ml-1">
                  {residentesParaAgregar.size} residente{residentesParaAgregar.size !== 1 ? "s" : ""} seleccionado{residentesParaAgregar.size !== 1 ? "s" : ""}
                </p>
              )}
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-50 px-2">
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
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors
                        ${sel ? "bg-violet-50" : "hover:bg-slate-50"}`}
                    >
                      <div className={`w-4 h-4 rounded flex items-center justify-center flex-shrink-0 border transition-all
                        ${sel ? "bg-violet-600 border-violet-600" : "border-slate-300 bg-white"}`}>
                        {sel && <CheckCircle2 size={10} className="text-white" strokeWidth={3} />}
                      </div>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-lg flex-shrink-0
                        ${sel ? "bg-violet-600 text-white" : "bg-slate-200 text-slate-600"}`}>
                        {formatearUnidad(`T${r.torre?.slice(-1)}`, r.apartamento, config.formatoUnidad)}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-700 truncate">{r.nombre}</span>
                    </button>
                  );
                });
              })()}
            </div>
            <div className="px-5 py-4 border-t border-slate-100 flex gap-3 flex-shrink-0">
              <button onClick={() => setShowAgregarResidente(false)}
                className="flex-1 py-3 rounded-lg border border-slate-200 text-slate-500 font-black text-[11px] uppercase tracking-widest hover:bg-slate-50 transition active:scale-95">
                Cancelar
              </button>
              <button onClick={agregarResidentesACausacion} disabled={agregando || residentesParaAgregar.size === 0}
                className="flex-1 py-3 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-black text-[11px] uppercase tracking-widest transition active:scale-95 disabled:opacity-40 flex items-center justify-center gap-2 shadow-lg shadow-violet-500/20">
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