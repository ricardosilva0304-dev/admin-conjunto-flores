"use client";
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import {
  Search, Printer, FileText, Loader2, Hash,
  ChevronDown, FolderOpen, Folder,
  Calendar, User, Trash2, AlertTriangle, X,
  Building2, ReceiptText, DollarSign, Filter,
  ChevronRight, ArrowUpDown, CreditCard
} from "lucide-react";
import ReciboCaja from "./ReciboCaja";

// ── ESTRUCTURA DE TORRES ──────────────────────────────────────────────────────
const ORDEN_TORRES = ["Torre 5", "Torre 6", "Torre 7", "Torre 8", "Torre 1"];

function generarAptosEstandar(): string[] {
  const aptos: string[] = [];
  for (let piso = 1; piso <= 6; piso++)
    for (let col = 1; col <= 4; col++)
      aptos.push(`${piso}0${col}`);
  return aptos;
}

const ESTRUCTURA_TORRES: Record<string, string[]> = {
  "Torre 1": ["101", "102", "103", "104", "105", "106", "107", "108", "109", "110",
    "201", "202", "203", "204", "205", "206", "207", "208", "209", "210",
    "301", "302", "303", "304", "305", "306", "307", "308", "309", "310",
    "401", "402", "403", "404", "405", "406", "407", "408", "409", "410",
    "501", "502", "503", "504", "505", "506", "507", "508", "509", "510",
    "601", "602", "603", "604", "605", "606", "607", "608", "609", "610"],
  "Torre 5": generarAptosEstandar(),
  "Torre 6": generarAptosEstandar(),
  "Torre 7": generarAptosEstandar(),
  "Torre 8": generarAptosEstandar(),
};

// Columnas por torre (para la grilla visual)
const COLS_TORRE: Record<string, number> = {
  "Torre 1": 10,
  "Torre 5": 4,
  "Torre 6": 4,
  "Torre 7": 4,
  "Torre 8": 4,
};

const PISOS = [1, 2, 3, 4, 5, 6];

// ── HELPERS ───────────────────────────────────────────────────────────────────
function formatCOP(n: number) {
  return "$" + n.toLocaleString("es-CO");
}

function etiquetaTorre(t: string) {
  return t.replace("Torre ", "T-");
}

// ── COMPONENT ─────────────────────────────────────────────────────────────────
export default function HistorialRecibos() {
  const [pagos, setPagos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtroTorre, setFiltroTorre] = useState("TODAS");
  const [reciboSeleccionado, setReciboSeleccionado] = useState<any>(null);

  // Vista: "carpetas" = grilla visual | "lista" = tabla plana
  const [vista, setVista] = useState<"carpetas" | "lista">("carpetas");

  // Carpeta seleccionada en vista carpetas
  const [carpetaAbierta, setCarpetaAbierta] = useState<string | null>(null);

  // Eliminación
  const [pagoAEliminar, setPagoAEliminar] = useState<any>(null);
  const [eliminando, setEliminando] = useState(false);

  useEffect(() => { cargarPagos(); }, []);

  async function cargarPagos() {
    setLoading(true);
    const { data } = await supabase
      .from("pagos")
      .select(`*, residentes (id, nombre, torre, apartamento, email)`)
      .order("created_at", { ascending: false });
    if (data) setPagos(data);
    setLoading(false);
  }

  // ── ELIMINACIÓN ──────────────────────────────────────────────────────────────
  async function confirmarEliminar() {
    if (!pagoAEliminar) return;
    setEliminando(true);
    try {
      const p = pagoAEliminar;
      const residenteId = p.residente_id;

      if (p.concepto_texto && residenteId) {
        const lineas = p.concepto_texto.split("||").filter(Boolean);
        for (const linea of lineas) {
          const partes = linea.split("|");
          if (partes.length < 2) continue;
          const conceptoNombre = partes[0].trim();
          const montoStr = partes[1].replace(/[^0-9.]/g, "");
          const monto = parseFloat(montoStr.replace(/\./g, ""));
          if (!conceptoNombre || isNaN(monto) || monto <= 0) continue;

          const { data: deudas } = await supabase
            .from("deudas_residentes")
            .select("id, saldo_pendiente, monto_original")
            .eq("residente_id", residenteId)
            .eq("concepto_nombre", conceptoNombre)
            .order("saldo_pendiente", { ascending: true })
            .limit(1);

          if (deudas && deudas.length > 0) {
            const deuda = deudas[0];
            const nuevoSaldo = Number(deuda.saldo_pendiente) + monto;
            const saldoFinal = Math.min(nuevoSaldo, Number(deuda.monto_original));
            await supabase
              .from("deudas_residentes")
              .update({ saldo_pendiente: saldoFinal })
              .eq("id", deuda.id);
          } else {
            await supabase.from("deudas_residentes").insert([{
              residente_id: residenteId,
              unidad: p.unidad,
              concepto_nombre: conceptoNombre,
              monto_original: monto,
              saldo_pendiente: monto,
              precio_m1: monto,
              precio_m2: monto,
              precio_m3: monto,
            }]);
          }
        }
      }

      const { error } = await supabase.from("pagos").delete().eq("id", p.id);
      if (error) throw error;
      setPagos(prev => prev.filter(pp => pp.id !== p.id));
      setPagoAEliminar(null);
    } catch (err: any) {
      alert("Error al eliminar: " + err.message);
    } finally {
      setEliminando(false);
    }
  }

  // ── DATOS PROCESADOS ─────────────────────────────────────────────────────────
  // Mapa residente_id → { info, pagos[], totalHistorico }
  const mapaGrupos = useMemo(() => {
    const m: Record<string, any> = {};
    pagos.forEach(p => {
      if (!p.residentes) return;
      const id = String(p.residentes.id);
      if (!m[id]) m[id] = { info: p.residentes, pagos: [], totalHistorico: 0 };
      m[id].pagos.push(p);
      m[id].totalHistorico += Number(p.monto_total);
    });
    return m;
  }, [pagos]);

  // Grupos filtrados según búsqueda y torre
  const gruposFiltrados = useMemo(() => {
    const term = busqueda.toLowerCase().trim();
    const termNorm = term.replace(/[^0-9]/g, "");

    return Object.values(mapaGrupos)
      .filter((g: any) => {
        const torreOk = filtroTorre === "TODAS" || g.info.torre === filtroTorre;
        if (!torreOk) return false;
        if (!term) return true;

        const unidad = (g.info.apartamento || "").toLowerCase();
        const nombre = (g.info.nombre || "").toLowerCase();
        const torre = (g.info.torre || "").toLowerCase();
        const unidadNorm = unidad.replace(/[^0-9]/g, "");
        const tieneRecibo = g.pagos.some((p: any) =>
          (p.numero_recibo || "").toLowerCase().includes(term)
        );

        return (
          unidad.includes(term) ||
          nombre.includes(term) ||
          torre.includes(term) ||
          tieneRecibo ||
          (termNorm.length >= 2 && unidadNorm.includes(termNorm))
        );
      })
      .sort((a: any, b: any) => {
        const ia = ORDEN_TORRES.indexOf(a.info.torre);
        const ib = ORDEN_TORRES.indexOf(b.info.torre);
        const ta = ia === -1 ? 99 : ia;
        const tb = ib === -1 ? 99 : ib;
        if (ta !== tb) return ta - tb;
        return parseInt(a.info.apartamento) - parseInt(b.info.apartamento);
      });
  }, [mapaGrupos, busqueda, filtroTorre]);

  // Clave rápida torre+apto → grupo
  const mapaKey = useMemo(() => {
    const m: Record<string, any> = {};
    gruposFiltrados.forEach((g: any) => {
      m[`${g.info.torre}__${g.info.apartamento}`] = g;
    });
    return m;
  }, [gruposFiltrados]);

  // Stats
  const totalRecibos = useMemo(() =>
    gruposFiltrados.reduce((s: number, g: any) => s + g.pagos.length, 0),
    [gruposFiltrados]);
  const totalMonto = useMemo(() =>
    gruposFiltrados.reduce((s: number, g: any) => s + g.totalHistorico, 0),
    [gruposFiltrados]);

  // ── CARPETA SELECCIONADA ──────────────────────────────────────────────────────
  const grupoCarpeta = carpetaAbierta
    ? gruposFiltrados.find((g: any) =>
      `${g.info.torre}__${g.info.apartamento}` === carpetaAbierta
    ) ?? null
    : null;

  // ── LOADING ───────────────────────────────────────────────────────────────────
  if (loading)
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="animate-spin text-slate-300" size={32} />
      </div>
    );

  // ── RENDER ────────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-7xl mx-auto space-y-4 pb-24 px-2 sm:px-4 font-sans text-slate-800">

      {/* ── CABECERA ── */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm sticky top-0 z-20 p-3 sm:p-4 space-y-3">
        {/* Fila 1: Título + buscador */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center text-white shrink-0">
              <FileText size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="font-black text-sm uppercase tracking-widest text-slate-900 leading-tight">
                Archivo Digital
              </h2>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                Historial de Recibos
              </p>
            </div>
            {/* Stats inline */}
            <div className="hidden md:flex items-center gap-3 ml-4">
              <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-1.5 text-center">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Unidades</p>
                <p className="text-sm font-black text-slate-900">{gruposFiltrados.length}</p>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-1.5 text-center">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Recibos</p>
                <p className="text-sm font-black text-slate-900">{totalRecibos}</p>
              </div>
              <div className="bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-1.5 text-center">
                <p className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">Total</p>
                <p className="text-sm font-black text-emerald-700">{formatCOP(totalMonto)}</p>
              </div>
            </div>
          </div>

          <div className="flex gap-2 items-center">
            {/* Toggle vista */}
            <div className="flex bg-slate-100 rounded-xl p-1 gap-1 shrink-0">
              <button
                onClick={() => { setVista("carpetas"); setCarpetaAbierta(null); }}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition-all flex items-center gap-1.5 ${vista === "carpetas"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-400 hover:text-slate-600"
                  }`}
              >
                <Folder size={13} /> Carpetas
              </button>
              <button
                onClick={() => { setVista("lista"); setCarpetaAbierta(null); }}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition-all flex items-center gap-1.5 ${vista === "lista"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-400 hover:text-slate-600"
                  }`}
              >
                <ReceiptText size={13} /> Lista
              </button>
            </div>

            {/* Buscador */}
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={15} />
              <input
                type="text"
                placeholder="Nombre, apto, # recibo..."
                className="w-full bg-slate-50 border border-slate-100 pl-9 pr-3 py-2 rounded-xl outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition-all font-bold text-slate-700 text-xs"
                value={busqueda}
                onChange={e => { setBusqueda(e.target.value); setCarpetaAbierta(null); }}
              />
              {busqueda && (
                <button
                  onClick={() => setBusqueda("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Fila 2: Filtros de torre */}
        <div className="flex gap-1.5 flex-wrap">
          {["TODAS", ...ORDEN_TORRES].map(t => (
            <button
              key={t}
              onClick={() => { setFiltroTorre(t); setCarpetaAbierta(null); }}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wide transition-all ${filtroTorre === t
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                }`}
            >
              {t === "TODAS" ? "Todas" : etiquetaTorre(t)}
            </button>
          ))}
        </div>

        {/* Stats mobile */}
        <div className="flex gap-2 md:hidden">
          <div className="flex-1 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-center">
            <p className="text-[9px] font-black text-slate-400 uppercase">Unidades</p>
            <p className="text-base font-black text-slate-900">{gruposFiltrados.length}</p>
          </div>
          <div className="flex-1 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-center">
            <p className="text-[9px] font-black text-slate-400 uppercase">Recibos</p>
            <p className="text-base font-black text-slate-900">{totalRecibos}</p>
          </div>
          <div className="flex-1 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2 text-center">
            <p className="text-[9px] font-black text-emerald-500 uppercase">Total</p>
            <p className="text-sm font-black text-emerald-700">{formatCOP(totalMonto)}</p>
          </div>
        </div>
      </div>

      {/* ── SIN RESULTADOS ── */}
      {gruposFiltrados.length === 0 && (
        <div className="py-20 text-center bg-white border border-dashed border-slate-200 rounded-2xl">
          <FolderOpen className="mx-auto text-slate-200 mb-3" size={44} />
          <p className="text-xs font-black text-slate-300 uppercase tracking-widest">
            No se encontraron expedientes
          </p>
          {busqueda && (
            <button
              onClick={() => setBusqueda("")}
              className="mt-3 text-xs font-bold text-emerald-500 hover:underline"
            >
              Limpiar búsqueda
            </button>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════
          VISTA CARPETAS (grilla visual por torre)
      ════════════════════════════════════════════════════════ */}
      {vista === "carpetas" && gruposFiltrados.length > 0 && !carpetaAbierta && (
        <div className="space-y-6">
          {ORDEN_TORRES.map(torre => {
            const aptosBase = ESTRUCTURA_TORRES[torre] || [];
            const cols = COLS_TORRE[torre] || 4;
            const tieneDatos = aptosBase.some(a => mapaKey[`${torre}__${a}`]);
            if (!tieneDatos && filtroTorre !== "TODAS" && filtroTorre !== torre) return null;
            if (filtroTorre !== "TODAS" && filtroTorre !== torre) return null;

            const gruposTorre = gruposFiltrados.filter((g: any) => g.info.torre === torre);
            if (gruposTorre.length === 0 && busqueda) return null;

            return (
              <div key={torre} className="space-y-3">
                {/* Header torre */}
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Building2 size={14} className="text-slate-400" />
                    <span className="bg-slate-900 text-white px-3 py-1 rounded-lg text-xs font-black uppercase tracking-widest">
                      {torre}
                    </span>
                  </div>
                  <div className="h-px flex-1 bg-slate-100" />
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                    {gruposTorre.length} con recibos
                  </span>
                </div>

                {/* Grilla por pisos */}
                <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
                  {/* Header columnas */}
                  <div
                    className="grid border-b border-slate-100 bg-slate-50"
                    style={{ gridTemplateColumns: `48px repeat(${cols}, 1fr)` }}
                  >
                    <div className="px-2 py-2 text-[9px] font-black text-slate-300 uppercase text-center">Piso</div>
                    {Array.from({ length: cols }, (_, i) => (
                      <div key={i} className="px-1 py-2 text-[9px] font-black text-slate-400 uppercase text-center">
                        {String(i + 1).padStart(2, "0")}
                      </div>
                    ))}
                  </div>

                  {/* Filas por piso */}
                  {PISOS.map((piso, pisoIdx) => (
                    <div
                      key={piso}
                      className={`grid ${pisoIdx < PISOS.length - 1 ? "border-b border-slate-50" : ""}`}
                      style={{ gridTemplateColumns: `48px repeat(${cols}, 1fr)` }}
                    >
                      {/* Etiqueta piso */}
                      <div className="flex items-center justify-center bg-slate-50/60 border-r border-slate-100">
                        <span className="text-[10px] font-black text-slate-400">{piso}</span>
                      </div>

                      {/* Celdas de apartamentos */}
                      {Array.from({ length: cols }, (_, colIdx) => {
                        const colNum = String(colIdx + 1).padStart(2, "0");
                        const apto = torre === "Torre 1"
                          ? `${piso}${colNum}`
                          : `${piso}0${colNum}`;
                        const grupo = mapaKey[`${torre}__${apto}`];
                        const key = `${torre}__${apto}`;

                        if (!grupo) {
                          return (
                            <div
                              key={colIdx}
                              className="p-1 min-h-[56px] flex items-center justify-center border-r border-slate-50/80 last:border-r-0"
                            >
                              <span className="text-[9px] font-bold text-slate-200">{apto}</span>
                            </div>
                          );
                        }

                        return (
                          <button
                            key={colIdx}
                            onClick={() => setCarpetaAbierta(key)}
                            className="p-1.5 min-h-[56px] border-r border-slate-50/80 last:border-r-0 hover:bg-emerald-50 transition-colors group flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                          >
                            <div className="w-7 h-7 bg-emerald-100 group-hover:bg-emerald-500 rounded-lg flex items-center justify-center transition-colors">
                              <Folder size={13} className="text-emerald-600 group-hover:text-white transition-colors" />
                            </div>
                            <p className="text-[9px] font-black text-slate-700 leading-tight">{apto}</p>
                            <p className="text-[8px] font-bold text-slate-400 leading-tight">
                              {grupo.pagos.length} rec.
                            </p>
                            <p className="text-[8px] font-black text-emerald-600 leading-tight hidden sm:block">
                              {formatCOP(grupo.totalHistorico)}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════
          DETALLE DE CARPETA ABIERTA
      ════════════════════════════════════════════════════════ */}
      {vista === "carpetas" && carpetaAbierta && grupoCarpeta && (
        <div className="space-y-3">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <button
              onClick={() => setCarpetaAbierta(null)}
              className="hover:text-slate-700 flex items-center gap-1 transition-colors"
            >
              <FolderOpen size={13} /> Todas las carpetas
            </button>
            <ChevronRight size={12} />
            <span className="text-slate-900">{grupoCarpeta.info.torre} · Apto {grupoCarpeta.info.apartamento}</span>
          </div>

          {/* Card residente */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-12 h-12 bg-slate-900 rounded-xl flex items-center justify-center text-white shrink-0">
              <User size={22} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-black text-slate-900 text-lg leading-tight truncate">{grupoCarpeta.info.nombre}</p>
              <div className="flex flex-wrap gap-2 mt-1">
                <span className="bg-slate-100 text-slate-600 text-[10px] font-black px-2 py-0.5 rounded-lg uppercase tracking-wide">
                  {grupoCarpeta.info.torre}
                </span>
                <span className="bg-slate-100 text-slate-600 text-[10px] font-black px-2 py-0.5 rounded-lg">
                  Apto {grupoCarpeta.info.apartamento}
                </span>
              </div>
            </div>
            <div className="flex gap-3 shrink-0">
              <div className="text-center">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Recibos</p>
                <p className="text-2xl font-black text-slate-900">{grupoCarpeta.pagos.length}</p>
              </div>
              <div className="text-center">
                <p className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">Total pagado</p>
                <p className="text-xl font-black text-emerald-600">{formatCOP(grupoCarpeta.totalHistorico)}</p>
              </div>
            </div>
          </div>

          {/* Lista de recibos */}
          <div className="space-y-2">
            {grupoCarpeta.pagos
              .sort((a: any, b: any) => new Date(b.fecha_pago).getTime() - new Date(a.fecha_pago).getTime())
              .map((p: any) => (
                <ReciboPago key={p.id} p={p} onVer={() => setReciboSeleccionado(p)} onEliminar={() => setPagoAEliminar(p)} />
              ))}
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════
          VISTA LISTA (tabla plana de todos los recibos)
      ════════════════════════════════════════════════════════ */}
      {vista === "lista" && gruposFiltrados.length > 0 && (
        <div className="space-y-4">
          {ORDEN_TORRES.map(torre => {
            const gruposTorre = gruposFiltrados.filter((g: any) => g.info.torre === torre);
            if (gruposTorre.length === 0) return null;
            if (filtroTorre !== "TODAS" && filtroTorre !== torre) return null;

            return (
              <div key={torre} className="space-y-2">
                {/* Header torre */}
                <div className="flex items-center gap-3">
                  <span className="bg-slate-900 text-white px-3 py-1 rounded-lg text-xs font-black uppercase tracking-widest">
                    {torre}
                  </span>
                  <div className="h-px flex-1 bg-slate-100" />
                  <span className="text-[10px] font-bold text-slate-400">
                    {gruposTorre.reduce((s: number, g: any) => s + g.pagos.length, 0)} recibos
                  </span>
                </div>

                {/* Grupo por unidad */}
                {gruposTorre.map((grupo: any) => (
                  <GrupoLista
                    key={grupo.info.id}
                    grupo={grupo}
                    onVer={setReciboSeleccionado}
                    onEliminar={setPagoAEliminar}
                  />
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* ── MODAL ELIMINAR ── */}
      {pagoAEliminar && (
        <ModalEliminar
          pago={pagoAEliminar}
          eliminando={eliminando}
          onCancelar={() => setPagoAEliminar(null)}
          onConfirmar={confirmarEliminar}
        />
      )}

      {/* ── MODAL RECIBO ── */}
      {reciboSeleccionado && (
        <ReciboCaja
          datos={{
            numero: reciboSeleccionado.numero_recibo,
            fecha: reciboSeleccionado.fecha_pago,
            nombre: reciboSeleccionado.residentes?.nombre || "N/A",
            unidad: reciboSeleccionado.unidad,
            valor: reciboSeleccionado.monto_total,
            concepto: reciboSeleccionado.concepto_texto || "GESTIÓN CARTERA (RESUMEN)",
            metodo: reciboSeleccionado.metodo_pago,
            comprobante: reciboSeleccionado.comprobante,
            saldoAnterior: reciboSeleccionado.saldo_anterior || reciboSeleccionado.monto_total,
            email: reciboSeleccionado.residentes?.email,
          }}
          onClose={() => setReciboSeleccionado(null)}
        />
      )}
    </div>
  );
}

// ── SUB-COMPONENTE: fila de un recibo ─────────────────────────────────────────
function ReciboPago({ p, onVer, onEliminar }: { p: any; onVer: () => void; onEliminar: () => void }) {
  return (
    <div className="bg-white border border-slate-100 rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 hover:shadow-md hover:border-slate-200 transition-all group">
      {/* Icono */}
      <div className="w-9 h-9 bg-slate-50 border border-slate-100 rounded-lg flex items-center justify-center text-slate-400 group-hover:bg-emerald-50 group-hover:text-emerald-500 group-hover:border-emerald-100 transition-colors shrink-0">
        <Hash size={14} />
      </div>

      {/* Info recibo */}
      <div className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div>
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Recibo</p>
          <p className="text-xs font-black text-slate-900">#{p.numero_recibo}</p>
        </div>
        <div>
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Fecha</p>
          <p className="text-xs font-bold text-slate-600">{p.fecha_pago}</p>
        </div>
        <div>
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Método</p>
          <p className="text-xs font-bold text-slate-600 uppercase">{p.metodo_pago}</p>
        </div>
        <div>
          <p className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">Monto</p>
          <p className="text-sm font-black text-emerald-600 tabular-nums">
            {formatCOP(Number(p.monto_total))}
          </p>
        </div>
      </div>

      {/* Acciones */}
      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
        <button
          onClick={onVer}
          className="flex items-center gap-1.5 bg-slate-900 text-white text-[10px] font-black px-3 py-1.5 rounded-lg hover:bg-slate-700 transition-colors"
        >
          <Printer size={12} /> Ver
        </button>
        <button
          onClick={onEliminar}
          className="p-1.5 bg-white border border-red-100 text-red-300 rounded-lg hover:bg-red-500 hover:text-white hover:border-red-500 transition-colors"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}

// ── SUB-COMPONENTE: grupo colapsable en vista lista ────────────────────────────
function GrupoLista({ grupo, onVer, onEliminar }: { grupo: any; onVer: (p: any) => void; onEliminar: (p: any) => void }) {
  const [abierto, setAbierto] = useState(false);

  return (
    <div className={`border rounded-2xl overflow-hidden transition-all ${abierto ? "border-slate-200 shadow-sm" : "border-slate-100"}`}>
      {/* Cabecera */}
      <button
        onClick={() => setAbierto(v => !v)}
        className={`w-full text-left p-3 sm:p-4 flex items-center gap-3 transition-colors ${abierto ? "bg-slate-50" : "bg-white hover:bg-slate-50"}`}
      >
        {/* Icono */}
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${abierto ? "bg-emerald-100 text-emerald-600" : "bg-slate-100 text-slate-400"}`}>
          {abierto ? <FolderOpen size={16} /> : <Folder size={16} />}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-4 gap-1 sm:gap-2">
          <div className="col-span-2 sm:col-span-1">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Unidad</p>
            <p className="text-xs font-black text-slate-900 uppercase">{grupo.info.torre} · Apto {grupo.info.apartamento}</p>
          </div>
          <div className="hidden sm:block">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Propietario</p>
            <p className="text-xs font-bold text-slate-600 truncate">{grupo.info.nombre}</p>
          </div>
          <div>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Recibos</p>
            <p className="text-xs font-black text-slate-900">{grupo.pagos.length}</p>
          </div>
          <div>
            <p className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">Total</p>
            <p className="text-xs font-black text-emerald-600 tabular-nums">{formatCOP(grupo.totalHistorico)}</p>
          </div>
        </div>

        <ChevronDown
          size={16}
          className={`shrink-0 text-slate-300 transition-transform duration-200 ${abierto ? "rotate-180 text-emerald-500" : ""}`}
        />
      </button>

      {/* Recibos */}
      {abierto && (
        <div className="border-t border-slate-100 bg-slate-50/40 p-3 space-y-2">
          {/* Nombre mobile */}
          <p className="sm:hidden text-[10px] font-black text-slate-500 flex items-center gap-1">
            <User size={11} /> {grupo.info.nombre}
          </p>
          {grupo.pagos
            .sort((a: any, b: any) => new Date(b.fecha_pago).getTime() - new Date(a.fecha_pago).getTime())
            .map((p: any) => (
              <ReciboPago key={p.id} p={p} onVer={() => onVer(p)} onEliminar={() => onEliminar(p)} />
            ))}
        </div>
      )}
    </div>
  );
}

// ── SUB-COMPONENTE: modal eliminar ────────────────────────────────────────────
function ModalEliminar({ pago, eliminando, onCancelar, onConfirmar }: {
  pago: any; eliminando: boolean; onCancelar: () => void; onConfirmar: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center text-red-500 shrink-0">
            <AlertTriangle size={24} />
          </div>
          <div>
            <h3 className="font-black text-slate-900 text-base">
              ¿Eliminar recibo #{pago.numero_recibo}?
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Esta acción <strong>revertirá el pago</strong> y restaurará la deuda de{" "}
              <strong>${Number(pago.monto_total).toLocaleString("es-CO")}</strong> en el estado de cuenta.
            </p>
          </div>
        </div>

        <div className="bg-slate-50 rounded-xl p-4 space-y-1.5 text-xs font-bold text-slate-600">
          {[
            ["Unidad", pago.unidad],
            ["Residente", pago.residentes?.nombre || "—"],
            ["Fecha", pago.fecha_pago],
            ["Método", pago.metodo_pago],
            ["Monto", `$${Number(pago.monto_total).toLocaleString("es-CO")}`, "text-red-500"],
          ].map(([label, val, cls]) => (
            <div key={String(label)} className="flex justify-between">
              <span className="text-slate-400">{label}</span>
              <span className={cls || ""}>{val}</span>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <button
            onClick={onCancelar}
            disabled={eliminando}
            className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-black rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <X size={14} /> Cancelar
          </button>
          <button
            onClick={onConfirmar}
            disabled={eliminando}
            className="flex-1 py-2.5 bg-red-500 hover:bg-red-600 text-white text-sm font-black rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {eliminando ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
            {eliminando ? "Eliminando..." : "Sí, eliminar"}
          </button>
        </div>
      </div>
    </div>
  );
}