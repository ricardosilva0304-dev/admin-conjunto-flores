"use client";
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { hoyCol, formatearUnidad, hexToRgba } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import {
  CalendarDays, ChevronLeft, ChevronRight,
  X, Loader2, Sun, Moon, Flame, Search,
  Trash2, DollarSign, BarChart3, Building2, UserRound,
  CheckCircle2, SlidersHorizontal, MapPin
} from "lucide-react";
import {
  format, addMonths, subMonths, startOfMonth, endOfMonth,
  eachDayOfInterval, isToday, isSameDay, parseISO
} from "date-fns";
import { es } from "date-fns/locale";
import PageHeader from "./ui/PageHeader";
import HeaderStat from "./ui/HeaderStat";

type ModoReserva = "residente" | "externo";

function soloDigitos(s: string) {
  return (s || "").replace(/\D/g, "");
}

function capitalizar(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function ZonasComunes() {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const [currentMonth, setCurrentMonth] = useState(hoyCol());
  const [reservas, setReservas] = useState<any[]>([]);
  const [residentes, setResidentes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);

  // ── FORMULARIO ──────────────────────────────────────────────────────────
  const [modoReserva, setModoReserva] = useState<ModoReserva>("residente");
  const [searchRes, setSearchRes] = useState("");
  const [resSeleccionado, setResSeleccionado] = useState<any>(null);
  const [externoNombre, setExternoNombre] = useState("");
  const [externoDetalle, setExternoDetalle] = useState("");
  const [zona, setZona] = useState("Salón Comunal");
  const [jornada, setJornada] = useState("Día");
  const [fecha, setFecha] = useState("");
  const [costo, setCosto] = useState("");

  // ── FILTROS DE LA LISTA ────────────────────────────────────────────────
  const [filtroZona, setFiltroZona] = useState<"Todas" | "Salón Comunal" | "BBQ">("Todas");
  const [soloConReservas, setSoloConReservas] = useState(false);

  useEffect(() => {
    cargarDatos();
    const canal = supabase.channel("zonas-rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "reservas" }, cargarDatos)
      .subscribe();
    return () => { supabase.removeChannel(canal); };
  }, []);

  async function cargarDatos() {
    setLoading(true);
    try {
      const [resRes, resSrv] = await Promise.all([
        supabase.from("residentes").select("*"),
        supabase.from("reservas").select("*")
      ]);
      if (resRes.data) setResidentes(resRes.data);
      if (resSrv.data) setReservas(resSrv.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }

  // Búsqueda de residentes: por nombre, por "T5-101" o directamente por dígitos "5101"
  const sugerencias = useMemo(() => {
    const term = searchRes.trim().toLowerCase();
    if (term.length < 2) return [];
    const termDigits = soloDigitos(term);
    return residentes.filter(r => {
      const unidad = `T${r.torre.slice(-1)}-${r.apartamento}`;
      const unidadDigits = soloDigitos(unidad);
      const nombreMatch = r.nombre.toLowerCase().includes(term);
      const unidadMatch = unidad.toLowerCase().includes(term);
      const digitsMatch = termDigits.length >= 2 && unidadDigits.includes(termDigits);
      return nombreMatch || unidadMatch || digitsMatch;
    }).slice(0, 5);
  }, [searchRes, residentes]);

  function resetFormulario() {
    setResSeleccionado(null); setSearchRes("");
    setExternoNombre(""); setExternoDetalle("");
    setFecha(""); setCosto("");
  }

  async function manejarReserva(e: React.FormEvent) {
    e.preventDefault();

    if (modoReserva === "residente" && !resSeleccionado) return alert("Selecciona el residente responsable de la unidad.");
    if (modoReserva === "externo" && !externoNombre.trim()) return alert("Escribe el nombre de la persona externa.");
    if (!fecha) return alert("Selecciona la fecha de la reserva.");

    const jornadaFinal = zona === "Salón Comunal" ? jornada : "Día Completo";

    // Validar conflicto de horario
    const conflicto = reservas.find(r =>
      r.fecha === fecha &&
      r.zona === zona &&
      (r.jornada === jornadaFinal || r.jornada === "Día Completo" || jornadaFinal === "Día Completo")
    );
    if (conflicto) return alert("⚠️ Ya existe una reserva para este espacio y jornada en esa fecha.");

    const nombreFinal = modoReserva === "residente"
      ? resSeleccionado.nombre.toUpperCase()
      : externoNombre.trim().toUpperCase();

    const unidadFinal = modoReserva === "residente"
      ? `T${resSeleccionado.torre.slice(-1)}-${resSeleccionado.apartamento}`
      : (externoDetalle.trim() ? `EXTERNO · ${externoDetalle.trim().toUpperCase()}` : "EXTERNO");

    setGuardando(true);
    const { error } = await supabase.from("reservas").insert([{
      residente_nombre: nombreFinal,
      residente_unidad: unidadFinal,
      zona,
      fecha,
      jornada: jornadaFinal,
      costo: parseFloat(costo) || 0
    }]);

    if (!error) {
      resetFormulario();
      cargarDatos();
    } else {
      alert("Error al guardar la reserva.");
    }
    setGuardando(false);
  }

  async function eliminarReserva(id: number) {
    if (!confirm("¿Eliminar esta reserva?")) return;
    await supabase.from("reservas").delete().eq("id", id);
    cargarDatos();
  }

  const reservasDelMesTodas = useMemo(
    () => reservas.filter(r => {
      const d = parseISO(r.fecha);
      return d.getFullYear() === currentMonth.getFullYear() && d.getMonth() === currentMonth.getMonth();
    }),
    [reservas, currentMonth]
  );

  const totalRecaudado = reservasDelMesTodas.reduce((acc, r) => acc + (Number(r.costo) || 0), 0);
  const countSalon = reservasDelMesTodas.filter(r => r.zona === "Salón Comunal").length;
  const countBBQ = reservasDelMesTodas.filter(r => r.zona === "BBQ").length;

  // ── LISTA DE DÍAS DEL MES ─────────────────────────────────────────────
  const diasDelMes = useMemo(() => {
    const inicio = startOfMonth(currentMonth);
    const fin = endOfMonth(currentMonth);
    return eachDayOfInterval({ start: inicio, end: fin }).map(dia => {
      const dFmt = format(dia, "yyyy-MM-dd");
      let listRes = reservas.filter(r => r.fecha === dFmt);
      if (filtroZona !== "Todas") listRes = listRes.filter(r => r.zona === filtroZona);
      const orden: Record<string, number> = { "Día": 0, "Noche": 1, "Día Completo": 2 };
      listRes = listRes.slice().sort((a, b) => (orden[a.jornada] ?? 9) - (orden[b.jornada] ?? 9));
      return { dia, dFmt, reservas: listRes };
    });
  }, [currentMonth, reservas, filtroZona]);

  const diasVisibles = soloConReservas ? diasDelMes.filter(d => d.reservas.length > 0) : diasDelMes;

  // NUEVO: totales rápidos del mes visible, para el encabezado.
  const totalReservasMes = diasDelMes.reduce((acc, d) => acc + d.reservas.length, 0);
  const totalReservasHoy = diasDelMes.find(d => isToday(d.dia))?.reservas.length || 0;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 px-2 md:px-0 font-sans text-slate-800" style={{ ["--accent" as any]: acento }}>

      <PageHeader
        icon={<MapPin size={20} strokeWidth={2.5} />}
        title="Reservas de Áreas"
        subtitle="Salón comunal y zona BBQ de la propiedad horizontal"
        colorAcento={acento}
      >
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <HeaderStat label="Reservas del mes" colorAcento={acento} tone="accent" icon={<CalendarDays size={14} />} value={totalReservasMes} />
          <HeaderStat label="Reservas hoy" colorAcento={acento} tone="neutral" icon={<Sun size={14} />} value={totalReservasHoy} />
          <HeaderStat label="Zona activa" colorAcento={acento} tone="neutral" icon={<MapPin size={14} />} value={filtroZona} />
        </div>
      </PageHeader>

      {/* ── FORMULARIO DE AGENDAMIENTO ── */}
      <section className="bg-[#111114] rounded-xl border border-slate-800 shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center gap-3 px-4 sm:px-6 pt-5 sm:pt-6 pb-4">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: hexToRgba(acento, 0.15), borderColor: hexToRgba(acento, 0.3) }}>
            <CalendarDays size={17} style={{ color: acento }} />
          </div>
          <div className="min-w-0">
            <h2 className="text-white font-black text-base sm:text-lg tracking-tight uppercase leading-none truncate">Agendar Reserva</h2>
            <p className="text-slate-400 text-[10px] sm:text-[11px] font-semibold mt-1.5">Salón comunal y zona BBQ de la propiedad horizontal</p>
          </div>
        </div>

        <div className="px-4 sm:px-6 pb-5 sm:pb-6 space-y-4">
          {/* Selector Residente / Externo */}
          <div className="flex items-center gap-2">
            <div className="flex bg-white/5 p-1 rounded-xl border border-white/10 w-full sm:w-auto">
              <button type="button" onClick={() => { setModoReserva("residente"); setExternoNombre(""); setExternoDetalle(""); }}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-wide transition-all"
                style={modoReserva === "residente" ? { backgroundColor: hexToRgba(acento, 0.15), color: acento, border: `1px solid ${hexToRgba(acento, 0.3)}` } : { color: '#94a3b8', border: '1px solid transparent' }}>
                <Building2 size={13} /> Residente
              </button>
              <button type="button" onClick={() => { setModoReserva("externo"); setResSeleccionado(null); setSearchRes(""); }}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-wide transition-all"
                style={modoReserva === "externo" ? { backgroundColor: hexToRgba(acento, 0.15), color: acento, border: `1px solid ${hexToRgba(acento, 0.3)}` } : { color: '#94a3b8', border: '1px solid transparent' }}>
                <UserRound size={13} /> Persona externa
              </button>
            </div>
            {modoReserva === "externo" && (
              <span className="hidden sm:inline text-[11px] font-semibold text-slate-400">
                Para invitados, contratistas o eventos de terceros
              </span>
            )}
          </div>

          <form onSubmit={manejarReserva} className="flex flex-col xl:flex-row items-start xl:items-end gap-4">

            {modoReserva === "residente" ? (
              <div className="flex-1 w-full relative">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Responsable de Unidad</label>
                <div className="relative">
                  <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    placeholder="Buscar por nombre, T5-101 o 5101..."
                    className="w-full bg-white/5 border border-white/10 p-3 pl-10 rounded-xl outline-none font-bold text-white text-sm placeholder:text-slate-500 focus:bg-white/10 focus:border-[var(--accent)] focus:ring-2 transition-all"
                    style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }}
                    value={resSeleccionado ? `${resSeleccionado.nombre} | ${formatearUnidad(`T${resSeleccionado.torre.slice(-1)}`, resSeleccionado.apartamento, config.formatoUnidad)}` : searchRes}
                    onChange={(e) => { setSearchRes(e.target.value); setResSeleccionado(null); }}
                  />
                  {resSeleccionado && <button type="button" onClick={() => { setResSeleccionado(null); setSearchRes(""); }} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-400"><X size={16} /></button>}
                </div>

                {sugerencias.length > 0 && (
                  <div className="absolute top-[105%] left-0 right-0 bg-[#18181c] border border-slate-700 rounded-xl shadow-2xl z-[150] overflow-hidden">
                    {sugerencias.map(r => (
                      <button key={r.id} type="button" onClick={() => { setResSeleccionado(r); setSearchRes(""); }} className="w-full p-3.5 text-left hover:bg-white/5 flex items-center justify-between gap-2 border-b border-white/10 last:border-0 font-bold text-xs">
                        <span className="uppercase truncate text-white">{r.nombre}</span>
                        <span className="shrink-0 px-2 py-0.5 rounded text-[10px] font-black" style={{ backgroundColor: hexToRgba(acento, 0.15), color: acento }}>{formatearUnidad(`T${r.torre.slice(-1)}`, r.apartamento, config.formatoUnidad)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Nombre completo</label>
                  <input
                    placeholder="Nombre del visitante o contratista"
                    className="w-full bg-white/5 border border-white/10 p-3 rounded-xl outline-none font-bold text-white text-sm placeholder:text-slate-500 focus:bg-white/10 focus:border-[var(--accent)] focus:ring-2 transition-all"
                    style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }}
                    value={externoNombre}
                    onChange={(e) => setExternoNombre(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Referencia (opcional)</label>
                  <input
                    placeholder="Ej: Evento familiar, teléfono..."
                    className="w-full bg-white/5 border border-white/10 p-3 rounded-xl outline-none font-bold text-white text-sm placeholder:text-slate-500 focus:bg-white/10 focus:border-[var(--accent)] focus:ring-2 transition-all"
                    style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }}
                    value={externoDetalle}
                    onChange={(e) => setExternoDetalle(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="w-full xl:w-48">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Zona</label>
              <div className="flex bg-white/5 p-1 rounded-xl border border-white/10">
                {['Salón Comunal', 'BBQ'].map(z => (
                  <button key={z} type="button" onClick={() => setZona(z)} className="flex-1 py-2 rounded-xl text-[9px] font-black transition-all uppercase"
                    style={zona === z ? { backgroundColor: hexToRgba(acento, 0.15), color: acento, border: `1px solid ${hexToRgba(acento, 0.3)}` } : { color: '#94a3b8', border: '1px solid transparent' }}>
                    {z === 'Salón Comunal' ? 'SALÓN' : 'BBQ'}
                  </button>
                ))}
              </div>
            </div>

            {zona === "Salón Comunal" && (
              <div className="w-full xl:w-32">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Horario</label>
                <div className="flex bg-white/5 p-1 rounded-xl border border-white/10">
                  {['Día', 'Noche'].map(j => (
                    <button key={j} type="button" onClick={() => setJornada(j)} className="flex-1 py-2 rounded-xl text-[9px] font-black transition-all uppercase"
                      style={jornada === j ? { backgroundColor: hexToRgba(acento, 0.15), color: acento, border: `1px solid ${hexToRgba(acento, 0.3)}` } : { color: '#94a3b8', border: '1px solid transparent' }}>
                      {j}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="w-full xl:w-40">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Fecha Reserva</label>
              <input type="date" className="w-full bg-white/5 border border-white/10 p-3 rounded-xl font-bold text-white text-sm outline-none focus:bg-white/10 focus:border-[var(--accent)] focus:ring-2 transition-all [color-scheme:dark]" style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }} value={fecha} onChange={(e) => setFecha(e.target.value)} required />
            </div>

            <div className="w-full xl:w-36 relative">
              <label className="text-[10px] font-black uppercase tracking-widest ml-1 mb-1.5 block" style={{ color: acento }}>Costo de Uso</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold" style={{ color: acento }}>$</span>
                <input type="number" placeholder="0" className="w-full p-3 pl-7 rounded-xl font-black outline-none" style={{ backgroundColor: hexToRgba(acento, 0.12), border: `1px solid ${hexToRgba(acento, 0.3)}`, color: acento }} value={costo} onChange={(e) => setCosto(e.target.value)} />
              </div>
            </div>

            <button type="submit" disabled={guardando} className="w-full xl:w-auto px-8 py-3.5 text-slate-900 rounded-xl font-black text-[10px] tracking-widest uppercase active:scale-95 shadow-lg flex items-center justify-center gap-2 transition-all hover:opacity-90"
              style={{ backgroundColor: acento }}>
              {guardando ? <Loader2 className="animate-spin" size={14} /> : "AGENDAR"}
            </button>
          </form>
        </div>
      </section>

      {/* ── KPI RESERVAS ── */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Recaudo del mes</p>
            <h3 className="text-2xl sm:text-3xl font-black tabular-nums" style={{ color: acento }}>${totalRecaudado.toLocaleString("es-CO")}</h3>
          </div>
          <DollarSign size={28} className="text-slate-200 shrink-0" />
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Uso del Salón</p>
          <h3 className="text-xl sm:text-2xl font-black" style={{ color: acento }}>{countSalon} <span className="text-xs text-slate-400 font-bold uppercase">Eventos</span></h3>
          <div className="w-full bg-slate-100 h-1 rounded-full mt-3 overflow-hidden">
            <div className="h-full" style={{ backgroundColor: acento, width: `${Math.min(100, countSalon * 10)}%` }}></div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Uso de BBQ</p>
          <h3 className="text-xl sm:text-2xl font-black" style={{ color: acento }}>{countBBQ} <span className="text-xs text-slate-400 font-bold uppercase">Reservas</span></h3>
          <div className="w-full bg-slate-100 h-1 rounded-full mt-3 overflow-hidden">
            <div className="h-full" style={{ backgroundColor: acento, width: `${Math.min(100, countBBQ * 10)}%` }}></div>
          </div>
        </div>
      </section>

      {/* ── CALENDARIO EN LISTA ── */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">

        {/* Cabecera de mes */}
        <div className="p-4 sm:p-6 bg-[#111114] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl border flex items-center justify-center shrink-0"
              style={{ backgroundColor: hexToRgba(acento, 0.15), borderColor: hexToRgba(acento, 0.3), color: acento }}>
              <CalendarDays size={22} />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-2xl font-black text-white uppercase tracking-tighter leading-none truncate">{format(currentMonth, "MMMM yyyy", { locale: es })}</h2>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Disponibilidad de zonas</p>
            </div>
          </div>

          <div className="flex bg-white/5 p-1.5 rounded-xl border border-white/10 flex-shrink-0">
            <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="p-2 hover:bg-white/10 rounded-xl transition-all text-slate-400 hover:text-white"><ChevronLeft size={20} /></button>
            <button onClick={() => setCurrentMonth(hoyCol())} className="px-3 py-2 hover:bg-white/10 rounded-xl transition-all text-[10px] font-black uppercase tracking-widest" style={{ color: acento }}>Hoy</button>
            <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-2 hover:bg-white/10 rounded-xl transition-all text-slate-400 hover:text-white"><ChevronRight size={20} /></button>
          </div>
        </div>

        {/* Filtros de la lista */}
        <div className="px-4 sm:px-6 py-3 bg-[#111114] border-t border-white/10 flex flex-wrap items-center gap-2">
          <SlidersHorizontal size={13} className="text-slate-500 shrink-0" />
          <div className="flex gap-1.5 flex-wrap">
            {(["Todas", "Salón Comunal", "BBQ"] as const).map(z => (
              <button key={z} onClick={() => setFiltroZona(z)}
                className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wide transition-all"
                style={filtroZona === z ? { backgroundColor: acento, color: '#0f172a' } : { backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#94a3b8' }}>
                {z === "Todas" ? "Todas" : z === "Salón Comunal" ? "Salón" : "BBQ"}
              </button>
            ))}
          </div>
          <button onClick={() => setSoloConReservas(v => !v)}
            className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wide transition-all"
            style={soloConReservas ? { backgroundColor: hexToRgba(acento, 0.15), color: acento, border: `1px solid ${hexToRgba(acento, 0.35)}` } : { backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#94a3b8' }}>
            <CheckCircle2 size={12} /> Solo con reservas
          </button>
        </div>

        {/* Lista de días */}
        {loading ? (
          <div className="py-24 flex items-center justify-center"><Loader2 className="animate-spin text-slate-300" size={30} /></div>
        ) : diasVisibles.length === 0 ? (
          <div className="py-20 text-center">
            <CalendarDays className="mx-auto text-slate-200 mb-2" size={36} />
            <p className="text-xs font-black text-slate-300 uppercase tracking-widest">No hay reservas para este filtro</p>
          </div>
        ) : (
          <div className="p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-2 gap-2.5 sm:gap-3">
            {diasVisibles.map(({ dia, dFmt, reservas: reservasDia }) => {
              const hoy = isToday(dia);
              return (
                <div key={dFmt} className="rounded-xl border overflow-hidden transition-all hover:shadow-sm"
                  style={hoy ? { borderColor: hexToRgba(acento, 0.4), boxShadow: `0 0 0 1px ${hexToRgba(acento, 0.15)}` } : { borderColor: '#e2e8f0' }}>

                  {/* Encabezado del día */}
                  <div className="flex items-center gap-3 px-3.5 py-2.5 bg-[#111114] border-b border-white/10">
                    <div className="w-9 h-9 rounded-xl flex flex-col items-center justify-center shrink-0 font-black leading-none"
                      style={hoy ? { backgroundColor: acento, color: '#0f172a' } : { backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }}>
                      <span className="text-sm">{format(dia, "d")}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-black leading-tight" style={{ color: hoy ? acento : '#fff' }}>
                        {capitalizar(format(dia, "EEEE", { locale: es }))}
                        {hoy && <span className="ml-2 text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded" style={{ backgroundColor: acento, color: '#0f172a' }}>Hoy</span>}
                      </p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                        {reservasDia.length === 0 ? "Disponible" : `${reservasDia.length} reserva${reservasDia.length !== 1 ? "s" : ""}`}
                      </p>
                    </div>
                  </div>

                  {/* Reservas del día */}
                  {reservasDia.length === 0 ? (
                    <div className="px-3.5 py-4 text-center">
                      <p className="text-[11px] font-semibold text-slate-300">Sin reservas registradas</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {reservasDia.map(r => {
                        const esExterno = (r.residente_unidad || "").toUpperCase().startsWith("EXTERNO");
                        const JornadaIcon = r.jornada === "Día" ? Sun : r.jornada === "Noche" ? Moon : Flame;
                        const esBBQ = r.zona === "BBQ";
                        return (
                          <div key={r.id} className="group flex items-center gap-3 px-3.5 py-3 hover:bg-slate-50/70 transition-colors">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border
                              ${esBBQ ? "bg-amber-50 border-amber-100 text-amber-600" : "bg-blue-50 border-blue-100 text-blue-600"}`}>
                              <JornadaIcon size={15} />
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="text-[12.5px] font-black text-slate-800 leading-tight truncate">{r.residente_nombre}</p>
                              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                <span className={`inline-flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded
                                  ${esExterno ? "bg-slate-100 text-slate-500" : "bg-slate-50 text-slate-500 border border-slate-100"}`}>
                                  {esExterno ? <UserRound size={9} /> : <Building2 size={9} />}
                                  {r.residente_unidad}
                                </span>
                                <span className={`text-[9.5px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded
                                  ${esBBQ ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700"}`}>
                                  {r.zona === "Salón Comunal" ? "Salón" : "BBQ"} · {r.jornada}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {Number(r.costo) > 0 && (
                                <span className="text-[11px] font-black tabular-nums whitespace-nowrap hidden sm:inline" style={{ color: acento }}>
                                  ${Number(r.costo).toLocaleString("es-CO")}
                                </span>
                              )}
                              <button onClick={() => eliminarReserva(r.id)} title="Eliminar reserva"
                                className="p-1.5 rounded-xl text-slate-300 hover:bg-rose-500 hover:text-white transition-colors opacity-0 group-hover:opacity-100">
                                <Trash2 size={13} />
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
        )}
      </div>

    </div>
  );
}