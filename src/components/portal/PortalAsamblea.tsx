"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { Hero, EtiquetaHero, Tarjeta, EncabezadoTarjeta, Contador, Pastilla, Aviso, Vacio, usePortalUI, CLASE_CAMPO, estiloFoco, estiloBotonPrimario, EtiquetaCampo, type Tono } from "./PortalUI";
import { hexToRgba } from "@/lib/utils";
import {
  type Opcion, type Resultados, type TipoVotacion, type EstadoAsamblea, MAYORIAS, BASES, ESTADOS_ASAMBLEA,
  fmtFechaHora, fmtHora, fmtPct, cuentaRegresiva, descargarIcs, veredicto,
} from "@/lib/asamblea";
import {
  Landmark, Vote, Users, CheckCircle2, Clock, FileText, Download, Megaphone, MessageSquare, UserCheck, LogOut, ShieldAlert,
  CalendarPlus, Video, MapPin, Loader2, AlertCircle, Send, Trash2, Hand, Lock, Trophy, ListChecks, Scale, ChevronRight, Info,
} from "lucide-react";
import { CargandoInline } from "@/components/ui/PantallaCarga";

// ── Tipos de la respuesta de portal_asamblea_estado ────────────────────────
interface MiUnidad { residente_id: number; unidad: string; nombre: string; coeficiente: number | null; habilitado: boolean; en_mora: boolean; presente: boolean; es_propia: boolean; poder_otorgado: boolean; poder_a: string | null; puede_actuar: boolean }
interface Punto { id: number; orden: number; titulo: string; descripcion: string | null; duracion_min: number | null; estado: "PENDIENTE" | "EN_CURSO" | "CERRADO" }
interface Votacion {
  id: number; orden: number; titulo: string; descripcion: string | null; tipo: TipoVotacion; max_selecciones: number; secreta: boolean;
  cierra_en: string | null; estado: "ABIERTA" | "CERRADA"; mayoria: keyof typeof MAYORIAS; umbral_pct: number; base: keyof typeof BASES; punto_id: number | null;
  opciones: Opcion[]; votos_mios: { residente_id: number; opciones: number[] | null }[];
  participacion: { votaron: number; habiles_presentes: number }; resultados: Resultados | null;
}
interface Estado {
  hay: boolean; now: string; yo: { residente_id: number; unidad: string };
  asamblea: {
    id: number; titulo: string; tipo: string; estado: EstadoAsamblea; fecha_inicio: string; modalidad: string; lugar: string | null; enlace_virtual: string | null;
    descripcion: string | null; modo_peso: string; quorum_minimo: number; restringir_mora: boolean; permitir_poderes: boolean; max_poderes: number;
    aviso: string | null; aviso_en: string | null; punto_actual_id: number | null; iniciada_en: string | null; finalizada_en: string | null; puede_registrar: boolean;
  };
  quorum: { pct: number; cumple: boolean; requerido: number; unidades_presentes: number; total_unidades: number };
  mis_unidades: MiUnidad[]; puntos: Punto[]; documentos: { id: number; titulo: string; url: string; nombre: string | null; tamano: number | null }[];
  votaciones: Votacion[]; intervenciones: { id: number; texto: string; estado: string; created_at: string }[];
  poderes: { otorgados: { id: number; estado: string; nota: string | null; apoderado: string }[]; recibidos: { id: number; estado: string; otorgante: string }[] };
}

function useTick(ms = 1000) {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set(x => x + 1), ms); return () => clearInterval(t); }, [ms]);
}

export default function PortalAsamblea({ onNavigate }: { onNavigate?: (tab: string) => void }) {
  const { token, colorAcento } = usePortal();
  const acento = colorAcento;
  const { txt, tono } = usePortalUI();
  const [data, setData] = useState<Estado | null>(null);
  const [cargando, setCargando] = useState(true);
  const offset = useRef(0);
  useTick(1000);

  const cargar = useCallback(async () => {
    if (!token) return;
    const { data: d } = await supabase.rpc("portal_asamblea_estado", { p_token: token });
    if (d && !d.error) {
      if (d.now) offset.current = new Date(d.now).getTime() - Date.now();
      setData(d as Estado);
    }
    setCargando(false);
  }, [token]);

  // Actualización automática: rápida durante la asamblea, lenta antes/después
  const estado = data?.asamblea?.estado;
  useEffect(() => {
    cargar();
    const ms = estado === "EN_CURSO" ? 5000 : 30000;
    const t = setInterval(() => { if (document.visibilityState === "visible") cargar(); }, ms);
    const vis = () => { if (document.visibilityState === "visible") cargar(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); };
  }, [cargar, estado]);

  const ahora = () => Date.now() + offset.current;

  if (cargando) return <div className="flex items-center justify-center py-24"><CargandoInline acento={acento} tamano={48} mensaje="Cargando asamblea" colorTexto="var(--portal-text-muted)" /></div>;
  if (!data?.hay) {
    return (
      <Tarjeta><Vacio icono={<Landmark size={30} />} titulo="No hay asambleas por ahora" texto="Cuando la administración convoque una asamblea la verás aquí, con el orden del día, la votación y los resultados." /></Tarjeta>
    );
  }

  const a = data.asamblea;
  const enCurso = a.estado === "EN_CURSO";
  const finalizada = a.estado === "FINALIZADA";
  const unidadesActuables = data.mis_unidades.filter(u => u.puede_actuar);
  const hayPendienteAsistir = unidadesActuables.some(u => !u.presente);
  const hayPresente = unidadesActuables.some(u => u.presente);
  const votAbierta = data.votaciones.find(v => v.estado === "ABIERTA" && (!v.cierra_en || new Date(v.cierra_en).getTime() > ahora()));
  const votCerradas = data.votaciones.filter(v => v !== votAbierta);
  const propia = data.mis_unidades.find(u => u.es_propia);

  return (
    <div className="flex flex-col gap-4 lg:gap-4">
      <HeroAsamblea data={data} ahora={ahora()} acento={acento} txt={txt} />

      {/* Aviso en vivo de la administración */}
      {a.aviso && (enCurso || a.estado === "CONVOCADA") && (
        <div className="flex items-start gap-3 rounded-2xl px-4 py-4 border-2" style={{ backgroundColor: tono.info.bg, borderColor: tono.info.borde, color: tono.info.fg }}>
          <Megaphone size={22} className="shrink-0 mt-0.5" />
          <div className="min-w-0"><p className="text-xs font-extrabold uppercase tracking-wider opacity-80">Aviso de la administración{a.aviso_en ? ` · ${fmtHora(a.aviso_en)}` : ""}</p>
            <p className="text-base font-bold leading-snug mt-0.5 whitespace-pre-line">{a.aviso}</p></div>
        </div>
      )}

      {/* Votación abierta: llamado grande */}
      {votAbierta && (
        <button onClick={() => document.getElementById("votacion-abierta")?.scrollIntoView({ behavior: "smooth", block: "start" })}
          className="w-full flex items-center gap-3.5 rounded-2xl px-4 py-4 text-left active:scale-[0.99] transition-transform animate-pulse-soft"
          style={{ backgroundColor: acento, color: txt, boxShadow: `0 18px 40px -16px ${hexToRgba(acento, 0.8)}` }}>
          <span className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: "rgba(255,255,255,0.22)" }}><Vote size={24} /></span>
          <span className="min-w-0 flex-1"><span className="block text-xs font-extrabold uppercase tracking-wider opacity-80">Votación abierta</span>
            <span className="block text-lg font-extrabold leading-tight truncate">{votAbierta.titulo}</span></span>
          <ChevronRight size={22} />
        </button>
      )}

      <div className="grid gap-4 lg:gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:items-start">
        {/* ── Columna principal ── */}
        <div className="flex flex-col gap-4 lg:gap-4 min-w-0">
          <ParticipacionCard data={data} token={token!} acento={acento} txt={txt} tono={tono} onRefrescar={cargar} onNavigate={onNavigate}
            hayPendienteAsistir={hayPendienteAsistir} hayPresente={hayPresente} />

          {votAbierta && (
            <div id="votacion-abierta" className="scroll-mt-4">
              <VotacionCard key={votAbierta.id} v={votAbierta} data={data} token={token!} acento={acento} txt={txt} tono={tono} ahora={ahora()} onRefrescar={cargar} />
            </div>
          )}

          {enCurso && !votAbierta && data.votaciones.length === 0 && (
            <Tarjeta><div className="p-5 text-center">
              <div className="w-12 h-11 rounded-2xl bg-[var(--portal-surface)] flex items-center justify-center mx-auto mb-3 text-[var(--portal-text-dim)]"><Vote size={26} /></div>
              <p className="text-base font-extrabold text-[var(--portal-text-muted)]">Aún no hay votaciones abiertas</p>
              <p className="text-sm text-[var(--portal-text-faint)] mt-1">Cuando se abra una, te avisaremos y aparecerá aquí.</p>
            </div></Tarjeta>
          )}

          {votCerradas.length > 0 && (
            <Tarjeta>
              <EncabezadoTarjeta acento={acento} icono={<Trophy size={21} />} titulo="Resultados de votaciones" subtitulo="Decisiones tomadas en esta asamblea" derecha={<Contador acento={acento}>{votCerradas.length}</Contador>} />
              <div className="divide-y divide-[var(--portal-border)]">
                {votCerradas.map(v => <ResultadoVotacion key={v.id} v={v} unidades={data.mis_unidades} acento={acento} tono={tono} />)}
              </div>
            </Tarjeta>
          )}

          <OrdenDia puntos={data.puntos} actual={a.punto_actual_id} acento={acento} tono={tono} />
        </div>

        {/* ── Columna lateral ── */}
        <div className="flex flex-col gap-4 lg:gap-4 min-w-0">
          <QuorumCard q={data.quorum} acento={acento} tono={tono} enCurso={enCurso} modo={a.modo_peso} />
          {enCurso && <PalabraCard data={data} token={token!} acento={acento} txt={txt} tono={tono} onRefrescar={cargar} />}
          {data.documentos.length > 0 && (
            <Tarjeta>
              <EncabezadoTarjeta acento={acento} icono={<FileText size={21} />} titulo="Documentos" subtitulo="Informes y anexos de la asamblea" />
              <div className="divide-y divide-[var(--portal-border)]">
                {data.documentos.map(d => (
                  <a key={d.id} href={d.url} target="_blank" rel="noopener noreferrer" className="px-4 sm:px-5 py-3.5 flex items-center gap-3 hover:bg-[var(--portal-surface)] transition-colors">
                    <span className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.14), color: acento }}><FileText size={19} /></span>
                    <span className="min-w-0 flex-1"><span className="block text-base font-bold text-[var(--portal-text)] leading-snug break-words">{d.titulo}</span>
                      {d.tamano ? <span className="block text-xs text-[var(--portal-text-faint)]">{(d.tamano / 1048576).toFixed(1)} MB</span> : null}</span>
                    <Download size={18} className="shrink-0 text-[var(--portal-text-dim)]" />
                  </a>
                ))}
              </div>
            </Tarjeta>
          )}
          {a.permitir_poderes && !finalizada && a.estado !== "CANCELADA" && <PoderesCard data={data} token={token!} acento={acento} txt={txt} tono={tono} onRefrescar={cargar} propia={propia} />}
          <ReglasCard a={a} acento={acento} />
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════ HERO ═══════════════════════════
function HeroAsamblea({ data, ahora, acento, txt }: { data: Estado; ahora: number; acento: string; txt: string }) {
  const a = data.asamblea;
  const meta = ESTADOS_ASAMBLEA[a.estado];
  const faltan = new Date(a.fecha_inicio).getTime() - ahora;
  const enCurso = a.estado === "EN_CURSO";
  return (
    <Hero acento={acento} className="md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide px-3 py-1.5 rounded-full" style={{ backgroundColor: hexToRgba(meta.color, 0.2), color: "#fff", border: `1px solid ${hexToRgba(meta.color, 0.55)}` }}>
          {enCurso ? <span className="relative flex w-2.5 h-2.5"><span className="absolute inset-0 rounded-full animate-ping" style={{ backgroundColor: meta.color }} /><span className="relative w-2.5 h-2.5 rounded-full" style={{ backgroundColor: meta.color }} /></span> : <span className="w-2 h-2 rounded-full" style={{ backgroundColor: meta.color }} />}
          {enCurso ? "En vivo" : meta.label}
        </span>
        <EtiquetaHero>Asamblea {a.tipo.toLowerCase()} · {a.modalidad}</EtiquetaHero>
      </div>
      <h2 className="mt-3 text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white leading-tight text-balance">{a.titulo}</h2>
      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:max-w-3xl text-slate-200">
        <p className="flex items-center gap-2.5 text-base capitalize"><Clock size={18} style={{ color: acento }} className="shrink-0" />{fmtFechaHora(a.fecha_inicio)}</p>
        {a.lugar && <p className="flex items-center gap-2.5 text-base"><MapPin size={18} style={{ color: acento }} className="shrink-0" />{a.lugar}</p>}
      </div>
      {a.descripcion && <p className="mt-3 text-base text-slate-300 leading-snug max-w-3xl whitespace-pre-line">{a.descripcion}</p>}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        {a.estado === "CONVOCADA" && (
          <span className="inline-flex items-center gap-2 px-4 h-11 rounded-2xl text-base font-extrabold" style={{ backgroundColor: "rgba(255,255,255,0.1)", color: "#fff" }}>
            <Clock size={18} /> {faltan > 0 ? `Empieza en ${cuentaRegresiva(faltan)}` : "Por comenzar"}
          </span>
        )}
        {a.enlace_virtual && (a.estado === "CONVOCADA" || enCurso) && a.modalidad !== "Presencial" && (
          <a href={a.enlace_virtual} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-5 h-11 rounded-2xl text-sm font-extrabold uppercase tracking-wide active:scale-[0.98]" style={{ backgroundColor: acento, color: txt }}>
            <Video size={18} /> Unirme a la reunión
          </a>
        )}
        {a.estado === "CONVOCADA" && (
          <button onClick={() => descargarIcs(a)} className="inline-flex items-center gap-2 px-4 h-11 rounded-2xl text-sm font-bold bg-white/10 hover:bg-white/15 text-white border border-white/10 active:scale-[0.98]">
            <CalendarPlus size={18} /> Agregar al calendario
          </button>
        )}
      </div>
      {enCurso && (
        <div className="mt-5 max-w-xl"><BarraQuorum q={data.quorum} acento={acento} oscuro /></div>
      )}
    </Hero>
  );
}

function BarraQuorum({ q, acento, oscuro }: { q: Estado["quorum"]; acento: string; oscuro?: boolean }) {
  const pct = Math.min(100, Math.max(0, q.pct));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 mb-1.5">
        <span className={`text-xs font-extrabold uppercase tracking-wider ${oscuro ? "text-slate-300" : "text-[var(--portal-text-muted)]"}`}>Quórum</span>
        <span className={`text-sm font-extrabold ${oscuro ? "text-white" : "text-[var(--portal-text)]"}`}>{fmtPct(q.pct, 2)} <span className="font-semibold opacity-70">/ {fmtPct(q.requerido, 2)} requerido</span></span>
      </div>
      <div className="relative h-3.5 rounded-full overflow-hidden" style={{ backgroundColor: oscuro ? "rgba(255,255,255,0.12)" : "var(--portal-surface-hover)" }}>
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: q.cumple ? acento : "#f59e0b" }} />
        <span className="absolute top-0 bottom-0 w-0.5 bg-white/90" style={{ left: `${Math.min(100, q.requerido)}%` }} />
      </div>
      <p className={`mt-1.5 text-sm font-semibold ${oscuro ? "text-slate-300" : "text-[var(--portal-text-muted)]"}`}>
        {q.cumple ? "✓ Hay quórum" : "Aún sin quórum"} · {q.unidades_presentes} de {q.total_unidades} unidades presentes
      </p>
    </div>
  );
}

// ═══════════════════ PARTICIPACIÓN / ASISTENCIA ═══════════════════
function ParticipacionCard({ data, token, acento, txt, tono, onRefrescar, onNavigate, hayPendienteAsistir, hayPresente }: {
  data: Estado; token: string; acento: string; txt: string; tono: Record<string, Tono>; onRefrescar: () => void; onNavigate?: (t: string) => void;
  hayPendienteAsistir: boolean; hayPresente: boolean;
}) {
  const a = data.asamblea;
  const [trabajando, setTrabajando] = useState(false);
  const [msg, setMsg] = useState("");
  const propia = data.mis_unidades.find(u => u.es_propia);
  const sinVoto = propia && !propia.habilitado && a.restringir_mora;

  async function accion(rpc: "portal_asamblea_registrar_asistencia" | "portal_asamblea_salir") {
    setTrabajando(true); setMsg("");
    const { data: r } = await supabase.rpc(rpc, { p_token: token, p_asamblea_id: a.id });
    setTrabajando(false);
    if (!r?.ok) setMsg(r?.mensaje || "No se pudo completar la acción.");
    onRefrescar();
  }

  return (
    <Tarjeta>
      <EncabezadoTarjeta acento={acento} icono={<UserCheck size={21} />} titulo="Tu participación" subtitulo={a.estado === "EN_CURSO" ? "Registra tu asistencia para poder votar" : "Tu unidad y las que representas"} />
      <div className="divide-y divide-[var(--portal-border)]">
        {data.mis_unidades.map(u => (
          <div key={u.residente_id} className="px-4 sm:px-5 py-4 flex items-center gap-3.5">
            <span className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-sm font-extrabold" style={{ backgroundColor: hexToRgba(acento, 0.14), color: acento }}>{u.unidad.replace("T", "T")}</span>
            <div className="min-w-0 flex-1">
              <p className="text-base font-extrabold text-[var(--portal-text)] leading-tight">{u.es_propia ? "Tu unidad" : `Representas a ${u.unidad}`}</p>
              <p className="text-sm text-[var(--portal-text-faint)] truncate">{u.es_propia ? u.nombre : `Por poder · ${u.nombre}`}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {u.poder_otorgado ? <Pastilla tono={tono.violeta}>Poder en {u.poder_a}</Pastilla>
                  : u.presente ? <Pastilla tono={tono.exito} icono={<CheckCircle2 size={12} />}>Presente</Pastilla>
                    : <Pastilla tono={tono.alerta}>Sin registrar</Pastilla>}
                {!u.habilitado && a.restringir_mora && <Pastilla tono={tono.error} icono={<Lock size={12} />}>Sin voto</Pastilla>}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="p-4 sm:p-5 space-y-3">
        {sinVoto && (
          <Aviso tono={tono.alerta} icono={<ShieldAlert size={20} />}>
            <p>Tu unidad tiene pagos vencidos: puedes participar con voz, pero <b>sin voto</b> (Ley 675).</p>
            {onNavigate && <button onClick={() => onNavigate("cuenta")} className="mt-1.5 underline font-extrabold">Ver mi estado de cuenta</button>}
          </Aviso>
        )}
        {a.estado === "CONVOCADA" && <p className="text-sm text-[var(--portal-text-muted)] leading-snug flex gap-2"><Info size={17} className="shrink-0 mt-0.5" /> Podrás registrar tu asistencia en cuanto comience la asamblea. Si no puedes asistir, entrega un poder (columna derecha).</p>}
        {a.estado === "EN_CURSO" && a.puede_registrar && hayPendienteAsistir && (
          <button onClick={() => accion("portal_asamblea_registrar_asistencia")} disabled={trabajando}
            className="w-full h-12 rounded-2xl text-sm font-extrabold uppercase tracking-widest transition-all active:scale-[0.98] flex items-center justify-center gap-2.5 disabled:opacity-60" style={estiloBotonPrimario(acento, txt)}>
            {trabajando ? <Loader2 className="animate-spin" size={19} /> : <UserCheck size={19} />} Registrar mi asistencia
          </button>
        )}
        {a.estado === "EN_CURSO" && !a.puede_registrar && !hayPresente && <p className="text-sm text-[var(--portal-text-muted)] leading-snug flex gap-2"><Info size={17} className="shrink-0 mt-0.5" /> En esta asamblea la asistencia se registra en la entrada. Cuando te registren verás tu unidad como presente.</p>}
        {a.estado === "EN_CURSO" && hayPresente && a.puede_registrar && (
          <button onClick={() => confirm("¿Retirarte de la asamblea? Tu unidad dejará de contar para el quórum.") && accion("portal_asamblea_salir")} disabled={trabajando}
            className="w-full h-11 rounded-2xl text-sm font-bold bg-[var(--portal-surface)] hover:bg-[var(--portal-surface-hover)] text-[var(--portal-text-muted)] flex items-center justify-center gap-2"><LogOut size={17} /> Retirarme de la asamblea</button>
        )}
        {msg && <Aviso tono={tono.error} icono={<AlertCircle size={20} />}>{msg}</Aviso>}
      </div>
    </Tarjeta>
  );
}

// ═══════════════════════════ VOTAR ═══════════════════════════
function VotacionCard({ v, data, token, acento, txt, tono, ahora, onRefrescar }: {
  v: Votacion; data: Estado; token: string; acento: string; txt: string; tono: Record<string, Tono>; ahora: number; onRefrescar: () => void;
}) {
  const unidades = data.mis_unidades.filter(u => u.puede_actuar);
  const yaVoto = (id: number) => v.votos_mios.find(x => x.residente_id === id);
  const primeraPendiente = unidades.find(u => !yaVoto(u.residente_id) && u.presente && u.habilitado) ?? unidades[0];
  const [unidadId, setUnidadId] = useState<number | null>(primeraPendiente?.residente_id ?? null);
  const [sel, setSel] = useState<number[]>([]);
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  const unidad = unidades.find(u => u.residente_id === unidadId) ?? primeraPendiente;
  const voto = unidad ? yaVoto(unidad.residente_id) : undefined;
  const puede = !!unidad && unidad.presente && unidad.habilitado && !voto;
  const multiple = v.max_selecciones > 1;
  const restante = v.cierra_en ? new Date(v.cierra_en).getTime() - ahora : null;
  const nombreOpc = (id: number) => v.opciones.find(o => o.id === id)?.texto ?? "";

  function alternar(o: Opcion) {
    if (!puede) return;
    setError("");
    if (!multiple) { setSel([o.id]); return; }
    setSel(p => {
      if (o.es_blanco) return p.includes(o.id) ? [] : [o.id];
      const sinBlanco = p.filter(id => !v.opciones.find(x => x.id === id)?.es_blanco);
      if (sinBlanco.includes(o.id)) return sinBlanco.filter(id => id !== o.id);
      if (sinBlanco.length >= v.max_selecciones) { setError(`Máximo ${v.max_selecciones} opciones.`); return sinBlanco; }
      return [...sinBlanco, o.id];
    });
  }

  async function emitir() {
    if (!unidad) return;
    setEnviando(true); setError("");
    const { data: r } = await supabase.rpc("portal_asamblea_votar", { p_token: token, p_votacion_id: v.id, p_residente_id: unidad.residente_id, p_opciones: sel });
    setEnviando(false);
    if (r?.ok) { setConfirmar(false); setSel([]); onRefrescar(); } else { setError(r?.mensaje || "No se pudo registrar el voto."); setConfirmar(false); onRefrescar(); }
  }

  const colorOpc = (o: Opcion, i: number) => v.tipo === "aprobacion" ? (i === 0 ? tono.exito : i === 1 ? tono.error : tono.info) : null;
  const pctPart = v.participacion.habiles_presentes > 0 ? Math.round(100 * v.participacion.votaron / v.participacion.habiles_presentes) : 0;

  return (
    <Tarjeta borde={hexToRgba(acento, 0.6)} className="shadow-[0_20px_50px_-24px_rgba(0,0,0,0.6)]">
      <div className="px-4 sm:px-5 py-4 flex items-start gap-3.5" style={{ backgroundColor: hexToRgba(acento, 0.1) }}>
        <span className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: txt }}><Vote size={24} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-extrabold uppercase tracking-wider" style={{ color: acento }}>Votación abierta{restante != null && restante > 0 ? ` · cierra en ${cuentaRegresiva(restante)}` : ""}</p>
          <h3 className="text-xl font-extrabold text-[var(--portal-text)] leading-tight mt-0.5 text-balance">{v.titulo}</h3>
          {v.descripcion && <p className="text-base text-[var(--portal-text-muted)] mt-1.5 leading-snug whitespace-pre-line">{v.descripcion}</p>}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {v.secreta && <Pastilla tono={tono.violeta} icono={<Lock size={12} />}>Voto secreto</Pastilla>}
            <Pastilla tono={tono.info} icono={<Scale size={12} />}>{v.tipo === "aprobacion" ? MAYORIAS[v.mayoria]?.label : v.max_selecciones > 1 ? `Elige hasta ${v.max_selecciones}` : "Elige una opción"}</Pastilla>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {unidades.length > 1 && (
          <div className="space-y-2">
            <EtiquetaCampo>¿Por cuál unidad votas?</EtiquetaCampo>
            <div className="flex flex-wrap gap-2">
              {unidades.map(u => {
                const act = unidad?.residente_id === u.residente_id; const yv = !!yaVoto(u.residente_id);
                return <button key={u.residente_id} onClick={() => { setUnidadId(u.residente_id); setSel([]); setError(""); }}
                  className="h-11 px-4 rounded-2xl text-sm font-extrabold border-2 flex items-center gap-2 active:scale-[0.97]"
                  style={act ? { backgroundColor: acento, color: txt, borderColor: acento } : { backgroundColor: "var(--portal-input-bg)", color: "var(--portal-text-muted)", borderColor: "var(--portal-input-border)" }}>
                  {yv && <CheckCircle2 size={16} />}{u.unidad}{!u.es_propia && <span className="font-semibold opacity-75">· poder</span>}
                </button>;
              })}
            </div>
          </div>
        )}

        {!unidad ? <Aviso tono={tono.alerta} icono={<AlertCircle size={20} />}>No tienes una unidad habilitada para votar.</Aviso>
          : voto ? (
            <div className="rounded-2xl p-4 border-2 flex items-start gap-3" style={{ backgroundColor: tono.exito.bg, borderColor: tono.exito.borde, color: tono.exito.fg }}>
              <CheckCircle2 size={26} className="shrink-0" />
              <div><p className="text-lg font-extrabold">¡Voto registrado!</p>
                <p className="text-sm font-semibold mt-0.5">{unidad.unidad}: {voto.opciones ? voto.opciones.map(nombreOpc).join(", ") : "tu voto es secreto y quedó guardado"}.</p>
                {unidades.some(u => !yaVoto(u.residente_id) && u.presente && u.habilitado) && <p className="text-sm mt-1">Aún puedes votar por otra unidad que representas.</p>}</div>
            </div>
          ) : (
            <>
              {!unidad.presente && <Aviso tono={tono.alerta} icono={<AlertCircle size={20} />}>Primero registra la asistencia de {unidad.unidad} (arriba) para poder votar.</Aviso>}
              {unidad.presente && !unidad.habilitado && <Aviso tono={tono.error} icono={<Lock size={20} />}>{unidad.unidad} no tiene voto en esta asamblea (pagos vencidos). Puedes participar con voz.</Aviso>}
              <div className="grid gap-2.5" role={multiple ? "group" : "radiogroup"} aria-label="Opciones de voto">
                {v.opciones.map((o, i) => {
                  const act = sel.includes(o.id); const c = colorOpc(o, i);
                  return (
                    <button key={o.id} onClick={() => alternar(o)} disabled={!puede} role={multiple ? "checkbox" : "radio"} aria-checked={act}
                      className="min-h-[3.75rem] w-full px-4 py-3 rounded-2xl text-left border-2 flex items-center gap-3.5 transition-all active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
                      style={act ? { backgroundColor: c ? c.bg : hexToRgba(acento, 0.14), borderColor: c ? c.dot : acento }
                        : { backgroundColor: "var(--portal-input-bg)", borderColor: "var(--portal-input-border)" }}>
                      <span className={`w-7 h-7 shrink-0 flex items-center justify-center border-2 ${multiple ? "rounded-lg" : "rounded-full"}`}
                        style={act ? { backgroundColor: c ? c.dot : acento, borderColor: c ? c.dot : acento, color: "#fff" } : { borderColor: "var(--portal-input-border)" }}>{act && <CheckCircle2 size={17} />}</span>
                      <span className="flex-1 text-lg font-bold leading-snug text-[var(--portal-text)]">{o.texto}</span>
                    </button>
                  );
                })}
              </div>
              {error && <Aviso tono={tono.error} icono={<AlertCircle size={20} />}>{error}</Aviso>}
              <button onClick={() => setConfirmar(true)} disabled={!puede || sel.length === 0}
                className="w-full h-12 rounded-2xl text-sm font-extrabold uppercase tracking-widest transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2.5" style={estiloBotonPrimario(acento, txt)}>
                <Vote size={19} /> Emitir mi voto
              </button>
            </>
          )}

        <div>
          <div className="flex justify-between text-xs font-extrabold uppercase tracking-wider text-[var(--portal-text-muted)] mb-1.5">
            <span>Participación</span><span>{v.participacion.votaron} de {v.participacion.habiles_presentes} unidades · {pctPart}%</span>
          </div>
          <div className="h-2.5 rounded-full overflow-hidden bg-[var(--portal-surface-hover)]"><div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, pctPart)}%`, backgroundColor: acento }} /></div>
        </div>

        {v.resultados && <div className="pt-1"><BarrasResultado r={v.resultados} v={v} acento={acento} tono={tono} /></div>}
      </div>

      {confirmar && (
        <div className="fixed inset-0 z-[120] flex items-end md:items-center justify-center bg-[var(--portal-overlay)] backdrop-blur-sm" onClick={() => !enviando && setConfirmar(false)}>
          <div onClick={e => e.stopPropagation()} role="alertdialog" className="w-full md:max-w-md rounded-t-3xl md:rounded-2xl bg-[var(--portal-card)] border border-[var(--portal-border-strong)] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3"><Vote size={26} style={{ color: acento }} className="shrink-0" />
              <div><h4 className="text-xl font-extrabold text-[var(--portal-text)]">Confirma tu voto</h4>
                <p className="text-sm text-[var(--portal-text-muted)] mt-0.5">Unidad {unidad?.unidad}</p></div></div>
            <div className="rounded-2xl p-4 border-2" style={{ borderColor: hexToRgba(acento, 0.5), backgroundColor: hexToRgba(acento, 0.08) }}>
              {sel.map(id => <p key={id} className="text-lg font-extrabold text-[var(--portal-text)]">• {nombreOpc(id)}</p>)}
            </div>
            <p className="text-sm font-semibold flex gap-2" style={{ color: tono.alerta.fg }}><AlertCircle size={17} className="shrink-0 mt-0.5" /> Una vez emitido, el voto no se puede cambiar.</p>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setConfirmar(false)} disabled={enviando} className="h-12 rounded-2xl font-bold bg-[var(--portal-surface)] hover:bg-[var(--portal-surface-hover)] text-[var(--portal-text-secondary)]">Volver</button>
              <button onClick={emitir} disabled={enviando} className="h-12 rounded-2xl text-sm font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-60" style={estiloBotonPrimario(acento, txt)}>
                {enviando ? <Loader2 className="animate-spin" size={18} /> : <CheckCircle2 size={18} />} Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </Tarjeta>
  );
}

// ═══════════════════════ RESULTADOS ═══════════════════════
function BarrasResultado({ r, v, acento, tono }: { r: Resultados; v: Pick<Votacion, "tipo" | "mayoria" | "base">; acento: string; tono: Record<string, Tono> }) {
  const ve = veredicto(r);
  return (
    <div className="space-y-3">
      {ve && (
        <div className="flex flex-wrap items-center gap-2">
          <Pastilla tono={ve.tipo === "ok" ? tono.exito : ve.tipo === "no" ? tono.error : tono.info} icono={ve.tipo === "ok" ? <CheckCircle2 size={12} /> : undefined}>{ve.texto}</Pastilla>
          <span className="text-xs font-semibold text-[var(--portal-text-faint)]">{r.total_votantes} unidades votaron · participación {fmtPct(r.participacion_peso_pct)}</span>
        </div>
      )}
      {r.opciones.map((o, i) => {
        const gana = r.ganadores.includes(o.id) || (r.tipo === "aprobacion" && i === 0 && r.aprobada);
        const c = r.tipo === "aprobacion" ? (i === 0 ? tono.exito.dot : i === 1 ? tono.error.dot : tono.info.dot) : acento;
        return (
          <div key={o.id}>
            <div className="flex items-baseline justify-between gap-3 mb-1">
              <span className={`text-base leading-tight ${gana ? "font-extrabold" : "font-semibold"} text-[var(--portal-text)]`}>{gana && <Trophy size={14} className="inline mr-1.5 -mt-0.5" style={{ color: c }} />}{o.texto}</span>
              <span className="text-base font-extrabold tabular-nums shrink-0 text-[var(--portal-text)]">{fmtPct(o.pct_base, 2)}</span>
            </div>
            <div className="h-3 rounded-full overflow-hidden bg-[var(--portal-surface-hover)]"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, o.pct_base)}%`, backgroundColor: c }} /></div>
            <p className="text-xs text-[var(--portal-text-faint)] mt-0.5">{o.votos} {o.votos === 1 ? "unidad" : "unidades"}</p>
          </div>
        );
      })}
      {r.mayoria !== "NINGUNA" && <p className="text-xs text-[var(--portal-text-faint)] leading-snug">Porcentajes sobre los {BASES[v.base]}. Se requiere {r.umbral_pct <= 50 ? "más de" : "al menos"} {fmtPct(r.umbral_pct, 0)}.</p>}
    </div>
  );
}

function ResultadoVotacion({ v, unidades, acento, tono }: { v: Votacion; unidades: MiUnidad[]; acento: string; tono: Record<string, Tono> }) {
  const [abierto, setAbierto] = useState(false);
  const ve = veredicto(v.resultados);
  const mios = v.votos_mios.map(x => ({ u: unidades.find(u => u.residente_id === x.residente_id)?.unidad, o: x.opciones }));
  return (
    <div>
      <button onClick={() => setAbierto(a => !a)} className="w-full px-4 sm:px-5 py-4 flex items-center gap-3 text-left hover:bg-[var(--portal-surface)] transition-colors">
        <span className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.14), color: acento }}><ListChecks size={20} /></span>
        <span className="min-w-0 flex-1"><span className="block text-base font-extrabold text-[var(--portal-text)] leading-snug">{v.titulo}</span>
          <span className="block mt-1">{ve ? <Pastilla tono={ve.tipo === "ok" ? tono.exito : ve.tipo === "no" ? tono.error : tono.info}>{ve.texto}</Pastilla> : <span className="text-sm text-[var(--portal-text-faint)]">Resultados no disponibles aún</span>}</span></span>
        <ChevronRight size={18} className={`shrink-0 text-[var(--portal-text-dim)] transition-transform ${abierto ? "rotate-90" : ""}`} />
      </button>
      {abierto && (
        <div className="px-4 sm:px-5 pb-5 space-y-3">
          {v.descripcion && <p className="text-sm text-[var(--portal-text-muted)] leading-snug">{v.descripcion}</p>}
          {v.resultados ? <BarrasResultado r={v.resultados} v={v} acento={acento} tono={tono} /> : <p className="text-sm text-[var(--portal-text-faint)]">La administración publicará los resultados al cerrar la votación.</p>}
          {mios.length > 0 && <p className="text-sm font-semibold text-[var(--portal-text-muted)]">{mios.map((m, i) => <span key={i} className="block">Tu voto ({m.u}): {m.o ? m.o.map(id => v.opciones.find(o => o.id === id)?.texto).join(", ") : "secreto"}</span>)}</p>}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════ ORDEN DEL DÍA ═══════════════════════
function OrdenDia({ puntos, actual, acento, tono }: { puntos: Punto[]; actual: number | null; acento: string; tono: Record<string, Tono> }) {
  if (puntos.length === 0) return null;
  return (
    <Tarjeta>
      <EncabezadoTarjeta acento={acento} icono={<ListChecks size={21} />} titulo="Orden del día" subtitulo="Los temas que se tratarán" derecha={<Contador acento={acento}>{puntos.length}</Contador>} />
      <ol className="p-4 sm:p-5 space-y-1">
        {puntos.map((p, i) => {
          const esActual = p.id === actual || p.estado === "EN_CURSO"; const hecho = p.estado === "CERRADO";
          return (
            <li key={p.id} className="relative flex gap-3.5 rounded-2xl p-3" style={esActual ? { backgroundColor: hexToRgba(acento, 0.12), boxShadow: `inset 0 0 0 2px ${hexToRgba(acento, 0.5)}` } : undefined}>
              <span className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-sm font-extrabold"
                style={hecho ? { backgroundColor: tono.exito.bg, color: tono.exito.fg } : esActual ? { backgroundColor: acento, color: "#fff" } : { backgroundColor: "var(--portal-surface-hover)", color: "var(--portal-text-muted)" }}>
                {hecho ? <CheckCircle2 size={18} /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-base leading-snug ${esActual ? "font-extrabold" : "font-bold"} ${hecho ? "text-[var(--portal-text-muted)]" : "text-[var(--portal-text)]"}`}>{p.titulo}</p>
                {p.descripcion && <p className="text-sm text-[var(--portal-text-faint)] leading-snug mt-0.5">{p.descripcion}</p>}
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {esActual && <Pastilla tono={tono.exito}>En discusión ahora</Pastilla>}
                  {p.duracion_min ? <span className="text-xs font-semibold text-[var(--portal-text-faint)] flex items-center gap-1"><Clock size={12} />{p.duracion_min} min</span> : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </Tarjeta>
  );
}

// ═══════════════════════ QUÓRUM + REGLAS ═══════════════════════
function QuorumCard({ q, acento, tono, enCurso, modo }: { q: Estado["quorum"]; acento: string; tono: Record<string, Tono>; enCurso: boolean; modo: string }) {
  return (
    <Tarjeta>
      <EncabezadoTarjeta acento={acento} icono={<Users size={21} />} titulo="Quórum" subtitulo={modo === "unidad" ? "Cada unidad cuenta un voto" : "Según coeficientes de copropiedad"}
        derecha={enCurso ? <Pastilla tono={q.cumple ? tono.exito : tono.alerta}>{q.cumple ? "Hay quórum" : "Sin quórum"}</Pastilla> : undefined} />
      <div className="p-4 sm:p-5"><BarraQuorum q={q} acento={acento} /></div>
    </Tarjeta>
  );
}

function ReglasCard({ a, acento }: { a: Estado["asamblea"]; acento: string }) {
  return (
    <Tarjeta>
      <EncabezadoTarjeta acento={acento} icono={<Scale size={21} />} titulo="Cómo se decide" />
      <ul className="p-4 sm:p-5 space-y-2.5 text-sm text-[var(--portal-text-muted)] leading-snug">
        <li className="flex gap-2.5"><Scale size={16} className="shrink-0 mt-0.5" /> {a.modo_peso === "unidad" ? "Cada unidad tiene un voto." : "El voto de cada unidad pesa según su coeficiente de copropiedad."}</li>
        <li className="flex gap-2.5"><Users size={16} className="shrink-0 mt-0.5" /> Quórum para decidir: {fmtPct(a.quorum_minimo, 2)} de los coeficientes.</li>
        {a.restringir_mora && <li className="flex gap-2.5"><Lock size={16} className="shrink-0 mt-0.5" /> Las unidades con pagos vencidos participan con voz pero sin voto.</li>}
        {a.permitir_poderes && <li className="flex gap-2.5"><Hand size={16} className="shrink-0 mt-0.5" /> Puedes dar poder a otra unidad{a.max_poderes > 0 ? ` (cada persona representa hasta ${a.max_poderes} unidades)` : ""}.</li>}
        <li className="flex gap-2.5"><Info size={16} className="shrink-0 mt-0.5" /> Cada voto es definitivo y no se puede cambiar.</li>
      </ul>
    </Tarjeta>
  );
}

// ═══════════════════════ PEDIR LA PALABRA ═══════════════════════
function PalabraCard({ data, token, acento, txt, tono, onRefrescar }: { data: Estado; token: string; acento: string; txt: string; tono: Record<string, Tono>; onRefrescar: () => void }) {
  const [texto, setTexto] = useState(""); const [enviando, setEnviando] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  async function enviar() {
    setEnviando(true); setMsg(null);
    const { data: r } = await supabase.rpc("portal_asamblea_pedir_palabra", { p_token: token, p_asamblea_id: data.asamblea.id, p_punto_id: data.asamblea.punto_actual_id, p_texto: texto });
    setEnviando(false);
    if (r?.ok) { setTexto(""); setMsg({ ok: true, t: "Enviado. La administración te dará la palabra." }); onRefrescar(); } else setMsg({ ok: false, t: r?.mensaje || "No se pudo enviar." });
  }
  const tonoE = (e: string) => e === "ATENDIDA" ? tono.exito : e === "DESCARTADA" ? tono.info : tono.alerta;
  return (
    <Tarjeta>
      <EncabezadoTarjeta acento={acento} icono={<Hand size={21} />} titulo="Pedir la palabra" subtitulo="Envía tu pregunta o comentario" />
      <div className="p-4 sm:p-5 space-y-3">
        <textarea value={texto} onChange={e => setTexto(e.target.value)} rows={3} maxLength={500} placeholder="Escribe tu pregunta o comentario…" className={`${CLASE_CAMPO} py-3 resize-none`} style={estiloFoco(acento)} />
        <button onClick={enviar} disabled={enviando || texto.trim().length < 3} className="w-full h-11 rounded-2xl text-sm font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-40" style={estiloBotonPrimario(acento, txt)}>
          {enviando ? <Loader2 className="animate-spin" size={17} /> : <Send size={17} />} Enviar
        </button>
        {msg && <Aviso tono={msg.ok ? tono.exito : tono.error} icono={msg.ok ? <CheckCircle2 size={19} /> : <AlertCircle size={19} />}>{msg.t}</Aviso>}
        {data.intervenciones.length > 0 && (
          <ul className="space-y-2 pt-1">
            {data.intervenciones.slice(0, 4).map(i => (
              <li key={i.id} className="rounded-2xl p-3 bg-[var(--portal-surface)] flex items-start gap-2.5">
                <MessageSquare size={16} className="shrink-0 mt-0.5 text-[var(--portal-text-faint)]" />
                <p className="flex-1 min-w-0 text-sm text-[var(--portal-text-secondary)] leading-snug break-words">{i.texto}</p>
                <Pastilla tono={tonoE(i.estado)}>{i.estado === "PENDIENTE" ? "En cola" : i.estado === "ATENDIDA" ? "Atendida" : "Cerrada"}</Pastilla>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Tarjeta>
  );
}

// ═══════════════════════ PODERES ═══════════════════════
function PoderesCard({ data, token, acento, txt, tono, onRefrescar, propia }: { data: Estado; token: string; acento: string; txt: string; tono: Record<string, Tono>; onRefrescar: () => void; propia?: MiUnidad }) {
  const [torre, setTorre] = useState(""); const [apto, setApto] = useState(""); const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const activo = data.poderes.otorgados.find(p => p.estado === "PENDIENTE" || p.estado === "APROBADO");
  const puedeDar = !activo && !propia?.presente;
  const tonoE = (e: string) => e === "APROBADO" ? tono.exito : e === "PENDIENTE" ? tono.alerta : tono.error;

  async function dar() {
    setEnviando(true); setMsg(null);
    const { data: r } = await supabase.rpc("portal_asamblea_dar_poder", { p_token: token, p_asamblea_id: data.asamblea.id, p_torre: torre, p_apartamento: apto });
    setEnviando(false);
    if (r?.ok) { setMsg({ ok: true, t: r.estado === "PENDIENTE" ? "Poder enviado. La administración lo revisará." : "Poder registrado." }); setTorre(""); setApto(""); onRefrescar(); }
    else setMsg({ ok: false, t: r?.mensaje || "No se pudo enviar el poder." });
  }
  async function revocar(id: number) {
    if (!confirm("¿Revocar este poder?")) return;
    const { data: r } = await supabase.rpc("portal_asamblea_revocar_poder", { p_token: token, p_poder_id: id });
    if (!r?.ok) setMsg({ ok: false, t: r?.mensaje || "No se pudo revocar." }); else setMsg(null);
    onRefrescar();
  }

  return (
    <Tarjeta>
      <EncabezadoTarjeta acento={acento} icono={<Hand size={21} />} titulo="Poderes" subtitulo="¿No puedes asistir? Otra unidad te representa" />
      <div className="p-4 sm:p-5 space-y-4">
        {data.poderes.recibidos.length > 0 && (
          <div className="space-y-2">
            <EtiquetaCampo>Te dieron poder</EtiquetaCampo>
            {data.poderes.recibidos.map(p => <div key={p.id} className="flex items-center gap-2.5 rounded-2xl p-3 bg-[var(--portal-surface)]"><UserCheck size={18} style={{ color: acento }} /><span className="flex-1 text-base font-bold text-[var(--portal-text)]">{p.otorgante}</span><Pastilla tono={tonoE(p.estado)}>{p.estado === "APROBADO" ? "Aprobado" : "En revisión"}</Pastilla></div>)}
          </div>
        )}
        {activo ? (
          <div className="space-y-2">
            <EtiquetaCampo>Tu poder</EtiquetaCampo>
            <div className="rounded-2xl p-3.5 border" style={{ borderColor: tonoE(activo.estado).borde, backgroundColor: tonoE(activo.estado).bg }}>
              <div className="flex items-center gap-2.5"><span className="flex-1 text-base font-extrabold text-[var(--portal-text)]">Apoderado: {activo.apoderado}</span><Pastilla tono={tonoE(activo.estado)}>{activo.estado === "APROBADO" ? "Aprobado" : "En revisión"}</Pastilla></div>
              <button onClick={() => revocar(activo.id)} className="mt-2.5 h-11 px-3.5 rounded-xl text-sm font-bold flex items-center gap-2" style={{ color: tono.error.fg, backgroundColor: "var(--portal-surface)" }}><Trash2 size={16} /> Revocar poder</button>
            </div>
          </div>
        ) : puedeDar ? (
          <div className="space-y-3">
            <p className="text-sm text-[var(--portal-text-muted)] leading-snug">Escribe la torre y el apartamento de quien votará por tu unidad. {data.asamblea.max_poderes > 0 && `Cada persona puede representar hasta ${data.asamblea.max_poderes} unidades.`}</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><EtiquetaCampo>Torre</EtiquetaCampo><input value={torre} onChange={e => setTorre(e.target.value.replace(/\D/g, "").slice(0, 2))} inputMode="numeric" placeholder="Ej. 5" className={`${CLASE_CAMPO} h-12`} style={estiloFoco(acento)} /></div>
              <div className="space-y-1.5"><EtiquetaCampo>Apartamento</EtiquetaCampo><input value={apto} onChange={e => setApto(e.target.value.slice(0, 6))} placeholder="Ej. 402" className={`${CLASE_CAMPO} h-12`} style={estiloFoco(acento)} /></div>
            </div>
            <button onClick={dar} disabled={enviando || !torre || !apto} className="w-full h-11 rounded-2xl text-sm font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-40" style={estiloBotonPrimario(acento, txt)}>
              {enviando ? <Loader2 className="animate-spin" size={17} /> : <Hand size={17} />} Dar poder
            </button>
          </div>
        ) : propia?.presente ? <p className="text-sm text-[var(--portal-text-muted)]">Tu unidad ya registró asistencia, así que no puede entregar poder.</p> : null}
        {msg && <Aviso tono={msg.ok ? tono.exito : tono.error} icono={msg.ok ? <CheckCircle2 size={19} /> : <AlertCircle size={19} />}>{msg.t}</Aviso>}
      </div>
    </Tarjeta>
  );
}