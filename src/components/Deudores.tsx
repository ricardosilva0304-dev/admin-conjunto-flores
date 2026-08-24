"use client";
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { calcularValorDeudaHoy, formatearUnidad, hexToRgba } from "@/lib/utils";
import { mesColStr } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import {
  Search, Loader2, X, CheckCircle2,
  Plus, FileText, Wallet, LayoutGrid,
  DollarSign, Calendar, ChevronRight,
  TrendingDown, BadgeCheck, AlertTriangle, History, Receipt,
  UserPlus, Edit, Trash2, Phone, AtSign, UserCircle2
} from "lucide-react";

import EstadoCuenta from "./EstadoCuenta";
import CuentaCobro from "./CuentaCobro";
import HistorialPagosAnual from "./HistorialPagosAnual";
import HistorialRecibos from "./HistorialRecibos";
import ResidenteFormModal from "./ResidenteFormModal";
import { CarIcon, MotoIcon, BikeIcon } from "./vehicleIcons";
import PageHeader from "./ui/PageHeader";

export default function Deudores({ role }: { role?: string }) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const [residentes, setResidentes] = useState<any[]>([]);
  const [deudas, setDeudas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtroTorre, setFiltroTorre] = useState("TODAS");
  const [filtroEstado, setFiltroEstado] = useState("TODOS");
  const [showManualModal, setShowManualModal] = useState(false);

  const [residenteDetalle, setResidenteDetalle] = useState<any>(null);
  const [cobroResidente, setCobroResidente] = useState<any>(null);
  const [historialResidente, setHistorialResidente] = useState<any>(null);
  const [recibosResidente, setRecibosResidente] = useState<any>(null);
  const [busquedaManual, setBusquedaManual] = useState("");
  const [reciboMatchIds, setReciboMatchIds] = useState<number[]>([]);
  const [reciboAutoAbrir, setReciboAutoAbrir] = useState<string | null>(null);
  const [formManual, setFormManual] = useState({
    residente_id: "", concepto: "", mes: mesColStr(), valor: ""
  });

  // ── Edición/creación de residentes (fusionado desde la sección Residentes) ──
  const [showResidenteModal, setShowResidenteModal] = useState(false);
  const [residenteEditando, setResidenteEditando] = useState<any>(null);

  function abrirNuevoResidente() {
    setResidenteEditando(null);
    setShowResidenteModal(true);
  }
  function abrirEditarResidente(res: any) {
    setResidenteEditando(res);
    setShowResidenteModal(true);
  }
  async function eliminarResidente(res: any) {
    if (role === "contador") return alert("No tienes permiso para eliminar residentes.");
    if (!confirm(`¿Eliminar a ${res.nombre} (${res.torre} - ${res.apartamento})? Esta acción no se puede deshacer.`)) return;
    const { error } = await supabase.from("residentes").delete().eq("id", res.id);
    if (error) alert("Error al eliminar: " + error.message);
    else cargarInformacion();
  }

  useEffect(() => {
    cargarInformacion();
    const canal = supabase.channel("deudores-rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "deudas_residentes" }, cargarInformacion)
      .on("postgres_changes", { event: "*", schema: "public", table: "residentes" }, cargarInformacion)
      .subscribe();
    return () => { supabase.removeChannel(canal); };
  }, []);

  async function cargarInformacion() {
    setLoading(true);
    const { data: resData } = await supabase.from("residentes").select("*");
    const { data: deudasData } = await supabase
      .from("deudas_residentes")
      .select("*, causaciones_globales(mes_causado, tipo_cobro)")
      .neq("saldo_pendiente", 0);
    if (resData) setResidentes(resData);
    if (deudasData) setDeudas(deudasData);
    setLoading(false);
  }

  // ── Búsqueda por N° de recibo ─────────────────────────────────────────
  // Si lo que se escribe parece un número de recibo, se buscan en la tabla
  // "pagos" las unidades dueñas de ese recibo para incluirlas en la lista,
  // sin depender del nombre o el apto.
  useEffect(() => {
    const term = busqueda.trim();
    if (!term || !/^\d+$/.test(term) || term.length < 2) {
      setReciboMatchIds([]);
      return;
    }
    let activo = true;
    const timeout = setTimeout(async () => {
      const { data } = await supabase
        .from("pagos")
        .select("residente_id, numero_recibo")
        .ilike("numero_recibo", `%${term}%`)
        .limit(30);
      if (activo) {
        setReciboMatchIds(data ? data.map((p: any) => p.residente_id).filter(Boolean) : []);

        // Si el término escrito coincide EXACTAMENTE con un único recibo,
        // abrimos directamente el historial de esa unidad con ese recibo
        // resaltado y desplegado, en vez de solo filtrar la lista.
        const exactos = (data || []).filter((p: any) => String(p.numero_recibo) === term);
        if (exactos.length === 1 && exactos[0].residente_id) {
          const res = residentes.find(r => r.id === exactos[0].residente_id);
          if (res) {
            setReciboAutoAbrir(String(exactos[0].numero_recibo));
            setRecibosResidente(res);
          }
        }
      }
    }, 300);
    return () => { activo = false; clearTimeout(timeout); };
  }, [busqueda, residentes]);

  const lista = useMemo(() => {
    return residentes.map(r => {
      const deudasUnidad = deudas.filter(d => d.residente_id === r.id);
      const saldoReal = deudasUnidad.reduce((acc, d) => acc + calcularValorDeudaHoy(d), 0);
      return { ...r, saldoReal };
    }).filter(r => {
      const term = busqueda.toLowerCase().trim();
      const coincideTorre = filtroTorre === "TODAS" || r.torre === filtroTorre;
      const esMora = r.saldoReal > 0;
      const esFavor = r.saldoReal < 0;
      const esAlDia = r.saldoReal === 0;
      const coincideEstado =
        filtroEstado === "TODOS" ||
        (filtroEstado === "MORA" && esMora) ||
        (filtroEstado === "FAVOR" && esFavor) ||
        (filtroEstado === "ALDIA" && esAlDia);
      if (!coincideTorre || !coincideEstado) return false;
      if (!term) return true;
      if (reciboMatchIds.includes(r.id)) return true;
      if (term.includes("-") || /^\d{4,}$/.test(term)) {
        const [t, a] = term.includes("-") ? term.split("-") : [term[0], term.slice(1)];
        return r.torre.includes(t) && r.apartamento.startsWith(a);
      }
      return r.nombre.toLowerCase().includes(term) || r.apartamento.includes(term);
    }).sort((a, b) => {
      const ordenTorre = (t: string) => t === "Torre 1" ? 9 : parseInt(t.replace("Torre ", ""));
      if (a.torre !== b.torre) return ordenTorre(a.torre) - ordenTorre(b.torre);
      return parseInt(a.apartamento) - parseInt(b.apartamento);
    });
  }, [residentes, deudas, busqueda, filtroTorre, filtroEstado, reciboMatchIds]);

  const totalCartera = lista.reduce((acc, r) => acc + (r.saldoReal > 0 ? r.saldoReal : 0), 0);
  const totalAnticipos = lista.reduce((acc, r) => acc + (r.saldoReal < 0 ? Math.abs(r.saldoReal) : 0), 0);
  const ctMorosos = residentes.filter(r => {
    const s = deudas.filter(d => d.residente_id === r.id).reduce((a, d) => a + calcularValorDeudaHoy(d), 0);
    return s > 0;
  }).length;

  async function guardarCargoManual(e: React.FormEvent) {
    e.preventDefault();
    if (!formManual.residente_id || !formManual.valor) return;
    setLoading(true);
    const [anio, mesNum] = formManual.mes.split("-");
    const mesesNombres = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
    const periodoTexto = `${mesesNombres[parseInt(mesNum) - 1]} ${anio}`;
    const conceptoFinal = `${formManual.concepto.toUpperCase()} (${periodoTexto})`;
    const monto = parseFloat(formManual.valor);
    const { error } = await supabase.from("deudas_residentes").insert([{
      residente_id: parseInt(formManual.residente_id),
      concepto_nombre: conceptoFinal,
      monto_original: monto, saldo_pendiente: monto,
      precio_m1: monto, precio_m2: monto, precio_m3: monto,
      fecha_vencimiento: `${formManual.mes}-01`
    }]);
    if (!error) {
      setShowManualModal(false);
      cargarInformacion();
      setFormManual({ residente_id: "", concepto: "", mes: formManual.mes, valor: "" });
      setBusquedaManual("");
    }
    setLoading(false);
  }

  if (loading) return (
    <div className="flex h-64 items-center justify-center">
      <Loader2 className="animate-spin" size={28} style={{ color: hexToRgba(acento, 0.5) }} />
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-4 pb-20 px-0 font-sans text-slate-800" style={{ ["--accent" as any]: acento }}>

      <PageHeader
        icon={<UserCircle2 size={20} strokeWidth={2.5} />}
        title="Cartera & Mora"
        subtitle="Control de deudas, saldos a favor y estado de las unidades"
        colorAcento={acento}
      />

      {/* ── KPI CARDS ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {/* Cartera */}
        <div className="bg-[#111114] p-3 sm:p-5 rounded-xl text-white shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-3 min-w-0">
          <div className="min-w-0">
            <p className="text-[8px] sm:text-[9px] font-black uppercase text-slate-400 tracking-widest leading-none mb-1 truncate">Cartera en Calle</p>
            <h3 className="text-sm sm:text-2xl font-black tabular-nums leading-tight truncate" style={{ color: acento }}>
              ${totalCartera.toLocaleString("es-CO")}
            </h3>
          </div>
          <Wallet className="hidden sm:block opacity-15 flex-shrink-0" size={30} />
        </div>
        {/* Saldos a favor */}
        <div className="bg-[#111114] p-3 sm:p-5 rounded-xl border shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-3 min-w-0"
          style={{ borderColor: hexToRgba(acento, 0.3) }}>
          <div className="min-w-0">
            <p className="text-[8px] sm:text-[9px] font-black uppercase tracking-widest leading-none mb-1 truncate" style={{ color: acento }}>Saldos a Favor</p>
            <h3 className="text-sm sm:text-2xl font-black tabular-nums leading-tight truncate" style={{ color: acento }}>
              ${totalAnticipos.toLocaleString("es-CO")}
            </h3>
          </div>
          <CheckCircle2 className="hidden sm:block flex-shrink-0" style={{ color: hexToRgba(acento, 0.3) }} size={30} />
        </div>
        {/* Morosos */}
        <div className="bg-[#111114] p-3 sm:p-5 rounded-xl shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-3 min-w-0">
          <div className="min-w-0">
            <p className="text-[8px] sm:text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1 truncate">Unidades Morosas</p>
            <h3 className="text-sm sm:text-2xl font-black leading-tight truncate" style={{ color: acento }}>
              {ctMorosos}
              <span className="text-xs sm:text-sm text-slate-400 font-bold"> / {residentes.length}</span>
            </h3>
          </div>
          <LayoutGrid className="hidden sm:block opacity-15 flex-shrink-0" size={30} />
        </div>
      </div>

      {/* ── FILTROS ─────────────────────────────────────────────────── */}
      <div className="bg-[#111114] p-3 sm:p-4 rounded-xl border border-slate-800 shadow-sm space-y-3">

        {/* Buscador + botones */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 group">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-white transition-colors pointer-events-none" size={15} />
            <input
              placeholder="Nombre, unidad (5-101) o N° de recibo…"
              value={busqueda}
              className="w-full pl-10 pr-4 py-2.5 sm:py-3 font-semibold text-white outline-none bg-white/5 border border-white/10 rounded-xl text-sm placeholder:text-slate-500 placeholder:font-normal focus:bg-white/10 focus:border-[var(--accent)] transition-all"
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          {role !== "contador" && (
            <div className="flex gap-2">
              <button
                onClick={abrirNuevoResidente}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-white/5 border border-white/10 hover:bg-white/10 text-white rounded-xl font-black uppercase tracking-wide transition-all shadow-md active:scale-95 px-3 py-2.5 text-[9px] sm:px-5 sm:text-[10px]"
              >
                <UserPlus size={13} />
                <span className="hidden sm:inline">Nuevo Residente</span>
                <span className="sm:hidden">Residente</span>
              </button>
              <button
                onClick={() => setShowManualModal(true)}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 text-slate-900 rounded-xl font-black uppercase tracking-wide transition-all shadow-md active:scale-95 px-3 py-2.5 text-[9px] sm:px-5 sm:text-[10px] hover:opacity-90"
                style={{ backgroundColor: acento }}
              >
                <Plus size={13} />
                <span className="hidden sm:inline">Cargo Manual</span>
                <span className="sm:hidden">Cargo</span>
              </button>
            </div>
          )}
        </div>

        {/* Filtro torres — 2 col en celular (sin deslizar), 6 col en pc */}
        <div>
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5 px-0.5">Torre</p>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5 sm:gap-1 bg-white/5 rounded-xl p-1.5 sm:p-1 border border-white/10">
            {[
              { key: "TODAS", label: "Todas" },
              { key: "Torre 5", label: "Torre 5" },
              { key: "Torre 6", label: "Torre 6" },
              { key: "Torre 7", label: "Torre 7" },
              { key: "Torre 8", label: "Torre 8" },
              { key: "Torre 1", label: "Torre 1" },
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setFiltroTorre(key)}
                className="py-2.5 sm:py-2 rounded-xl text-[11px] sm:text-[10px] font-black tracking-wide transition-all leading-tight"
                style={filtroTorre === key ? { backgroundColor: acento, color: '#0f172a' } : { color: '#94a3b8' }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Filtro estado — 2 col en celular (sin deslizar), 4 col en pc */}
        <div>
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5 px-0.5">Estado</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-1 bg-white/5 rounded-xl p-1.5 sm:p-1 border border-white/10">
            {[
              { key: "TODOS", label: "Todos" },
              { key: "MORA", label: "En mora" },
              { key: "FAVOR", label: "Saldo a favor" },
              { key: "ALDIA", label: "Paz y salvo" },
            ].map(({ key, label }) => {
              const activo = filtroEstado === key;
              const styleActivo = activo ? { backgroundColor: acento, color: "#0f172a" } : { color: "#94a3b8" };
              return (
                <button
                  key={key}
                  onClick={() => setFiltroEstado(key)}
                  className="py-2.5 sm:py-2 rounded-xl text-[11px] sm:text-[10px] font-black tracking-wide transition-all leading-tight"
                  style={styleActivo}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Contador resultados */}
        {(busqueda || filtroTorre !== "TODAS" || filtroEstado !== "TODOS") && (
          <p className="text-[11px] text-slate-400 font-semibold px-0.5">
            {lista.length} resultado{lista.length !== 1 ? "s" : ""}
          </p>
        )}
      </div>

      {/* ── GRID 2 COLUMNAS ─────────────────────────────────────────── */}
      {lista.length === 0 ? (
        <div className="text-center py-20 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50">
          <LayoutGrid size={36} className="mx-auto mb-3 text-slate-300" />
          <p className="text-sm font-bold text-slate-500">No se encontraron unidades</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
          {lista.map(res => {
            const esMora = res.saldoReal > 0;
            const esFavor = res.saldoReal < 0;
            const esAlDia = res.saldoReal === 0;
            const torreNum = res.torre.replace("Torre ", "T");

            return (
              <div
                key={res.id}
                className={`bg-white rounded-xl border overflow-hidden transition-all duration-200 hover:shadow-lg group ${esMora ? "border-slate-200 hover:border-slate-300" : "border-slate-100 hover:border-slate-200"
                  }`}
                style={esFavor ? { ["--hover-border" as any]: hexToRgba(acento, 0.4) } : undefined}
                onMouseEnter={esFavor ? (e => (e.currentTarget.style.borderColor = hexToRgba(acento, 0.4))) : undefined}
                onMouseLeave={esFavor ? (e => (e.currentTarget.style.borderColor = '')) : undefined}
              >
                {/* Franja superior — unidad + estado + acciones de residente */}
                <div className="px-5 pt-5 pb-0 flex items-center justify-between gap-2">
                  <div className="flex items-center flex-wrap gap-1.5 min-w-0">
                    {/* Badge unidad */}
                    <span className={`shrink-0 px-2.5 py-1 rounded-xl font-black text-[11px] border whitespace-nowrap ${esMora ? "bg-[#111114] text-white border-[#111114]"
                      : esFavor ? "bg-slate-50 text-slate-700 border-slate-200"
                        : "bg-slate-50 text-slate-500 border-slate-200"
                      }`}>
                      {formatearUnidad(torreNum, res.apartamento, config.formatoUnidad)}
                    </span>
                    {/* Estado pill */}
                    <span
                      className={`shrink-0 text-[8px] font-black uppercase tracking-wide px-2.5 py-1 rounded-xl border whitespace-nowrap bg-white ${esMora ? "" : esFavor ? "" : "text-slate-400 border-slate-200"
                        }`}
                      style={esMora ? { color: acento, borderColor: hexToRgba(acento, 0.35) } : esFavor ? { color: acento, borderColor: hexToRgba(acento, 0.35) } : undefined}
                    >
                      {esMora ? "En mora" : esFavor ? "Saldo a favor" : "Paz y salvo"}
                    </span>
                  </div>
                  {/* Editar / Eliminar residente */}
                  {role !== "contador" && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        title="Editar residente"
                        onClick={() => abrirEditarResidente(res)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-[var(--accent)] transition-colors"
                        style={{ backgroundColor: 'transparent' }}
                        onMouseEnter={e => (e.currentTarget.style.backgroundColor = hexToRgba(acento, 0.1))}
                        onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}
                      >
                        <Edit size={14} />
                      </button>
                      <button
                        title="Eliminar residente"
                        onClick={() => eliminarResidente(res)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>

                {/* Cuerpo principal — nombre grande + monto */}
                <div className="px-5 pt-4 pb-5">
                  {/* Nombre grande */}
                  <h3 className={`font-black text-base sm:text-lg uppercase leading-snug tracking-tight mb-1.5 break-words ${esAlDia ? "text-slate-400" : "text-slate-900"
                    }`}>
                    {res.nombre}
                  </h3>

                  {/* Monto sin signo negativo */}
                  <div className="flex items-baseline gap-1.5 mb-4">
                    {!esAlDia && (
                      esMora
                        ? <TrendingDown size={16} className="mb-0.5 flex-shrink-0" style={{ color: acento }} />
                        : <CheckCircle2 size={16} className="mb-0.5 flex-shrink-0" style={{ color: acento }} />
                    )}
                    <span
                      className={`font-black tabular-nums text-2xl leading-none ${esAlDia ? "text-slate-300" : ""}`}
                      style={!esAlDia ? { color: acento } : undefined}
                    >
                      ${Math.abs(res.saldoReal).toLocaleString("es-CO")}
                    </span>
                    {esMora && (
                      <span className="text-[9px] font-black uppercase tracking-wider" style={{ color: acento }}>deuda</span>
                    )}
                    {esFavor && (
                      <span className="text-[9px] font-black uppercase tracking-wider" style={{ color: acento }}>a favor</span>
                    )}
                    {esAlDia && (
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">paz y salvo</span>
                    )}
                  </div>

                  {/* Contacto — siempre visible */}
                  {(res.celular || res.email) && (
                    <div className="bg-slate-50 border border-slate-100 rounded-xl px-3.5 py-2.5 mb-3 min-w-0">
                      <div className="flex flex-col gap-1 min-w-0">
                        {res.celular && (
                          <span className="flex items-center gap-1.5 text-[10.5px] font-bold text-slate-600 truncate">
                            <Phone size={11} className="text-slate-400 shrink-0" />
                            <span className="truncate">{res.celular}</span>
                          </span>
                        )}
                        {res.email && (
                          <span className="flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-500 min-w-0">
                            <AtSign size={11} className="text-slate-400 shrink-0" />
                            <span className="truncate">{res.email}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                  {!res.celular && !res.email && (
                    <div className="bg-slate-50 border border-slate-100 rounded-xl px-3.5 py-2.5 mb-3">
                      <span className="text-[10px] font-semibold text-slate-300 italic">Sin datos de contacto</span>
                    </div>
                  )}

                  {/* Vehículos — icono, tipo y cantidad grande, usa todo el ancho */}
                  {res.torre !== "Torre 1" && (
                    <div className="grid grid-cols-3 divide-x divide-slate-100 bg-slate-50 border border-slate-100 rounded-xl mb-4 overflow-hidden">
                      {[
                        { Icon: CarIcon, count: res.carros || 0, label: "Carro", colorClass: "text-emerald-600" },
                        { Icon: MotoIcon, count: res.motos || 0, label: "Moto", colorClass: "text-amber-600" },
                        { Icon: BikeIcon, count: res.bicis || 0, label: "Bicicleta", colorClass: "text-blue-600" },
                      ].map((v, i) => {
                        const activo = v.count > 0;
                        return (
                          <div key={i} className="flex flex-col items-center justify-center gap-1 py-3.5 px-1">
                            <v.Icon size={18} className={activo ? v.colorClass : "text-slate-300"} />
                            <span className={`text-[8.5px] font-black uppercase tracking-wide leading-none mt-0.5 ${activo ? "text-slate-500" : "text-slate-300"}`}>
                              {v.label}{v.count === 1 ? "" : "s"}
                            </span>
                            <span className={`text-xl font-black tabular-nums leading-none mt-0.5 ${activo ? v.colorClass : "text-slate-300"}`}>
                              {v.count}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Botones de acción — grid 2x2: blanco/negro alternado */}
                  <div className="grid grid-cols-2 gap-2.5 items-stretch">
                    <button
                      onClick={() => setResidenteDetalle(res)}
                      className="flex flex-col items-center justify-center gap-1.5 min-h-[62px] px-2 py-3 border border-slate-200 bg-slate-50 rounded-xl text-slate-700 transition-all active:scale-95"
                      onMouseEnter={e => { e.currentTarget.style.backgroundColor = acento; e.currentTarget.style.color = '#fff'; e.currentTarget.style.borderColor = acento; }}
                      onMouseLeave={e => { e.currentTarget.style.backgroundColor = ''; e.currentTarget.style.color = ''; e.currentTarget.style.borderColor = ''; }}
                    >
                      <FileText size={14} className="shrink-0" />
                      <span className="text-[9px] xl:text-[10px] font-black uppercase leading-[1.2] text-center break-words">
                        Estado de Cuenta
                      </span>
                    </button>
                    <button
                      onClick={() => setCobroResidente(res)}
                      disabled={!esMora}
                      className={`flex flex-col items-center justify-center gap-1.5 min-h-[62px] px-2 py-3 rounded-xl transition-all active:scale-95 ${esMora
                        ? "bg-[#111114] text-white hover:bg-slate-800 shadow-sm"
                        : "bg-slate-50 text-slate-300 cursor-not-allowed border border-slate-100"
                        }`}
                    >
                      <DollarSign size={14} className="shrink-0" />
                      <span className="text-[9px] xl:text-[10px] font-black uppercase leading-[1.2] text-center break-words">
                        Cuenta de Cobro
                      </span>
                    </button>
                    <button
                      onClick={() => { setReciboAutoAbrir(null); setRecibosResidente(res); }}
                      className="flex flex-col items-center justify-center gap-1.5 min-h-[62px] px-2 py-3 rounded-xl bg-[#111114] text-white hover:bg-slate-800 shadow-sm transition-all active:scale-95"
                    >
                      <Receipt size={14} className="shrink-0" />
                      <span className="text-[9px] xl:text-[10px] font-black uppercase leading-[1.2] text-center break-words">
                        Historial Recibos
                      </span>
                    </button>
                    <button
                      onClick={() => setHistorialResidente(res)}
                      className="flex flex-col items-center justify-center gap-1.5 min-h-[62px] px-2 py-3 border border-slate-200 bg-slate-50 rounded-xl text-slate-700 transition-all active:scale-95"
                      onMouseEnter={e => { e.currentTarget.style.backgroundColor = acento; e.currentTarget.style.color = '#fff'; e.currentTarget.style.borderColor = acento; }}
                      onMouseLeave={e => { e.currentTarget.style.backgroundColor = ''; e.currentTarget.style.color = ''; e.currentTarget.style.borderColor = ''; }}
                    >
                      <History size={14} className="shrink-0" />
                      <span className="text-[9px] xl:text-[10px] font-black uppercase leading-[1.2] text-center break-words">
                        Historial de Pagos
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

        </div>
      )}

      {/* ── MODALES ─────────────────────────────────────────────────── */}
      {residenteDetalle && (
        <EstadoCuenta
          residente={residenteDetalle}
          deudas={deudas.filter(d => d.residente_id === residenteDetalle.id)}
          onClose={() => setResidenteDetalle(null)}
        />
      )}
      {cobroResidente && (
        <CuentaCobro
          residente={cobroResidente}
          deudas={deudas.filter(d => d.residente_id === cobroResidente.id)}
          onClose={() => setCobroResidente(null)}
        />
      )}
      {historialResidente && (
        <HistorialPagosAnual
          residente={historialResidente}
          onClose={() => setHistorialResidente(null)}
        />
      )}
      {recibosResidente && (
        <HistorialRecibos
          residente={recibosResidente}
          reciboDestacado={reciboAutoAbrir}
          onClose={() => { setRecibosResidente(null); setReciboAutoAbrir(null); }}
        />
      )}
      {showResidenteModal && (
        <ResidenteFormModal
          key={residenteEditando?.id ?? "nuevo"}
          role={role}
          residenteEditando={residenteEditando}
          residentesExistentes={residentes}
          onClose={() => setShowResidenteModal(false)}
          onGuardado={cargarInformacion}
        />
      )}

      {/* MODAL CARGO MANUAL */}
      {showManualModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-md z-[500] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-300">
          <div className="bg-white w-full sm:max-w-md rounded-t-lg sm:rounded-xl shadow-2xl overflow-hidden border border-slate-100 animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300">

            <div className="bg-slate-50 px-6 sm:px-8 py-5 sm:py-6 border-b border-slate-100 flex justify-between items-center">
              <div>
                <h3 className="font-black text-slate-900 uppercase text-xs tracking-[0.2em] flex items-center gap-2">
                  <div className="w-1.5 h-4 rounded-full" style={{ backgroundColor: acento }} />
                  Cargar Obligación Manual
                </h3>
                <p className="text-[9px] font-bold text-slate-500 uppercase mt-1">Gestión Extraordinaria de Cartera</p>
              </div>
              <button
                onClick={() => { setShowManualModal(false); setBusquedaManual(""); }}
                className="p-2 hover:bg-white hover:shadow-sm rounded-xl text-slate-400 hover:text-rose-500 transition-all"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={guardarCargoManual} className="p-6 sm:p-8 space-y-4 sm:space-y-5">

              {/* Buscador residente */}
              <div className="relative group">
                <label className="text-[9px] font-black text-slate-600 uppercase tracking-widest ml-1 mb-1.5 block">Unidad Responsable</label>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[var(--accent)] transition-colors" size={15} />
                  <input
                    className="w-full bg-slate-50 border border-slate-200 p-3.5 pl-11 rounded-xl outline-none font-bold text-sm focus:bg-white focus:border-slate-300 transition-all placeholder:text-slate-400"
                    placeholder="Busca por Nombre o Apto (ej: 5-101)"
                    value={formManual.residente_id
                      ? `${residentes.find(r => r.id === Number(formManual.residente_id))?.nombre} | ${formatearUnidad(`T${residentes.find(r => r.id === Number(formManual.residente_id))?.torre.slice(-1)}`, residentes.find(r => r.id === Number(formManual.residente_id))?.apartamento, config.formatoUnidad)}`
                      : busquedaManual
                    }
                    onChange={(e) => {
                      setBusquedaManual(e.target.value);
                      setFormManual({ ...formManual, residente_id: "" });
                    }}
                  />
                  {formManual.residente_id && (
                    <button type="button" onClick={() => { setFormManual({ ...formManual, residente_id: "" }); setBusquedaManual(""); }} className="absolute right-4 top-1/2 -translate-y-1/2 text-rose-400">
                      <X size={14} />
                    </button>
                  )}
                </div>
                {busquedaManual && !formManual.residente_id && (
                  <div className="absolute top-[105%] left-0 right-0 bg-white border border-slate-200 z-[1000] max-h-48 overflow-y-auto shadow-2xl rounded-xl py-2 animate-in slide-in-from-top-2">
                    {residentes.filter(r => {
                      const term = busquedaManual.toLowerCase().trim();
                      if (term.includes("-")) {
                        const [t, a] = term.split("-");
                        return r.torre.includes(t) && r.apartamento.startsWith(a);
                      }
                      return r.nombre.toLowerCase().includes(term) || r.apartamento.includes(term);
                    }).slice(0, 5).map(r => (
                      <button key={r.id} type="button"
                        onClick={() => { setFormManual({ ...formManual, residente_id: r.id.toString() }); setBusquedaManual(""); }}
                        className="w-full px-5 py-3 text-left hover:bg-slate-50 flex items-center justify-between group transition-colors"
                      >
                        <div className="flex flex-col">
                          <span className="text-xs font-black text-slate-700 uppercase">{r.nombre}</span>
                          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">{r.torre}</span>
                        </div>
                        <span
                          className="px-2 py-1 rounded-xl text-[10px] font-black"
                          style={{ backgroundColor: hexToRgba(acento, 0.1), color: acento }}
                        >
                          Apto {r.apartamento}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Concepto */}
              <div>
                <label className="text-[9px] font-black text-slate-600 uppercase tracking-widest ml-1 mb-1.5 block">Descripción del Cargo</label>
                <input
                  className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-xl outline-none font-bold text-sm uppercase focus:bg-white focus:border-slate-300 transition-all placeholder:text-slate-400"
                  placeholder="EJ: MULTA POR RUIDO"
                  value={formManual.concepto}
                  onChange={(e) => setFormManual({ ...formManual, concepto: e.target.value })}
                  required
                />
              </div>

              {/* Mes + Valor */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-600 uppercase tracking-widest ml-1 block">Periodo</label>
                  <div className="relative">
                    <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
                    <input type="month" className="w-full bg-slate-50 border border-slate-200 p-3.5 pl-9 rounded-xl font-bold text-xs outline-none focus:bg-white focus:border-slate-300 transition-all" value={formManual.mes} onChange={(e) => setFormManual({ ...formManual, mes: e.target.value })} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-rose-500 uppercase tracking-widest ml-1 block">Valor</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3.5 top-1/2 -translate-y-1/2 text-rose-400" size={13} />
                    <input type="number" inputMode="numeric" className="w-full bg-rose-50 border border-rose-100 p-3.5 pl-9 rounded-xl font-black text-sm text-rose-600 outline-none focus:bg-white focus:border-rose-300 transition-all placeholder:text-rose-300" placeholder="0" value={formManual.valor} onChange={(e) => setFormManual({ ...formManual, valor: e.target.value })} required />
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button type="submit" className="w-full bg-[#111114] hover:bg-[var(--accent)] text-white font-black py-4 rounded-xl uppercase text-[10px] tracking-[0.2em] shadow-xl active:scale-[0.98] transition-all flex items-center justify-center gap-3">
                  {loading ? <Loader2 className="animate-spin" size={16} /> : <>Guardar en Cartera <ChevronRight size={14} /></>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}