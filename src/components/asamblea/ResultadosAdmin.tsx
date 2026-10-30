"use client";
import { MAYORIAS, BASES, type Resultados, type VotacionAdmin, fmtPct, fmtCoef, veredicto } from "@/lib/asamblea";
import { Chip, Barra } from "./ui";
import { Trophy, CheckCircle2 } from "lucide-react";

const VERDE = "#10b981", ROJO = "#f43f5e", AZUL = "#3b82f6";

/** Resultados de una votación (barras + veredicto). Se usa en el control en vivo, en Votaciones y en el informe. */
export default function ResultadosAdmin({ r, v, acento, compacto }: { r: Resultados; v: Pick<VotacionAdmin, "tipo" | "mayoria" | "base" | "umbral_pct">; acento: string; compacto?: boolean }) {
  const ve = veredicto(r);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {ve && <Chip color={ve.tipo === "ok" ? VERDE : ve.tipo === "no" ? ROJO : AZUL}>{ve.tipo === "ok" && <CheckCircle2 size={12} />}{ve.texto}</Chip>}
        <span className="text-xs font-semibold text-slate-500">{r.total_votantes} de {r.unidades_habiles_presentes} unidades hábiles presentes votaron · {fmtPct(r.participacion_pct)}</span>
      </div>
      {r.opciones.map((o, i) => {
        const gana = r.ganadores.includes(o.id) || (r.tipo === "aprobacion" && i === 0 && !!r.aprobada);
        const c = r.tipo === "aprobacion" ? (i === 0 ? VERDE : i === 1 ? ROJO : "#94a3b8") : acento;
        return (
          <div key={o.id}>
            <div className="flex items-baseline justify-between gap-3 mb-1">
              <span className={`text-sm ${gana ? "font-extrabold" : "font-semibold"} text-slate-800 leading-tight`}>{gana && <Trophy size={13} className="inline mr-1.5 -mt-0.5" style={{ color: c }} />}{o.texto}</span>
              <span className="text-sm font-extrabold tabular-nums text-slate-800 shrink-0">{fmtPct(o.pct_base, 2)}</span>
            </div>
            <Barra pct={o.pct_base} color={c} marca={i === 0 && r.tipo === "aprobacion" && r.mayoria !== "NINGUNA" && r.base !== "emitidos" ? r.umbral_pct : undefined} alto={compacto ? "h-2" : "h-3"} />
            {!compacto && <p className="text-[11px] text-slate-500 font-medium mt-0.5">{o.votos} {o.votos === 1 ? "unidad" : "unidades"} · peso {fmtCoef(o.peso)}{r.opciones.length ? "" : ""}</p>}
          </div>
        );
      })}
      {!compacto && (
        <p className="text-[11px] text-slate-500 leading-snug">
          Regla: {MAYORIAS[v.mayoria]?.label ?? v.mayoria}{v.mayoria !== "NINGUNA" ? ` (${v.umbral_pct <= 50 ? "más de" : "al menos"} ${fmtPct(v.umbral_pct, 0)} de los ${BASES[v.base]})` : ""}.
          {" "}Base de cálculo: {fmtCoef(r.base_peso)} · votado: {fmtCoef(r.peso_votado)}{r.empate ? " · ⚠ empate entre opciones" : ""}.
        </p>
      )}
    </div>
  );
}
