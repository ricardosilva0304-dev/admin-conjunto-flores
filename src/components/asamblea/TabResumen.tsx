"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import type { TabProps } from "./AdminAsamblea";
import { Card, Titulo, Btn, Kpi, Barra, Campo, textareaCls, Chip } from "./ui";
import ResultadosAdmin from "./ResultadosAdmin";
import { fmtPct, fmtHora } from "@/lib/asamblea";
import { Gauge, Users, Percent, Vote, Radio, Megaphone, BellRing, CheckCircle2, AlertTriangle, ListChecks, ChevronRight, Play, Lock, Info } from "lucide-react";

export default function TabResumen({ asm, puntos, docs, panel, acento, recargar, recargarBase, irA }: TabProps) {
  const [aviso, setAviso] = useState(asm.aviso ?? "");
  const [trabajando, setTrabajando] = useState(false);
  const q = panel?.quorum;
  const activa = panel?.votaciones.find(v => v.estado === "ABIERTA");
  const enVivo = asm.estado === "EN_CURSO";
  const gestionable = asm.estado === "CONVOCADA" || enVivo;

  async function irAlPunto(id: number) {
    setTrabajando(true);
    await supabase.from("asamblea_puntos").update({ estado: "CERRADO" }).eq("asamblea_id", asm.id).eq("estado", "EN_CURSO");
    await supabase.from("asamblea_puntos").update({ estado: "EN_CURSO" }).eq("id", id);
    await supabase.from("asambleas").update({ punto_actual_id: id }).eq("id", asm.id);
    setTrabajando(false); recargarBase();
  }
  async function guardarAviso(v: string | null) {
    setTrabajando(true);
    await supabase.from("asambleas").update({ aviso: v, aviso_en: v ? new Date().toISOString() : null }).eq("id", asm.id);
    if (!v) setAviso("");
    setTrabajando(false); recargarBase();
  }
  async function notificar() {
    const msg = prompt("Mensaje para todos los residentes (aparece en su campana de notificaciones):", "");
    if (!msg?.trim()) return;
    const { error } = await supabase.rpc("admin_notificar_residentes", { p_titulo: "📣 " + asm.titulo, p_mensaje: msg.trim(), p_seccion: "asamblea" });
    alert(error ? "No se pudo enviar: " + error.message : "Notificación enviada a los residentes.");
  }
  async function cerrarVot(id: number) {
    if (!confirm("¿Cerrar la votación ahora? Ya no se recibirán más votos.")) return;
    const { data } = await supabase.rpc("admin_votacion_estado", { p_vot: id, p_nuevo: "CERRADA" });
    if (!data?.ok) alert(data?.mensaje ?? "No se pudo cerrar."); recargar();
  }
  async function abrirVot(id: number) {
    const { data } = await supabase.rpc("admin_votacion_estado", { p_vot: id, p_nuevo: "ABIERTA" });
    if (!data?.ok) alert(data?.mensaje ?? "No se pudo abrir."); recargar();
  }

  const sinCoef = panel?.unidades.filter(u => u.coeficiente == null).length ?? 0;
  const sumaCoef = panel?.unidades.reduce((a, u) => a + (Number(u.coeficiente) || 0), 0) ?? 0;
  const lista = [
    asm.modo_peso === "coeficiente" ? { ok: sinCoef === 0 && Math.abs(sumaCoef - 100) < 0.05, texto: sinCoef > 0 ? `Faltan ${sinCoef} coeficientes` : Math.abs(sumaCoef - 100) < 0.05 ? "Coeficientes completos (suman 100%)" : `Los coeficientes suman ${sumaCoef.toFixed(3)}%, deberían sumar 100%`, tab: null } : null,
    { ok: puntos.length > 0, texto: puntos.length ? `Orden del día con ${puntos.length} puntos` : "Falta el orden del día", tab: "orden" as const },
    { ok: (panel?.votaciones.length ?? 0) > 0, texto: panel?.votaciones.length ? `${panel.votaciones.length} votaciones preparadas` : "Aún no hay votaciones preparadas", tab: "votaciones" as const },
    { ok: docs.length > 0, texto: docs.length ? `${docs.length} documento(s) para los residentes` : "Sin documentos anexos (informe, presupuesto…)", tab: "config" as const },
    { ok: asm.modalidad === "Presencial" || !!asm.enlace_virtual, texto: asm.modalidad === "Presencial" ? "Modalidad presencial" : asm.enlace_virtual ? "Enlace de la reunión virtual listo" : "Falta el enlace de la reunión virtual", tab: "config" as const },
    { ok: new Date(asm.fecha_inicio).getTime() > Date.now() || enVivo, texto: "Fecha y hora de la asamblea", tab: "config" as const },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Kpi icono={Gauge} color={q?.cumple ? "#10b981" : "#f59e0b"} label="Quórum" valor={fmtPct(q?.pct ?? 0, 2)} sub={`Requerido ${fmtPct(asm.quorum_minimo, 2)} · ${q?.cumple ? "✓ hay quórum" : "sin quórum"}`} />
        <Kpi icono={Users} color="#3b82f6" label="Unidades presentes" valor={`${q?.unidades_presentes ?? 0} / ${q?.total_unidades ?? 0}`} sub={`${q?.unidades_habiles_presentes ?? 0} con voto`} />
        <Kpi icono={Percent} color="#8b5cf6" label={asm.modo_peso === "unidad" ? "Votos presentes" : "Coef. presente"} valor={asm.modo_peso === "unidad" ? (q?.peso_presente_habil ?? 0) : fmtPct(q?.peso_presente_habil ?? 0, 3)} sub="Unidades hábiles" />
        <Kpi icono={Vote} color="#f43f5e" label="Votación" valor={activa ? `${activa.resultados.total_votantes}/${activa.resultados.unidades_habiles_presentes}` : "—"} sub={activa ? "votos recibidos" : "Sin votación abierta"} />
      </div>

      {q && (
        <Card>
          <div className="flex items-baseline justify-between gap-3 mb-2"><p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Avance del quórum</p><p className="text-sm font-extrabold text-slate-800">{fmtPct(q.pct, 2)} <span className="text-slate-400 font-semibold">de {fmtPct(q.requerido, 2)}</span></p></div>
          <Barra pct={q.pct} color={q.cumple ? "#10b981" : "#f59e0b"} marca={q.requerido} alto="h-4" />
        </Card>
      )}

      {!gestionable && asm.estado !== "FINALIZADA" && asm.estado !== "CANCELADA" && (
        <Card>
          <Titulo icono={ListChecks} sub="Revisa esto antes de convocar o iniciar">Lista de preparación</Titulo>
          <ul className="divide-y divide-slate-100">
            {lista.filter(Boolean).map((it, i) => it && (
              <li key={i} className="py-2.5 flex items-center gap-3">
                {it.ok ? <CheckCircle2 size={19} className="text-emerald-500 shrink-0" /> : <AlertTriangle size={19} className="text-amber-500 shrink-0" />}
                <span className={`flex-1 text-sm font-semibold ${it.ok ? "text-slate-600" : "text-slate-800"}`}>{it.texto}</span>
                {!it.ok && it.tab && <Btn variante="fantasma" chico onClick={() => irA(it.tab!)}>Resolver <ChevronRight size={14} /></Btn>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {asm.estado === "CONVOCADA" && (
        <Card><div className="flex items-start gap-3"><Info size={19} className="text-blue-500 shrink-0 mt-0.5" /><p className="text-sm text-slate-600 leading-snug">La asamblea está <b>convocada</b>: los residentes ya la ven en su portal, pueden dar poderes y recibirán recordatorios 24 h y 1 h antes. Puedes ir registrando la asistencia de quienes lleguen temprano en la pestaña <b>Asistencia</b>. Cuando sea la hora, pulsa <b>Iniciar asamblea</b>.</p></div></Card>
      )}

      <div className="grid gap-4 sm:gap-5 xl:grid-cols-2">
        {gestionable && (
          <Card>
            <Titulo icono={Radio} sub="Lo que ven los residentes en tiempo real">Control en vivo</Titulo>
            <div className="space-y-5">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">Punto del orden del día</p>
                <div className="space-y-1.5">
                  {puntos.map((p, i) => {
                    const act = p.id === asm.punto_actual_id;
                    return (
                      <button key={p.id} disabled={trabajando || act} onClick={() => irAlPunto(p.id)}
                        className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left border transition-all ${act ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)]" : p.estado === "CERRADO" ? "border-slate-100 bg-slate-50 opacity-70" : "border-slate-200 hover:bg-slate-50"}`}>
                        <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${p.estado === "CERRADO" ? "bg-emerald-100 text-emerald-700" : act ? "text-white" : "bg-slate-100 text-slate-500"}`} style={act ? { backgroundColor: acento } : undefined}>{p.estado === "CERRADO" ? <CheckCircle2 size={15} /> : i + 1}</span>
                        <span className="flex-1 text-sm font-semibold text-slate-800 leading-snug">{p.titulo}</span>
                        {act ? <Chip color={acento}>En discusión</Chip> : p.estado !== "CERRADO" && <Play size={14} className="text-slate-400" />}
                      </button>
                    );
                  })}
                  {puntos.length === 0 && <p className="text-sm text-slate-500">No hay puntos en el orden del día.</p>}
                </div>
              </div>
              <div className="space-y-2">
                <Campo label="Aviso en vivo para los residentes" hint="Aparece destacado en la pantalla de cada residente. Ej.: “Receso de 10 minutos”.">
                  <textarea className={textareaCls} rows={2} maxLength={240} value={aviso} onChange={e => setAviso(e.target.value)} placeholder="Escribe un aviso…" />
                </Campo>
                <div className="flex flex-wrap gap-2">
                  <Btn variante="primario" acento={acento} onClick={() => guardarAviso(aviso.trim() || null)} disabled={!aviso.trim() || trabajando}><Megaphone size={16} /> Publicar aviso</Btn>
                  {asm.aviso && <Btn onClick={() => guardarAviso(null)} disabled={trabajando}>Quitar aviso</Btn>}
                  <Btn onClick={notificar}><BellRing size={16} /> Notificar a todos</Btn>
                </div>
                {asm.aviso && asm.aviso_en && <p className="text-xs text-slate-500 font-semibold">Publicado a las {fmtHora(asm.aviso_en)}</p>}
              </div>
            </div>
          </Card>
        )}

        <Card>
          <Titulo icono={Vote} sub={activa ? "Resultados en vivo (solo los ves tú)" : "Abre una de las votaciones preparadas"}>Votación en curso</Titulo>
          {activa ? (
            <div className="space-y-4">
              <div><p className="text-base font-extrabold text-slate-800 leading-snug">{activa.titulo}</p>
                <div className="flex flex-wrap gap-1.5 mt-1.5">{activa.secreta && <Chip color="#8b5cf6"><Lock size={11} /> Secreta</Chip>}{activa.cierra_en && <Chip color="#f59e0b">Cierra {fmtHora(activa.cierra_en)}</Chip>}</div></div>
              <ResultadosAdmin r={activa.resultados} v={activa} acento={acento} />
              <div className="flex flex-wrap gap-2"><Btn variante="primario" acento={acento} onClick={() => cerrarVot(activa.id)}>Cerrar votación</Btn><Btn onClick={() => irA("votaciones")}>Registrar votos presenciales</Btn></div>
            </div>
          ) : (
            <div className="space-y-2">
              {(panel?.votaciones.filter(v => v.estado === "BORRADOR") ?? []).map(v => (
                <div key={v.id} className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
                  <span className="flex-1 text-sm font-semibold text-slate-800 leading-snug">{v.titulo}</span>
                  {enVivo ? <Btn chico variante="primario" acento={acento} onClick={() => abrirVot(v.id)}>Abrir</Btn> : <Chip color="#64748b">Borrador</Chip>}
                </div>
              ))}
              {!panel?.votaciones.some(v => v.estado === "BORRADOR") && <p className="text-sm text-slate-500 py-2">No hay votaciones pendientes. Prepárala en la pestaña <button onClick={() => irA("votaciones")} className="font-extrabold underline">Votaciones</button>.</p>}
              {!enVivo && <p className="text-xs text-slate-500">Podrás abrirlas cuando la asamblea esté en curso.</p>}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
