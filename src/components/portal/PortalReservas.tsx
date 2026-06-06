"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { fechaColStr, hoyCol } from "@/lib/utils";
import {
  CalendarCheck, ChevronLeft, ChevronRight, Loader2,
  Sun, Moon, Flame, X, CheckCircle2, AlertTriangle,
} from "lucide-react";
import {
  format, addMonths, subMonths, startOfMonth, endOfMonth,
  startOfWeek, endOfWeek, isSameMonth, isSameDay, addDays, parseISO,
} from "date-fns";
import { es } from "date-fns/locale";

const ZONAS = ["Salón Comunal", "Zona BBQ", "Cancha"];
const JORNADAS = [
  { id: "Día",   label: "Día",   icon: <Sun size={14} /> },
  { id: "Noche", label: "Noche", icon: <Moon size={14} /> },
  { id: "Día Completo", label: "Día completo", icon: <Flame size={14} /> },
];

export default function PortalReservas() {
  const { residente } = usePortal();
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

  // Días ocupados para la zona seleccionada
  const diasOcupados = reservas
    .filter((r) => r.zona === zona)
    .map((r) => ({ fecha: r.fecha, jornada: r.jornada }));

  function estaOcupado(f: string, j: string) {
    return diasOcupados.some(
      (d) => d.fecha === f && (d.jornada === j || d.jornada === "Día Completo" || j === "Día Completo")
    );
  }

  async function handleReservar(e: React.FormEvent) {
    e.preventDefault();
    if (!fecha || !residente) return;

    const jornadaFinal = zona === "Salón Comunal" ? jornada : "Día Completo";

    if (estaOcupado(fecha, jornadaFinal)) {
      alert("⚠️ Esa fecha y jornada ya están reservadas. Elige otro día.");
      return;
    }

    // No permitir fechas pasadas
    if (fecha < fechaColStr()) {
      alert("No puedes reservar en fechas pasadas.");
      return;
    }

    setGuardando(true);
    const unidad = `T${residente.torre.slice(-1)}-${residente.apartamento}`;

    const { error } = await supabase.from("reservas").insert([{
      residente_nombre: residente.nombre.toUpperCase(),
      residente_unidad: unidad,
      zona,
      fecha,
      jornada: jornadaFinal,
      costo: 0,
    }]);

    setGuardando(false);
    if (!error) {
      setExito(true);
      setFecha("");
      cargarReservas();
      setTimeout(() => setExito(false), 5000);
    } else {
      alert("Error al guardar la reserva. Inténtalo de nuevo.");
    }
  }

  // ── Render del calendario ─────────────────────────────────────────────────
  function renderCells() {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 0 });
    const endDate = endOfWeek(monthEnd, { weekStartsOn: 0 });

    const rows = [];
    let day = startDate;
    const hoy = fechaColStr();

    while (day <= endDate) {
      const week = [];
      for (let i = 0; i < 7; i++) {
        const d = day;
        const dateStr = format(d, "yyyy-MM-dd");
        const isCurrentMonth = isSameMonth(d, currentMonth);
        const isToday = dateStr === hoy;
        const isFechaSeleccionada = dateStr === fecha;
        const isPast = dateStr < hoy;

        // Reservas de este día en la zona seleccionada
        const resEnDia = reservas.filter((r) => r.fecha === dateStr && r.zona === zona);
        const esMia = resEnDia.some(
          (r) => r.residente_unidad === `T${residente!.torre.slice(-1)}-${residente!.apartamento}`
        );

        let bgClass = "hover:bg-slate-100 cursor-pointer";
        if (!isCurrentMonth) bgClass = "opacity-25 cursor-default";
        else if (isPast) bgClass = "opacity-40 cursor-not-allowed";
        else if (isFechaSeleccionada) bgClass = "bg-emerald-500 text-white shadow-md shadow-emerald-500/30";
        else if (esMia) bgClass = "bg-blue-100 text-blue-700 cursor-pointer";

        week.push(
          <div
            key={dateStr}
            onClick={() => {
              if (isCurrentMonth && !isPast) setFecha(dateStr);
            }}
            className={`
              relative aspect-square flex flex-col items-center justify-center rounded-xl transition-all
              text-xs font-bold ${bgClass}
            `}
          >
            <span className={`text-sm font-black ${isToday && !isFechaSeleccionada ? "text-emerald-600" : ""}`}>
              {format(d, "d")}
            </span>
            {isToday && !isFechaSeleccionada && (
              <div className="w-1 h-1 bg-emerald-500 rounded-full mt-0.5" />
            )}
            {/* Indicadores de ocupación */}
            {resEnDia.length > 0 && !isFechaSeleccionada && (
              <div className="flex gap-0.5 mt-0.5">
                {resEnDia.slice(0, 2).map((_, i) => (
                  <div key={i} className={`w-1 h-1 rounded-full ${esMia ? "bg-blue-500" : "bg-rose-400"}`} />
                ))}
              </div>
            )}
          </div>
        );
        day = addDays(day, 1);
      }
      rows.push(
        <div key={day.toString()} className="grid grid-cols-7 gap-1">
          {week}
        </div>
      );
    }
    return rows;
  }

  return (
    <div className="space-y-5">

      {/* ── FORMULARIO ──────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
          <CalendarCheck size={16} className="text-emerald-500" />
          <h3 className="text-xs font-black text-slate-800 uppercase tracking-wide">Nueva reserva</h3>
        </div>

        <form onSubmit={handleReservar} className="p-5 space-y-4">

          {/* Zona */}
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
              Espacio a reservar
            </label>
            <div className="grid grid-cols-3 gap-2">
              {ZONAS.map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZona(z)}
                  className={`py-2.5 px-2 rounded-xl text-[11px] font-black uppercase tracking-wide transition-all border ${
                    zona === z
                      ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                      : "bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300"
                  }`}
                >
                  {z}
                </button>
              ))}
            </div>
          </div>

          {/* Jornada (solo para salón) */}
          {zona === "Salón Comunal" && (
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Jornada
              </label>
              <div className="flex gap-2">
                {JORNADAS.map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => setJornada(j.id)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wide transition-all border ${
                      jornada === j.id
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    {j.icon}
                    {j.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Fecha seleccionada */}
          {fecha && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3">
              <CheckCircle2 size={15} className="text-emerald-500 flex-shrink-0" />
              <p className="text-xs font-black text-emerald-800">
                {new Date(fecha + "T12:00:00").toLocaleDateString("es-CO", {
                  weekday: "long", day: "2-digit", month: "long", year: "numeric",
                }).toUpperCase()}
              </p>
              <button type="button" onClick={() => setFecha("")} className="ml-auto text-emerald-500 hover:text-emerald-700">
                <X size={14} />
              </button>
            </div>
          )}

          {!fecha && (
            <p className="text-[11px] text-slate-400 text-center py-2">
              Selecciona una fecha en el calendario de abajo
            </p>
          )}

          {/* Éxito */}
          {exito && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
              <CheckCircle2 size={15} className="text-emerald-600 flex-shrink-0" />
              <p className="text-xs font-black text-emerald-800">
                ¡Reserva confirmada! La administración la tiene registrada.
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={!fecha || guardando}
            className="w-full bg-emerald-500 hover:bg-emerald-400 text-white font-black py-3.5 rounded-2xl text-xs uppercase tracking-widest transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]"
          >
            {guardando
              ? <Loader2 className="animate-spin mx-auto" size={16} />
              : "Confirmar reserva"
            }
          </button>
        </form>
      </div>

      {/* ── CALENDARIO ──────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-xs font-black text-slate-800 uppercase tracking-wide capitalize">
            {format(currentMonth, "MMMM yyyy", { locale: es })}
          </h3>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-400"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-400"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="p-4">
          {/* Días de semana */}
          <div className="grid grid-cols-7 gap-1 mb-2">
            {["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"].map((d) => (
              <div key={d} className="text-center text-[10px] font-black text-slate-400 uppercase py-1">
                {d}
              </div>
            ))}
          </div>

          {loading
            ? <div className="flex items-center justify-center py-16"><Loader2 className="animate-spin text-slate-300" size={24} /></div>
            : <div className="space-y-1">{renderCells()}</div>
          }
        </div>

        {/* Leyenda */}
        <div className="px-5 py-3 border-t border-slate-100 flex flex-wrap gap-4">
          {[
            { color: "bg-emerald-500", label: "Seleccionado" },
            { color: "bg-blue-100 border border-blue-200", label: "Mi reserva" },
            { color: "bg-rose-400", label: "Ocupado" },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-1.5">
              <div className={`w-3 h-3 rounded-full ${item.color}`} />
              <span className="text-[10px] font-bold text-slate-500">{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── MIS RESERVAS ───────────────────────────────────────── */}
      {(() => {
        const misReservas = reservas
          .filter((r) => r.residente_unidad === `T${residente!.torre.slice(-1)}-${residente!.apartamento}`)
          .filter((r) => r.fecha >= fechaColStr())
          .sort((a, b) => a.fecha.localeCompare(b.fecha));

        if (misReservas.length === 0) return null;

        return (
          <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
              <CalendarCheck size={15} className="text-blue-500" />
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wide">
                Mis próximas reservas
              </h3>
            </div>
            <div className="divide-y divide-slate-50">
              {misReservas.map((r) => (
                <div key={r.id} className="px-5 py-3.5 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0 text-blue-500">
                    <CalendarCheck size={16} />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-black text-slate-800 uppercase">{r.zona}</p>
                    <p className="text-[10px] text-slate-400 font-bold mt-0.5">
                      {new Date(r.fecha + "T12:00:00").toLocaleDateString("es-CO", {
                        weekday: "short", day: "2-digit", month: "short",
                      }).toUpperCase()} · {r.jornada}
                    </p>
                  </div>
                  <span className="text-[10px] font-black text-blue-600 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-full uppercase">
                    Confirmada
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
