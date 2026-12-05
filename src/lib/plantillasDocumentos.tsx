import React from "react";
import { cfgPorDefecto, resumenListado } from "./listadoPropietarios";
import { Scale, Handshake, House, Megaphone, CalendarClock, Gavel, FileSignature } from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// Catálogo de las plantillas "nuevas" del Centro de Documentos.
//
// Todas se guardan en la MISMA tabla `documentos_generados` (sin cambios de base
// de datos). Las columnas fecha, hora, residente, torre y apartamento se usan tal
// cual; el resto de campos de cada plantilla se guarda como JSON en `motivo`.
//
// Para agregar otra plantilla: añade una entrada a PLANTILLAS_NUEVAS aquí, dibuja
// su hoja en PlantillasOficiales.tsx (mapa HOJAS) y listo: el formulario, el
// historial y la vista previa del Centro de Documentos la toman de este catálogo.
// ─────────────────────────────────────────────────────────────────────────────

export type TipoCampo = "texto" | "textarea" | "select" | "dinero" | "numero" | "unidad";

export interface CampoDef {
    key: string;
    label: string;
    tipo?: TipoCampo;            // por defecto "texto"
    placeholder?: string;
    ayuda?: string;
    opciones?: string[];         // para tipo "select"
    mayusculas?: boolean;
    mitad?: boolean;             // ocupa media fila en pantallas grandes
    filas?: number;              // para textarea
}

export type Datos = Record<string, string>;

export interface PlantillaDef {
    id: string;
    label: string;
    /** Nombre corto para los filtros del historial. */
    corto: string;
    descripcion: string;
    icono: (size: number) => React.ReactNode;
    campos: CampoDef[];
    requeridos: string[];
    defaults: (ahora: Date) => Datos;
    /** Texto corto para el historial (columna "Detalle"). */
    resumen: (d: Datos) => string;
    /** Nombre/destinatario que se muestra en el historial. */
    destinatario: (d: Datos) => string;
    /** ¿Lleva unidad (torre/apartamento)? */
    conUnidad: boolean;
}

// ── Utilidades de formato ────────────────────────────────────────────────────

export const soloDigitos = (s?: string) => (s || "").replace(/[^\d]/g, "");
export const aNumero = (s?: string) => Number(soloDigitos(s)) || 0;
export const miles = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const pesos = (s?: string | number) => {
    const n = typeof s === "number" ? s : aNumero(s);
    return n ? `$${miles(n)}` : "";
};

export const fechaLarga = (d: Date) =>
    d.toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });

const ORDEN_DIA_BASE = [
    "Verificación del quórum",
    "Lectura y aprobación del orden del día",
    "Designación de presidente y secretario de la asamblea",
    "Informe de gestión de la administración",
    "Presentación y aprobación de los estados financieros",
    "Presentación y aprobación del presupuesto",
    "Proposiciones y varios",
].join("\n");

// ── Catálogo ─────────────────────────────────────────────────────────────────

export const PLANTILLAS_NUEVAS: PlantillaDef[] = [
    {
        id: "carta_cobro",
        corto: "Cobro prejurídico",
        label: "Carta de Cobro Prejurídico",
        descripcion: "Requerimiento formal de pago de expensas antes de iniciar el cobro jurídico.",
        icono: (s) => <Scale size={s} />,
        conUnidad: true,
        campos: [
            { key: "fecha", label: "Fecha de la carta", mitad: true },
            { key: "plazo", label: "Plazo para pagar (días)", tipo: "numero", mitad: true, ayuda: "Días calendario desde que recibe la carta" },
            { key: "__unidad__", label: "Unidad", tipo: "unidad" },
            { key: "residente", label: "Nombre del deudor", mayusculas: true, placeholder: "Ej: JUAN CARLOS GÓMEZ" },
            { key: "concepto", label: "Concepto de la deuda", tipo: "textarea", filas: 2, placeholder: "Ej: Cuotas de administración de enero a marzo de 2026" },
            { key: "valor", label: "Total adeudado", tipo: "dinero", placeholder: "Ej: 438000" },
            { key: "observaciones", label: "Observaciones (opcional)", tipo: "textarea", filas: 2 },
        ],
        requeridos: ["fecha", "plazo", "torre", "apartamento", "residente", "concepto", "valor"],
        defaults: (a) => ({ fecha: fechaLarga(a), plazo: "8" }),
        resumen: (d) => [pesos(d.valor), d.concepto].filter(Boolean).join(" · "),
        destinatario: (d) => d.residente,
    },
    {
        id: "acuerdo_pago",
        corto: "Acuerdo de pago",
        label: "Acuerdo o Compromiso de Pago",
        descripcion: "Acuerdo firmado para pagar una deuda de expensas en cuotas.",
        icono: (s) => <Handshake size={s} />,
        conUnidad: true,
        campos: [
            { key: "fecha", label: "Fecha del acuerdo" },
            { key: "__unidad__", label: "Unidad", tipo: "unidad" },
            { key: "residente", label: "Nombre del deudor", mayusculas: true, placeholder: "Ej: JUAN CARLOS GÓMEZ" },
            { key: "cedula", label: "Cédula", tipo: "texto", mitad: true, placeholder: "Ej: 1.234.567.890" },
            { key: "calidad", label: "En calidad de", tipo: "select", opciones: ["Propietario", "Arrendatario", "Residente"], mitad: true },
            { key: "concepto", label: "Concepto de la deuda", tipo: "textarea", filas: 2, placeholder: "Ej: Cuotas de administración de enero a junio de 2026" },
            { key: "total", label: "Deuda total", tipo: "dinero", mitad: true },
            { key: "abono", label: "Abono inicial (opcional)", tipo: "dinero", mitad: true },
            { key: "cuotas", label: "Número de cuotas", tipo: "numero", mitad: true },
            { key: "valorCuota", label: "Valor de cada cuota", tipo: "dinero", mitad: true, ayuda: "Si lo dejas vacío se calcula solo" },
            { key: "primera", label: "Fecha de la primera cuota", placeholder: "Ej: 5 de noviembre de 2026" },
        ],
        requeridos: ["fecha", "torre", "apartamento", "residente", "cedula", "concepto", "total", "cuotas", "primera"],
        defaults: (a) => ({ fecha: fechaLarga(a), calidad: "Propietario", cuotas: "3" }),
        resumen: (d) => `${pesos(d.total)} en ${d.cuotas || "—"} ${d.cuotas === "1" ? "cuota" : "cuotas"}`,
        destinatario: (d) => d.residente,
    },
    {
        id: "cert_residencia",
        corto: "Residencia",
        label: "Certificado de Residencia",
        descripcion: "Constancia de que la persona reside en la copropiedad (bancos, EPS, colegios).",
        icono: (s) => <House size={s} />,
        conUnidad: true,
        campos: [
            { key: "fecha", label: "Fecha de expedición" },
            { key: "__unidad__", label: "Unidad", tipo: "unidad" },
            { key: "residente", label: "Nombre de la persona", mayusculas: true, placeholder: "Ej: JUAN CARLOS GÓMEZ" },
            { key: "cedula", label: "Cédula", mitad: true, placeholder: "Ej: 1.234.567.890" },
            { key: "calidad", label: "En calidad de", tipo: "select", opciones: ["Propietario", "Arrendatario", "Residente"], mitad: true },
            { key: "desde", label: "Reside desde (opcional)", placeholder: "Ej: marzo de 2022" },
            { key: "destino", label: "Se expide para", placeholder: "Ej: presentar ante la EPS Sanitas", ayuda: "Si lo dejas vacío dice «los fines que estime conveniente»" },
        ],
        requeridos: ["fecha", "torre", "apartamento", "residente", "cedula"],
        defaults: (a) => ({ fecha: fechaLarga(a), calidad: "Propietario" }),
        resumen: (d) => [d.calidad, d.destino].filter(Boolean).join(" · "),
        destinatario: (d) => d.residente,
    },
    {
        id: "circular",
        corto: "Circular",
        label: "Circular o Comunicado General",
        descripcion: "Comunicado para toda la comunidad: cortes, mantenimientos, fumigaciones, avisos.",
        icono: (s) => <Megaphone size={s} />,
        conUnidad: false,
        campos: [
            { key: "fecha", label: "Fecha" },
            { key: "para", label: "Dirigido a", placeholder: "Ej: Todos los residentes y propietarios" },
            { key: "asunto", label: "Asunto", mayusculas: true, placeholder: "Ej: CORTE DE AGUA PROGRAMADO" },
            { key: "cuerpo", label: "Mensaje", tipo: "textarea", filas: 8, placeholder: "Escribe el comunicado. Deja una línea en blanco para separar párrafos y empieza una línea con «- » para hacer una lista.", ayuda: "Línea en blanco = nuevo párrafo · «- » al inicio = viñeta" },
        ],
        requeridos: ["fecha", "para", "asunto", "cuerpo"],
        defaults: (a) => ({ fecha: fechaLarga(a), para: "Todos los residentes y propietarios" }),
        resumen: (d) => d.asunto || "",
        destinatario: (d) => d.para,
    },
    {
        id: "citacion_asamblea",
        corto: "Asamblea",
        label: "Citación a Asamblea",
        descripcion: "Convocatoria formal a asamblea general de propietarios con orden del día.",
        icono: (s) => <CalendarClock size={s} />,
        conUnidad: false,
        campos: [
            { key: "tipoAsamblea", label: "Tipo de asamblea", tipo: "select", opciones: ["Ordinaria", "Extraordinaria"], mitad: true },
            { key: "convocatoria", label: "Convocatoria", tipo: "select", opciones: ["Primera", "Segunda"], mitad: true },
            { key: "fecha", label: "Fecha de la asamblea", mitad: true, placeholder: "Ej: sábado 21 de noviembre de 2026" },
            { key: "hora", label: "Hora", mitad: true, placeholder: "Ej: 7:00 p. m." },
            { key: "lugar", label: "Lugar" },
            { key: "emision", label: "Fecha de esta citación" },
            { key: "ordenDia", label: "Orden del día", tipo: "textarea", filas: 8, ayuda: "Un punto por línea; se numeran solos" },
        ],
        requeridos: ["tipoAsamblea", "fecha", "hora", "lugar", "emision", "ordenDia"],
        defaults: (a) => ({
            tipoAsamblea: "Ordinaria", convocatoria: "Primera", hora: "7:00 p. m.",
            lugar: "Salón comunal", emision: fechaLarga(a), ordenDia: ORDEN_DIA_BASE,
        }),
        resumen: (d) => [d.tipoAsamblea, d.fecha, d.hora].filter(Boolean).join(" · "),
        destinatario: () => "Todos los propietarios",
    },
    {
        id: "multa_convivencia",
        corto: "Multa convivencia",
        label: "Multa por Manual de Convivencia",
        descripcion: "Requerimiento y multa por incumplir el manual de convivencia, con derecho a descargos.",
        icono: (s) => <Gavel size={s} />,
        conUnidad: true,
        campos: [
            { key: "fecha", label: "Fecha", mitad: true },
            { key: "hora", label: "Hora", mitad: true },
            { key: "__unidad__", label: "Unidad", tipo: "unidad" },
            { key: "residente", label: "Nombre del residente", mayusculas: true, placeholder: "Ej: JUAN CARLOS GÓMEZ" },
            { key: "norma", label: "Norma infringida", placeholder: "Ej: Manual de convivencia, art. 12 – Ruido" },
            { key: "motivo", label: "Motivo de la multa", tipo: "textarea", filas: 3, placeholder: "Describe lo ocurrido…" },
            { key: "valor", label: "Valor de la multa", tipo: "dinero", mitad: true },
            { key: "plazo", label: "Días hábiles para descargos", tipo: "numero", mitad: true },
            { key: "evidencia", label: "Evidencia", tipo: "select", opciones: ["Registro fílmico", "Registro fotográfico", "Informe de vigilancia", "Reporte de vecinos"] },
        ],
        requeridos: ["fecha", "hora", "torre", "apartamento", "residente", "norma", "motivo", "valor", "plazo"],
        defaults: (a) => ({
            fecha: fechaLarga(a).toUpperCase(),
            hora: a.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: false }),
            plazo: "5", evidencia: "Registro fílmico",
        }),
        resumen: (d) => [pesos(d.valor), d.norma].filter(Boolean).join(" · "),
        destinatario: (d) => d.residente,
    },
    {
        id: "listado_propietarios",
        corto: "Listado",
        label: "Listado por Torre y Apartamento",
        descripcion: "Listado editable para firmas, asistencia, ventas, entregas, votaciones y más, con las torres y apartamentos del programa.",
        icono: (s) => <FileSignature size={s} />,
        conUnidad: false,
        // El formulario de esta plantilla es el editor propio (EditorListado): columnas, opciones y datos.
        campos: [
            { key: "titulo", label: "Título del listado", mayusculas: true, placeholder: "Ej: LISTADO DE PROPIETARIOS – ASAMBLEA GENERAL 2026" },
        ],
        requeridos: ["titulo"],
        defaults: (a) => ({ fecha: fechaLarga(a), titulo: "", cfg: JSON.stringify(cfgPorDefecto()), vals: "{}" }),
        resumen: (d) => resumenListado(d.cfg),
        destinatario: (d) => d.titulo,
    },
];

export const MAPA_NUEVAS: Record<string, PlantillaDef> =
    Object.fromEntries(PLANTILLAS_NUEVAS.map((p) => [p.id, p]));

export const esPlantillaNueva = (tipo?: string | null): boolean => !!tipo && tipo in MAPA_NUEVAS;

// ── Conversión documento (fila de Supabase) ⇄ datos de la plantilla ───────────

const COLUMNAS = ["fecha", "hora", "residente", "torre", "apartamento"] as const;

interface FilaDoc {
    fecha: string; hora: string; torre: string; apartamento: string; residente: string; motivo: string;
}

export function datosDesdeDoc(doc: FilaDoc): Datos {
    let extra: Datos = {};
    try {
        const parsed = JSON.parse(doc.motivo || "{}");
        if (parsed && typeof parsed === "object") extra = parsed as Datos;
    } catch { /* motivo antiguo o vacío */ }
    return {
        ...extra,
        fecha: doc.fecha || "", hora: doc.hora || "", residente: doc.residente || "",
        torre: doc.torre || "", apartamento: doc.apartamento || "",
    };
}

export function filaDesdeDatos(d: Datos): FilaDoc {
    const extra: Datos = {};
    for (const k of Object.keys(d)) {
        if (!(COLUMNAS as readonly string[]).includes(k) && k !== "__unidad__") extra[k] = d[k] ?? "";
    }
    return {
        fecha: d.fecha || "", hora: d.hora || "", residente: d.residente || "",
        torre: d.torre || "", apartamento: d.apartamento || "",
        motivo: JSON.stringify(extra),
    };
}