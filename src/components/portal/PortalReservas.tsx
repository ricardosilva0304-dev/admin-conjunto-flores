"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { Hero, EtiquetaHero, Tarjeta, EncabezadoTarjeta, Contador, Pastilla, Aviso, usePortalUI, tonosDe, estiloBotonPrimario } from "./PortalUI";
import { fechaColStr, hoyCol, hexToRgba } from "@/lib/utils";
import {
  CalendarCheck, ChevronLeft, ChevronRight, Loader2,
  Sun, Moon, X, CheckCircle2, Users, Flame,
} from "lucide-react";
import { format, addMonths, subMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, isSameMonth, addDays } from "date-fns";
import { es } from "date-fns/locale";
import { CargandoInline } from "@/components/ui/PantallaCarga";

// Mismos espacios reservables que en el panel de administración
// (ver src/components/ZonasComunes.tsx): Salón Comunal y BBQ.
const ZONAS: { id: string; label: string }[] = [
  { id: "Salón Comunal", label: "Salón Comunal" },
  { id: "BBQ", label: "Zona BBQ" },
];
const JORNADAS = [
  { id: "Día", label: "Mañana", icon: <Sun size={20} /> },
  { id: "Noche", label: "Tarde/Noche", icon: <Moon size={20} /> },
];

export default function PortalReservas() {
  const { residente, token, colorAcento } = usePortal();
  const acento = colorAcento;
  const { txt, tono } = usePortalUI();
  const [currentMonth, setCurrentMonth] = useState(hoyCol());
  const [reservas, setReservas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [exito, setExito] = useState(false);
  const [zona, setZona] = useState("Salón Comunal");
  const [jornada, setJornada] = useState("Día");
  const [fecha, setFecha] = useState("");

  useEffect(() => { cargarReservas(); }, [currentMonth]);

  async function cargarReservas() {
    setLoading(true);
    const { data } = await supabase.from("reservas").select("*");
    if (data) setReservas(data);
    setLoading(false);
  }

  const diasOcupados = reservas.filter(r => r.zona === zona).map(r => ({ fecha: r.fecha, jornada: r.jornada }));
  function estaOcupado(f: string, j: string) {
    return diasOcupados.some(d => d.fecha === f && (d.jornada === j || d.jornada === "Día Completo" || j === "Día Completo"));
  }

  async function handleReservar(e: React.FormEvent) {
    e.preventDefault();
    if (!fecha || !residente || !token) return;
    const jornadaFinal = zona === "Salón Comunal" ? jornada : "Día Completo";
    if (estaOcupado(fecha, jornadaFinal)) { alert("⚠️ Esa fecha y jornada ya están reservadas. Elige otro día."); return; }
    if (fecha < fechaColStr()) { alert("No puedes reservar en fechas pasadas."); return; }
    setGuardando(true);
    // El nombre y la unidad los toma el servidor de la sesión validada, no
    // de lo que mande el navegador (evita reservar a nombre de otra unidad).
    const { data, error } = await supabase.rpc("portal_crear_reserva", {
      p_token: token, p_zona: zona, p_fecha: fecha, p_jornada: jornadaFinal,
    });
    setGuardando(false);
    if (!error && data?.ok) { setExito(true); setFecha(""); cargarReservas(); setTimeout(() => setExito(false), 5000); }
    else alert(data?.mensaje || "Error al guardar la reserva. Inténtalo de nuevo.");
  }

  function renderCells() {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 0 });
    const endDate = endOfWeek(monthEnd, { weekStartsOn: 0 });
    const hoy = fechaColStr();
    const rows = [];
    let day = startDate;
    while (day <= endDate) {
      const week = [];
      for (let i = 0; i < 7; i++) {
        const d = day;
        const dateStr = format(d, "yyyy-MM-dd");
        const isCurrentMonth = isSameMonth(d, currentMonth);
        const isToday = dateStr === hoy;
        const isSel = dateStr === fecha;
        const isPast = dateStr < hoy;
        const resEnDia = reservas.filter(r => r.fecha === dateStr && r.zona === zona);
        const esMia = resEnDia.some(r => r.residente_unidad === `T${residente!.torre.slice(-1)}-${residente!.apartamento}`);
        const ocupado = resEnDia.length > 0 && !esMia;

        // Colores según el estado del día (legibles en tema claro y oscuro)
        let estilo: React.CSSProperties | undefined;
        if (isSel) {
          estilo = { backgroundColor: acento, color: txt, boxShadow: `0 8px 16px -6px ${hexToRgba(acento, 0.55)}`, transform: "scale(1.06)" };
        } else if (esMia) {
          estilo = { backgroundColor: tono.info.bg, color: tono.info.fg, boxShadow: `inset 0 0 0 2px ${tono.info.borde}` };
        } else if (ocupado) {
          estilo = { backgroundColor: tono.error.bg, color: tono.error.fg };
        } else if (isToday) {
          estilo = { boxShadow: `inset 0 0 0 2px ${hexToRgba(acento, 0.6)}` };
        }

        week.push(
          <button key={dateStr} type="button"
            disabled={!isCurrentMonth || isPast}
            aria-pressed={isSel}
            aria-label={format(d, "d 'de' MMMM", { locale: es })}
            onClick={() => { if (isCurrentMonth && !isPast) setFecha(isSel ? "" : dateStr); }}
            className={`relative aspect-square flex flex-col items-center justify-center rounded-2xl transition-all text-base select-none
              ${!isCurrentMonth ? "opacity-20 pointer-events-none" : ""}
              ${isPast && isCurrentMonth ? "opacity-30 cursor-not-allowed" : ""}
              ${!isPast && isCurrentMonth && !isSel && !esMia && !ocupado ? "text-[var(--portal-text-secondary)] hover:bg-[var(--portal-surface-hover)] active:scale-95" : ""}
            `}
            style={estilo}
          >
            <span className="font-extrabold" style={isToday && !isSel && !esMia && !ocupado ? { color: acento } : undefined}>
              {format(d, "d")}
            </span>
            {resEnDia.length > 0 && !isSel && (
              <span className="flex gap-0.5 mt-0.5">
                {resEnDia.slice(0, 2).map((_, k) => (
                  <span key={k} className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: esMia ? tono.info.dot : tono.error.dot }} />
                ))}
              </span>
            )}
          </button>
        );
        day = addDays(day, 1);
      }
      rows.push(<div key={day.toString()} className="grid grid-cols-7 gap-1.5 sm:gap-2">{week}</div>);
    }
    return rows;
  }

  const misReservas = reservas
    .filter(r => r.residente_unidad === `T${residente!.torre.slice(-1)}-${residente!.apartamento}` && r.fecha >= fechaColStr())
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  const proxima = misReservas[0];
  const etiquetaZona = (id: string) => ZONAS.find(z => z.id === id)?.label || id;
  const toneHero = tonosDe("oscuro");

  return (
    <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:gap-5 md:items-start">

      {/* ── HERO ── */}
      <Hero acento={acento} className="md:col-span-2">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <EtiquetaHero>{proxima ? "Tu próxima reserva" : "Reservas"}</EtiquetaHero>
            {proxima ? (
              <>
                <p className="mt-3 text-2xl sm:text-3xl font-extrabold text-white leading-tight">{etiquetaZona(proxima.zona)}</p>
                <p className="mt-1.5 text-base text-slate-300 capitalize">
                  {new Date(proxima.fecha + "T12:00:00").toLocaleDateString("es-CO", { weekday: "long", day: "2-digit", month: "long" })}
                  {" · "}{proxima.jornada}
                </p>
              </>
            ) : (
              <>
                <p className="mt-3 text-2xl sm:text-3xl font-extrabold text-white leading-tight">Reserva un espacio</p>
                <p className="mt-1.5 text-base text-slate-300 leading-snug">Salón comunal o zona BBQ, en pocos pasos.</p>
              </>
            )}
          </div>
          <span className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: txt }}>
            <CalendarCheck size={26} />
          </span>
        </div>
        {misReservas.length > 0 && (
          <div className="mt-4">
            <Pastilla tono={toneHero.exito} icono={<CheckCircle2 size={12} />}>
              {misReservas.length} {misReservas.length === 1 ? "reserva próxima" : "reservas próximas"}
            </Pastilla>
          </div>
        )}
      </Hero>

      {/* Columna izquierda en PC: formulario */}
      <div className="contents md:flex md:flex-col md:gap-5 md:min-w-0">

      {/* ── FORMULARIO ── */}
      <Tarjeta>
        <EncabezadoTarjeta acento={acento} icono={<CalendarCheck size={21} />} titulo="Nueva reserva" subtitulo="Elige el espacio, la jornada y el día" />

        <div className="p-4 sm:p-5 space-y-5">
          {/* Espacio */}
          <div className="space-y-2.5">
            <p className="text-xs font-extrabold text-[var(--portal-text-muted)] uppercase tracking-wider">1 · Espacio</p>
            <div className="grid grid-cols-2 gap-2.5">
              {ZONAS.map(z => {
                const activo = zona === z.id;
                return (
                  <button key={z.id} type="button" onClick={() => setZona(z.id)} aria-pressed={activo}
                    className="min-h-[4.25rem] px-2 py-3 rounded-2xl text-base font-bold transition-all border-2 flex flex-col items-center justify-center gap-1.5 active:scale-[0.98]"
                    style={activo
                      ? { backgroundColor: acento, color: txt, borderColor: acento }
                      : { backgroundColor: "var(--portal-input-bg)", color: "var(--portal-text-muted)", borderColor: "var(--portal-input-border)" }}>
                    {z.id === "BBQ" ? <Flame size={20} /> : <Users size={20} />}
                    {z.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Jornada (solo salón) */}
          {zona === "Salón Comunal" && (
            <div className="space-y-2.5">
              <p className="text-xs font-extrabold text-[var(--portal-text-muted)] uppercase tracking-wider">2 · Jornada</p>
              <div className="grid grid-cols-2 gap-2.5">
                {JORNADAS.map(j => {
                  const activo = jornada === j.id;
                  return (
                    <button key={j.id} type="button" onClick={() => setJornada(j.id)} aria-pressed={activo}
                      className="min-h-[4.25rem] px-2 py-3 rounded-2xl text-base font-bold transition-all border-2 flex flex-col items-center justify-center gap-1.5 active:scale-[0.98]"
                      style={activo
                        ? { backgroundColor: acento, color: txt, borderColor: acento }
                        : { backgroundColor: "var(--portal-input-bg)", color: "var(--portal-text-muted)", borderColor: "var(--portal-input-border)" }}>
                      {j.icon}
                      <span>{j.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Fecha seleccionada */}
          <div className="space-y-2.5">
            <p className="text-xs font-extrabold text-[var(--portal-text-muted)] uppercase tracking-wider">{zona === "Salón Comunal" ? "3" : "2"} · Día</p>
            {fecha ? (
              <div className="flex items-center gap-3 rounded-2xl px-4 py-3.5 border-2" style={{ backgroundColor: hexToRgba(acento, 0.1), borderColor: hexToRgba(acento, 0.4) }}>
                <span className="shrink-0" style={{ color: acento }}><CheckCircle2 size={22} /></span>
                <p className="text-base font-extrabold flex-1 capitalize text-[var(--portal-text)]">
                  {new Date(fecha + "T12:00:00").toLocaleDateString("es-CO", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}
                </p>
                <button type="button" onClick={() => setFecha("")} aria-label="Quitar fecha"
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-[var(--portal-text-muted)] hover:bg-[var(--portal-surface-hover)] transition-colors">
                  <X size={18} />
                </button>
              </div>
            ) : (
              <div className="bg-[var(--portal-surface)] border-2 border-dashed border-[var(--portal-input-border)] rounded-2xl py-4 px-3 text-center">
                <p className="text-base text-[var(--portal-text-faint)]">Toca un día en el calendario de abajo</p>
              </div>
            )}
          </div>

          {exito && (
            <Aviso tono={tono.exito} icono={<CheckCircle2 size={20} />}>
              ¡Reserva confirmada! La administración la tiene registrada.
            </Aviso>
          )}

          <button type="button" onClick={handleReservar as any} disabled={!fecha || guardando}
            className="w-full h-14 rounded-2xl text-sm font-extrabold uppercase tracking-widest transition-all active:scale-[0.98] hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2.5"
            style={estiloBotonPrimario(acento, txt)}>
            {guardando ? <><Loader2 className="animate-spin" size={19} /> Reservando...</> : <><CalendarCheck size={19} /> Confirmar reserva</>}
          </button>
        </div>
      </Tarjeta>

      </div>

      {/* Columna derecha en PC: calendario y mis reservas */}
      <div className="contents md:flex md:flex-col md:gap-5 md:min-w-0">

      {/* ── CALENDARIO ── */}
      <Tarjeta>
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--portal-border)] flex items-center justify-between gap-3">
          <h3 className="text-lg font-extrabold text-[var(--portal-text)] capitalize">
            {format(currentMonth, "MMMM yyyy", { locale: es })}
          </h3>
          <div className="flex items-center gap-1.5">
            <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} aria-label="Mes anterior"
              className="w-12 h-12 rounded-2xl flex items-center justify-center bg-[var(--portal-surface)] hover:bg-[var(--portal-surface-hover)] transition-colors text-[var(--portal-text-secondary)] active:scale-95">
              <ChevronLeft size={22} />
            </button>
            <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} aria-label="Mes siguiente"
              className="w-12 h-12 rounded-2xl flex items-center justify-center bg-[var(--portal-surface)] hover:bg-[var(--portal-surface-hover)] transition-colors text-[var(--portal-text-secondary)] active:scale-95">
              <ChevronRight size={22} />
            </button>
          </div>
        </div>

        <div className="p-3 sm:p-4">
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2">
            {["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"].map(d => (
              <div key={d} className="text-center text-xs font-extrabold text-[var(--portal-text-faint)] uppercase py-1">{d}</div>
            ))}
          </div>
          {loading
            ? <div className="flex items-center justify-center py-14"><CargandoInline acento={acento} tamano={48} mensaje="Cargando calendario" colorTexto="var(--portal-text-muted)" /></div>
            : <div className="space-y-1.5 sm:space-y-2">{renderCells()}</div>
          }
        </div>

        {/* Leyenda */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-[var(--portal-border)] flex flex-wrap gap-x-5 gap-y-2.5">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-lg" style={{ backgroundColor: acento }} />
            <span className="text-sm font-medium text-[var(--portal-text-muted)]">Seleccionado</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-lg" style={{ backgroundColor: tono.info.bg, boxShadow: `inset 0 0 0 2px ${tono.info.borde}` }} />
            <span className="text-sm font-medium text-[var(--portal-text-muted)]">Mi reserva</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-lg" style={{ backgroundColor: tono.error.bg, boxShadow: `inset 0 0 0 1px ${tono.error.borde}` }} />
            <span className="text-sm font-medium text-[var(--portal-text-muted)]">Ocupado</span>
          </div>
        </div>
      </Tarjeta>

      {/* ── MIS RESERVAS ── */}
      {misReservas.length > 0 && (
        <Tarjeta>
          <EncabezadoTarjeta acento={acento} icono={<CalendarCheck size={21} />} titulo="Mis próximas reservas"
            derecha={<Contador acento={acento}>{misReservas.length}</Contador>} />
          <div className="divide-y divide-[var(--portal-border)]">
            {misReservas.map(r => {
              const fechaObj = new Date(r.fecha + "T12:00:00");
              const dia = fechaObj.toLocaleDateString("es-CO", { day: "2-digit" });
              const mes = fechaObj.toLocaleDateString("es-CO", { month: "short" }).replace(".", "").toUpperCase();
              const diaSemana = fechaObj.toLocaleDateString("es-CO", { weekday: "long" });
              return (
                <div key={r.id} className="px-4 sm:px-5 py-4 flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl flex flex-col items-center justify-center shrink-0 leading-none"
                    style={{ backgroundColor: hexToRgba(acento, 0.14), color: acento }}>
                    <span className="text-xl font-extrabold tabular-nums">{dia}</span>
                    <span className="text-xs font-extrabold mt-1">{mes}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-base font-extrabold text-[var(--portal-text)]">{etiquetaZona(r.zona)}</p>
                    <p className="text-sm text-[var(--portal-text-faint)] mt-0.5 capitalize">{diaSemana} · {r.jornada}</p>
                  </div>
                  <Pastilla tono={tono.exito} icono={<CheckCircle2 size={12} />}>Confirmada</Pastilla>
                </div>
              );
            })}
          </div>
        </Tarjeta>
      )}
      </div>
    </div>
  );
}