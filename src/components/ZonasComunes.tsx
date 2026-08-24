"use client";
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { hoyCol, formatearUnidad, hexToRgba } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import {
  CalendarDays, ChevronLeft, ChevronRight,
  X, Loader2, Sun, Moon, Flame, Search,
  Trash2, DollarSign, BarChart3, Building2, UserRound,
  CheckCircle2, SlidersHorizontal, MapPin, ChevronDown,
  FileText, AlertCircle, CalendarClock
} from "lucide-react";
import {
  format, addMonths, subMonths, startOfMonth, endOfMonth,
  startOfWeek, endOfWeek, eachDayOfInterval, isToday,
  isSameMonth, parseISO, addDays, nextSaturday
} from "date-fns";
import { es } from "date-fns/locale";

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
  const [notas, setNotas] = useState("");

  // ── FILTROS DE LA LISTA ────────────────────────────────────────────────
  const [filtroZona, setFiltroZona] = useState<"Todas" | "Salón Comunal" | "BBQ">("Todas");
  const [filtroJornada, setFiltroJornada] = useState<"Todas" | "Día" | "Noche">("Todas");
  const [soloConReservas, setSoloConReservas] = useState(false);
  const [soloDisponibles, setSoloDisponibles] = useState(false);
  const [busquedaLista, setBusquedaLista] = useState("");
  const [diaSeleccionado, setDiaSeleccionado] = useState(() => format(hoyCol(), "yyyy-MM-dd"));
  const [selectorMesAbierto, setSelectorMesAbierto] = useState(false);

  function irMesAnterior() {
    const nuevoMes = subMonths(currentMonth, 1);
    setCurrentMonth(nuevoMes);
    setDiaSeleccionado(format(startOfMonth(nuevoMes), "yyyy-MM-dd"));
  }
  function irMesSiguiente() {
    const nuevoMes = addMonths(currentMonth, 1);
    setCurrentMonth(nuevoMes);
    setDiaSeleccionado(format(startOfMonth(nuevoMes), "yyyy-MM-dd"));
  }
  function irHoy() {
    const hoy = hoyCol();
    setCurrentMonth(hoy);
    setDiaSeleccionado(format(hoy, "yyyy-MM-dd"));
  }
  function irAMes(mes: number, anio: number) {
    const nuevoMes = new Date(anio, mes, 1);
    setCurrentMonth(nuevoMes);
    setDiaSeleccionado(format(startOfMonth(nuevoMes), "yyyy-MM-dd"));
    setSelectorMesAbierto(false);
  }

  const NOMBRES_MES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  const aniosSelector = useMemo(() => {
    const base = hoyCol().getFullYear();
    return [base - 1, base, base + 1, base + 2];
  }, []);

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
    setFecha(""); setCosto(""); setNotas("");
  }

  // Chequeo de disponibilidad en vivo para la zona / jornada / fecha seleccionadas en el formulario
  const jornadaFormActual = zona === "Salón Comunal" ? jornada : "Día Completo";
  const conflictoFormulario = useMemo(() => {
    if (!fecha) return null;
    return reservas.find(r =>
      r.fecha === fecha &&
      r.zona === zona &&
      (r.jornada === jornadaFormActual || r.jornada === "Día Completo" || jornadaFormActual === "Día Completo")
    ) || null;
  }, [reservas, fecha, zona, jornadaFormActual]);

  const atajosFecha = useMemo(() => {
    const hoy = hoyCol();
    return [
      { label: "Hoy", valor: format(hoy, "yyyy-MM-dd") },
      { label: "Mañana", valor: format(addDays(hoy, 1), "yyyy-MM-dd") },
      { label: "Este finde", valor: format(nextSaturday(hoy), "yyyy-MM-dd") },
    ];
  }, []);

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

    let unidadFinal = modoReserva === "residente"
      ? `T${resSeleccionado.torre.slice(-1)}-${resSeleccionado.apartamento}`
      : (externoDetalle.trim() ? `EXTERNO · ${externoDetalle.trim().toUpperCase()}` : "EXTERNO");

    if (notas.trim()) unidadFinal += ` · NOTA: ${notas.trim().toUpperCase()}`;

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

  // ── CUADRÍCULA DE CALENDARIO CLÁSICO (semanas completas, lunes a domingo) ──
  const diasCalendario = useMemo(() => {
    const inicio = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 });
    const fin = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 });
    return eachDayOfInterval({ start: inicio, end: fin }).map(dia => {
      const dFmt = format(dia, "yyyy-MM-dd");
      let listRes = reservas.filter(r => r.fecha === dFmt);
      if (filtroZona !== "Todas") listRes = listRes.filter(r => r.zona === filtroZona);
      if (filtroJornada !== "Todas") listRes = listRes.filter(r => r.jornada === filtroJornada || r.jornada === "Día Completo");
      if (busquedaLista.trim()) {
        const term = busquedaLista.trim().toLowerCase();
        listRes = listRes.filter(r =>
          (r.residente_nombre || "").toLowerCase().includes(term) ||
          (r.residente_unidad || "").toLowerCase().includes(term)
        );
      }
      const orden: Record<string, number> = { "Día": 0, "Noche": 1, "Día Completo": 2 };
      listRes = listRes.slice().sort((a, b) => (orden[a.jornada] ?? 9) - (orden[b.jornada] ?? 9));
      return { dia, dFmt, reservas: listRes, enMes: isSameMonth(dia, currentMonth) };
    });
  }, [currentMonth, reservas, filtroZona, filtroJornada, busquedaLista]);

  const diaSeleccionadoInfo = useMemo(
    () => diasCalendario.find(d => d.dFmt === diaSeleccionado) || null,
    [diasCalendario, diaSeleccionado]
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 px-2 md:px-0 font-sans text-slate-800" style={{ ["--accent" as any]: acento }}>

      {/* ── FORMULARIO DE AGENDAMIENTO ── */}
      <section className="bg-[#111114] rounded-lg border border-slate-800 shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center gap-3 px-4 sm:px-6 pt-5 sm:pt-6 pb-4">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: hexToRgba(acento, 0.15), borderColor: hexToRgba(acento, 0.3) }}>
            <CalendarDays size={17} style={{ color: acento }} />
          </div>
          <div className="min-w-0">
            <h2 className="text-white font-black text-base sm:text-lg tracking-tight uppercase leading-none truncate">Agendar Reserva</h2>
            <p className="text-slate-400 text-[10px] sm:text-[11px] font-semibold mt-1.5">Salón comunal y zona BBQ de la propiedad horizontal</p>
          </div>
        </div>

        <div className="px-4 sm:px-6 pb-5 sm:pb-6 pt-5 space-y-4 bg-white">
          {/* Selector Residente / Externo */}
          <div className="flex items-center gap-2">
            <div className="flex bg-slate-50 p-1 rounded-lg border border-slate-200 w-full sm:w-auto">
              <button type="button" onClick={() => { setModoReserva("residente"); setExternoNombre(""); setExternoDetalle(""); }}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-[11px] font-black uppercase tracking-wide transition-all"
                style={modoReserva === "residente" ? { backgroundColor: hexToRgba(acento, 0.12), color: acento, border: `1px solid ${hexToRgba(acento, 0.3)}` } : { color: '#94a3b8', border: '1px solid transparent' }}>
                <Building2 size={13} /> Residente
              </button>
              <button type="button" onClick={() => { setModoReserva("externo"); setResSeleccionado(null); setSearchRes(""); }}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-[11px] font-black uppercase tracking-wide transition-all"
                style={modoReserva === "externo" ? { backgroundColor: hexToRgba(acento, 0.12), color: acento, border: `1px solid ${hexToRgba(acento, 0.3)}` } : { color: '#94a3b8', border: '1px solid transparent' }}>
                <UserRound size={13} /> Persona externa
              </button>
            </div>
            {modoReserva === "externo" && (
              <span className="hidden sm:inline text-[11px] font-semibold text-slate-400">
                Para invitados, contratistas o eventos de terceros
              </span>
            )}
          </div>

          <form onSubmit={manejarReserva} className="space-y-4">
            <div className="flex flex-col xl:flex-row items-start xl:items-end gap-4">

              {modoReserva === "residente" ? (
                <div className="flex-1 w-full relative">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Responsable de Unidad</label>
                  <div className="relative">
                    <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      placeholder="Buscar por nombre, T5-101 o 5101..."
                      className="w-full bg-slate-50 border border-slate-200 p-3 pl-10 rounded-lg outline-none font-bold text-slate-800 text-sm placeholder:text-slate-400 focus:bg-white focus:border-[var(--accent)] focus:ring-2 transition-all"
                      style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }}
                      value={resSeleccionado ? `${resSeleccionado.nombre} | ${formatearUnidad(`T${resSeleccionado.torre.slice(-1)}`, resSeleccionado.apartamento, config.formatoUnidad)}` : searchRes}
                      onChange={(e) => { setSearchRes(e.target.value); setResSeleccionado(null); }}
                    />
                    {resSeleccionado && <button type="button" onClick={() => { setResSeleccionado(null); setSearchRes(""); }} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500"><X size={16} /></button>}
                  </div>

                  {sugerencias.length > 0 && (
                    <div className="absolute top-[105%] left-0 right-0 bg-white border border-slate-200 rounded-lg shadow-xl z-[150] overflow-hidden">
                      {sugerencias.map(r => (
                        <button key={r.id} type="button" onClick={() => { setResSeleccionado(r); setSearchRes(""); }} className="w-full p-3.5 text-left hover:bg-slate-50 flex items-center justify-between gap-2 border-b border-slate-100 last:border-0 font-bold text-xs">
                          <span className="uppercase truncate text-slate-800">{r.nombre}</span>
                          <span className="shrink-0 px-2 py-0.5 rounded text-[10px] font-black" style={{ backgroundColor: hexToRgba(acento, 0.12), color: acento }}>{formatearUnidad(`T${r.torre.slice(-1)}`, r.apartamento, config.formatoUnidad)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {searchRes.trim().length >= 2 && sugerencias.length === 0 && !resSeleccionado && (
                    <div className="absolute top-[105%] left-0 right-0 bg-white border border-slate-200 rounded-lg shadow-xl z-[150] p-3 flex items-center gap-2 text-[11px] font-semibold text-slate-400">
                      <AlertCircle size={13} /> Sin coincidencias para "{searchRes.trim()}"
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Nombre completo</label>
                    <input
                      placeholder="Nombre del visitante o contratista"
                      className="w-full bg-slate-50 border border-slate-200 p-3 rounded-lg outline-none font-bold text-slate-800 text-sm placeholder:text-slate-400 focus:bg-white focus:border-[var(--accent)] focus:ring-2 transition-all"
                      style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }}
                      value={externoNombre}
                      onChange={(e) => setExternoNombre(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Referencia (opcional)</label>
                    <input
                      placeholder="Ej: Evento familiar, teléfono..."
                      className="w-full bg-slate-50 border border-slate-200 p-3 rounded-lg outline-none font-bold text-slate-800 text-sm placeholder:text-slate-400 focus:bg-white focus:border-[var(--accent)] focus:ring-2 transition-all"
                      style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }}
                      value={externoDetalle}
                      onChange={(e) => setExternoDetalle(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="w-full xl:w-48">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Zona</label>
                <div className="flex bg-slate-50 p-1 rounded-lg border border-slate-200">
                  {['Salón Comunal', 'BBQ'].map(z => (
                    <button key={z} type="button" onClick={() => setZona(z)} className="flex-1 py-2 rounded-lg text-[9px] font-black transition-all uppercase"
                      style={zona === z ? { backgroundColor: hexToRgba(acento, 0.12), color: acento, border: `1px solid ${hexToRgba(acento, 0.3)}` } : { color: '#94a3b8', border: '1px solid transparent' }}>
                      {z === 'Salón Comunal' ? 'SALÓN' : 'BBQ'}
                    </button>
                  ))}
                </div>
              </div>

              {zona === "Salón Comunal" && (
                <div className="w-full xl:w-32">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Horario</label>
                  <div className="flex bg-slate-50 p-1 rounded-lg border border-slate-200">
                    {['Día', 'Noche'].map(j => (
                      <button key={j} type="button" onClick={() => setJornada(j)} className="flex-1 py-2 rounded-lg text-[9px] font-black transition-all uppercase"
                        style={jornada === j ? { backgroundColor: hexToRgba(acento, 0.12), color: acento, border: `1px solid ${hexToRgba(acento, 0.3)}` } : { color: '#94a3b8', border: '1px solid transparent' }}>
                        {j}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="w-full xl:w-44">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Fecha Reserva</label>
                <input type="date" className="w-full bg-slate-50 border border-slate-200 p-3 rounded-lg font-bold text-slate-800 text-sm outline-none focus:bg-white focus:border-[var(--accent)] focus:ring-2 transition-all" style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }} value={fecha} onChange={(e) => setFecha(e.target.value)} required />
                <div className="flex gap-1 mt-1.5">
                  {atajosFecha.map(a => (
                    <button key={a.label} type="button" onClick={() => setFecha(a.valor)}
                      className="flex-1 py-1 rounded text-[8.5px] font-black uppercase tracking-wide border transition-all"
                      style={fecha === a.valor ? { backgroundColor: hexToRgba(acento, 0.12), color: acento, borderColor: hexToRgba(acento, 0.3) } : { color: '#94a3b8', borderColor: '#e2e8f0' }}>
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="w-full xl:w-36 relative">
                <label className="text-[10px] font-black uppercase tracking-widest ml-1 mb-1.5 block" style={{ color: acento }}>Costo de Uso</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold" style={{ color: acento }}>$</span>
                  <input type="number" placeholder="0" className="w-full p-3 pl-7 rounded-lg font-black outline-none" style={{ backgroundColor: hexToRgba(acento, 0.08), border: `1px solid ${hexToRgba(acento, 0.3)}`, color: acento }} value={costo} onChange={(e) => setCosto(e.target.value)} />
                </div>
              </div>

              <button type="submit" disabled={guardando} className="w-full xl:w-auto px-8 py-3.5 text-white rounded-lg font-black text-[10px] tracking-widest uppercase active:scale-95 shadow-lg flex items-center justify-center gap-2 transition-all hover:opacity-90"
                style={{ backgroundColor: acento }}>
                {guardando ? <Loader2 className="animate-spin" size={14} /> : "AGENDAR"}
              </button>
            </div>

            {/* Nota opcional + resumen / disponibilidad en vivo */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 flex items-center gap-1.5">
                  <FileText size={11} /> Notas u observaciones (opcional)
                </label>
                <input
                  placeholder="Ej: Requiere sonido, sillas adicionales..."
                  className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-lg outline-none font-semibold text-slate-800 text-[12.5px] placeholder:text-slate-400 focus:bg-white focus:border-[var(--accent)] focus:ring-2 transition-all"
                  style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }}
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                />
              </div>

              <div className="sm:w-72 shrink-0">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 flex items-center gap-1.5">
                  <CalendarClock size={11} /> Disponibilidad
                </label>
                {!fecha ? (
                  <div className="h-[42px] rounded-lg border border-dashed border-slate-200 bg-slate-50 flex items-center justify-center text-[11px] font-semibold text-slate-400">
                    Selecciona una fecha
                  </div>
                ) : conflictoFormulario ? (
                  <div className="h-[42px] rounded-lg border flex items-center gap-2 px-3 bg-rose-50 border-rose-200 text-rose-600">
                    <AlertCircle size={14} className="shrink-0" />
                    <span className="text-[11px] font-black uppercase tracking-wide truncate">Ocupado · {conflictoFormulario.residente_nombre}</span>
                  </div>
                ) : (
                  <div className="h-[42px] rounded-lg border flex items-center gap-2 px-3" style={{ backgroundColor: hexToRgba(acento, 0.08), borderColor: hexToRgba(acento, 0.25), color: acento }}>
                    <CheckCircle2 size={14} className="shrink-0" />
                    <span className="text-[11px] font-black uppercase tracking-wide">Espacio disponible</span>
                  </div>
                )}
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* ── KPI RESERVAS ── */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Recaudo del mes</p>
            <h3 className="text-2xl sm:text-3xl font-black tabular-nums" style={{ color: acento }}>${totalRecaudado.toLocaleString("es-CO")}</h3>
          </div>
          <DollarSign size={28} className="text-slate-200 shrink-0" />
        </div>

        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Uso del Salón</p>
          <h3 className="text-xl sm:text-2xl font-black" style={{ color: acento }}>{countSalon} <span className="text-xs text-slate-400 font-bold uppercase">Eventos</span></h3>
          <div className="w-full bg-slate-100 h-1 rounded-full mt-3 overflow-hidden">
            <div className="h-full" style={{ backgroundColor: acento, width: `${Math.min(100, countSalon * 10)}%` }}></div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Uso de BBQ</p>
          <h3 className="text-xl sm:text-2xl font-black" style={{ color: acento }}>{countBBQ} <span className="text-xs text-slate-400 font-bold uppercase">Reservas</span></h3>
          <div className="w-full bg-slate-100 h-1 rounded-full mt-3 overflow-hidden">
            <div className="h-full" style={{ backgroundColor: acento, width: `${Math.min(100, countBBQ * 10)}%` }}></div>
          </div>
        </div>
      </section>

      {/* ── CALENDARIO EN LISTA ── */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">

        {/* Cabecera de mes */}
        <div className="p-4 sm:p-6 bg-[#111114] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg border flex items-center justify-center shrink-0"
              style={{ backgroundColor: hexToRgba(acento, 0.15), borderColor: hexToRgba(acento, 0.3), color: acento }}>
              <CalendarDays size={22} />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-2xl font-black text-white uppercase tracking-tighter leading-none truncate">{format(currentMonth, "MMMM yyyy", { locale: es })}</h2>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Disponibilidad de zonas</p>
            </div>
          </div>

          <div className="flex bg-white/5 p-1.5 rounded-lg border border-white/10 flex-shrink-0 relative">
            <button onClick={irMesAnterior} className="p-2 hover:bg-white/10 rounded-lg transition-all text-slate-400 hover:text-white"><ChevronLeft size={20} /></button>
            <button onClick={() => setSelectorMesAbierto(v => !v)}
              className="px-3 py-2 hover:bg-white/10 rounded-lg transition-all text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5"
              style={{ color: acento }}>
              {capitalizar(format(currentMonth, "MMMM yyyy", { locale: es }))}
              <ChevronDown size={13} className={`transition-transform ${selectorMesAbierto ? "rotate-180" : ""}`} />
            </button>
            <button onClick={irMesSiguiente} className="p-2 hover:bg-white/10 rounded-lg transition-all text-slate-400 hover:text-white"><ChevronRight size={20} /></button>

            {selectorMesAbierto && (
              <div className="absolute top-[110%] right-0 z-[160] w-64 bg-white border border-slate-200 rounded-lg shadow-2xl p-3">
                <div className="grid grid-cols-3 gap-1 mb-3">
                  {NOMBRES_MES.map((nombre, idx) => (
                    <button key={nombre} type="button" onClick={() => irAMes(idx, currentMonth.getFullYear())}
                      className="py-1.5 rounded-md text-[10px] font-black uppercase tracking-wide transition-all"
                      style={idx === currentMonth.getMonth() ? { backgroundColor: acento, color: '#fff' } : { color: '#64748b', backgroundColor: '#f8fafc' }}>
                      {nombre.slice(0, 3)}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1 mb-3">
                  {aniosSelector.map(a => (
                    <button key={a} type="button" onClick={() => irAMes(currentMonth.getMonth(), a)}
                      className="flex-1 py-1.5 rounded-md text-[10.5px] font-black tabular-nums transition-all"
                      style={a === currentMonth.getFullYear() ? { backgroundColor: hexToRgba(acento, 0.12), color: acento, border: `1px solid ${hexToRgba(acento, 0.3)}` } : { color: '#64748b', border: '1px solid #e2e8f0' }}>
                      {a}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={irHoy}
                  className="w-full py-2 rounded-md text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 transition-all"
                  style={{ backgroundColor: hexToRgba(acento, 0.1), color: acento }}>
                  <CalendarClock size={12} /> Ir al mes actual
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Filtros — tema claro, color de acento */}
        <div className="px-4 sm:px-6 py-4 bg-white border-t border-slate-100 space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5 mr-0.5 shrink-0">
              <SlidersHorizontal size={12} style={{ color: acento }} /> Filtros
            </span>

            <div className="flex gap-1 bg-slate-50 border border-slate-200 rounded-lg p-1">
              {(["Todas", "Salón Comunal", "BBQ"] as const).map(z => (
                <button key={z} onClick={() => setFiltroZona(z)}
                  className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wide transition-all"
                  style={filtroZona === z ? { backgroundColor: acento, color: '#fff' } : { color: '#64748b' }}>
                  {z === "Todas" ? "Todas" : z === "Salón Comunal" ? "Salón" : "BBQ"}
                </button>
              ))}
            </div>

            <div className="flex gap-1 bg-slate-50 border border-slate-200 rounded-lg p-1">
              {(["Todas", "Día", "Noche"] as const).map(j => (
                <button key={j} onClick={() => setFiltroJornada(j)}
                  className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wide transition-all flex items-center gap-1"
                  style={filtroJornada === j ? { backgroundColor: acento, color: '#fff' } : { color: '#64748b' }}>
                  {j === "Día" && <Sun size={11} />}{j === "Noche" && <Moon size={11} />}
                  {j}
                </button>
              ))}
            </div>

            <div className="relative flex-1 min-w-[160px]">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={busquedaLista}
                onChange={(e) => setBusquedaLista(e.target.value)}
                placeholder="Buscar residente o unidad en el mes..."
                className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-2.5 py-1.5 text-[11px] font-semibold text-slate-700 placeholder:text-slate-400 outline-none focus:bg-white focus:border-[var(--accent)] focus:ring-2 transition-all"
                style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={() => { setSoloConReservas(v => !v); if (!soloConReservas) setSoloDisponibles(false); }}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-wide transition-all border active:scale-95"
              style={soloConReservas ? { backgroundColor: hexToRgba(acento, 0.1), color: acento, borderColor: hexToRgba(acento, 0.35) } : { backgroundColor: '#f8fafc', color: '#64748b', borderColor: '#e2e8f0' }}>
              <CheckCircle2 size={12} /> Solo días con reservas
            </button>
            <button onClick={() => { setSoloDisponibles(v => !v); if (!soloDisponibles) setSoloConReservas(false); }}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-wide transition-all border active:scale-95"
              style={soloDisponibles ? { backgroundColor: hexToRgba(acento, 0.1), color: acento, borderColor: hexToRgba(acento, 0.35) } : { backgroundColor: '#f8fafc', color: '#64748b', borderColor: '#e2e8f0' }}>
              <CalendarDays size={12} /> Solo días disponibles
            </button>
            {(filtroZona !== "Todas" || filtroJornada !== "Todas" || soloConReservas || soloDisponibles || busquedaLista.trim()) && (
              <button onClick={() => { setFiltroZona("Todas"); setFiltroJornada("Todas"); setSoloConReservas(false); setSoloDisponibles(false); setBusquedaLista(""); }}
                className="ml-auto flex items-center gap-1 px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-wide text-slate-400 hover:text-rose-500 transition-all">
                <X size={12} /> Limpiar filtros
              </button>
            )}
          </div>
        </div>

        {/* Calendario clásico en cuadrícula */}
        {loading ? (
          <div className="py-24 flex items-center justify-center"><Loader2 className="animate-spin text-slate-300" size={30} /></div>
        ) : (
          <>
            {/* Encabezado días de la semana */}
            <div className="grid grid-cols-7 px-3 sm:px-6 pt-5 pb-2 gap-1.5 sm:gap-2.5 bg-white">
              {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
                <div key={d} className="text-center text-[9px] sm:text-[10.5px] font-black text-slate-400 uppercase tracking-widest">
                  {d}
                </div>
              ))}
            </div>

            {/* Celdas de los días */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5 px-3 sm:px-6 pb-6 bg-white">
              {diasCalendario.map(({ dia, dFmt, reservas: reservasDia, enMes }) => {
                const hoy = isToday(dia);
                const seleccionado = diaSeleccionado === dFmt;
                const tieneReservas = reservasDia.length > 0;
                const atenuado = (soloConReservas && !tieneReservas) || (soloDisponibles && tieneReservas);
                return (
                  <button
                    key={dFmt}
                    type="button"
                    onClick={() => setDiaSeleccionado(dFmt)}
                    className={`flex flex-col items-center justify-start gap-1 rounded-lg border p-1.5 sm:p-2.5 min-h-[58px] sm:min-h-[96px] transition-all ${atenuado ? "opacity-30" : ""}`}
                    style={
                      seleccionado
                        ? { backgroundColor: hexToRgba(acento, 0.08), borderColor: acento, boxShadow: `0 0 0 1px ${acento}` }
                        : hoy
                          ? { borderColor: hexToRgba(acento, 0.4), backgroundColor: hexToRgba(acento, 0.04) }
                          : { borderColor: '#e2e8f0', backgroundColor: enMes ? '#fff' : '#f8fafc' }
                    }
                  >
                    <span
                      className="w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[11px] sm:text-[13px] font-black shrink-0"
                      style={
                        tieneReservas
                          ? { backgroundColor: acento, color: '#fff' }
                          : hoy
                            ? { color: acento }
                            : { color: enMes ? '#334155' : '#cbd5e1' }
                      }
                    >
                      {format(dia, "d")}
                    </span>
                    {tieneReservas && (
                      <>
                        <span className="hidden sm:flex flex-wrap justify-center gap-0.5">
                          {reservasDia.slice(0, 4).map(r => (
                            <span key={r.id} className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: r.zona === "BBQ" ? "#f59e0b" : "#3b82f6" }} />
                          ))}
                        </span>
                        <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-wide text-center leading-none" style={{ color: acento }}>
                          {reservasDia.length} {reservasDia.length === 1 ? "reserva" : "reservas"}
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Panel de detalle del día seleccionado */}
            <div className="border-t border-slate-100 bg-slate-50/60 px-4 sm:px-6 py-5 sm:py-6">
              {diaSeleccionadoInfo ? (
                <>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-11 h-11 rounded-lg flex flex-col items-center justify-center shrink-0 font-black leading-none" style={{ backgroundColor: acento, color: '#fff' }}>
                      <span className="text-base">{format(diaSeleccionadoInfo.dia, "d")}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-black text-slate-800 leading-tight">
                        {capitalizar(format(diaSeleccionadoInfo.dia, "EEEE d 'de' MMMM", { locale: es }))}
                      </p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mt-0.5">
                        {diaSeleccionadoInfo.reservas.length === 0 ? "Día disponible" : `${diaSeleccionadoInfo.reservas.length} reserva${diaSeleccionadoInfo.reservas.length !== 1 ? "s" : ""} registrada${diaSeleccionadoInfo.reservas.length !== 1 ? "s" : ""}`}
                      </p>
                    </div>
                  </div>

                  {diaSeleccionadoInfo.reservas.length === 0 ? (
                    <div className="py-8 text-center">
                      <CalendarDays className="mx-auto text-slate-200 mb-2" size={30} />
                      <p className="text-[12px] font-semibold text-slate-400">No hay reservas para este día.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                      {diaSeleccionadoInfo.reservas.map(r => {
                        const esExterno = (r.residente_unidad || "").toUpperCase().startsWith("EXTERNO");
                        const JornadaIcon = r.jornada === "Día" ? Sun : r.jornada === "Noche" ? Moon : Flame;
                        const esBBQ = r.zona === "BBQ";
                        return (
                          <div key={r.id} className="group flex items-center gap-3 px-3.5 py-3 bg-white rounded-lg border border-slate-100 hover:shadow-sm transition-all">
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border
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
                                className="p-1.5 rounded-lg text-slate-300 hover:bg-rose-500 hover:text-white transition-colors">
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <div className="py-8 text-center">
                  <CalendarDays className="mx-auto text-slate-200 mb-2" size={30} />
                  <p className="text-[12px] font-semibold text-slate-400">Selecciona un día del calendario para ver el detalle.</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>

    </div>
  );
}