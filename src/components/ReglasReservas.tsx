"use client";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { hexToRgba } from "@/lib/utils";
import { SlidersHorizontal, ChevronDown, Check, X, Save, Loader2, Clock, Info } from "lucide-react";

interface Regla {
  zona: string; activa: boolean; costo: number; deposito: number; anticipacion_min_dias: number; anticipacion_max_dias: number;
  max_reservas_mes: number; bloquear_por_mora: boolean; requiere_aprobacion: boolean; cancelacion_min_dias: number; instrucciones: string | null;
}
interface Solicitud { id: number; residente_nombre: string; residente_unidad: string; zona: string; fecha: string; jornada: string; costo: number }

const inputCls = "w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 outline-none focus:border-[var(--accent)]";
const Num = ({ v, set, label, hint }: { v: number; set: (n: number) => void; label: string; hint?: string }) => (
  <label className="block space-y-1"><span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500">{label}</span>
    <input inputMode="numeric" className={inputCls} value={v} onChange={e => set(parseInt(e.target.value.replace(/\D/g, "")) || 0)} />{hint && <span className="block text-[11px] text-slate-400">{hint}</span>}</label>
);
const Sw = ({ v, set, label, desc, acento }: { v: boolean; set: (b: boolean) => void; label: string; desc?: string; acento: string }) => (
  <div className="flex items-start gap-3 py-1.5"><div className="flex-1 min-w-0"><p className="text-sm font-bold text-slate-800">{label}</p>{desc && <p className="text-xs text-slate-500 leading-snug">{desc}</p>}</div>
    <button type="button" role="switch" aria-checked={v} aria-label={label} onClick={() => set(!v)} className="relative w-11 h-6 rounded-full shrink-0 mt-0.5 transition-colors" style={{ backgroundColor: v ? acento : "#cbd5e1" }}>
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${v ? "translate-x-5" : ""}`} /></button></div>
);

/** Reglas por espacio (costo, anticipación, límite mensual, mora, aprobación) y solicitudes pendientes de los residentes. */
export default function ReglasReservas({ acento }: { acento: string }) {
  const [abierto, setAbierto] = useState(false);
  const [reglas, setReglas] = useState<Regla[]>([]);
  const [pend, setPend] = useState<Solicitud[]>([]);
  const [guardando, setGuardando] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const [r, p] = await Promise.all([
      supabase.from("reservas_reglas").select("*").order("zona"),
      supabase.from("reservas").select("id,residente_nombre,residente_unidad,zona,fecha,jornada,costo").eq("estado", "Pendiente").order("fecha"),
    ]);
    setReglas((r.data as Regla[]) ?? []); setPend((p.data as Solicitud[]) ?? []);
  }, []);
  useEffect(() => { cargar(); const t = setInterval(cargar, 30000); return () => clearInterval(t); }, [cargar]);

  const cambiar = (zona: string, patch: Partial<Regla>) => setReglas(p => p.map(r => (r.zona === zona ? { ...r, ...patch } : r)));
  async function guardar(r: Regla) {
    setGuardando(r.zona);
    const { zona, ...resto } = r;
    const { error } = await supabase.from("reservas_reglas").update({ ...resto, instrucciones: r.instrucciones?.trim() || null, updated_at: new Date().toISOString() }).eq("zona", zona);
    setGuardando(null);
    if (error) alert("No se pudo guardar: " + error.message); else alert(`Reglas de ${zona} guardadas.`);
  }
  async function resolver(s: Solicitud, aprobar: boolean) {
    let motivo: string | null = null;
    if (!aprobar) { motivo = prompt("Motivo del rechazo (el residente lo verá):", ""); if (motivo === null) return; }
    const { data, error } = await supabase.rpc("admin_reserva_resolver", { p_id: s.id, p_aprobar: aprobar, p_motivo: motivo });
    if (error || !data?.ok) alert(data?.mensaje ?? error?.message ?? "No se pudo resolver.");
    cargar();
  }

  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden" style={{ ["--accent" as any]: acento }}>
      {pend.length > 0 && (
        <div className="p-3 sm:p-4 border-b border-amber-200 bg-amber-50/60 space-y-2.5">
          <p className="text-sm font-extrabold text-amber-900 flex items-center gap-2"><Clock size={17} /> {pend.length} solicitud(es) de reserva por aprobar</p>
          {pend.map(s => (
            <div key={s.id} className="bg-white rounded-xl border border-amber-200 p-3 flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1 basis-56"><p className="text-sm font-extrabold text-slate-800">{s.residente_unidad} · {s.residente_nombre}</p>
                <p className="text-xs text-slate-500 font-semibold capitalize">{s.zona} · {new Date(s.fecha + "T12:00:00").toLocaleDateString("es-CO", { weekday: "long", day: "2-digit", month: "long" })} · {s.jornada}{s.costo ? ` · $${s.costo.toLocaleString("es-CO")}` : ""}</p></div>
              <div className="flex gap-2"><button onClick={() => resolver(s, true)} className="h-9 px-3.5 rounded-lg text-xs font-extrabold bg-emerald-600 text-white flex items-center gap-1.5"><Check size={14} /> Aprobar</button>
                <button onClick={() => resolver(s, false)} className="h-9 px-3.5 rounded-lg text-xs font-extrabold bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1.5"><X size={14} /> Rechazar</button></div>
            </div>
          ))}
        </div>
      )}
      <button onClick={() => setAbierto(a => !a)} className="w-full flex items-center gap-3 px-3.5 sm:px-4 py-3 text-left hover:bg-slate-50" aria-expanded={abierto}>
        <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.14), color: acento }}><SlidersHorizontal size={16} /></span>
        <span className="flex-1 min-w-0"><span className="block text-sm font-extrabold text-slate-800">Reglas de reserva por espacio</span>
          <span className="block text-xs text-slate-500 font-medium truncate">Costo, anticipación, límite mensual, bloqueo por mora y aprobación — aplican a las reservas hechas desde el portal</span></span>
        <ChevronDown size={18} className={`text-slate-400 transition-transform ${abierto ? "rotate-180" : ""}`} />
      </button>
      {abierto && (
        <div className="p-3 sm:p-4 pt-0 grid gap-3 lg:grid-cols-2">
          <p className="lg:col-span-2 text-xs text-slate-500 flex gap-2 leading-snug"><Info size={14} className="shrink-0 mt-0.5" /> Por defecto no hay límites ni bloqueos. Cada regla se activa cuando tú lo decides; las reservas que registras tú aquí no se ven afectadas.</p>
          {reglas.map(r => (
            <div key={r.zona} className="rounded-xl border border-slate-200 p-3 sm:p-3.5 space-y-2.5">
              <div className="flex items-center gap-2"><h4 className="flex-1 text-[15px] font-extrabold text-slate-800">{r.zona === "BBQ" ? "Zona BBQ" : r.zona}</h4></div>
              <Sw acento={acento} v={r.activa} set={b => cambiar(r.zona, { activa: b })} label="Disponible para reservar desde el portal" />
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <Num v={r.costo} set={n => cambiar(r.zona, { costo: n })} label="Costo ($)" /><Num v={r.deposito} set={n => cambiar(r.zona, { deposito: n })} label="Depósito ($)" />
                <Num v={r.anticipacion_min_dias} set={n => cambiar(r.zona, { anticipacion_min_dias: n })} label="Anticipación mínima (días)" />
                <Num v={r.anticipacion_max_dias} set={n => cambiar(r.zona, { anticipacion_max_dias: Math.max(1, n) })} label="Reservar hasta (días)" />
                <Num v={r.max_reservas_mes} set={n => cambiar(r.zona, { max_reservas_mes: n })} label="Máx. por unidad al mes" hint="0 = sin límite" />
                <Num v={r.cancelacion_min_dias} set={n => cambiar(r.zona, { cancelacion_min_dias: n })} label="Cancelar hasta (días antes)" />
              </div>
              <div className="divide-y divide-slate-100">
                <Sw acento={acento} v={r.bloquear_por_mora} set={b => cambiar(r.zona, { bloquear_por_mora: b })} label="Bloquear a unidades con pagos vencidos" />
                <Sw acento={acento} v={r.requiere_aprobacion} set={b => cambiar(r.zona, { requiere_aprobacion: b })} label="Requiere mi aprobación" desc="La solicitud queda pendiente y bloquea la fecha hasta que la apruebes o rechaces." />
              </div>
              <label className="block space-y-1"><span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Instrucciones para el residente</span>
                <textarea rows={2} className={`${inputCls} h-auto py-1.5`} value={r.instrucciones ?? ""} onChange={e => cambiar(r.zona, { instrucciones: e.target.value })} placeholder="Ej.: horario hasta las 11 p.m., entregar limpio, no se permite pólvora…" /></label>
              <button onClick={() => guardar(r)} disabled={guardando === r.zona} className="h-9 px-4 rounded-lg text-sm font-extrabold text-white flex items-center gap-2 disabled:opacity-60" style={{ backgroundColor: acento }}>
                {guardando === r.zona ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Guardar reglas</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}