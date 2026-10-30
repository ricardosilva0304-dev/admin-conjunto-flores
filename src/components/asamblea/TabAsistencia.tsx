"use client";
import { useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { TabProps } from "./AdminAsamblea";
import type { UnidadAdmin, PoderAdmin } from "@/lib/asamblea";
import { fmtPct, fmtCoef, fmtHora } from "@/lib/asamblea";
import { Card, Titulo, Btn, Chip, Barra, Campo, inputCls, textareaCls, Modal, Vacio } from "./ui";
import { UserCheck, Search, UserX, Lock, Unlock, Hand, Plus, Check, X, ShieldAlert, RotateCcw } from "lucide-react";

type Filtro = "todos" | "presentes" | "ausentes" | "sinvoto" | "poder";

export default function TabAsistencia({ asm, panel, acento, recargar }: TabProps) {
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [ocupado, setOcupado] = useState<number | null>(null);
  const [poderModal, setPoderModal] = useState(false);
  const unidades = panel?.unidades ?? [];
  const qm = panel?.quorum;
  const puedeRegistrar = asm.estado === "CONVOCADA" || asm.estado === "EN_CURSO";

  const lista = useMemo(() => unidades.filter(u => {
    if (q && !`${u.unidad} ${u.torre} ${u.apartamento} ${u.nombre}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (filtro === "presentes") return u.presente;
    if (filtro === "ausentes") return !u.presente;
    if (filtro === "sinvoto") return !u.habilitado;
    if (filtro === "poder") return !!u.poder_id || !!u.representante_id;
    return true;
  }), [unidades, q, filtro]);

  const cuenta = (f: Filtro) => unidades.filter(u => f === "presentes" ? u.presente : f === "ausentes" ? !u.presente : f === "sinvoto" ? !u.habilitado : f === "poder" ? (!!u.poder_id || !!u.representante_id) : true).length;

  async function marcar(u: UnidadAdmin, presente: boolean) {
    setOcupado(u.id);
    const { data } = await supabase.rpc("admin_asamblea_asistencia", { p_asm: asm.id, p_residente_id: u.id, p_presente: presente, p_medio: u.poder_id ? "Poder" : "Presencial", p_representante_id: null });
    setOcupado(null);
    if (!data?.ok) alert(data?.mensaje ?? "No se pudo registrar."); recargar();
  }
  async function alternarVoto(u: UnidadAdmin) {
    setOcupado(u.id);
    if (u.override) {
      await supabase.from("asamblea_habilitaciones").delete().eq("asamblea_id", asm.id).eq("residente_id", u.id);
    } else {
      const quiereHabilitar = !u.habilitado;
      const motivo = prompt(quiereHabilitar ? `Habilitar el voto de ${u.unidad} aunque tenga pagos vencidos. Motivo (queda registrado):` : `Quitar el derecho a voto de ${u.unidad}. Motivo (queda registrado):`, quiereHabilitar ? "Se puso al día en la asamblea" : "");
      if (motivo === null) { setOcupado(null); return; }
      await supabase.from("asamblea_habilitaciones").upsert({ asamblea_id: asm.id, residente_id: u.id, habilitado: quiereHabilitar, motivo: motivo.trim() || null }, { onConflict: "asamblea_id,residente_id" });
    }
    setOcupado(null); recargar();
  }
  async function resolver(p: PoderAdmin, aprobar: boolean) {
    const nota = aprobar ? null : prompt("Motivo del rechazo (opcional):", "") ?? null;
    if (!aprobar && nota === null) return;
    const { data } = await supabase.rpc("admin_asamblea_resolver_poder", { p_id: p.id, p_aprobar: aprobar, p_nota: nota });
    if (!data?.ok) alert(data?.mensaje ?? "No se pudo resolver."); recargar();
  }

  const filtros: [Filtro, string][] = [["todos", "Todas"], ["presentes", "Presentes"], ["ausentes", "Ausentes"], ["sinvoto", "Sin voto"], ["poder", "Con poder"]];
  const poderesPend = panel?.poderes.filter(p => p.estado === "PENDIENTE") ?? [];
  const poderesOtros = panel?.poderes.filter(p => p.estado !== "PENDIENTE") ?? [];

  return (
    <div className="space-y-4 sm:space-y-5">
      {qm && (
        <Card>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mb-3">
            <p className="text-sm font-extrabold text-slate-800">Quórum {fmtPct(qm.pct, 2)} <span className="text-slate-400 font-semibold">/ {fmtPct(qm.requerido, 2)} requerido</span></p>
            <Chip color={qm.cumple ? "#10b981" : "#f59e0b"}>{qm.cumple ? "Hay quórum" : "Sin quórum"}</Chip>
            <p className="text-xs font-semibold text-slate-500">{qm.unidades_presentes} presentes · {qm.unidades_habiles_presentes} con voto · {qm.total_unidades - qm.unidades_presentes} ausentes</p>
          </div>
          <Barra pct={qm.pct} color={qm.cumple ? "#10b981" : "#f59e0b"} marca={qm.requerido} alto="h-3.5" />
        </Card>
      )}

      <Card pad={false}>
        <div className="p-4 sm:p-5 pb-3">
          <Titulo icono={UserCheck} sub={puedeRegistrar ? "Registra quién está presente (entrada del salón o reunión virtual)" : "La asamblea no admite cambios de asistencia"}>Asistencia por unidad</Titulo>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[13rem]"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar unidad (ej. T5-402) o nombre" className={`${inputCls} pl-9`} /></div>
            <div className="flex gap-1.5 flex-wrap">
              {filtros.map(([id, label]) => (
                <button key={id} onClick={() => setFiltro(id)} className="h-9 px-3 rounded-lg text-xs font-extrabold border transition-all"
                  style={filtro === id ? { backgroundColor: acento, borderColor: acento, color: "#fff" } : { borderColor: "#e2e8f0", color: "#64748b" }}>{label} <span className="opacity-70">{cuenta(id)}</span></button>
              ))}
            </div>
          </div>
        </div>
        <div className="divide-y divide-slate-100 border-t border-slate-100 max-h-[62vh] overflow-y-auto">
          {lista.length === 0 && <div className="py-10 text-center text-sm text-slate-500">Sin resultados.</div>}
          {lista.map(u => (
            <div key={u.id} className={`px-4 sm:px-5 py-3 flex flex-wrap items-center gap-x-4 gap-y-2 ${u.presente ? "bg-emerald-50/40" : ""}`}>
              <div className="w-20 shrink-0 text-sm font-extrabold text-slate-800">{u.unidad}</div>
              <div className="min-w-0 flex-1 basis-40">
                <p className="text-sm font-semibold text-slate-700 truncate">{u.nombre}</p>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {u.presente ? <Chip color="#10b981">Presente · {u.medio}{u.ingreso_en ? ` ${fmtHora(u.ingreso_en)}` : ""}</Chip> : <Chip color="#94a3b8">Ausente</Chip>}
                  {!u.habilitado && <Chip color="#ef4444"><Lock size={11} /> Sin voto</Chip>}
                  {u.habilitado && u.override && <Chip color="#8b5cf6"><Unlock size={11} /> Voto habilitado</Chip>}
                  {u.en_mora && u.habilitado && !u.override && <Chip color="#f59e0b">En mora</Chip>}
                  {u.poder_id && <Chip color="#8b5cf6"><Hand size={11} /> Poder → {u.poder_externo ?? panel?.unidades.find(x => x.id === u.poder_a)?.unidad}</Chip>}
                  {u.representante_unidad && <Chip color="#3b82f6">Representa: {u.representante_unidad}</Chip>}
                </div>
              </div>
              {asm.modo_peso === "coeficiente" && <div className="text-xs font-bold text-slate-500 tabular-nums w-20 text-right shrink-0">{u.coeficiente == null ? <span className="text-rose-500">sin coef.</span> : `${fmtCoef(u.coeficiente)}%`}</div>}
              <div className="flex gap-1.5 shrink-0 ml-auto">
                {(u.en_mora || u.override || !u.habilitado) && <Btn chico variante="suave" disabled={ocupado === u.id} onClick={() => alternarVoto(u)} title={u.override ? "Quitar excepción" : u.habilitado ? "Quitar voto" : "Habilitar voto"}>{u.override ? <><RotateCcw size={13} /> Quitar excepción</> : u.habilitado ? <><Lock size={13} /> Quitar voto</> : <><Unlock size={13} /> Habilitar voto</>}</Btn>}
                {puedeRegistrar && (u.presente
                  ? <Btn chico variante="suave" disabled={ocupado === u.id} onClick={() => marcar(u, false)}><UserX size={14} /> Retirar</Btn>
                  : <Btn chico variante="primario" acento={acento} disabled={ocupado === u.id} onClick={() => marcar(u, true)}><UserCheck size={14} /> Registrar</Btn>)}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <Titulo icono={Hand} sub={asm.permitir_poderes ? `Cada apoderado puede representar ${asm.max_poderes > 0 ? `hasta ${asm.max_poderes} unidades` : "las unidades que se autoricen"}` : "Los poderes están deshabilitados para esta asamblea"}
          derecha={asm.permitir_poderes && puedeRegistrar ? <Btn onClick={() => setPoderModal(true)}><Plus size={15} /> Registrar poder</Btn> : undefined}>Poderes</Titulo>
        {(panel?.poderes.length ?? 0) === 0 ? <Vacio icono={Hand} titulo="Sin poderes" texto="Los residentes pueden darlos desde el portal; también puedes registrarlos tú (por ejemplo, un poder escrito de un propietario ausente)." /> : (
          <ul className="space-y-2">
            {[...poderesPend, ...poderesOtros].map(p => (
              <li key={p.id} className={`rounded-xl border p-3.5 flex flex-wrap items-center gap-3 ${p.estado === "PENDIENTE" ? "border-amber-200 bg-amber-50/50" : "border-slate-200"}`}>
                <div className="min-w-0 flex-1 basis-56 text-sm"><p className="font-extrabold text-slate-800">{p.otorgante}</p><p className="text-slate-500 font-semibold">da poder a <span className="text-slate-800 font-extrabold">{p.apoderado}</span></p>
                  {p.nota && <p className="text-xs text-slate-500 mt-0.5">{p.nota}</p>}</div>
                <Chip color={p.estado === "APROBADO" ? "#10b981" : p.estado === "PENDIENTE" ? "#f59e0b" : "#94a3b8"}>{p.estado === "PENDIENTE" ? "Por aprobar" : p.estado === "APROBADO" ? "Aprobado" : p.estado === "RECHAZADO" ? "Rechazado" : "Revocado"}</Chip>
                <span className="text-[11px] text-slate-400 font-semibold">{p.creado_por === "admin" ? "Registrado por admin" : "Desde el portal"}</span>
                {p.estado === "PENDIENTE" && <div className="flex gap-2"><Btn chico variante="ok" onClick={() => resolver(p, true)}><Check size={14} /> Aprobar</Btn><Btn chico variante="peligro" onClick={() => resolver(p, false)}><X size={14} /> Rechazar</Btn></div>}
                {p.estado === "APROBADO" && puedeRegistrar && <Btn chico variante="peligro" onClick={() => resolver(p, false)}>Anular</Btn>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {poderModal && <PoderManual asmId={asm.id} unidades={unidades} acento={acento} onClose={() => setPoderModal(false)} onListo={() => { setPoderModal(false); recargar(); }} />}
      {unidades.some(u => !u.habilitado) && asm.restringir_mora && (
        <p className="text-xs text-slate-500 flex gap-2 leading-snug px-1"><ShieldAlert size={15} className="shrink-0 mt-0.5" /> Las unidades con pagos vencidos participan con voz pero sin voto (Ley 675, art. 37). Puedes habilitar una excepción, por ejemplo si se pone al día durante la asamblea; queda registrada con su motivo.</p>
      )}
    </div>
  );
}

function PoderManual({ asmId, unidades, acento, onClose, onListo }: { asmId: number; unidades: UnidadAdmin[]; acento: string; onClose: () => void; onListo: () => void }) {
  const [otorgante, setOtorgante] = useState("");
  const [tipo, setTipo] = useState<"unidad" | "externo">("unidad");
  const [apoderado, setApoderado] = useState("");
  const [nombre, setNombre] = useState(""); const [doc, setDoc] = useState(""); const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const libres = unidades.filter(u => !u.poder_id && !u.presente);
  async function guardar() {
    if (!otorgante) return alert("Elige la unidad que otorga el poder.");
    if (tipo === "unidad" && !apoderado) return alert("Elige la unidad del apoderado.");
    if (tipo === "externo" && !nombre.trim()) return alert("Escribe el nombre del apoderado.");
    setGuardando(true);
    const { error } = await supabase.from("asamblea_poderes").insert({
      asamblea_id: asmId, otorgante_id: Number(otorgante), apoderado_id: tipo === "unidad" ? Number(apoderado) : null,
      apoderado_externo: tipo === "externo" ? nombre.trim() : null, apoderado_documento: tipo === "externo" ? doc.trim() || null : null,
      estado: "APROBADO", creado_por: "admin", nota: nota.trim() || null, resuelto_en: new Date().toISOString(),
    });
    if (!error && tipo === "unidad" && unidades.find(u => u.id === Number(apoderado))?.presente) {
      await supabase.rpc("admin_asamblea_asistencia", { p_asm: asmId, p_residente_id: Number(otorgante), p_presente: true, p_medio: "Poder", p_representante_id: Number(apoderado) });
    }
    setGuardando(false);
    if (error) return alert(error.code === "23505" ? "Esa unidad ya tiene un poder activo." : "No se pudo guardar: " + error.message);
    onListo();
  }
  return (
    <Modal titulo="Registrar poder" onClose={onClose} pie={<><Btn onClick={onClose}>Cancelar</Btn><Btn variante="primario" acento={acento} onClick={guardar} cargando={guardando}>Registrar poder aprobado</Btn></>}>
      <div className="space-y-4">
        <Campo label="Unidad que otorga el poder" hint="Solo aparecen unidades ausentes y sin poder activo."><select className={inputCls} value={otorgante} onChange={e => setOtorgante(e.target.value)}><option value="">Selecciona…</option>{libres.map(u => <option key={u.id} value={u.id}>{u.unidad} · {u.nombre}</option>)}</select></Campo>
        <div className="grid grid-cols-2 gap-2">{(["unidad", "externo"] as const).map(t => <button key={t} onClick={() => setTipo(t)} className="h-11 rounded-xl text-sm font-bold border-2" style={tipo === t ? { borderColor: acento, backgroundColor: acento + "22", color: "#0f172a" } : { borderColor: "#e2e8f0", color: "#64748b" }}>{t === "unidad" ? "Otra unidad del conjunto" : "Persona externa"}</button>)}</div>
        {tipo === "unidad"
          ? <Campo label="Unidad del apoderado"><select className={inputCls} value={apoderado} onChange={e => setApoderado(e.target.value)}><option value="">Selecciona…</option>{unidades.filter(u => String(u.id) !== otorgante && !u.poder_id).map(u => <option key={u.id} value={u.id}>{u.unidad} · {u.nombre}</option>)}</select></Campo>
          : <div className="grid gap-4 sm:grid-cols-2"><Campo label="Nombre completo"><input className={inputCls} value={nombre} onChange={e => setNombre(e.target.value)} /></Campo><Campo label="Cédula"><input className={inputCls} value={doc} onChange={e => setDoc(e.target.value)} /></Campo>
            <p className="sm:col-span-2 text-xs text-slate-500 leading-snug">Un apoderado externo no tiene acceso al portal: registra la asistencia de la unidad representada y emite su voto desde <b>Votaciones › Registrar votos presenciales</b>.</p></div>}
        <Campo label="Nota (opcional)"><textarea className={textareaCls} rows={2} value={nota} onChange={e => setNota(e.target.value)} placeholder="Ej.: poder escrito con firma autenticada recibido el 25/10" /></Campo>
      </div>
    </Modal>
  );
}
