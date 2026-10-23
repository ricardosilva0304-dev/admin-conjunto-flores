"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { fechaColStr, hoyCol, hexToRgba } from "@/lib/utils";
import {
  CalendarCheck, ChevronLeft, ChevronRight, Loader2,
  Sun, Moon, X, CheckCircle2,
} from "lucide-react";
import { format, addMonths, subMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, isSameMonth, addDays } from "date-fns";
import { es } from "date-fns/locale";

// Mismos espacios reservables que en el panel de administración
// (ver src/components/ZonasComunes.tsx): Salón Comunal y BBQ.
const ZONAS: { id: string; label: string }[] = [
  { id: "Salón Comunal", label: "Salón Comunal" },
  { id: "BBQ", label: "Zona BBQ" },
];
const JORNADAS = [
  { id: "Día", label: "Mañana", icon: <Sun size={16} /> },
  { id: "Noche", label: "Tarde/Noche", icon: <Moon size={16} /> },
];

export default function PortalReservas() {
  const { residente, token, colorAcento } = usePortal();
  const acento = colorAcento;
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

        week.push(
          <div key={dateStr}
            onClick={() => { if (isCurrentMonth && !isPast) setFecha(isSel ? "" : dateStr); }}
            className={`relative aspect-square flex flex-col items-center justify-center rounded-lg transition-all text-sm select-none
              ${!isCurrentMonth ? "opacity-20 pointer-events-none" : ""}
              ${isPast ? "opacity-25 cursor-not-allowed" : "cursor-pointer"}
              ${esMia && !isSel ? "bg-blue-500/20 text-blue-300 ring-2 ring-blue-500/40" : ""}
              ${ocupado && !isSel ? "bg-rose-500/10 text-rose-400" : ""}
              ${!isSel && !esMia && !ocupado && !isPast && isCurrentMonth ? "text-[var(--portal-text-secondary)] hover:bg-[var(--portal-surface-hover)] active:scale-95" : ""}
            `}
            style={isSel ? { backgroundColor: acento, color: "#fff", boxShadow: `0 4px 10px -2px ${hexToRgba(acento, 0.4)}`, transform: "scale(1.05)" } : undefined}
          >
            <span className="font-bold text-base" style={isToday && !isSel ? { color: acento, fontWeight: 900 } : undefined}>
              {format(d, "d")}
            </span>
            {isToday && !isSel && <div className="w-1.5 h-1.5 rounded-full mt-0.5" style={{ backgroundColor: acento }} />}
            {resEnDia.length > 0 && !isSel && (
              <div className="flex gap-0.5 mt-0.5">
                {resEnDia.slice(0, 2).map((_, i) => (
                  <div key={i} className={`w-1.5 h-1.5 rounded-full ${esMia ? "bg-blue-400" : "bg-rose-400"}`} />
                ))}
              </div>
            )}
          </div>
        );
        day = addDays(day, 1);
      }
      rows.push(<div key={day.toString()} className="grid grid-cols-7 gap-1.5">{week}</div>);
    }
    return rows;
  }

  const misReservas = reservas
    .filter(r => r.residente_unidad === `T${residente!.torre.slice(-1)}-${residente!.apartamento}` && r.fecha >= fechaColStr())
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  return (
    <div className="space-y-4">

      {/* ── FORMULARIO ── */}
      <div className="bg-[var(--portal-card)] rounded-lg border border-[var(--portal-border-strong)] overflow-hidden">
        <div className="px-4 py-4 border-b border-[var(--portal-border)] flex items-center gap-2.5">
          <CalendarCheck size={18} className="text-blue-400" />
          <h3 className="text-base font-black text-[var(--portal-text)]">Nueva reserva</h3>
        </div>

        <div className="p-4 space-y-4">
          {/* Zona */}
          <div className="space-y-2.5">
            <p className="text-sm font-black text-[var(--portal-text-muted)] uppercase tracking-widest">Espacio</p>
            <div className="grid grid-cols-2 gap-2">
              {ZONAS.map(z => {
                const activo = zona === z.id;
                return (
                  <button key={z.id} type="button" onClick={() => setZona(z.id)}
                    className="py-3.5 px-2 rounded-lg text-sm font-bold transition-all border text-center"
                    style={activo
                      ? { backgroundColor: acento, color: "#fff", borderColor: acento }
                      : { backgroundColor: "var(--portal-input-bg)", color: "var(--portal-text-muted)", borderColor: "var(--portal-input-border)" }}>
                    {z.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Jornada (solo salón) */}
          {zona === "Salón Comunal" && (
            <div className="space-y-2.5">
              <p className="text-sm font-black text-[var(--portal-text-muted)] uppercase tracking-widest">Jornada</p>
              <div className="flex gap-2">
                {JORNADAS.map(j => {
                  const activo = jornada === j.id;
                  return (
                    <button key={j.id} type="button" onClick={() => setJornada(j.id)}
                      className="flex-1 flex flex-col items-center gap-1.5 py-3.5 rounded-lg text-sm font-bold transition-all border"
                      style={activo
                        ? { backgroundColor: acento, color: "#fff", borderColor: acento }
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
          {fecha ? (
            <div className="flex items-center gap-3 rounded-lg px-4 py-3.5 border" style={{ backgroundColor: hexToRgba(acento, 0.1), borderColor: hexToRgba(acento, 0.3) }}>
              <CheckCircle2 size={18} className="flex-shrink-0" style={{ color: acento }} />
              <p className="text-base font-bold flex-1" style={{ color: acento }}>
                {new Date(fecha + "T12:00:00").toLocaleDateString("es-CO", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}
              </p>
              <button type="button" onClick={() => setFecha("")} className="p-1.5" style={{ color: acento }}>
                <X size={16} />
              </button>
            </div>
          ) : (
            <div className="bg-[var(--portal-surface)] border border-dashed border-[var(--portal-input-border)] rounded-lg py-3.5 text-center">
              <p className="text-sm text-[var(--portal-text-faint)]">Selecciona una fecha en el calendario</p>
            </div>
          )}

          {exito && (
            <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-4 py-3.5">
              <CheckCircle2 size={17} className="text-emerald-400 flex-shrink-0" />
              <p className="text-base font-bold text-emerald-300">¡Reserva confirmada! La administración la tiene registrada.</p>
            </div>
          )}

          <button type="button" onClick={handleReservar as any} disabled={!fecha || guardando}
            className="w-full active:scale-[0.98] text-white font-black py-4 rounded-lg text-sm uppercase tracking-widest transition-all shadow-lg disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            style={{ backgroundColor: acento, boxShadow: `0 10px 20px -8px ${hexToRgba(acento, 0.4)}` }}>
            {guardando ? <><Loader2 className="animate-spin" size={17} /> Reservando...</> : <><CalendarCheck size={17} /> Confirmar reserva</>}
          </button>
        </div>
      </div>

      {/* ── CALENDARIO ── */}
      <div className="bg-[var(--portal-card)] rounded-lg border border-[var(--portal-border-strong)] overflow-hidden">
        <div className="px-4 py-4 border-b border-[var(--portal-border)] flex items-center justify-between">
          <h3 className="text-base font-black text-[var(--portal-text)] capitalize">
            {format(currentMonth, "MMMM yyyy", { locale: es })}
          </h3>
          <div className="flex items-center gap-1">
            <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="p-2.5 hover:bg-[var(--portal-surface-hover)] rounded-lg transition-colors text-[var(--portal-text-muted)] active:scale-95">
              <ChevronLeft size={18} />
            </button>
            <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-2.5 hover:bg-[var(--portal-surface-hover)] rounded-lg transition-colors text-[var(--portal-text-muted)] active:scale-95">
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div className="p-3">
          <div className="grid grid-cols-7 gap-1.5 mb-2">
            {["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"].map(d => (
              <div key={d} className="text-center text-xs font-black text-[var(--portal-text-faint)] uppercase py-1">{d}</div>
            ))}
          </div>
          {loading
            ? <div className="flex items-center justify-center py-12"><Loader2 className="animate-spin text-[var(--portal-text-dim)]" size={24} /></div>
            : <div className="space-y-1.5">{renderCells()}</div>
          }
        </div>

        {/* Leyenda */}
        <div className="px-4 py-3.5 border-t border-[var(--portal-border)] flex flex-wrap gap-3">
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 rounded-lg" style={{ backgroundColor: acento }} />
            <span className="text-sm font-medium text-[var(--portal-text-muted)]">Seleccionado</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 rounded-lg bg-blue-500/30 ring-2 ring-blue-500/50" />
            <span className="text-sm font-medium text-[var(--portal-text-muted)]">Mi reserva</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 rounded-lg bg-rose-500/20" />
            <span className="text-sm font-medium text-[var(--portal-text-muted)]">Ocupado</span>
          </div>
        </div>
      </div>

      {/* ── MIS RESERVAS ── */}
      {misReservas.length > 0 && (
        <div className="bg-[var(--portal-card)] rounded-lg border border-[var(--portal-border-strong)] overflow-hidden">
          <div className="px-4 py-4 border-b border-[var(--portal-border)] flex items-center gap-2.5">
            <CalendarCheck size={17} className="text-blue-400" />
            <h3 className="text-base font-black text-[var(--portal-text)]">Mis próximas reservas</h3>
            <span className="ml-auto text-sm font-black text-blue-400 bg-blue-500/10 border border-blue-500/20 px-2.5 py-1 rounded-lg">{misReservas.length}</span>
          </div>
          <div className="divide-y divide-[var(--portal-border)]">
            {misReservas.map(r => {
              const fechaStr = new Date(r.fecha + "T12:00:00").toLocaleDateString("es-CO", { weekday: "short", day: "2-digit", month: "short" }).toUpperCase();
              const zonaLabel = ZONAS.find(z => z.id === r.zona)?.label || r.zona;
              return (
                <div key={r.id} className="px-4 py-4 flex items-center gap-3">
                  <div className="w-11 h-11 rounded-lg bg-blue-500/10 flex flex-col items-center justify-center flex-shrink-0">
                    <CalendarCheck size={18} className="text-blue-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-base font-black text-[var(--portal-text-secondary)]">{zonaLabel}</p>
                    <p className="text-sm text-[var(--portal-text-faint)] font-medium mt-0.5">{fechaStr} · {r.jornada}</p>
                  </div>
                  <span className="text-sm font-black text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-lg">Confirmada ✓</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}