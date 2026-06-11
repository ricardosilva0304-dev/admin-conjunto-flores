"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { fechaColStr, hoyCol } from "@/lib/utils";
import {
  CalendarCheck, ChevronLeft, ChevronRight, Loader2,
  Sun, Moon, Flame, X, CheckCircle2, Trash2,
} from "lucide-react";
import { format, addMonths, subMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, isSameMonth, addDays } from "date-fns";
import { es } from "date-fns/locale";

const ZONAS = ["Salón Comunal", "Zona BBQ", "Cancha"];
const JORNADAS = [
  { id: "Día", label: "Mañana", icon: <Sun size={15} /> },
  { id: "Noche", label: "Tarde/Noche", icon: <Moon size={15} /> },
  { id: "Día Completo", label: "Día completo", icon: <Flame size={15} /> },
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

  const diasOcupados = reservas.filter(r => r.zona === zona).map(r => ({ fecha: r.fecha, jornada: r.jornada }));
  function estaOcupado(f: string, j: string) {
    return diasOcupados.some(d => d.fecha === f && (d.jornada === j || d.jornada === "Día Completo" || j === "Día Completo"));
  }

  async function handleReservar(e: React.FormEvent) {
    e.preventDefault();
    if (!fecha || !residente) return;
    const jornadaFinal = zona === "Salón Comunal" ? jornada : "Día Completo";
    if (estaOcupado(fecha, jornadaFinal)) { alert("⚠️ Esa fecha y jornada ya están reservadas. Elige otro día."); return; }
    if (fecha < fechaColStr()) { alert("No puedes reservar en fechas pasadas."); return; }
    setGuardando(true);
    const unidad = `T${residente.torre.slice(-1)}-${residente.apartamento}`;
    const { error } = await supabase.from("reservas").insert([{ residente_nombre: residente.nombre.toUpperCase(), residente_unidad: unidad, zona, fecha, jornada: jornadaFinal, costo: 0 }]);
    setGuardando(false);
    if (!error) { setExito(true); setFecha(""); cargarReservas(); setTimeout(() => setExito(false), 5000); }
    else alert("Error al guardar la reserva. Inténtalo de nuevo.");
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
            className={`relative aspect-square flex flex-col items-center justify-center rounded-xl transition-all text-xs select-none
              ${!isCurrentMonth ? "opacity-20 pointer-events-none" : ""}
              ${isPast ? "opacity-30 cursor-not-allowed" : "cursor-pointer"}
              ${isSel ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/30 scale-105" : ""}
              ${esMia && !isSel ? "bg-blue-100 text-blue-700 ring-2 ring-blue-300" : ""}
              ${ocupado && !isSel ? "bg-rose-50 text-rose-400" : ""}
              ${!isSel && !esMia && !ocupado && !isPast && isCurrentMonth ? "hover:bg-slate-100 active:scale-95" : ""}
            `}
          >
            <span className={`font-bold text-sm ${isToday && !isSel ? "text-emerald-600 font-black" : ""}`}>
              {format(d, "d")}
            </span>
            {isToday && !isSel && <div className="w-1 h-1 bg-emerald-500 rounded-full mt-0.5" />}
            {resEnDia.length > 0 && !isSel && (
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
      rows.push(<div key={day.toString()} className="grid grid-cols-7 gap-1">{week}</div>);
    }
    return rows;
  }

  const misReservas = reservas
    .filter(r => r.residente_unidad === `T${residente!.torre.slice(-1)}-${residente!.apartamento}` && r.fecha >= fechaColStr())
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  return (
    <div className="space-y-4">

      {/* ── FORMULARIO ── */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
        <div className="px-4 py-3.5 border-b border-slate-100 flex items-center gap-2">
          <CalendarCheck size={16} className="text-blue-500" />
          <h3 className="text-sm font-black text-slate-900">Nueva reserva</h3>
        </div>

        <div className="p-4 space-y-4">
          {/* Zona */}
          <div className="space-y-2">
            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Espacio</p>
            <div className="grid grid-cols-3 gap-2">
              {ZONAS.map(z => (
                <button key={z} type="button" onClick={() => setZona(z)}
                  className={`py-3 px-2 rounded-xl text-xs font-bold transition-all border text-center
                    ${zona === z ? "bg-slate-900 text-white border-slate-900 shadow-sm" : "bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300 hover:bg-slate-100"}`}>
                  {z}
                </button>
              ))}
            </div>
          </div>

          {/* Jornada (solo salón) */}
          {zona === "Salón Comunal" && (
            <div className="space-y-2">
              <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Jornada</p>
              <div className="flex gap-2">
                {JORNADAS.map(j => (
                  <button key={j.id} type="button" onClick={() => setJornada(j.id)}
                    className={`flex-1 flex flex-col items-center gap-1.5 py-3 rounded-xl text-xs font-bold transition-all border
                      ${jornada === j.id ? "bg-slate-900 text-white border-slate-900" : "bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300"}`}>
                    {j.icon}
                    <span>{j.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Fecha seleccionada */}
          {fecha ? (
            <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
              <CheckCircle2 size={16} className="text-emerald-500 flex-shrink-0" />
              <p className="text-sm font-bold text-emerald-800 flex-1">
                {new Date(fecha + "T12:00:00").toLocaleDateString("es-CO", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}
              </p>
              <button type="button" onClick={() => setFecha("")} className="text-emerald-500 hover:text-emerald-700 p-1">
                <X size={14} />
              </button>
            </div>
          ) : (
            <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl py-3 text-center">
              <p className="text-xs text-slate-400">Selecciona una fecha en el calendario</p>
            </div>
          )}

          {exito && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
              <CheckCircle2 size={15} className="text-emerald-600 flex-shrink-0" />
              <p className="text-sm font-bold text-emerald-800">¡Reserva confirmada! La administración la tiene registrada.</p>
            </div>
          )}

          <button type="button" onClick={handleReservar as any} disabled={!fecha || guardando}
            className="w-full bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white font-black py-3.5 rounded-xl text-sm uppercase tracking-widest transition-all shadow-lg shadow-blue-500/20 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2">
            {guardando ? <><Loader2 className="animate-spin" size={15} /> Reservando...</> : <><CalendarCheck size={15} /> Confirmar reserva</>}
          </button>
        </div>
      </div>

      {/* ── CALENDARIO ── */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
        <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-black text-slate-900 capitalize">
            {format(currentMonth, "MMMM yyyy", { locale: es })}
          </h3>
          <div className="flex items-center gap-1">
            <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-400 active:scale-95">
              <ChevronLeft size={16} />
            </button>
            <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-400 active:scale-95">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="p-3">
          <div className="grid grid-cols-7 gap-1 mb-2">
            {["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"].map(d => (
              <div key={d} className="text-center text-[10px] font-black text-slate-400 uppercase py-1">{d}</div>
            ))}
          </div>
          {loading
            ? <div className="flex items-center justify-center py-12"><Loader2 className="animate-spin text-slate-300" size={22} /></div>
            : <div className="space-y-1">{renderCells()}</div>
          }
        </div>

        {/* Leyenda */}
        <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap gap-3">
          {[
            { cls: "bg-emerald-500", label: "Seleccionado" },
            { cls: "bg-blue-200 ring-2 ring-blue-300", label: "Mi reserva" },
            { cls: "bg-rose-100", label: "Ocupado" },
          ].map(item => (
            <div key={item.label} className="flex items-center gap-1.5">
              <div className={`w-3.5 h-3.5 rounded-md ${item.cls}`} />
              <span className="text-[11px] font-medium text-slate-500">{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── MIS RESERVAS ── */}
      {misReservas.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
          <div className="px-4 py-3.5 border-b border-slate-100 flex items-center gap-2">
            <CalendarCheck size={15} className="text-blue-500" />
            <h3 className="text-sm font-black text-slate-900">Mis próximas reservas</h3>
            <span className="ml-auto text-[10px] font-black text-blue-600 bg-blue-50 border border-blue-100 px-2.5 py-0.5 rounded-full">{misReservas.length}</span>
          </div>
          <div className="divide-y divide-slate-50">
            {misReservas.map(r => {
              const fechaStr = new Date(r.fecha + "T12:00:00").toLocaleDateString("es-CO", { weekday: "short", day: "2-digit", month: "short" }).toUpperCase();
              return (
                <div key={r.id} className="px-4 py-3.5 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex flex-col items-center justify-center flex-shrink-0">
                    <CalendarCheck size={16} className="text-blue-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-black text-slate-800">{r.zona}</p>
                    <p className="text-[11px] text-slate-400 font-medium mt-0.5">{fechaStr} · {r.jornada}</p>
                  </div>
                  <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-full">Confirmada ✓</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}