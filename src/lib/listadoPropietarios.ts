// ─────────────────────────────────────────────────────────────────────────────
// LISTADO POR TORRE Y APARTAMENTO (plantilla "listado_propietarios")
// Lógica pura (sin React) compartida por el editor del formulario y por la hoja.
//
// Un mismo listado sirve para muchas cosas (firmas, asistencia, venta de productos,
// votación, entrega de elementos…): la administradora arma las columnas y, si quiere,
// escribe los datos antes de imprimir. Todo se guarda como texto JSON dentro de los
// datos del documento (claves `cfg` y `vals`), sin cambios en la base de datos.
// ─────────────────────────────────────────────────────────────────────────────

export const TIPO_LISTADO = "listado_propietarios";

export type TipoCol = "texto" | "numero" | "dinero" | "casilla" | "firma";

export interface ColListado {
    id: string;
    nombre: string;
    tipo: TipoCol;
    /** Muestra el total al final de cada torre (números y valores se suman; las casillas se cuentan). */
    suma: boolean;
}

export interface CfgListado {
    preset: string;                 // id del tipo rápido aplicado ("personalizado" si se editó a mano)
    cols: ColListado[];
    nombre: boolean;                // columna con el nombre del propietario
    dosLineas: boolean;             // dos líneas por apartamento: propietario y arrendatario
    firmas: boolean;                // campos de firma del administrador y del contador
    torres: string[] | null;        // null = todas menos las excluidas por defecto
}

/** Datos escritos: "Torre 5|101" (propietario) y "Torre 5|101#2" (arrendatario) → { idColumna: valor } */
export type ValsListado = Record<string, Record<string, string>>;

export interface ResidenteLista { torre: string; apartamento: string; nombre: string }

export const TIPOS_COL: { id: TipoCol; label: string }[] = [
    { id: "texto", label: "Texto" },
    { id: "numero", label: "Número" },
    { id: "dinero", label: "Valor en $" },
    { id: "casilla", label: "Casilla ✓" },
    { id: "firma", label: "Firma" },
];

export const MAX_COLUMNAS = 6;
/** Clave, dentro de `vals`, del nombre escrito a mano (arrendatario, o propietario si no hay en el sistema). */
export const COL_NOMBRE = "__n";
/** Torres que no entran por defecto (se pueden activar a mano en el editor). */
export const TORRES_EXCLUIDAS_POR_DEFECTO = ["Torre 1"];
/** Líneas de tabla que caben en una hoja carta sin encoger nada. */
const LINEAS_POR_HOJA = 26;

// ── Utilidades ───────────────────────────────────────────────────────────────

export const soloDigitos = (s?: string) => (s || "").replace(/[^\d]/g, "");
export const miles = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const normTexto = (s?: string) => (s || "").trim().toLowerCase();
export const numeroTorre = (t: string) => t.replace(/^\s*torre\s*/i, "").trim() || t.trim();
const porNumero = (a: string, b: string) => a.localeCompare(b, "es", { numeric: true });

export const claveApto = (torre: string, apto: string, linea: 1 | 2 = 1) =>
    `${torre.trim()}|${apto.trim()}${linea === 2 ? "#2" : ""}`;

// ── Tipos rápidos ────────────────────────────────────────────────────────────

type DefCol = [nombre: string, tipo: TipoCol, suma?: boolean];

export interface PresetListado { id: string; label: string; descripcion: string; titulo: string; cfg: () => CfgListado }

const armar = (preset: string, cols: DefCol[], extra: Partial<Omit<CfgListado, "preset" | "cols">> = {}): CfgListado => ({
    preset,
    cols: cols.map(([nombre, tipo, suma], i) => ({ id: `c${i + 1}`, nombre, tipo, suma: !!suma })),
    nombre: true, dosLineas: false, firmas: false, torres: null,
    ...extra,
});

export const PRESETS: PresetListado[] = [
    {
        id: "firma", label: "Con firma", titulo: "LISTADO DE PROPIETARIOS", descripcion: "Una columna de firma por apartamento",
        cfg: () => armar("firma", [["Firma", "firma"]], { firmas: true })
    },
    {
        id: "informativo", label: "Solo listado", titulo: "LISTADO DE PROPIETARIOS", descripcion: "Torre, apartamento y nombre, sin firma",
        cfg: () => armar("informativo", [])
    },
    {
        id: "venta", label: "Venta de productos", titulo: "LISTADO DE VENTA DE PRODUCTOS", descripcion: "Cantidad y valor del propietario y del arrendatario",
        cfg: () => armar("venta", [["Cantidad", "numero", true], ["Valor pagado", "dinero", true], ["Firma", "firma"]], { dosLineas: true, firmas: true })
    },
    {
        id: "asistencia", label: "Asistencia", titulo: "LISTADO DE ASISTENCIA", descripcion: "Hora de llegada, poder y firma",
        cfg: () => armar("asistencia", [["Hora de llegada", "texto"], ["Con poder", "casilla", true], ["Firma", "firma"]], { firmas: true })
    },
    {
        id: "entrega", label: "Entrega de elementos", titulo: "LISTADO DE ENTREGA", descripcion: "Controles, tarjetas, llaves, kits… con firma de recibido",
        cfg: () => armar("entrega", [["Cantidad", "numero", true], ["Firma de recibido", "firma"]], { firmas: true })
    },
    {
        id: "votacion", label: "Votación", titulo: "LISTADO DE VOTACIÓN", descripcion: "Sí, No y Abstención por apartamento",
        cfg: () => armar("votacion", [["Sí", "casilla", true], ["No", "casilla", true], ["Abstención", "casilla", true], ["Firma", "firma"]], { firmas: true })
    },
    {
        id: "datos", label: "Actualización de datos", titulo: "ACTUALIZACIÓN DE DATOS", descripcion: "Celular, correo, placas y mascotas para llenar",
        cfg: () => armar("datos", [["Celular", "texto"], ["Correo", "texto"], ["Placas", "texto"], ["Mascotas", "texto"]])
    },
    {
        id: "cobro", label: "Cobro especial", titulo: "LISTADO DE COBRO", descripcion: "Valor, si pagó y número de recibo",
        cfg: () => armar("cobro", [["Valor", "dinero", true], ["Pagó", "casilla", true], ["Recibo No.", "texto"]], { firmas: true })
    },
    {
        id: "actividad", label: "Inscripción a actividad", titulo: "LISTADO DE INSCRIPCIÓN", descripcion: "Cuántas personas asisten por apartamento",
        cfg: () => armar("actividad", [["Personas", "numero", true], ["Observaciones", "texto"]])
    },
];

export const cfgPorDefecto = (): CfgListado => PRESETS[0].cfg();

// ── Lectura segura de lo guardado ────────────────────────────────────────────

const TIPOS_VALIDOS = TIPOS_COL.map((t) => t.id);

export function leerCfg(texto?: string): CfgListado {
    const base = cfgPorDefecto();
    if (!texto) return base;
    try {
        const p = JSON.parse(texto);
        if (!p || typeof p !== "object") return base;
        const cols: ColListado[] = (Array.isArray(p.cols) ? p.cols : []).slice(0, MAX_COLUMNAS).map((c: Partial<ColListado> | null, i: number) => {
            const tipo: TipoCol = c?.tipo && TIPOS_VALIDOS.includes(c.tipo) ? c.tipo : "texto";
            return {
                id: typeof c?.id === "string" && c.id ? c.id : `c${i + 1}`,
                nombre: String(c?.nombre ?? "").slice(0, 40),
                tipo,
                suma: tipo !== "texto" && tipo !== "firma" && !!c?.suma,
            };
        });
        return {
            preset: typeof p.preset === "string" ? p.preset : "personalizado",
            cols,
            nombre: p.nombre !== false,
            dosLineas: !!p.dosLineas,
            firmas: !!p.firmas,
            torres: Array.isArray(p.torres) ? p.torres.map(String) : null,
        };
    } catch {
        return base;
    }
}

export function leerVals(texto?: string): ValsListado {
    if (!texto) return {};
    try {
        const p = JSON.parse(texto);
        return p && typeof p === "object" && !Array.isArray(p) ? (p as ValsListado) : {};
    } catch {
        return {};
    }
}

/** Quita los datos de columnas que ya no existen y los valores vacíos (el JSON queda corto). */
export function podarVals(vals: ValsListado, cfg: CfgListado): ValsListado {
    const ids = new Set<string>([COL_NOMBRE, ...cfg.cols.filter((c) => c.tipo !== "firma").map((c) => c.id)]);
    const out: ValsListado = {};
    for (const [k, fila] of Object.entries(vals)) {
        const limpia: Record<string, string> = {};
        for (const [id, v] of Object.entries(fila || {})) if (ids.has(id) && v !== "" && v != null) limpia[id] = v;
        if (Object.keys(limpia).length) out[k] = limpia;
    }
    return out;
}

// ── Torres, páginas y totales ────────────────────────────────────────────────

export function torresActivas(estructura: Record<string, string[]>, cfg: CfgListado): string[] {
    const claves = Object.keys(estructura || {});
    const elegidas = cfg.torres
        ? claves.filter((t) => cfg.torres!.some((x) => normTexto(x) === normTexto(t)))
        : claves.filter((t) => !TORRES_EXCLUIDAS_POR_DEFECTO.map(normTexto).includes(normTexto(t)));
    return elegidas.sort(porNumero);
}

export const aptosDeTorre = (estructura: Record<string, string[]>, torre: string): string[] =>
    [...(estructura[torre] || [])].sort(porNumero);

export const hayTotales = (cfg: CfgListado) => cfg.cols.some((c) => c.suma && c.tipo !== "texto" && c.tipo !== "firma");

export interface PaginaListado {
    torre: string;
    aptos: string[];                // los de esta hoja
    todosLosAptos: string[];        // todos los de la torre (para sus totales)
    continuacion: boolean;
    ultimaDeTorre: boolean;
}

export function paginasListado(estructura: Record<string, string[]>, cfg: CfgListado): PaginaListado[] {
    const reserva = hayTotales(cfg) ? 2 : 0;                       // filas de total de torre y total general
    const lineas = LINEAS_POR_HOJA - reserva;
    const aptosPorHoja = Math.max(1, cfg.dosLineas ? Math.floor(lineas / 2) : lineas);
    const paginas: PaginaListado[] = [];
    for (const torre of torresActivas(estructura, cfg)) {
        const aptos = aptosDeTorre(estructura, torre);
        if (aptos.length === 0) continue;
        const nPaginas = Math.ceil(aptos.length / aptosPorHoja);
        const porPagina = Math.ceil(aptos.length / nPaginas);      // reparte parejo, sin hojas de 1 fila
        for (let i = 0; i < nPaginas; i++) {
            paginas.push({
                torre, aptos: aptos.slice(i * porPagina, (i + 1) * porPagina), todosLosAptos: aptos,
                continuacion: i > 0, ultimaDeTorre: i === nPaginas - 1,
            });
        }
    }
    return paginas;
}

/** Total de una columna sobre un conjunto de apartamentos de una torre (suma ambas líneas si hay dos). */
export function totalColumna(col: ColListado, vals: ValsListado, torre: string, aptos: string[], dosLineas: boolean): number {
    let total = 0;
    for (const apto of aptos) {
        for (const linea of (dosLineas ? [1, 2] : [1]) as (1 | 2)[]) {
            const v = vals[claveApto(torre, apto, linea)]?.[col.id] ?? "";
            if (col.tipo === "casilla") total += v === "1" ? 1 : 0;
            else total += Number(soloDigitos(v)) || 0;
        }
    }
    return total;
}

export const textoTotal = (col: ColListado, n: number): string =>
    col.tipo === "dinero" ? `$${miles(n)}` : String(n);

export function nombresPorUnidad(residentes: ResidenteLista[] | null | undefined): Map<string, string> {
    const m = new Map<string, string[]>();
    for (const r of residentes || []) {
        const k = claveApto(normTexto(r.torre), normTexto(r.apartamento));
        const n = (r.nombre || "").trim();
        if (!n) continue;
        const lista = m.get(k) || [];
        if (!lista.includes(n)) lista.push(n);
        m.set(k, lista);
    }
    return new Map(Array.from(m, ([k, v]) => [k, v.join(" / ")] as [string, string]));
}
/** Clave con la que se busca el nombre en el mapa de nombresPorUnidad. */
export const claveNombre = (torre: string, apto: string) => claveApto(normTexto(torre), normTexto(apto));

/** Texto corto para el historial. */
export function resumenListado(texto?: string): string {
    const cfg = leerCfg(texto);
    const preset = PRESETS.find((p) => p.id === cfg.preset);
    const tipo = preset ? preset.label : "Personalizado";
    return `${tipo} · ${cfg.torres ? `${cfg.torres.length} ${cfg.torres.length === 1 ? "torre" : "torres"}` : "todas las torres"}`;
}