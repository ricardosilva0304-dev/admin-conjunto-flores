// Tipos y utilidades compartidas del módulo de Asamblea (administración y portal de residentes).

export type EstadoAsamblea = "BORRADOR" | "CONVOCADA" | "EN_CURSO" | "FINALIZADA" | "CANCELADA";
export type TipoVotacion = "aprobacion" | "opcion" | "eleccion";
export type MayoriaId = "SIMPLE" | "ABSOLUTA" | "CALIFICADA" | "UNANIMIDAD" | "NINGUNA" | "PERSONALIZADA";
export type BaseCalculo = "presentes" | "total" | "emitidos";

/** Reglas de mayoría más usadas en propiedad horizontal (Ley 675 de 2001). */
export const MAYORIAS: Record<MayoriaId, { label: string; desc: string; umbral: number; base: BaseCalculo }> = {
  SIMPLE: { label: "Mayoría simple", desc: "Más del 50% de los coeficientes presentes con derecho a voto", umbral: 50, base: "presentes" },
  ABSOLUTA: { label: "Mayoría absoluta", desc: "Más del 50% de todos los coeficientes de la copropiedad", umbral: 50, base: "total" },
  CALIFICADA: { label: "Mayoría calificada (70%)", desc: "Al menos el 70% de todos los coeficientes de la copropiedad", umbral: 70, base: "total" },
  UNANIMIDAD: { label: "Unanimidad (100%)", desc: "El 100% de los coeficientes de la copropiedad", umbral: 100, base: "total" },
  NINGUNA: { label: "Gana la más votada", desc: "Sin umbral: se elige(n) la(s) opción(es) con más votos (elecciones)", umbral: 0, base: "emitidos" },
  PERSONALIZADA: { label: "Personalizada", desc: "Tú defines el porcentaje y la base de cálculo", umbral: 50, base: "presentes" },
};
export const BASES: Record<BaseCalculo, string> = {
  presentes: "coeficientes presentes con voto", total: "coeficientes totales de la copropiedad", emitidos: "votos emitidos",
};

export interface Opcion { id: number; texto: string; es_blanco: boolean; orden?: number }
export interface OpcionResultado extends Opcion { votos: number; peso: number; pct_base: number; pct_votado: number }
export interface Resultados {
  votacion_id: number; tipo: TipoVotacion; estado: string; mayoria: MayoriaId; umbral_pct: number; base: BaseCalculo;
  total_votantes: number; peso_votado: number; base_peso: number; total_peso: number; peso_presente_habil: number;
  unidades_habiles_presentes: number; participacion_pct: number; participacion_peso_pct: number;
  opciones: OpcionResultado[]; aprobada: boolean | null; ganadores: number[]; empate: boolean;
}

export const ESTADOS_ASAMBLEA: Record<EstadoAsamblea, { label: string; color: string }> = {
  BORRADOR: { label: "Borrador", color: "#64748b" },
  CONVOCADA: { label: "Convocada", color: "#3b82f6" },
  EN_CURSO: { label: "En curso", color: "#10b981" },
  FINALIZADA: { label: "Finalizada", color: "#8b5cf6" },
  CANCELADA: { label: "Cancelada", color: "#ef4444" },
};

export const fmtFechaHora = (iso?: string | null) => !iso ? "" :
  new Date(iso).toLocaleString("es-CO", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "America/Bogota" });
export const fmtFecha = (iso?: string | null) => !iso ? "" :
  new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Bogota" });
export const fmtHora = (iso?: string | null) => !iso ? "" :
  new Date(iso).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "America/Bogota" });
export const fmtPct = (n: number | null | undefined, dec = 1) => `${Number(n ?? 0).toLocaleString("es-CO", { minimumFractionDigits: 0, maximumFractionDigits: dec })}%`;
export const fmtCoef = (n: number | null | undefined) => n == null ? "—" : Number(n).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 6 });

/** "2 d 4 h", "35 min", "12 s" */
export function cuentaRegresiva(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), seg = s % 60;
  if (d > 0) return `${d} d ${h} h`;
  if (h > 0) return `${h} h ${m} min`;
  if (m > 0) return `${m} min ${String(seg).padStart(2, "0")} s`;
  return `${seg} s`;
}

/** Convierte "2026-11-05T19:00" (hora de Colombia) a ISO UTC para guardar. */
export function localColAIso(valor: string): string {
  return valor ? new Date(valor + ":00-05:00").toISOString() : "";
}
/** Convierte un ISO UTC al formato del <input type="datetime-local"> en hora de Colombia. */
export function isoALocalCol(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() - 5 * 3600 * 1000);
  return d.toISOString().slice(0, 16);
}

/** Genera el archivo .ics para agregar la asamblea al calendario del celular. */
export function descargarIcs(a: { titulo: string; fecha_inicio: string; lugar?: string | null; descripcion?: string | null }) {
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const ini = new Date(a.fecha_inicio); const fin = new Date(ini.getTime() + 3 * 3600 * 1000);
  const esc = (s: string) => s.replace(/[\\;,]/g, m => "\\" + m).replace(/\n/g, "\\n");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Portal Residentes//Asamblea//ES", "BEGIN:VEVENT",
    `UID:asamblea-${ini.getTime()}@portal`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(ini)}`, `DTEND:${f(fin)}`,
    `SUMMARY:${esc(a.titulo)}`, a.lugar ? `LOCATION:${esc(a.lugar)}` : "", a.descripcion ? `DESCRIPTION:${esc(a.descripcion)}` : "",
    "BEGIN:VALARM", "TRIGGER:-PT1H", "ACTION:DISPLAY", "DESCRIPTION:La asamblea empieza en 1 hora", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n");
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const el = document.createElement("a"); el.href = url; el.download = "asamblea.ics"; el.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Veredicto en palabras para una votación cerrada. */
export function veredicto(r: Resultados | null | undefined): { texto: string; tipo: "ok" | "no" | "info" } | null {
  if (!r) return null;
  if (r.tipo === "aprobacion") {
    if (r.mayoria === "NINGUNA") return { texto: "Votación consultiva", tipo: "info" };
    return r.aprobada ? { texto: "Aprobada", tipo: "ok" } : { texto: "No aprobada", tipo: "no" };
  }
  if (r.total_votantes === 0 || r.ganadores.length === 0) return { texto: "Sin votos válidos", tipo: "info" };
  if (r.empate) return { texto: "Empate: requiere desempate", tipo: "info" };
  if (r.tipo === "opcion" && r.mayoria !== "NINGUNA" && r.aprobada === false) return { texto: "Sin mayoría requerida", tipo: "no" };
  return { texto: r.ganadores.length > 1 ? "Elegidos" : "Ganadora", tipo: "ok" };
}

// ── Tipos del panel de administración ─────────────────────────────────────
export interface AsambleaRow {
  id: number; titulo: string; tipo: "Ordinaria" | "Extraordinaria"; estado: EstadoAsamblea; fecha_inicio: string;
  modalidad: "Presencial" | "Virtual" | "Mixta"; lugar: string | null; enlace_virtual: string | null; descripcion: string | null;
  modo_peso: "coeficiente" | "unidad"; quorum_minimo: number; restringir_mora: boolean; mora_en_quorum: boolean;
  permitir_poderes: boolean; poderes_requieren_aprobacion: boolean; max_poderes: number; asistencia_desde_portal: boolean;
  mostrar_resultados: "AL_CERRAR" | "EN_VIVO"; aviso: string | null; aviso_en: string | null; punto_actual_id: number | null;
  iniciada_en: string | null; finalizada_en: string | null; created_at: string;
}
export interface PuntoRow { id: number; asamblea_id: number; orden: number; titulo: string; descripcion: string | null; duracion_min: number | null; estado: "PENDIENTE" | "EN_CURSO" | "CERRADO" }
export interface DocumentoRow { id: number; asamblea_id: number; titulo: string; url: string; nombre: string | null; tamano: number | null; orden: number }
export interface QuorumAdmin {
  total_unidades: number; total_peso: number; unidades_presentes: number; peso_presente: number; unidades_habiles_presentes: number;
  peso_presente_habil: number; peso_quorum: number; pct: number; requerido: number; cumple: boolean;
}
export interface UnidadAdmin {
  id: number; nombre: string; torre: string; apartamento: string; unidad: string; coeficiente: number | null; peso: number;
  en_mora: boolean; habilitado: boolean; override: boolean; presente: boolean; medio: string | null; ingreso_en: string | null;
  representante_id: number | null; representante_unidad: string | null; poder_id: number | null; poder_a: number | null; poder_externo: string | null;
}
export interface PoderAdmin { id: number; estado: "PENDIENTE" | "APROBADO" | "RECHAZADO" | "REVOCADO"; nota: string | null; creado_por: string; created_at: string; otorgante_id: number; otorgante: string; apoderado_id: number | null; apoderado: string }
export interface VotacionAdmin {
  id: number; orden: number; titulo: string; descripcion: string | null; tipo: TipoVotacion; max_selecciones: number; permite_blanco: boolean;
  mayoria: MayoriaId; umbral_pct: number; base: BaseCalculo; secreta: boolean; punto_id: number | null;
  estado: "BORRADOR" | "ABIERTA" | "CERRADA"; cierra_en: string | null; abierta_en: string | null; cerrada_en: string | null;
  opciones: (Opcion & { orden: number })[]; votaron_ids: number[]; resultados: Resultados;
}
export interface IntervencionAdmin { id: number; texto: string; estado: "PENDIENTE" | "ATENDIDA" | "DESCARTADA"; created_at: string; punto_id: number | null; unidad: string; nombre: string }
export interface PanelAdmin { now: string; quorum: QuorumAdmin; unidades: UnidadAdmin[]; poderes: PoderAdmin[]; votaciones: VotacionAdmin[]; intervenciones: IntervencionAdmin[] }
