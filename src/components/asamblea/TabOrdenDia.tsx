"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import type { TabProps } from "./AdminAsamblea";
import type { PuntoRow } from "@/lib/asamblea";
import { Card, Titulo, Btn, Campo, inputCls, textareaCls, Chip, Vacio } from "./ui";
import { ListChecks, Plus, ArrowUp, ArrowDown, Pencil, Trash2, Check, X, Clock } from "lucide-react";

export default function TabOrdenDia({ asm, puntos, acento, recargarBase }: TabProps) {
  const [edit, setEdit] = useState<number | "nuevo" | null>(null);
  const [f, setF] = useState({ titulo: "", descripcion: "", duracion: "" });
  const [guardando, setGuardando] = useState(false);
  const bloqueado = asm.estado === "FINALIZADA" || asm.estado === "CANCELADA";

  function abrir(p?: PuntoRow) { setEdit(p ? p.id : "nuevo"); setF({ titulo: p?.titulo ?? "", descripcion: p?.descripcion ?? "", duracion: p?.duracion_min ? String(p.duracion_min) : "" }); }
  async function guardar() {
    if (!f.titulo.trim()) return alert("Escribe el título del punto.");
    setGuardando(true);
    const datos = { titulo: f.titulo.trim(), descripcion: f.descripcion.trim() || null, duracion_min: f.duracion ? parseInt(f.duracion, 10) || null : null };
    const { error } = edit === "nuevo"
      ? await supabase.from("asamblea_puntos").insert({ ...datos, asamblea_id: asm.id, orden: (puntos[puntos.length - 1]?.orden ?? 0) + 1 })
      : await supabase.from("asamblea_puntos").update(datos).eq("id", edit as number);
    setGuardando(false);
    if (error) return alert("No se pudo guardar: " + error.message);
    setEdit(null); recargarBase();
  }
  async function mover(i: number, dir: -1 | 1) {
    const a = puntos[i], b = puntos[i + dir]; if (!a || !b) return;
    await Promise.all([supabase.from("asamblea_puntos").update({ orden: b.orden }).eq("id", a.id), supabase.from("asamblea_puntos").update({ orden: a.orden }).eq("id", b.id)]);
    // si quedaron con el mismo orden (datos antiguos), se renumera
    if (a.orden === b.orden) await Promise.all(puntos.map((p, k) => supabase.from("asamblea_puntos").update({ orden: k + 1 + (k === i ? dir : k === i + dir ? -dir : 0) }).eq("id", p.id)));
    recargarBase();
  }
  async function borrar(p: PuntoRow) {
    if (!confirm(`¿Eliminar el punto “${p.titulo}”?`)) return;
    const { error } = await supabase.from("asamblea_puntos").delete().eq("id", p.id);
    if (error) alert("No se pudo eliminar: " + error.message); recargarBase();
  }
  const total = puntos.reduce((a, p) => a + (p.duracion_min ?? 0), 0);

  return (
    <Card>
      <Titulo icono={ListChecks} sub={total ? `Duración estimada: ${Math.floor(total / 60)} h ${total % 60} min` : "Los residentes lo ven en su portal"}
        derecha={!bloqueado && edit == null ? <Btn variante="primario" acento={acento} onClick={() => abrir()}><Plus size={16} /> Agregar punto</Btn> : undefined}>Orden del día</Titulo>
      {puntos.length === 0 && edit == null && <Vacio icono={ListChecks} titulo="Sin puntos todavía" texto="Agrega los temas que se tratarán, en el orden en que se discutirán." />}
      <ol className="space-y-2">
        {puntos.map((p, i) => edit === p.id ? null : (
          <li key={p.id} className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 bg-white">
            <span className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 text-sm font-extrabold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-slate-800 leading-snug">{p.titulo}</p>
              {p.descripcion && <p className="text-xs text-slate-500 mt-0.5 leading-snug whitespace-pre-line">{p.descripcion}</p>}
              <div className="flex gap-1.5 mt-1.5">{p.duracion_min ? <Chip color="#64748b"><Clock size={11} /> {p.duracion_min} min</Chip> : null}{p.estado === "EN_CURSO" && <Chip color={acento}>En discusión</Chip>}{p.estado === "CERRADO" && <Chip color="#10b981">Tratado</Chip>}</div>
            </div>
            {!bloqueado && (
              <div className="flex shrink-0 gap-0.5">
                <button disabled={i === 0} onClick={() => mover(i, -1)} aria-label="Subir" className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 disabled:opacity-30"><ArrowUp size={16} /></button>
                <button disabled={i === puntos.length - 1} onClick={() => mover(i, 1)} aria-label="Bajar" className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 disabled:opacity-30"><ArrowDown size={16} /></button>
                <button onClick={() => abrir(p)} aria-label="Editar" className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"><Pencil size={15} /></button>
                <button onClick={() => borrar(p)} aria-label="Eliminar" className="w-9 h-9 rounded-lg flex items-center justify-center text-rose-500 hover:bg-rose-50"><Trash2 size={15} /></button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {edit != null && (
        <div className="mt-3 rounded-xl border-2 p-4 space-y-3 bg-slate-50" style={{ borderColor: acento }}>
          <Campo label="Título del punto"><input autoFocus className={inputCls} value={f.titulo} onChange={e => setF({ ...f, titulo: e.target.value })} placeholder="Ej.: Aprobación del presupuesto 2027" /></Campo>
          <Campo label="Descripción (opcional)"><textarea className={textareaCls} rows={2} value={f.descripcion} onChange={e => setF({ ...f, descripcion: e.target.value })} /></Campo>
          <Campo label="Duración estimada (minutos)" className="max-w-[12rem]"><input className={inputCls} inputMode="numeric" value={f.duracion} onChange={e => setF({ ...f, duracion: e.target.value.replace(/\D/g, "") })} /></Campo>
          <div className="flex gap-2 justify-end"><Btn onClick={() => setEdit(null)}><X size={15} /> Cancelar</Btn><Btn variante="primario" acento={acento} onClick={guardar} cargando={guardando}><Check size={16} /> Guardar</Btn></div>
        </div>
      )}
    </Card>
  );
}
