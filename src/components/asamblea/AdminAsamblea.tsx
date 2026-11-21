"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { hexToRgba } from "@/lib/utils";
import { HeaderLeaves } from "../ui/BrandDecor";
import { CargandoInline } from "@/components/ui/PantallaCarga";
import {
  type AsambleaRow, type PuntoRow, type DocumentoRow, type PanelAdmin, ESTADOS_ASAMBLEA, fmtFechaHora, localColAIso,
} from "@/lib/asamblea";
import { FONDO_PANEL, textoSobre, oscurecer, Card, Btn, Chip, Modal, Campo, inputCls, Vacio } from "./ui";
import CoeficientesModal from "./CoeficientesModal";
import TabResumen from "./TabResumen";
import TabOrdenDia from "./TabOrdenDia";
import TabAsistencia from "./TabAsistencia";
import TabVotaciones from "./TabVotaciones";
import TabParticipacion from "./TabParticipacion";
import TabConfig from "./TabConfig";
import TabInforme from "./TabInforme";
import {
  Landmark, Plus, ChevronLeft, CalendarDays, Users, Play, Square, Megaphone, Percent, ListChecks, UserCheck, Vote, Hand, Settings, FileText,
  LayoutDashboard, AlertTriangle, MapPin, Video, Loader2,
} from "lucide-react";

export type TabId = "resumen" | "orden" | "asistencia" | "votaciones" | "palabra" | "config" | "informe";
export interface TabProps {
  asm: AsambleaRow; puntos: PuntoRow[]; docs: DocumentoRow[]; panel: PanelAdmin | null; acento: string;
  recargar: () => Promise<void>; recargarBase: () => Promise<void>; irA: (t: TabId) => void; cambiarEstado: (n: string) => Promise<void>;
}

export default function AdminAsamblea() {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const [lista, setLista] = useState<AsambleaRow[] | null>(null);
  const [sinCoef, setSinCoef] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const [nueva, setNueva] = useState(false);
  const [coef, setCoef] = useState(false);

  const cargarLista = useCallback(async () => {
    const [{ data }, { count }] = await Promise.all([
      supabase.from("asambleas").select("*").order("fecha_inicio", { ascending: false }),
      supabase.from("residentes").select("id", { count: "exact", head: true }).neq("torre", "Torre 1").is("coeficiente", null),
    ]);
    setLista((data as AsambleaRow[]) ?? []); setSinCoef(count ?? 0);
  }, []);
  useEffect(() => { cargarLista(); }, [cargarLista]);

  const vars = { ["--accent" as any]: acento, ["--accent-soft" as any]: hexToRgba(acento, 0.16), ["--accent-tinta" as any]: oscurecer(acento) } as React.CSSProperties;

  if (sel != null) return <div style={vars}><DetalleAsamblea id={sel} acento={acento} onBack={() => { setSel(null); cargarLista(); }} /></div>;

  return (
    <div className="w-full space-y-4 sm:space-y-6 pb-24 font-sans text-slate-800" style={vars}>
      <section className="relative rounded-2xl shadow-[0_10px_30px_-12px_rgba(15,23,42,0.5)] overflow-hidden" style={{ background: FONDO_PANEL }}>
        <div className="absolute bottom-0 right-0 h-[72%] sm:h-full aspect-[150/56] opacity-60 pointer-events-none"><HeaderLeaves color={acento} className="w-full h-full" /></div>
        <div className="relative flex items-center gap-3 sm:gap-3.5 px-3.5 sm:px-5 py-3 sm:py-3.5">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}><Landmark size={19} style={{ color: textoSobre(acento) }} /></div>
          <span className="w-px h-8 bg-white/10 shrink-0 hidden sm:block" />
          <div className="min-w-0 flex-1"><h2 className="text-white font-bold text-[15px] sm:text-lg leading-tight">Asambleas</h2>
            <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-1 truncate">Convoca, controla el quórum y vota en línea</p></div>
          <Btn variante="primario" acento={acento} onClick={() => setNueva(true)} className="shrink-0"><Plus size={16} /><span className="hidden sm:inline">Nueva asamblea</span><span className="sm:hidden">Nueva</span></Btn>
        </div>
      </section>

      {sinCoef > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <AlertTriangle size={20} className="text-amber-600 shrink-0" />
          <p className="flex-1 min-w-[14rem] text-sm font-semibold text-amber-800 leading-snug"><b>{sinCoef} unidades sin coeficiente.</b> Para votar por coeficiente de copropiedad debes registrarlos (o usar “1 unidad = 1 voto” al crear la asamblea).</p>
          <Btn onClick={() => setCoef(true)} chico><Percent size={14} /> Registrar coeficientes</Btn>
        </div>
      )}
      {sinCoef === 0 && lista && (
        <div className="flex justify-end"><Btn variante="fantasma" chico onClick={() => setCoef(true)}><Percent size={14} /> Ver / editar coeficientes</Btn></div>
      )}

      {lista == null ? <div className="py-20 flex justify-center"><CargandoInline acento={acento} mensaje="Cargando asambleas" /></div>
        : lista.length === 0 ? (
          <Card><Vacio icono={Landmark} titulo="Aún no has creado ninguna asamblea" texto="Crea la primera: define el orden del día, convoca a los residentes y gestiona asistencia y votaciones en tiempo real."
            accion={<Btn variante="primario" acento={acento} onClick={() => setNueva(true)}><Plus size={17} /> Crear asamblea</Btn>} /></Card>
        ) : (
          <div className="grid gap-2.5 sm:gap-3 md:grid-cols-2 xl:grid-cols-3">
            {lista.map(a => {
              const m = ESTADOS_ASAMBLEA[a.estado];
              return (
                <button key={a.id} onClick={() => setSel(a.id)} className="text-left bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:border-slate-300 transition-all p-3.5 sm:p-4 active:scale-[0.99] flex flex-col gap-2">
                  <div className="flex items-center gap-2 flex-wrap"><Chip color={m.color}>{a.estado === "EN_CURSO" && <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />}{m.label}</Chip><Chip color="#64748b">{a.tipo}</Chip><Chip color="#64748b">{a.modalidad}</Chip></div>
                  <h3 className="text-base font-extrabold text-slate-800 leading-tight">{a.titulo}</h3>
                  <p className="text-[13px] text-slate-500 font-semibold flex items-center gap-2 capitalize"><CalendarDays size={14} /> {fmtFechaHora(a.fecha_inicio)}</p>
                  {a.lugar && <p className="text-[13px] text-slate-500 flex items-center gap-2"><MapPin size={14} /> {a.lugar}</p>}
                </button>
              );
            })}
          </div>
        )}

      {nueva && <NuevaAsamblea acento={acento} onClose={() => setNueva(false)} onCreada={id => { setNueva(false); cargarLista(); setSel(id); }} />}
      {coef && <CoeficientesModal acento={acento} onClose={() => setCoef(false)} onGuardado={cargarLista} />}
    </div>
  );
}

// ───────────────────────── Crear ─────────────────────────
function NuevaAsamblea({ acento, onClose, onCreada }: { acento: string; onClose: () => void; onCreada: (id: number) => void }) {
  const [f, setF] = useState({ titulo: "Asamblea General Ordinaria", tipo: "Ordinaria", fecha: "", modalidad: "Presencial", lugar: "Salón comunal", modo_peso: "coeficiente" });
  const [guardando, setGuardando] = useState(false);
  async function crear() {
    if (!f.titulo.trim() || !f.fecha) { alert("Escribe el título y la fecha y hora."); return; }
    setGuardando(true);
    const { data, error } = await supabase.from("asambleas").insert({
      titulo: f.titulo.trim(), tipo: f.tipo, fecha_inicio: localColAIso(f.fecha), modalidad: f.modalidad, lugar: f.lugar.trim() || null, modo_peso: f.modo_peso,
      asistencia_desde_portal: f.modalidad !== "Presencial",
    }).select("id").single();
    if (!error && data) {
      const ods = f.tipo === "Ordinaria"
        ? ["Verificación del quórum", "Designación del presidente y secretario de la asamblea", "Lectura y aprobación del orden del día", "Informe de gestión de la administración", "Presentación y aprobación de los estados financieros", "Presentación y aprobación del presupuesto", "Proposiciones y varios"]
        : ["Verificación del quórum", "Designación del presidente y secretario de la asamblea", "Lectura y aprobación del orden del día", "Tema(s) de la convocatoria", "Proposiciones y varios"];
      await supabase.from("asamblea_puntos").insert(ods.map((t, i) => ({ asamblea_id: data.id, orden: i + 1, titulo: t })));
    }
    setGuardando(false);
    if (error || !data) { alert("No se pudo crear: " + (error?.message ?? "")); return; }
    onCreada(data.id);
  }
  return (
    <Modal titulo="Nueva asamblea" onClose={onClose} pie={<><Btn onClick={onClose}>Cancelar</Btn><Btn variante="primario" acento={acento} onClick={crear} cargando={guardando}>Crear asamblea</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo label="Título" className="sm:col-span-2"><input className={inputCls} value={f.titulo} onChange={e => setF({ ...f, titulo: e.target.value })} /></Campo>
        <Campo label="Tipo"><select className={inputCls} value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}><option>Ordinaria</option><option>Extraordinaria</option></select></Campo>
        <Campo label="Fecha y hora"><input type="datetime-local" className={inputCls} value={f.fecha} onChange={e => setF({ ...f, fecha: e.target.value })} /></Campo>
        <Campo label="Modalidad"><select className={inputCls} value={f.modalidad} onChange={e => setF({ ...f, modalidad: e.target.value })}><option>Presencial</option><option>Virtual</option><option>Mixta</option></select></Campo>
        <Campo label="Lugar"><input className={inputCls} value={f.lugar} onChange={e => setF({ ...f, lugar: e.target.value })} placeholder="Salón comunal" /></Campo>
        <Campo label="¿Cómo se pondera el voto?" className="sm:col-span-2" hint="Por coeficiente: cada unidad pesa según su % de copropiedad (lo usual en propiedad horizontal). 1 unidad = 1 voto: todas pesan igual.">
          <select className={inputCls} value={f.modo_peso} onChange={e => setF({ ...f, modo_peso: e.target.value })}><option value="coeficiente">Por coeficiente de copropiedad</option><option value="unidad">1 unidad = 1 voto</option></select></Campo>
      </div>
      <p className="mt-4 text-xs text-slate-500 leading-snug">Se creará con un orden del día sugerido que podrás editar. Los residentes no verán nada hasta que la convoques.</p>
    </Modal>
  );
}

// ───────────────────────── Detalle ─────────────────────────
const TABS: { id: TabId; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { id: "resumen", label: "Control", icon: LayoutDashboard },
  { id: "orden", label: "Orden del día", icon: ListChecks },
  { id: "asistencia", label: "Asistencia", icon: UserCheck },
  { id: "votaciones", label: "Votaciones", icon: Vote },
  { id: "palabra", label: "Participación", icon: Hand },
  { id: "config", label: "Configuración", icon: Settings },
  { id: "informe", label: "Informe", icon: FileText },
];

function DetalleAsamblea({ id, acento, onBack }: { id: number; acento: string; onBack: () => void }) {
  const [asm, setAsm] = useState<AsambleaRow | null>(null);
  const [puntos, setPuntos] = useState<PuntoRow[]>([]);
  const [docs, setDocs] = useState<DocumentoRow[]>([]);
  const [panel, setPanel] = useState<PanelAdmin | null>(null);
  const [tab, setTab] = useState<TabId>("resumen");
  const [trabajando, setTrabajando] = useState(false);
  const vivo = useRef(true);

  const recargarBase = useCallback(async () => {
    const [a, p, d] = await Promise.all([
      supabase.from("asambleas").select("*").eq("id", id).single(),
      supabase.from("asamblea_puntos").select("*").eq("asamblea_id", id).order("orden").order("id"),
      supabase.from("asamblea_documentos").select("*").eq("asamblea_id", id).order("orden").order("id"),
    ]);
    if (!vivo.current) return;
    if (a.data) setAsm(a.data as AsambleaRow); setPuntos((p.data as PuntoRow[]) ?? []); setDocs((d.data as DocumentoRow[]) ?? []);
  }, [id]);
  const recargar = useCallback(async () => {
    const { data } = await supabase.rpc("admin_asamblea_panel", { p_asm: id, p_con_unidades: true });
    if (vivo.current && data) setPanel(data as PanelAdmin);
  }, [id]);

  useEffect(() => { vivo.current = true; recargarBase(); recargar(); return () => { vivo.current = false; }; }, [recargarBase, recargar]);
  const estado = asm?.estado;
  useEffect(() => {
    const ms = estado === "EN_CURSO" ? 4000 : 20000;
    const t = setInterval(() => { if (document.visibilityState === "visible") { recargar(); if (estado === "EN_CURSO") recargarBase(); } }, ms);
    return () => clearInterval(t);
  }, [estado, recargar, recargarBase]);

  async function cambiarEstado(nuevo: string) {
    const msgs: Record<string, string> = {
      CONVOCADA: "¿Convocar la asamblea? Se notificará a todos los residentes en el portal.",
      EN_CURSO: "¿Iniciar la asamblea ahora? Los residentes podrán registrar su asistencia y votar.",
      FINALIZADA: "¿Finalizar la asamblea? Se cerrarán las votaciones abiertas y quedará como registro histórico.",
      CANCELADA: "¿Cancelar la asamblea? Se avisará a los residentes.", BORRADOR: "¿Volver la asamblea a borrador? Dejará de ser visible para los residentes.",
    };
    if (!confirm(msgs[nuevo] ?? "¿Continuar?")) return;
    setTrabajando(true);
    const { data, error } = await supabase.rpc("admin_asamblea_estado", { p_id: id, p_nuevo: nuevo });
    setTrabajando(false);
    if (error || !data?.ok) alert(data?.mensaje ?? error?.message ?? "No se pudo cambiar el estado.");
    await Promise.all([recargarBase(), recargar()]);
  }

  if (!asm) return <div className="py-24 flex justify-center"><CargandoInline acento={acento} mensaje="Cargando asamblea" /></div>;
  const m = ESTADOS_ASAMBLEA[asm.estado];
  const props: TabProps = { asm, puntos, docs, panel, acento, recargar, recargarBase, irA: setTab, cambiarEstado };
  const pendientes = (panel?.poderes.filter(p => p.estado === "PENDIENTE").length ?? 0);
  const pend2 = (panel?.intervenciones.filter(i => i.estado === "PENDIENTE").length ?? 0);

  return (
    <div className="w-full space-y-4 sm:space-y-5 pb-24 font-sans text-slate-800">
      <section className="relative rounded-2xl shadow-[0_10px_30px_-12px_rgba(15,23,42,0.5)] overflow-hidden" style={{ background: FONDO_PANEL }}>
        <div className="absolute bottom-0 right-0 h-[72%] sm:h-full aspect-[150/56] opacity-50 pointer-events-none"><HeaderLeaves color={acento} className="w-full h-full" /></div>
        <div className="relative px-3.5 sm:px-5 py-3 sm:py-3.5 flex flex-wrap items-center gap-3 sm:gap-3.5">
          <button onClick={onBack} aria-label="Volver" className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/15 text-white flex items-center justify-center shrink-0"><ChevronLeft size={19} /></button>
          <div className="min-w-0 flex-1 basis-56">
            <div className="flex items-center gap-2 flex-wrap mb-0.5"><Chip color={m.color} className="!text-white !bg-white/10">{asm.estado === "EN_CURSO" && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}{m.label}</Chip>
              <span className="text-slate-400 text-xs font-bold flex items-center gap-1.5">{asm.modalidad === "Presencial" ? <Users size={13} /> : <Video size={13} />}{asm.tipo} · {asm.modalidad}</span></div>
            <h2 className="text-white font-extrabold text-base sm:text-xl leading-tight">{asm.titulo}</h2>
            <p className="text-slate-400 text-[11px] sm:text-xs font-medium mt-0.5 capitalize">{fmtFechaHora(asm.fecha_inicio)}{asm.lugar ? ` · ${asm.lugar}` : ""}</p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            {asm.estado === "BORRADOR" && <Btn variante="primario" acento={acento} onClick={() => cambiarEstado("CONVOCADA")} cargando={trabajando}><Megaphone size={17} /> Convocar</Btn>}
            {asm.estado === "CONVOCADA" && <Btn variante="primario" acento={acento} onClick={() => cambiarEstado("EN_CURSO")} cargando={trabajando}><Play size={17} /> Iniciar asamblea</Btn>}
            {asm.estado === "EN_CURSO" && <Btn variante="primario" acento={acento} onClick={() => cambiarEstado("FINALIZADA")} cargando={trabajando}><Square size={16} /> Finalizar</Btn>}
            {trabajando && <Loader2 className="animate-spin text-white self-center" size={18} />}
          </div>
        </div>
        <div className="relative px-2.5 sm:px-3 pb-2.5">
          <div className="flex gap-1 overflow-x-auto no-scrollbar bg-white/[0.04] border border-white/[0.08] p-1 rounded-xl">
            {TABS.map(t => {
              const act = tab === t.id; const n = t.id === "asistencia" ? pendientes : t.id === "palabra" ? pend2 : 0;
              return (
                <button key={t.id} onClick={() => setTab(t.id)} className="relative h-9 px-3.5 flex items-center gap-2 rounded-lg text-xs font-extrabold uppercase tracking-wide whitespace-nowrap transition-all shrink-0 active:scale-[0.97]"
                  style={act ? { backgroundColor: acento, color: textoSobre(acento) } : { color: "#94a3b8" }}>
                  <t.icon size={15} />{t.label}
                  {n > 0 && <span className="min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center">{n}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {tab === "resumen" && <TabResumen {...props} />}
      {tab === "orden" && <TabOrdenDia {...props} />}
      {tab === "asistencia" && <TabAsistencia {...props} />}
      {tab === "votaciones" && <TabVotaciones {...props} />}
      {tab === "palabra" && <TabParticipacion {...props} />}
      {tab === "config" && <TabConfig {...props} onEliminada={onBack} />}
      {tab === "informe" && <TabInforme {...props} />}
    </div>
  );
}