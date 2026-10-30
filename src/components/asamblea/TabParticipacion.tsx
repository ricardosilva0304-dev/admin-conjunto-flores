"use client";
import { supabase } from "@/lib/supabase";
import type { TabProps } from "./AdminAsamblea";
import { Card, Titulo, Btn, Chip, Vacio } from "./ui";
import { fmtHora } from "@/lib/asamblea";
import { Hand, Check, X } from "lucide-react";

export default function TabParticipacion({ panel, puntos, acento, recargar }: TabProps) {
  const lista = panel?.intervenciones ?? [];
  const pend = lista.filter(i => i.estado === "PENDIENTE");
  async function marcar(id: number, estado: "ATENDIDA" | "DESCARTADA") {
    await supabase.from("asamblea_intervenciones").update({ estado, atendida_en: new Date().toISOString() }).eq("id", id);
    recargar();
  }
  const punto = (id: number | null) => puntos.find(p => p.id === id)?.titulo;
  return (
    <Card>
      <Titulo icono={Hand} sub="Preguntas y comentarios que envían los residentes durante la asamblea" derecha={pend.length ? <Chip color="#f43f5e">{pend.length} en cola</Chip> : undefined}>Pedir la palabra</Titulo>
      {lista.length === 0 ? <Vacio icono={Hand} titulo="Aún no hay intervenciones" texto="Cuando un residente pida la palabra desde su portal, aparecerá aquí en orden de llegada." /> : (
        <ul className="space-y-2">
          {lista.map(i => (
            <li key={i.id} className={`rounded-xl border p-3.5 flex flex-wrap items-start gap-3 ${i.estado === "PENDIENTE" ? "border-amber-200 bg-amber-50/50" : "border-slate-200 opacity-70"}`}>
              <div className="min-w-0 flex-1 basis-60">
                <p className="text-xs font-extrabold text-slate-500 flex flex-wrap items-center gap-x-2"><span className="text-slate-800">{i.unidad}</span><span>{i.nombre}</span><span>· {fmtHora(i.created_at)}</span></p>
                <p className="text-sm font-semibold text-slate-800 mt-1 leading-snug whitespace-pre-line break-words">{i.texto}</p>
                {punto(i.punto_id) && <p className="text-[11px] text-slate-500 mt-1">Punto: {punto(i.punto_id)}</p>}
              </div>
              {i.estado === "PENDIENTE" ? (
                <div className="flex gap-2 shrink-0"><Btn chico variante="primario" acento={acento} onClick={() => marcar(i.id, "ATENDIDA")}><Check size={14} /> Atendida</Btn><Btn chico onClick={() => marcar(i.id, "DESCARTADA")}><X size={14} /> Descartar</Btn></div>
              ) : <Chip color={i.estado === "ATENDIDA" ? "#10b981" : "#64748b"}>{i.estado === "ATENDIDA" ? "Atendida" : "Descartada"}</Chip>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
