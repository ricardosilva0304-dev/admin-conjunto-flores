"use client";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { TabProps } from "./AdminAsamblea";
import { MAYORIAS, BASES, type MayoriaId, type BaseCalculo, type TipoVotacion, type VotacionAdmin, type UnidadAdmin, cuentaRegresiva, fmtCoef } from "@/lib/asamblea";
import { Card, Titulo, Btn, Chip, Campo, inputCls, textareaCls, Modal, Interruptor, Vacio, Barra } from "./ui";
import ResultadosAdmin from "./ResultadosAdmin";
import { Vote, Plus, Play, Square, Pencil, Trash2, Lock, Users, X, Search, ClipboardList, Timer } from "lucide-react";

const TIPOS: Record<TipoVotacion, { label: string; desc: string }> = {
  aprobacion: { label: "Aprobación (Sí / No)", desc: "Aprobar o no una propuesta: presupuesto, estados financieros, reformas…" },
  opcion: { label: "Elegir una opción", desc: "Varias alternativas; gana una (ej. empresa de vigilancia)." },
  eleccion: { label: "Elección de personas", desc: "Se eligen varios cargos (consejo, comité de convivencia, revisor fiscal)." },
};

export default function TabVotaciones({ asm, puntos, panel, acento, recargar }: TabProps) {
  const [form, setForm] = useState<VotacionAdmin | "nueva" | null>(null);
  const [abrir, setAbrir] = useState<VotacionAdmin | null>(null);
  const [presencial, setPresencial] = useState<VotacionAdmin | null>(null);
  const [detalle, setDetalle] = useState<VotacionAdmin | null>(null);
  const [, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick(x => x + 1), 1000); return () => clearInterval(t); }, []);
  const lista = panel?.votaciones ?? [];
  const bloqueado = asm.estado === "FINALIZADA" || asm.estado === "CANCELADA";

  async function cerrar(v: VotacionAdmin) {
    if (!confirm("¿Cerrar la votación ahora? Ya no se recibirán más votos.")) return;
    const { data } = await supabase.rpc("admin_votacion_estado", { p_vot: v.id, p_nuevo: "CERRADA" });
    if (!data?.ok) alert(data?.mensaje ?? "No se pudo cerrar."); recargar();
  }
  async function eliminar(v: VotacionAdmin) {
    if (!confirm(`¿Eliminar la votación “${v.titulo}”?`)) return;
    const { error } = await supabase.from("asamblea_votaciones").delete().eq("id", v.id);
    if (error) alert("No se pudo eliminar: " + error.message); recargar();
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <Card>
        <Titulo icono={Vote} sub="Prepara las votaciones y ábrelas una por una durante la asamblea"
          derecha={!bloqueado ? <Btn variante="primario" acento={acento} onClick={() => setForm("nueva")}><Plus size={16} /> Nueva votación</Btn> : undefined}>Votaciones</Titulo>
        {lista.length === 0 ? <Vacio icono={Vote} titulo="Aún no hay votaciones" texto="Crea las propuestas que se someterán a votación: aprobación del presupuesto, elección del consejo, etc." /> : (
          <div className="space-y-4">
            {lista.map((v, i) => <TarjetaVotacion key={v.id} v={v} n={i + 1} asm={asm} acento={acento} puntoTitulo={puntos.find(p => p.id === v.punto_id)?.titulo}
              onEditar={() => setForm(v)} onEliminar={() => eliminar(v)} onAbrir={() => setAbrir(v)} onCerrar={() => cerrar(v)} onPresencial={() => setPresencial(v)} onDetalle={() => setDetalle(v)} />)}
          </div>
        )}
      </Card>
      {form && <FormVotacion asmId={asm.id} puntos={puntos} existente={form === "nueva" ? null : form} siguiente={(lista[lista.length - 1]?.orden ?? 0) + 1} acento={acento} onClose={() => setForm(null)} onListo={() => { setForm(null); recargar(); }} />}
      {abrir && <AbrirModal v={abrir} acento={acento} onClose={() => setAbrir(null)} onListo={() => { setAbrir(null); recargar(); }} />}
      {presencial && <VotosPresenciales v={presencial} unidades={panel?.unidades ?? []} acento={acento} recargar={recargar} onClose={() => setPresencial(null)} />}
      {detalle && <DetalleVotos v={detalle} onClose={() => setDetalle(null)} />}
    </div>
  );
}

function TarjetaVotacion({ v, n, asm, acento, puntoTitulo, onEditar, onEliminar, onAbrir, onCerrar, onPresencial, onDetalle }: {
  v: VotacionAdmin; n: number; asm: TabProps["asm"]; acento: string; puntoTitulo?: string;
  onEditar: () => void; onEliminar: () => void; onAbrir: () => void; onCerrar: () => void; onPresencial: () => void; onDetalle: () => void;
}) {
  const restante = v.estado === "ABIERTA" && v.cierra_en ? new Date(v.cierra_en).getTime() - Date.now() : null;
  const col = v.estado === "ABIERTA" ? "#10b981" : v.estado === "CERRADA" ? "#8b5cf6" : "#64748b";
  const pend = v.resultados.unidades_habiles_presentes - v.resultados.total_votantes;
  return (
    <div className="rounded-2xl border-2 p-4 sm:p-5 space-y-4" style={{ borderColor: v.estado === "ABIERTA" ? acento : "#e2e8f0", backgroundColor: v.estado === "ABIERTA" ? acento + "0d" : undefined }}>
      <div className="flex flex-wrap items-start gap-3">
        <span className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 font-extrabold flex items-center justify-center shrink-0">{n}</span>
        <div className="min-w-0 flex-1 basis-60">
          <h4 className="text-base font-extrabold text-slate-800 leading-snug">{v.titulo}</h4>
          {v.descripcion && <p className="text-sm text-slate-500 mt-0.5 leading-snug whitespace-pre-line">{v.descripcion}</p>}
          <div className="flex flex-wrap gap-1.5 mt-2">
            <Chip color={col}>{v.estado === "ABIERTA" && <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />}{v.estado === "BORRADOR" ? "Preparada" : v.estado === "ABIERTA" ? "Abierta" : "Cerrada"}</Chip>
            <Chip color="#3b82f6">{TIPOS[v.tipo].label.split(" (")[0]}</Chip>
            <Chip color="#64748b">{MAYORIAS[v.mayoria]?.label}</Chip>
            {v.secreta && <Chip color="#8b5cf6"><Lock size={11} /> Secreta</Chip>}
            {restante != null && restante > 0 && <Chip color="#f59e0b"><Timer size={11} /> {cuentaRegresiva(restante)}</Chip>}
            {puntoTitulo && <Chip color="#64748b">Punto: {puntoTitulo.slice(0, 28)}{puntoTitulo.length > 28 ? "…" : ""}</Chip>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          {v.estado === "BORRADOR" && <>
            <Btn variante="primario" acento={acento} onClick={onAbrir} disabled={asm.estado !== "EN_CURSO"} title={asm.estado !== "EN_CURSO" ? "Inicia la asamblea para abrir votaciones" : ""}><Play size={15} /> Abrir</Btn>
            <Btn onClick={onEditar} chico><Pencil size={14} /> Editar</Btn><Btn variante="peligro" onClick={onEliminar} chico><Trash2 size={14} /></Btn></>}
          {v.estado === "ABIERTA" && <><Btn onClick={onPresencial}><ClipboardList size={15} /> Votos presenciales</Btn><Btn variante="primario" acento={acento} onClick={onCerrar}><Square size={14} /> Cerrar</Btn></>}
          {v.estado === "CERRADA" && <>{!v.secreta && <Btn onClick={onDetalle} chico><Users size={14} /> Detalle por unidad</Btn>}{v.secreta && <Btn onClick={onDetalle} chico><Users size={14} /> Quién votó</Btn>}</>}
        </div>
      </div>

      {v.estado === "BORRADOR" ? (
        <ul className="grid gap-1.5 sm:grid-cols-2">{v.opciones.map(o => <li key={o.id} className="text-sm font-semibold text-slate-600 bg-white rounded-lg border border-slate-200 px-3 py-2">{o.texto}</li>)}</ul>
      ) : (
        <>
          {v.estado === "ABIERTA" && (
            <div><div className="flex justify-between text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1"><span>Votos recibidos</span><span>{v.resultados.total_votantes} de {v.resultados.unidades_habiles_presentes} · faltan {Math.max(0, pend)}</span></div>
              <Barra pct={v.resultados.participacion_pct} color={acento} /></div>
          )}
          <ResultadosAdmin r={v.resultados} v={v} acento={acento} />
        </>
      )}
    </div>
  );
}

// ───────────── Crear / editar ─────────────
function FormVotacion({ asmId, puntos, existente, siguiente, acento, onClose, onListo }: {
  asmId: number; puntos: TabProps["puntos"]; existente: VotacionAdmin | null; siguiente: number; acento: string; onClose: () => void; onListo: () => void;
}) {
  const e = existente;
  const [f, setF] = useState({
    titulo: e?.titulo ?? "", descripcion: e?.descripcion ?? "", tipo: (e?.tipo ?? "aprobacion") as TipoVotacion,
    mayoria: (e?.mayoria ?? "SIMPLE") as MayoriaId, umbral: e?.umbral_pct ?? 50, base: (e?.base ?? "presentes") as BaseCalculo,
    secreta: e?.secreta ?? false, max: e?.max_selecciones ?? 1, blanco: e?.permite_blanco ?? true, punto: e?.punto_id ? String(e.punto_id) : "",
  });
  const [ops, setOps] = useState<string[]>(e ? e.opciones.filter(o => !o.es_blanco && e.tipo !== "aprobacion").map(o => o.texto) : ["", ""]);
  const [guardando, setGuardando] = useState(false);

  function setTipo(t: TipoVotacion) {
    const m: MayoriaId = t === "eleccion" ? "NINGUNA" : t === "aprobacion" ? "SIMPLE" : "NINGUNA";
    setF(p => ({ ...p, tipo: t, mayoria: m, umbral: MAYORIAS[m].umbral, base: MAYORIAS[m].base, secreta: t === "eleccion" ? true : p.secreta, max: t === "eleccion" ? Math.max(2, p.max) : 1 }));
  }
  function setMayoria(m: MayoriaId) { setF(p => ({ ...p, mayoria: m, umbral: m === "PERSONALIZADA" ? p.umbral : MAYORIAS[m].umbral, base: m === "PERSONALIZADA" ? p.base : MAYORIAS[m].base })); }

  async function guardar() {
    if (!f.titulo.trim()) return alert("Escribe el título de la votación.");
    const limpias = ops.map(o => o.trim()).filter(Boolean);
    if (f.tipo !== "aprobacion" && limpias.length < 2) return alert("Agrega al menos 2 opciones.");
    if (f.tipo === "eleccion" && f.max > limpias.length) return alert("El máximo de selecciones no puede superar el número de opciones.");
    setGuardando(true);
    const datos = {
      titulo: f.titulo.trim(), descripcion: f.descripcion.trim() || null, tipo: f.tipo, mayoria: f.mayoria, umbral_pct: f.umbral, base: f.base,
      secreta: f.secreta, max_selecciones: f.tipo === "eleccion" ? f.max : 1, permite_blanco: f.tipo === "aprobacion" ? true : f.blanco, punto_id: f.punto ? Number(f.punto) : null,
    };
    let id = e?.id;
    if (e) {
      const { error } = await supabase.from("asamblea_votaciones").update(datos).eq("id", e.id);
      if (error) { setGuardando(false); return alert("No se pudo guardar: " + error.message); }
      if (f.tipo !== "aprobacion") await supabase.from("asamblea_opciones").delete().eq("votacion_id", e.id).eq("es_blanco", false);
      if (f.tipo !== "aprobacion") {
        const hayBlanco = e.opciones.some(o => o.es_blanco);
        if (f.blanco && !hayBlanco) await supabase.from("asamblea_opciones").insert({ votacion_id: e.id, orden: 999, texto: "Voto en blanco", es_blanco: true });
        if (!f.blanco && hayBlanco) await supabase.from("asamblea_opciones").delete().eq("votacion_id", e.id).eq("es_blanco", true);
      }
    } else {
      const { data, error } = await supabase.from("asamblea_votaciones").insert({ ...datos, asamblea_id: asmId, orden: siguiente }).select("id").single();
      if (error || !data) { setGuardando(false); return alert("No se pudo crear: " + (error?.message ?? "")); }
      id = data.id;
    }
    if (f.tipo !== "aprobacion" && id) {
      const { error } = await supabase.from("asamblea_opciones").insert(limpias.map((t, i) => ({ votacion_id: id, orden: i + 1, texto: t })));
      if (error) { setGuardando(false); return alert("No se pudieron guardar las opciones: " + error.message); }
    }
    setGuardando(false); onListo();
  }

  return (
    <Modal titulo={e ? "Editar votación" : "Nueva votación"} onClose={onClose} ancho="max-w-3xl" pie={<><Btn onClick={onClose}>Cancelar</Btn><Btn variante="primario" acento={acento} onClick={guardar} cargando={guardando}>{e ? "Guardar cambios" : "Crear votación"}</Btn></>}>
      <div className="space-y-5">
        <Campo label="Pregunta o propuesta"><input className={inputCls} value={f.titulo} onChange={ev => setF({ ...f, titulo: ev.target.value })} placeholder="Ej.: ¿Aprueba el presupuesto de 2027?" /></Campo>
        <Campo label="Detalle (opcional)"><textarea className={textareaCls} rows={3} value={f.descripcion} onChange={ev => setF({ ...f, descripcion: ev.target.value })} placeholder="Contexto de la propuesta, valor de la cuota, etc." /></Campo>
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">Tipo de votación</p>
          <div className="grid gap-2 sm:grid-cols-3">{(Object.keys(TIPOS) as TipoVotacion[]).map(t => (
            <button key={t} type="button" onClick={() => !e && setTipo(t)} disabled={!!e} className="text-left rounded-xl border-2 p-3 transition-all disabled:cursor-not-allowed" style={f.tipo === t ? { borderColor: acento, backgroundColor: acento + "14" } : { borderColor: "#e2e8f0" }}>
              <p className="text-sm font-extrabold text-slate-800">{TIPOS[t].label}</p><p className="text-xs text-slate-500 mt-0.5 leading-snug">{TIPOS[t].desc}</p></button>))}</div>
        </div>
        {f.tipo !== "aprobacion" && (
          <div className="space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">{f.tipo === "eleccion" ? "Candidatos" : "Opciones"}</p>
            {ops.map((o, i) => (
              <div key={i} className="flex gap-2"><input className={inputCls} value={o} onChange={ev => setOps(ops.map((x, k) => (k === i ? ev.target.value : x)))} placeholder={f.tipo === "eleccion" ? `Candidato ${i + 1} (nombre y unidad)` : `Opción ${i + 1}`} />
                {ops.length > 2 && <button onClick={() => setOps(ops.filter((_, k) => k !== i))} aria-label="Quitar" className="w-11 h-11 shrink-0 rounded-xl text-slate-400 hover:bg-slate-100 flex items-center justify-center"><X size={16} /></button>}</div>
            ))}
            <Btn chico onClick={() => setOps([...ops, ""])}><Plus size={14} /> Agregar {f.tipo === "eleccion" ? "candidato" : "opción"}</Btn>
            {f.tipo === "eleccion" && <Campo label="¿Cuántos se eligen?" className="max-w-[14rem]" hint="Ej.: 5 para un consejo de 5 miembros. Cada unidad puede marcar hasta ese número."><input type="number" min={1} max={ops.length} className={inputCls} value={f.max} onChange={ev => setF({ ...f, max: Math.max(1, parseInt(ev.target.value) || 1) })} /></Campo>}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo label="Mayoría requerida" hint={MAYORIAS[f.mayoria].desc}>
            <select className={inputCls} value={f.mayoria} onChange={ev => setMayoria(ev.target.value as MayoriaId)}>{(Object.keys(MAYORIAS) as MayoriaId[]).filter(m => f.tipo === "aprobacion" ? m !== "NINGUNA" : true).map(m => <option key={m} value={m}>{MAYORIAS[m].label}</option>)}</select></Campo>
          <Campo label="Punto del orden del día" hint="Opcional."><select className={inputCls} value={f.punto} onChange={ev => setF({ ...f, punto: ev.target.value })}><option value="">— Ninguno —</option>{puntos.map(p => <option key={p.id} value={p.id}>{p.titulo}</option>)}</select></Campo>
          {f.mayoria === "PERSONALIZADA" && <>
            <Campo label="Porcentaje requerido"><input type="number" min={1} max={100} className={inputCls} value={f.umbral} onChange={ev => setF({ ...f, umbral: Math.min(100, Math.max(0, parseFloat(ev.target.value) || 0)) })} /></Campo>
            <Campo label="Se calcula sobre"><select className={inputCls} value={f.base} onChange={ev => setF({ ...f, base: ev.target.value as BaseCalculo })}>{(Object.keys(BASES) as BaseCalculo[]).map(b => <option key={b} value={b}>{BASES[b]}</option>)}</select></Campo></>}
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 divide-y divide-slate-200">
          <Interruptor acento={acento} activo={f.secreta} onChange={v => setF({ ...f, secreta: v })} etiqueta="Voto secreto" desc="Nadie (ni la administración) podrá saber qué votó cada unidad. Recomendado en elecciones de personas." />
          {f.tipo !== "aprobacion" && <Interruptor acento={acento} activo={f.blanco} onChange={v => setF({ ...f, blanco: v })} etiqueta="Permitir voto en blanco" />}
        </div>
      </div>
    </Modal>
  );
}

function AbrirModal({ v, acento, onClose, onListo }: { v: VotacionAdmin; acento: string; onClose: () => void; onListo: () => void }) {
  const [min, setMin] = useState(0); const [trab, setTrab] = useState(false);
  async function abrir() {
    setTrab(true);
    const cierra = min > 0 ? new Date(Date.now() + min * 60000).toISOString() : null;
    await supabase.from("asamblea_votaciones").update({ cierra_en: cierra }).eq("id", v.id);
    const { data } = await supabase.rpc("admin_votacion_estado", { p_vot: v.id, p_nuevo: "ABIERTA" });
    setTrab(false);
    if (!data?.ok) { alert(data?.mensaje ?? "No se pudo abrir."); return; }
    onListo();
  }
  return (
    <Modal titulo="Abrir votación" onClose={onClose} ancho="max-w-md" pie={<><Btn onClick={onClose}>Cancelar</Btn><Btn variante="primario" acento={acento} onClick={abrir} cargando={trab}><Play size={15} /> Abrir ahora</Btn></>}>
      <p className="text-base font-extrabold text-slate-800 leading-snug mb-1">{v.titulo}</p>
      <p className="text-sm text-slate-500 mb-4">Los residentes con asistencia registrada recibirán un aviso y podrán votar desde su portal.</p>
      <Campo label="Cierre automático" hint="Si eliges un tiempo, la votación se cierra sola. Siempre puedes cerrarla antes.">
        <select className={inputCls} value={min} onChange={e => setMin(Number(e.target.value))}><option value={0}>Lo cierro yo manualmente</option>{[2, 5, 10, 15, 30].map(m => <option key={m} value={m}>A los {m} minutos</option>)}</select></Campo>
    </Modal>
  );
}

// ───────────── Votos presenciales (registro manual) ─────────────
function VotosPresenciales({ v, unidades, acento, recargar, onClose }: { v: VotacionAdmin; unidades: UnidadAdmin[]; acento: string; recargar: () => Promise<void>; onClose: () => void }) {
  const [q, setQ] = useState(""); const [ocupado, setOcupado] = useState<number | null>(null);
  const [sel, setSel] = useState<Record<number, number[]>>({});
  const pend = useMemo(() => unidades.filter(u => u.presente && u.habilitado && !v.votaron_ids.includes(u.id) && (!q || `${u.unidad} ${u.nombre}`.toLowerCase().includes(q.toLowerCase()))), [unidades, v.votaron_ids, q]);
  const multiple = v.max_selecciones > 1;
  async function votar(u: UnidadAdmin, opciones: number[]) {
    const txt = opciones.map(id => v.opciones.find(o => o.id === id)?.texto).join(", ");
    if (!confirm(`Registrar el voto de ${u.unidad}${v.secreta ? "" : `: ${txt}`}?\nNo se puede deshacer.`)) return;
    setOcupado(u.id);
    const { data } = await supabase.rpc("admin_asamblea_votar", { p_vot: v.id, p_unidad: u.id, p_opciones: opciones });
    setOcupado(null);
    if (!data?.ok) alert(data?.mensaje ?? "No se pudo registrar."); else setSel(p => ({ ...p, [u.id]: [] }));
    recargar();
  }
  function alternar(u: UnidadAdmin, id: number) {
    const o = v.opciones.find(x => x.id === id)!; const act = sel[u.id] ?? [];
    let n = act.includes(id) ? act.filter(x => x !== id) : o.es_blanco ? [id] : [...act.filter(x => !v.opciones.find(y => y.id === x)?.es_blanco), id];
    if (n.filter(x => !v.opciones.find(y => y.id === x)?.es_blanco).length > v.max_selecciones) n = act;
    setSel(p => ({ ...p, [u.id]: n }));
  }
  return (
    <Modal titulo="Votos presenciales" onClose={onClose} ancho="max-w-3xl">
      <p className="text-sm font-extrabold text-slate-800 leading-snug">{v.titulo}</p>
      <p className="text-xs text-slate-500 mt-1 mb-4 leading-snug">Registra el voto de quienes votan en el salón (mano alzada, papeleta). Solo aparecen unidades presentes, con voto y que aún no han votado. {v.secreta && "La votación es secreta: solo se guarda que la unidad votó, no qué eligió."}</p>
      <div className="relative mb-3"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar unidad o nombre" className={`${inputCls} pl-9`} /></div>
      <p className="text-xs font-bold text-slate-500 mb-2">{pend.length} unidades pendientes</p>
      <ul className="space-y-2">
        {pend.map(u => (
          <li key={u.id} className="rounded-xl border border-slate-200 p-3">
            <p className="text-sm font-extrabold text-slate-800">{u.unidad} <span className="font-semibold text-slate-500">· {u.nombre}</span>{u.representante_unidad && <span className="text-xs text-blue-600"> · representada por {u.representante_unidad}</span>}</p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {v.opciones.map(o => multiple
                ? <button key={o.id} onClick={() => alternar(u, o.id)} className="h-9 px-3 rounded-lg text-xs font-bold border-2" style={(sel[u.id] ?? []).includes(o.id) ? { borderColor: acento, backgroundColor: acento + "22" } : { borderColor: "#e2e8f0" }}>{o.texto}</button>
                : <Btn key={o.id} chico disabled={ocupado === u.id} onClick={() => votar(u, [o.id])}>{o.texto}</Btn>)}
              {multiple && <Btn chico variante="primario" acento={acento} disabled={ocupado === u.id || !(sel[u.id]?.length)} onClick={() => votar(u, sel[u.id] ?? [])}>Registrar</Btn>}
            </div>
          </li>
        ))}
        {pend.length === 0 && <li className="text-sm text-slate-500 text-center py-8">No hay unidades pendientes por votar.</li>}
      </ul>
    </Modal>
  );
}

function DetalleVotos({ v, onClose }: { v: VotacionAdmin; onClose: () => void }) {
  const [filas, setFilas] = useState<any[] | null>(null);
  useEffect(() => { supabase.rpc("admin_asamblea_votos_detalle", { p_vot: v.id }).then(({ data }) => setFilas(data ?? [])); }, [v.id]);
  return (
    <Modal titulo={v.secreta ? "Quién votó (voto secreto)" : "Detalle del voto por unidad"} onClose={onClose} ancho="max-w-3xl">
      <p className="text-sm font-extrabold text-slate-800 mb-3">{v.titulo}</p>
      {v.secreta && <p className="text-xs text-slate-500 mb-3 leading-snug">Voto secreto: solo se muestra qué unidades votaron, nunca qué eligieron.</p>}
      {!filas ? <p className="text-sm text-slate-500 py-8 text-center">Cargando…</p> : (
        <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-[55vh] overflow-y-auto">
          {filas.map(f => (
            <div key={f.residente_id} className="px-3.5 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="w-16 text-sm font-extrabold text-slate-800">{f.unidad}</span><span className="flex-1 basis-40 text-sm text-slate-600 truncate">{f.nombre}</span>
              <span className="text-sm font-bold text-slate-800">{f.opciones ? f.opciones.join(", ") : "—"}</span>
              <span className="text-xs text-slate-400 tabular-nums">{fmtCoef(f.peso)}{f.via === "admin" ? " · presencial" : f.emitido_por && f.emitido_por !== f.unidad ? ` · por poder (${f.emitido_por})` : ""}</span>
            </div>
          ))}
          {filas.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Nadie votó.</p>}
        </div>
      )}
    </Modal>
  );
}
