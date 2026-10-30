"use client";
import { useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { TabProps } from "./AdminAsamblea";
import { type AsambleaRow, localColAIso, isoALocalCol } from "@/lib/asamblea";
import { Card, Titulo, Btn, Campo, inputCls, textareaCls, Interruptor } from "./ui";
import CoeficientesModal from "./CoeficientesModal";
import { Settings, Save, FileText, Upload, Trash2, Percent, Paperclip, AlertTriangle } from "lucide-react";

export default function TabConfig({ asm, docs, acento, recargarBase, recargar, cambiarEstado, onEliminada }: TabProps & { onEliminada: () => void }) {
  const [f, setF] = useState({
    titulo: asm.titulo, tipo: asm.tipo, fecha: isoALocalCol(asm.fecha_inicio), modalidad: asm.modalidad, lugar: asm.lugar ?? "", enlace: asm.enlace_virtual ?? "",
    descripcion: asm.descripcion ?? "", modo_peso: asm.modo_peso, quorum: String(asm.quorum_minimo), restringir_mora: asm.restringir_mora, mora_en_quorum: asm.mora_en_quorum,
    permitir_poderes: asm.permitir_poderes, poderes_requieren_aprobacion: asm.poderes_requieren_aprobacion, max_poderes: String(asm.max_poderes),
    asistencia_desde_portal: asm.asistencia_desde_portal, mostrar_resultados: asm.mostrar_resultados,
  });
  const [guardando, setGuardando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [coef, setCoef] = useState(false);
  const [tituloDoc, setTituloDoc] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(p => ({ ...p, [k]: v }));
  const final = asm.estado === "FINALIZADA" || asm.estado === "CANCELADA";

  async function guardar() {
    if (!f.titulo.trim() || !f.fecha) return alert("El título y la fecha son obligatorios.");
    setGuardando(true);
    const cambios: Partial<AsambleaRow> = {
      titulo: f.titulo.trim(), tipo: f.tipo as any, fecha_inicio: localColAIso(f.fecha), modalidad: f.modalidad as any, lugar: f.lugar.trim() || null,
      enlace_virtual: f.enlace.trim() || null, descripcion: f.descripcion.trim() || null, modo_peso: f.modo_peso as any, quorum_minimo: Math.min(100, Math.max(0, parseFloat(f.quorum) || 0)),
      restringir_mora: f.restringir_mora, mora_en_quorum: f.mora_en_quorum, permitir_poderes: f.permitir_poderes, poderes_requieren_aprobacion: f.poderes_requieren_aprobacion,
      max_poderes: Math.max(0, parseInt(f.max_poderes) || 0), asistencia_desde_portal: f.modalidad === "Presencial" ? f.asistencia_desde_portal : true, mostrar_resultados: f.mostrar_resultados,
    };
    const { error } = await supabase.from("asambleas").update(cambios).eq("id", asm.id);
    setGuardando(false);
    if (error) return alert("No se pudo guardar: " + error.message);
    await Promise.all([recargarBase(), recargar()]);
  }

  async function subir(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return;
    if (file.size > 25 * 1024 * 1024) return alert("El archivo supera 25 MB.");
    setSubiendo(true);
    const seguro = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `asambleas/${asm.id}/${Date.now()}-${seguro}`;
    const { error: e1 } = await supabase.storage.from("portal-assets").upload(path, file, { upsert: false });
    if (e1) { setSubiendo(false); return alert("No se pudo subir el archivo: " + e1.message); }
    const { data } = supabase.storage.from("portal-assets").getPublicUrl(path);
    await supabase.from("asamblea_documentos").insert({ asamblea_id: asm.id, titulo: tituloDoc.trim() || file.name.replace(/\.[^.]+$/, ""), url: data.publicUrl, nombre: seguro, tamano: file.size, orden: docs.length + 1 });
    setTituloDoc(""); if (input.current) input.current.value = ""; setSubiendo(false); recargarBase();
  }
  async function quitarDoc(id: number, url: string) {
    if (!confirm("¿Quitar este documento?")) return;
    const marca = "/portal-assets/"; const i = url.indexOf(marca);
    if (i >= 0) await supabase.storage.from("portal-assets").remove([decodeURIComponent(url.slice(i + marca.length))]);
    await supabase.from("asamblea_documentos").delete().eq("id", id); recargarBase();
  }
  async function eliminar() {
    if (!confirm("¿Eliminar definitivamente esta asamblea y todo su contenido?")) return;
    const { error } = await supabase.from("asambleas").delete().eq("id", asm.id);
    if (error) return alert("No se pudo eliminar: " + error.message);
    onEliminada();
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <Card>
        <Titulo icono={Settings} sub={final ? "Esta asamblea ya terminó: la configuración es solo de consulta" : undefined}
          derecha={<Btn variante="primario" acento={acento} onClick={guardar} cargando={guardando} disabled={final}><Save size={16} /> Guardar cambios</Btn>}>Datos de la asamblea</Titulo>
        <fieldset disabled={final} className="grid gap-4 sm:grid-cols-2 disabled:opacity-70">
          <Campo label="Título" className="sm:col-span-2"><input className={inputCls} value={f.titulo} onChange={e => set("titulo", e.target.value)} /></Campo>
          <Campo label="Tipo"><select className={inputCls} value={f.tipo} onChange={e => set("tipo", e.target.value as any)}><option>Ordinaria</option><option>Extraordinaria</option></select></Campo>
          <Campo label="Fecha y hora (Colombia)"><input type="datetime-local" className={inputCls} value={f.fecha} onChange={e => set("fecha", e.target.value)} /></Campo>
          <Campo label="Modalidad"><select className={inputCls} value={f.modalidad} onChange={e => set("modalidad", e.target.value as any)}><option>Presencial</option><option>Virtual</option><option>Mixta</option></select></Campo>
          <Campo label="Lugar"><input className={inputCls} value={f.lugar} onChange={e => set("lugar", e.target.value)} /></Campo>
          {f.modalidad !== "Presencial" && <Campo label="Enlace de la reunión virtual (Meet, Zoom, Teams…)" className="sm:col-span-2"><input className={inputCls} value={f.enlace} onChange={e => set("enlace", e.target.value)} placeholder="https://meet.google.com/…" /></Campo>}
          <Campo label="Descripción para los residentes" className="sm:col-span-2"><textarea className={textareaCls} rows={3} value={f.descripcion} onChange={e => set("descripcion", e.target.value)} placeholder="Motivo de la convocatoria, recomendaciones, qué traer…" /></Campo>
        </fieldset>
      </Card>

      <Card>
        <Titulo icono={Percent} sub="Cómo se cuentan quórum y votos">Reglas de votación</Titulo>
        <fieldset disabled={final} className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <Campo label="Ponderación del voto" hint="Por coeficiente (lo usual en propiedad horizontal) o 1 unidad = 1 voto.">
            <select className={inputCls} value={f.modo_peso} onChange={e => set("modo_peso", e.target.value as any)}><option value="coeficiente">Por coeficiente de copropiedad</option><option value="unidad">1 unidad = 1 voto</option></select></Campo>
          <Campo label="Quórum requerido (%)" hint="Primera convocatoria: más del 50% (50.01). Segunda convocatoria: sin mínimo (0). Revisa tu reglamento.">
            <div className="flex gap-2"><input className={inputCls} inputMode="decimal" value={f.quorum} onChange={e => set("quorum", e.target.value.replace(",", "."))} />
              <Btn chico onClick={() => set("quorum", "50.01")}>1ª</Btn><Btn chico onClick={() => set("quorum", "0")}>2ª</Btn></div></Campo>
          <div className="sm:col-span-2 grid gap-x-8 sm:grid-cols-2 divide-y sm:divide-y-0 divide-slate-100">
            <div className="divide-y divide-slate-100">
              <Interruptor acento={acento} activo={f.restringir_mora} onChange={v => set("restringir_mora", v)} etiqueta="Unidades en mora: voz, pero sin voto" desc="Ley 675, art. 37. Puedes dar excepciones por unidad en la pestaña Asistencia." />
              <Interruptor acento={acento} activo={f.mora_en_quorum} onChange={v => set("mora_en_quorum", v)} etiqueta="Las unidades en mora cuentan para el quórum" desc="Desactivado: solo cuentan las unidades con derecho a voto." />
              <Interruptor acento={acento} activo={f.mostrar_resultados === "EN_VIVO"} onChange={v => set("mostrar_resultados", v ? "EN_VIVO" : "AL_CERRAR")} etiqueta="Mostrar resultados en vivo a los residentes" desc="Apagado: los residentes ven los resultados solo cuando se cierra cada votación (recomendado)." />
            </div>
            <div className="divide-y divide-slate-100">
              <Interruptor acento={acento} activo={f.permitir_poderes} onChange={v => set("permitir_poderes", v)} etiqueta="Permitir poderes" desc="Un residente puede dar poder a otra unidad para que vote por él." />
              <Interruptor acento={acento} activo={f.poderes_requieren_aprobacion} onChange={v => set("poderes_requieren_aprobacion", v)} etiqueta="Los poderes requieren tu aprobación" desc="Apagado: los poderes del portal quedan aprobados al instante." />
              {f.modalidad === "Presencial" && <Interruptor acento={acento} activo={f.asistencia_desde_portal} onChange={v => set("asistencia_desde_portal", v)} etiqueta="Registrar asistencia desde el portal" desc="En presencial normalmente la registras tú en la entrada." />}
              <div className="pt-3"><Campo label="Máximo de poderes por persona" hint="0 = sin límite."><input className={`${inputCls} max-w-[8rem]`} inputMode="numeric" value={f.max_poderes} onChange={e => set("max_poderes", e.target.value.replace(/\D/g, ""))} /></Campo></div>
            </div>
          </div>
          <div className="sm:col-span-2"><Btn onClick={() => setCoef(true)}><Percent size={15} /> Editar coeficientes de copropiedad</Btn></div>
        </fieldset>
      </Card>

      <Card>
        <Titulo icono={Paperclip} sub="Informe de gestión, estados financieros, presupuesto, convocatoria… (PDF recomendado)">Documentos para los residentes</Titulo>
        {docs.length > 0 && (
          <ul className="divide-y divide-slate-100 mb-4 rounded-xl border border-slate-200">
            {docs.map(d => (
              <li key={d.id} className="flex items-center gap-3 px-3.5 py-2.5"><FileText size={18} className="text-slate-400 shrink-0" />
                <a href={d.url} target="_blank" rel="noopener noreferrer" className="flex-1 min-w-0 text-sm font-bold text-slate-800 hover:underline truncate">{d.titulo}</a>
                {d.tamano ? <span className="text-xs text-slate-400">{(d.tamano / 1048576).toFixed(1)} MB</span> : null}
                <button onClick={() => quitarDoc(d.id, d.url)} aria-label="Quitar" className="w-9 h-9 rounded-lg text-rose-500 hover:bg-rose-50 flex items-center justify-center"><Trash2 size={15} /></button></li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-end gap-3">
          <Campo label="Nombre del documento" className="flex-1 min-w-[14rem]"><input className={inputCls} value={tituloDoc} onChange={e => setTituloDoc(e.target.value)} placeholder="Ej.: Estados financieros 2026" /></Campo>
          <input ref={input} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={subir} className="hidden" />
          <Btn onClick={() => input.current?.click()} cargando={subiendo}><Upload size={16} /> Subir archivo</Btn>
        </div>
        <p className="text-xs text-slate-500 mt-2">Los documentos son visibles para cualquier persona con el enlace, igual que los adjuntos de los comunicados.</p>
      </Card>

      {!final && (
        <Card className="border-rose-200">
          <Titulo icono={AlertTriangle}>Zona delicada</Titulo>
          <div className="flex flex-wrap gap-2">
            {asm.estado === "CONVOCADA" && <Btn onClick={() => cambiarEstado("BORRADOR")}>Volver a borrador (ocultar a residentes)</Btn>}
            {asm.estado !== "BORRADOR" && <Btn variante="peligro" onClick={() => cambiarEstado("CANCELADA")}>Cancelar asamblea</Btn>}
            {asm.estado === "BORRADOR" && <Btn variante="peligro" onClick={eliminar}><Trash2 size={15} /> Eliminar asamblea</Btn>}
          </div>
        </Card>
      )}
      {asm.estado === "CANCELADA" && <Card><Btn variante="peligro" onClick={eliminar}><Trash2 size={15} /> Eliminar definitivamente</Btn></Card>}
      {coef && <CoeficientesModal acento={acento} onClose={() => setCoef(false)} onGuardado={recargar} />}
    </div>
  );
}
