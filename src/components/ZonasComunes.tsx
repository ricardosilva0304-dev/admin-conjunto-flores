"use client";
import { useState, useEffect, useMemo, type ReactNode, type ComponentType } from "react";
import { supabase } from "@/lib/supabase";
import { hoyCol, formatearUnidad, hexToRgba } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import {
  CalendarDays, ChevronLeft, ChevronRight,
  X, Loader2, Sun, Moon, Flame, Search,
  Trash2, DollarSign, Building2, UserRound,
  CheckCircle2, SlidersHorizontal, MapPin, ChevronDown,
  FileText, AlertCircle, CalendarClock, Home, Clock, RotateCcw
} from "lucide-react";
import { HeaderLeaves } from "./ui/BrandDecor";
import {
  format, addMonths, subMonths, startOfMonth, endOfMonth,
  startOfWeek, endOfWeek, eachDayOfInterval, isToday,
  isSameMonth, parseISO
} from "date-fns";
import { es } from "date-fns/locale";
import { CargandoInline } from "@/components/ui/PantallaCarga";
import ReglasReservas from "./ReglasReservas";

type ModoReserva = "residente" | "externo";

function soloDigitos(s: string) {
  return (s || "").replace(/\D/g, "");
}

function capitalizar(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Negro puro, igual que Recaudo.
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

// Tarjeta KPI del panel oscuro (icono circular · divisor · etiqueta/valor)
function KpiOscuro({ icono: Icono, color, label, valor, sub }: {
  icono: ComponentType<{ size?: number }>; color: string; label: string; valor: ReactNode; sub?: string;
}) {
  return (
    <div className="rounded-xl bg-white/[0.05] border border-white/[0.08] p-2.5 sm:p-3 min-w-0 flex items-center gap-2.5 sm:gap-3">
      <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 ring-1"
        style={{ backgroundColor: hexToRgba(color, 0.18), color, ["--tw-ring-color" as any]: hexToRgba(color, 0.35) }}>
        <Icono size={16} />
      </span>
      <span className="hidden lg:block w-px h-8 bg-white/10 shrink-0" />
      <div className="min-w-0">
        <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight truncate">{label}</p>
        <p className="text-white font-extrabold text-lg sm:text-xl tabular-nums leading-tight truncate">{valor}</p>
        {sub && <p className="text-[9.5px] sm:text-[10.5px] text-slate-500 font-semibold truncate">{sub}</p>}
      </div>
    </div>
  );
}

// Etiqueta de campo con icono
function Etiqueta({ icon: Icon, children }: { icon: ComponentType<{ size?: number; className?: string }>; children: ReactNode }) {
  return (
    <label className="flex items-center gap-1.5 text-[10px] font-black text-slate-500 uppercase tracking-widest">
      <Icon size={11} className="text-slate-400 shrink-0" /> {children}
    </label>
  );
}

// Control segmentado (2 a 3 opciones)
function Segmentado<T extends string>({ opciones, valor, onChange, acento, txtAcento }: {
  opciones: { value: T; label: string; icon?: ReactNode }[];
  valor: T; onChange: (v: T) => void; acento: string; txtAcento: string;
}) {
  return (
    <div className="grid gap-1 bg-slate-100 p-1 rounded-lg" style={{ gridTemplateColumns: `repeat(${opciones.length}, minmax(0, 1fr))` }}>
      {opciones.map(o => {
        const activo = o.value === valor;
        return (
          <button key={o.value} type="button" onClick={() => onChange(o.value)}
            className="h-8 flex items-center justify-center gap-1.5 px-2 rounded-md text-[10px] sm:text-xs font-black uppercase tracking-wide transition-all active:scale-[0.97]"
            style={activo ? { backgroundColor: acento, color: txtAcento } : { color: "#64748b" }}>
            {o.icon}<span className="truncate">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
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

  const txtAcento = textoSobre(acento);
  const mesLabel = capitalizar(format(currentMonth, "MMMM yyyy", { locale: es }));
  const hayFiltros = filtroZona !== "Todas" || filtroJornada !== "Todas" || soloConReservas || soloDisponibles || busquedaLista.trim() !== "";
  const limpiarFiltros = () => {
    setFiltroZona("Todas"); setFiltroJornada("Todas");
    setSoloConReservas(false); setSoloDisponibles(false); setBusquedaLista("");
  };
  const campo = "w-full h-10 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-800 outline-none focus:bg-white focus:border-[var(--accent)] focus:ring-4 transition-all placeholder:text-slate-400 placeholder:font-normal";
  const ringStyle = { ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) };
  // Separa "T5-101 · NOTA: texto" en unidad y nota (se guardan juntas en residente_unidad)
  const partirUnidad = (txt: string) => {
    const i = (txt || "").indexOf(" · NOTA: ");
    return i === -1 ? { unidad: txt || "", nota: "" } : { unidad: txt.slice(0, i), nota: txt.slice(i + 9) };
  };

  return (
    <div className="w-full max-w-none space-y-4 sm:space-y-6 pb-24 font-sans text-slate-800" style={{ ["--accent" as any]: acento }}>

      {/* ══════════════════════════════════════════════════════════════
          CENTRO DE RESERVAS — panel oscuro con KPIs del mes
      ══════════════════════════════════════════════════════════════ */}
      <section className={`relative rounded-2xl ${SOMBRA_OSCURA}`} style={{ background: FONDO_PANEL }}>
        <div className="relative overflow-hidden rounded-t-2xl flex items-center gap-3 sm:gap-3.5 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.08]">
          <HojasMarca color={acento} className="bottom-0 right-0 h-[80%] sm:h-full opacity-60" />
          <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
            <CalendarDays size={19} style={{ color: txtAcento }} />
          </div>
          <span className="relative w-px h-8 bg-white/10 shrink-0 hidden sm:block" />
          <div className="relative min-w-0 flex-1">
            <h2 className="text-white font-bold text-[15px] sm:text-lg tracking-normal leading-tight">Centro de Reservas</h2>
            <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-1 truncate">Salón comunal y zona BBQ de la propiedad horizontal</p>
          </div>
          <div className="relative hidden sm:flex items-center gap-2 border px-3 py-1.5 rounded-full shrink-0"
            style={{ borderColor: hexToRgba(acento, 0.4), backgroundColor: hexToRgba(acento, 0.1) }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: acento }} />
            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: acento }}>{mesLabel}</span>
          </div>
        </div>

        <div className="relative p-2.5 sm:p-3 grid grid-cols-2 lg:grid-cols-4 gap-2">
          <KpiOscuro icono={DollarSign} color={acento} label="Recaudo del mes"
            valor={`$${totalRecaudado.toLocaleString("es-CO")}`} sub="Costo de uso de las reservas" />
          <KpiOscuro icono={CalendarDays} color="#a78bfa" label="Reservas del mes"
            valor={reservasDelMesTodas.length} sub={mesLabel} />
          <KpiOscuro icono={Building2} color="#38bdf8" label="Uso del salón"
            valor={<>{countSalon}<span className="text-xs font-bold text-slate-400"> {countSalon === 1 ? "evento" : "eventos"}</span></>} sub="Salón comunal" />
          <KpiOscuro icono={Flame} color="#fbbf24" label="Uso de BBQ"
            valor={<>{countBBQ}<span className="text-xs font-bold text-slate-400"> {countBBQ === 1 ? "reserva" : "reservas"}</span></>} sub="Zona BBQ" />
        </div>
      </section>

      {/* Reglas por espacio y solicitudes de los residentes */}
      <ReglasReservas acento={acento} />

      {/* ══════════════════════════════════════════════════════════════
          FORMULARIO — cabecera y pie oscuros, cuerpo claro
      ══════════════════════════════════════════════════════════════ */}
      <form onSubmit={manejarReserva} className={`relative z-[40] rounded-2xl bg-white border border-slate-200 ${SOMBRA_OSCURA}`}>

        <div className="relative overflow-hidden rounded-t-2xl flex items-center gap-3 sm:gap-3.5 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.08]" style={{ background: FONDO_PANEL }}>
          <HojasMarca color={acento} className="bottom-0 right-0 h-[80%] sm:h-full opacity-60" />
          <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
            <CalendarClock size={19} style={{ color: txtAcento }} />
          </div>
          <span className="relative w-px h-8 bg-white/10 shrink-0 hidden sm:block" />
          <div className="relative min-w-0">
            <h3 className="text-white font-bold text-[15px] sm:text-lg leading-tight">Agendar reserva</h3>
            <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-1 truncate">Elige quién reserva, el espacio y la fecha</p>
          </div>
        </div>

        <div className="p-3 sm:p-4 space-y-3">

          {/* Quién reserva + responsable / datos del externo (una fila en pantallas grandes) */}
          <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-2.5 items-start">
            <div className="space-y-1">
              <Etiqueta icon={UserRound}>Quién reserva</Etiqueta>
              <Segmentado
                valor={modoReserva} acento={acento} txtAcento={txtAcento}
                onChange={(m) => {
                  setModoReserva(m);
                  if (m === "residente") { setExternoNombre(""); setExternoDetalle(""); }
                  else { setResSeleccionado(null); setSearchRes(""); }
                }}
                opciones={[
                  { value: "residente", label: "Residente", icon: <Home size={14} /> },
                  { value: "externo", label: "Persona externa", icon: <UserRound size={14} /> },
                ]}
              />
              {modoReserva === "externo" && (
                <p className="text-[10.5px] font-medium text-slate-400 ml-0.5 hidden lg:block">Para invitados, contratistas o eventos de terceros</p>
              )}
            </div>

            {modoReserva === "residente" ? (
              <div className="space-y-1">
                <Etiqueta icon={Search}>Responsable de la unidad</Etiqueta>
                <div className="relative">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    placeholder="Buscar por nombre, T5-101 o 5101…"
                    className={`${campo} pl-10 pr-11`}
                    style={ringStyle}
                    value={resSeleccionado ? `${resSeleccionado.nombre} | ${formatearUnidad(`T${resSeleccionado.torre.slice(-1)}`, resSeleccionado.apartamento, config.formatoUnidad)}` : searchRes}
                    onChange={(e) => { setSearchRes(e.target.value); setResSeleccionado(null); }}
                  />
                  {resSeleccionado && (
                    <button type="button" aria-label="Quitar residente" onClick={() => { setResSeleccionado(null); setSearchRes(""); }}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-colors">
                      <X size={15} />
                    </button>
                  )}

                  {sugerencias.length > 0 && (
                    <div className="absolute top-full mt-2 left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-2xl z-[150] overflow-hidden py-1.5 animate-in fade-in slide-in-from-top-1 duration-150">
                      {sugerencias.map(r => (
                        <button key={r.id} type="button" onClick={() => { setResSeleccionado(r); setSearchRes(""); }}
                          className="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-center justify-between gap-3 transition-colors">
                          <span className="uppercase truncate text-xs font-black text-slate-800">{r.nombre}</span>
                          <span className="shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-black text-white bg-[#151c27]">
                            {formatearUnidad(`T${r.torre.slice(-1)}`, r.apartamento, config.formatoUnidad)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {searchRes.trim().length >= 2 && sugerencias.length === 0 && !resSeleccionado && (
                    <div className="absolute top-full mt-2 left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-2xl z-[150] p-3.5 flex items-center gap-2 text-[11px] font-semibold text-slate-400">
                      <AlertCircle size={14} /> Sin coincidencias para &quot;{searchRes.trim()}&quot;
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Etiqueta icon={UserRound}>Nombre completo</Etiqueta>
                  <input placeholder="Nombre del visitante o contratista" className={`${campo} px-3`} style={ringStyle}
                    value={externoNombre} onChange={(e) => setExternoNombre(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Etiqueta icon={FileText}>Referencia (opcional)</Etiqueta>
                  <input placeholder="Ej: Evento familiar, teléfono…" className={`${campo} px-3`} style={ringStyle}
                    value={externoDetalle} onChange={(e) => setExternoDetalle(e.target.value)} />
                </div>
              </div>
            )}
          </div>

          {/* Espacio, horario, fecha, costo */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="space-y-1">
              <Etiqueta icon={MapPin}>Zona</Etiqueta>
              <Segmentado
                valor={zona as "Salón Comunal" | "BBQ"} acento={acento} txtAcento={txtAcento} onChange={(z) => setZona(z)}
                opciones={[{ value: "Salón Comunal", label: "Salón" }, { value: "BBQ", label: "BBQ" }]}
              />
            </div>

            <div className="space-y-1">
              <Etiqueta icon={Clock}>Horario</Etiqueta>
              {zona === "Salón Comunal" ? (
                <Segmentado
                  valor={jornada as "Día" | "Noche"} acento={acento} txtAcento={txtAcento} onChange={(j) => setJornada(j)}
                  opciones={[
                    { value: "Día", label: "Día", icon: <Sun size={13} /> },
                    { value: "Noche", label: "Noche", icon: <Moon size={13} /> },
                  ]}
                />
              ) : (
                <div className="h-10 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 flex items-center justify-center gap-2 text-[11px] font-bold text-slate-400">
                  <Flame size={13} className="text-amber-500" /> Día completo
                </div>
              )}
            </div>

            <div className="space-y-1">
              <Etiqueta icon={CalendarDays}>Fecha de la reserva</Etiqueta>
              <input type="date" className={`${campo} px-3`} style={ringStyle} value={fecha} onChange={(e) => setFecha(e.target.value)} required />
            </div>

            <div className="space-y-1">
              <Etiqueta icon={DollarSign}>Costo de uso</Etiqueta>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-black text-sm text-slate-400 pointer-events-none">$</span>
                <input type="number" inputMode="numeric" placeholder="0" className={`${campo} pl-8 pr-3 tabular-nums font-black`} style={ringStyle}
                  value={costo} onChange={(e) => setCosto(e.target.value)} />
              </div>
            </div>
          </div>

          {/* Notas */}
          <div className="space-y-1">
            <Etiqueta icon={FileText}>Notas u observaciones <span className="font-semibold normal-case tracking-normal text-slate-400">(opcional)</span></Etiqueta>
            <textarea
              placeholder="Ej: Requiere sonido, sillas adicionales…"
              rows={1}
              className={`${campo} h-auto min-h-10 px-3 py-2 font-semibold text-[13px] resize-y`}
              style={ringStyle}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
            />
          </div>
        </div>

        {/* Pie oscuro: disponibilidad en vivo + acción */}
        <div className="relative overflow-hidden rounded-b-2xl px-3.5 sm:px-5 py-3 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4" style={{ background: FONDO_PANEL }}>
          <HojasMarca color={acento} className="bottom-0 right-0 h-full opacity-40" />
          <div className="relative flex items-center gap-3 min-w-0">
            {!fecha ? (
              <>
                <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 ring-1 bg-white/[0.06] text-slate-400 ring-white/10"><CalendarDays size={16} /></span>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight">Disponibilidad</p>
                  <p className="text-slate-300 text-sm font-bold">Selecciona una fecha</p>
                </div>
              </>
            ) : conflictoFormulario ? (
              <>
                <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 ring-1 text-rose-300"
                  style={{ backgroundColor: "rgba(251,113,133,0.16)", ["--tw-ring-color" as any]: "rgba(251,113,133,0.35)" }}><AlertCircle size={16} /></span>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold text-rose-300 uppercase tracking-wide leading-tight">Espacio ocupado</p>
                  <p className="text-white text-sm font-bold mt-0.5 truncate uppercase">{conflictoFormulario.residente_nombre}</p>
                </div>
              </>
            ) : (
              <>
                <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 ring-1 text-emerald-300"
                  style={{ backgroundColor: "rgba(52,211,153,0.16)", ["--tw-ring-color" as any]: "rgba(52,211,153,0.35)" }}><CheckCircle2 size={16} /></span>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold text-emerald-300 uppercase tracking-wide leading-tight">Disponibilidad</p>
                  <p className="text-white text-sm font-bold mt-0.5">Espacio disponible</p>
                </div>
              </>
            )}
          </div>

          <button type="submit" disabled={guardando}
            className="relative h-10 w-full sm:w-auto px-7 rounded-lg font-black text-[11px] uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 hover:opacity-90 shrink-0"
            style={{ backgroundColor: acento, color: txtAcento, boxShadow: `0 12px 24px -10px ${hexToRgba(acento, 0.55)}` }}>
            {guardando ? <Loader2 className="animate-spin" size={16} /> : <><CalendarDays size={15} /> Agendar</>}
          </button>
        </div>
      </form>

      {/* ══════════════════════════════════════════════════════════════
          CALENDARIO
      ══════════════════════════════════════════════════════════════ */}
      <section className="relative z-[30] rounded-2xl bg-white border border-slate-200 shadow-sm">

        {/* Cabecera de mes (las hojas van en su propio contenedor con overflow, así el selector no se recorta) */}
        <div className="relative rounded-t-2xl flex flex-wrap items-center justify-between gap-2.5 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.08]" style={{ background: FONDO_PANEL }}>
          <div className="absolute inset-0 overflow-hidden rounded-t-2xl pointer-events-none">
            <HojasMarca color={acento} className="bottom-0 right-0 h-[72%] sm:h-full opacity-60" />
          </div>

          <div className="relative flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
              <CalendarDays size={19} style={{ color: txtAcento }} />
            </div>
            <span className="w-px h-8 bg-white/10 shrink-0 hidden sm:block" />
            <div className="min-w-0">
              <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-[0.18em] leading-none">Disponibilidad de zonas</p>
              <h2 className="text-white font-bold text-base sm:text-lg leading-tight mt-1 truncate">{mesLabel}</h2>
            </div>
          </div>

          <div className="relative flex items-center justify-between sm:justify-start w-full sm:w-auto bg-white/5 p-1 rounded-full border border-white/10 shrink-0">
            <button onClick={irMesAnterior} aria-label="Mes anterior"
              className="w-9 h-9 flex items-center justify-center hover:bg-white/10 rounded-full transition-all text-slate-300 hover:text-white"><ChevronLeft size={19} /></button>
            <button onClick={() => setSelectorMesAbierto(v => !v)}
              className="h-9 px-3.5 hover:bg-white/10 rounded-full transition-all text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 flex-1 sm:flex-none"
              style={{ color: acento }}>
              {mesLabel}
              <ChevronDown size={13} className={`transition-transform ${selectorMesAbierto ? "rotate-180" : ""}`} />
            </button>
            <button onClick={irMesSiguiente} aria-label="Mes siguiente"
              className="w-9 h-9 flex items-center justify-center hover:bg-white/10 rounded-full transition-all text-slate-300 hover:text-white"><ChevronRight size={19} /></button>

            {selectorMesAbierto && (
              <>
                <div className="fixed inset-0 z-[150]" onClick={() => setSelectorMesAbierto(false)} />
                <div className="absolute top-full mt-2 right-0 left-0 sm:left-auto z-[160] sm:w-72 rounded-2xl border border-white/10 shadow-2xl p-3 animate-in fade-in slide-in-from-top-1 duration-150" style={{ background: "#0d1117" }}>
                  <div className="grid grid-cols-3 gap-1.5 mb-3">
                    {NOMBRES_MES.map((nombre, idx) => {
                      const activo = idx === currentMonth.getMonth();
                      return (
                        <button key={nombre} type="button" onClick={() => irAMes(idx, currentMonth.getFullYear())}
                          className="h-9 rounded-lg text-[10px] font-black uppercase tracking-wide transition-all"
                          style={activo ? { backgroundColor: acento, color: txtAcento } : { color: "#cbd5e1", backgroundColor: "rgba(255,255,255,0.05)" }}>
                          {nombre.slice(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-1.5 mb-3">
                    {aniosSelector.map(a => {
                      const activo = a === currentMonth.getFullYear();
                      return (
                        <button key={a} type="button" onClick={() => irAMes(currentMonth.getMonth(), a)}
                          className="flex-1 h-9 rounded-lg text-[11px] font-black tabular-nums transition-all border"
                          style={activo
                            ? { backgroundColor: hexToRgba(acento, 0.18), color: acento, borderColor: hexToRgba(acento, 0.45) }
                            : { color: "#94a3b8", borderColor: "rgba(255,255,255,0.1)" }}>
                          {a}
                        </button>
                      );
                    })}
                  </div>
                  <button type="button" onClick={() => { irHoy(); setSelectorMesAbierto(false); }}
                    className="w-full h-10 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 transition-all hover:opacity-90"
                    style={{ backgroundColor: hexToRgba(acento, 0.16), color: acento }}>
                    <CalendarClock size={13} /> Ir al mes actual
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Filtros */}
        <div className="relative px-3.5 sm:px-5 py-3 space-y-2.5 border-b border-slate-100">
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <HojasMarca color={acento} className="top-0 right-0 h-[60px] sm:h-[80px] rotate-180 opacity-50" />
          </div>

          <div className="relative flex items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-widest">
              <SlidersHorizontal size={13} style={{ color: acento }} /> Filtros
            </p>
            {hayFiltros && (
              <button onClick={limpiarFiltros}
                className="flex items-center gap-1 text-[9px] sm:text-[10px] font-black uppercase tracking-wide px-2.5 py-1 rounded-lg border transition-all active:scale-95 hover:opacity-80"
                style={{ color: acento, borderColor: hexToRgba(acento, 0.35), backgroundColor: hexToRgba(acento, 0.08) }}>
                <RotateCcw size={11} /> Limpiar
              </button>
            )}
          </div>

          <div className="relative group">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[var(--accent)] transition-colors pointer-events-none" />
            <input
              value={busquedaLista}
              onChange={(e) => setBusquedaLista(e.target.value)}
              placeholder="Buscar residente o unidad en el mes…"
              className="w-full h-10 pl-10 pr-3 font-bold text-slate-900 text-sm outline-none bg-slate-50 border border-slate-200 rounded-xl placeholder:text-slate-400 placeholder:font-normal focus:bg-white focus:border-[var(--accent)] focus:ring-4 transition-all"
              style={ringStyle}
            />
          </div>

          <div className="relative grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-0.5">Zona</p>
              <Segmentado
                valor={filtroZona} acento={acento} txtAcento={txtAcento} onChange={setFiltroZona}
                opciones={[{ value: "Todas", label: "Todas" }, { value: "Salón Comunal", label: "Salón" }, { value: "BBQ", label: "BBQ" }]}
              />
            </div>
            <div className="space-y-1">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-0.5">Jornada</p>
              <Segmentado
                valor={filtroJornada} acento={acento} txtAcento={txtAcento} onChange={setFiltroJornada}
                opciones={[
                  { value: "Todas", label: "Todas" },
                  { value: "Día", label: "Día", icon: <Sun size={12} /> },
                  { value: "Noche", label: "Noche", icon: <Moon size={12} /> },
                ]}
              />
            </div>
          </div>

          <div className="relative flex items-center gap-2 flex-wrap">
            <button onClick={() => { setSoloConReservas(v => !v); if (!soloConReservas) setSoloDisponibles(false); }}
              className="h-9 flex items-center justify-center gap-2 px-3.5 rounded-lg text-[10px] font-black uppercase tracking-wide transition-all border active:scale-95"
              style={soloConReservas ? { backgroundColor: hexToRgba(acento, 0.12), color: acento, borderColor: hexToRgba(acento, 0.4) } : { backgroundColor: "#f8fafc", color: "#64748b", borderColor: "#e2e8f0" }}>
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: acento }} /> Sólo días con reservas
            </button>
            <button onClick={() => { setSoloDisponibles(v => !v); if (!soloDisponibles) setSoloConReservas(false); }}
              className="h-9 flex items-center justify-center gap-2 px-3.5 rounded-lg text-[10px] font-black uppercase tracking-wide transition-all border active:scale-95"
              style={soloDisponibles ? { backgroundColor: "#ecfdf5", color: "#047857", borderColor: "#a7f3d0" } : { backgroundColor: "#f8fafc", color: "#64748b", borderColor: "#e2e8f0" }}>
              <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-emerald-500" /> Sólo días disponibles
            </button>
          </div>
        </div>

        {/* Calendario */}
        {loading ? (
          <div className="py-24 flex items-center justify-center"><CargandoInline acento={acento} mensaje="Cargando reservas" /></div>
        ) : (
          <>
            <div className="grid grid-cols-7 px-3 sm:px-6 pt-5 pb-2 gap-1.5 sm:gap-2.5">
              {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
                <div key={d} className="text-center text-[9px] sm:text-[10.5px] font-black text-slate-400 uppercase tracking-widest">{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5 px-3 sm:px-6 pb-3">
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
                    className={`flex flex-col items-center justify-start gap-1 rounded-xl border p-1.5 sm:p-2.5 min-h-[56px] sm:min-h-[96px] transition-all hover:shadow-sm ${atenuado ? "opacity-30" : ""}`}
                    style={
                      seleccionado
                        ? { backgroundColor: hexToRgba(acento, 0.08), borderColor: acento, boxShadow: `0 0 0 1px ${acento}` }
                        : hoy
                          ? { borderColor: hexToRgba(acento, 0.45), backgroundColor: hexToRgba(acento, 0.04) }
                          : { borderColor: "#e2e8f0", backgroundColor: enMes ? "#fff" : "#f8fafc" }
                    }
                  >
                    <span
                      className="w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[11px] sm:text-[13px] font-black shrink-0"
                      style={
                        tieneReservas
                          ? { backgroundColor: acento, color: txtAcento }
                          : hoy
                            ? { color: acento, backgroundColor: hexToRgba(acento, 0.12) }
                            : { color: enMes ? "#334155" : "#cbd5e1" }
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
                        <span className="sm:hidden text-[9px] font-black tabular-nums leading-none px-1.5 py-0.5 rounded-md" style={{ backgroundColor: hexToRgba(acento, 0.14), color: "#334155" }}>
                          {reservasDia.length}
                        </span>
                        <span className="hidden sm:block text-[9px] font-black uppercase tracking-wide text-center leading-none text-slate-500">
                          {reservasDia.length} {reservasDia.length === 1 ? "reserva" : "reservas"}
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Leyenda */}
            <div className="flex items-center justify-center gap-4 flex-wrap px-4 pb-5 text-[10px] font-bold text-slate-400">
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-blue-500" /> Salón</span>
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-500" /> BBQ</span>
              <span className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded-full border-2" style={{ borderColor: hexToRgba(acento, 0.5) }} /> Hoy</span>
            </div>

            {/* Detalle del día seleccionado */}
            <div className="rounded-b-2xl border-t border-slate-100 bg-slate-50/60 px-4 sm:px-6 py-5 sm:py-6">
              {diaSeleccionadoInfo ? (
                <div className="flex flex-col lg:flex-row lg:items-stretch gap-3 sm:gap-4">
                  <div className="flex items-center gap-3 lg:w-64 shrink-0">
                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 font-black leading-none text-lg" style={{ backgroundColor: acento, color: txtAcento }}>
                      {format(diaSeleccionadoInfo.dia, "d")}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-black text-slate-900 leading-tight">
                        {capitalizar(format(diaSeleccionadoInfo.dia, "EEEE d 'de' MMMM", { locale: es }))}
                      </p>
                      <p className="text-[10px] font-black uppercase tracking-wide mt-1" style={{ color: diaSeleccionadoInfo.reservas.length === 0 ? "#94a3b8" : acento }}>
                        {diaSeleccionadoInfo.reservas.length === 0 ? "Día disponible" : `${diaSeleccionadoInfo.reservas.length} reserva${diaSeleccionadoInfo.reservas.length !== 1 ? "s" : ""} registrada${diaSeleccionadoInfo.reservas.length !== 1 ? "s" : ""}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    {diaSeleccionadoInfo.reservas.length === 0 ? (
                      <div className="h-full flex items-center justify-center py-7 lg:py-0 bg-white rounded-2xl border-2 border-dashed border-slate-200">
                        <p className="text-[11px] font-semibold text-slate-400">No hay reservas para este día.</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {diaSeleccionadoInfo.reservas.map(r => {
                          const { unidad: unidadTxt, nota: notaTxt } = partirUnidad(r.residente_unidad);
                          const esExterno = unidadTxt.toUpperCase().startsWith("EXTERNO");
                          const JornadaIcon = r.jornada === "Día" ? Sun : r.jornada === "Noche" ? Moon : Flame;
                          const esBBQ = r.zona === "BBQ";
                          const colorZona = esBBQ ? "#f59e0b" : "#3b82f6";
                          return (
                            <div key={r.id} className="flex items-start gap-3 px-3.5 py-3 bg-white rounded-2xl border border-slate-200 hover:shadow-md transition-all">
                              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(colorZona, 0.14), color: colorZona }}>
                                <JornadaIcon size={17} />
                              </div>

                              <div className="min-w-0 flex-1">
                                <p className="text-[13px] font-black text-slate-900 leading-tight uppercase break-words">{r.residente_nombre}</p>
                                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                  <span className="inline-flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wide px-2 py-0.5 rounded-md bg-[#151c27] text-white max-w-full">
                                    {esExterno ? <UserRound size={9} className="shrink-0" /> : <Building2 size={9} className="shrink-0" />}
                                    <span className="truncate">{unidadTxt}</span>
                                  </span>
                                  <span className="text-[9.5px] font-black uppercase tracking-wide px-2 py-0.5 rounded-md" style={{ backgroundColor: hexToRgba(colorZona, 0.12), color: esBBQ ? "#b45309" : "#1d4ed8" }}>
                                    {esBBQ ? "BBQ" : "Salón"}: {r.jornada}
                                  </span>
                                  {Number(r.costo) > 0 && (
                                    <span className="text-[11px] font-black tabular-nums whitespace-nowrap text-slate-700">
                                      ${Number(r.costo).toLocaleString("es-CO")}
                                    </span>
                                  )}
                                </div>
                                {notaTxt && <p className="text-[11px] text-slate-400 font-medium mt-1.5 leading-snug break-words">{notaTxt}</p>}
                              </div>

                              <button onClick={() => eliminarReserva(r.id)} title="Eliminar reserva" aria-label="Eliminar reserva"
                                className="w-9 h-9 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-400 hover:bg-rose-500 hover:border-rose-500 hover:text-white transition-all active:scale-95 shrink-0">
                                <Trash2 size={14} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="py-8 text-center">
                  <CalendarDays className="mx-auto text-slate-200 mb-2" size={30} />
                  <p className="text-[12px] font-semibold text-slate-400">Selecciona un día del calendario para ver el detalle.</p>
                </div>
              )}
            </div>
          </>
        )}
      </section>

    </div>
  );
}