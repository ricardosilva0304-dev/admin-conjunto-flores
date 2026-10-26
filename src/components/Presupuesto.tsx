"use client";
import { useState, useEffect, useMemo, useCallback, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { fechaColStr, hexToRgba } from "@/lib/utils";
import { HeaderLeaves } from "./ui/BrandDecor";
import { CargandoInline } from "./ui/PantallaCarga";
import { CATEGORIAS_GASTO } from "./Egresos";
import {
    PiggyBank, ChevronLeft, ChevronRight, Loader2, Lock, Unlock, Save, Check,
    AlertTriangle, TrendingDown, TrendingUp, Tags, X, Copy, FilePlus2, Sparkles,
    ChevronDown, Eye, Percent, Undo2,
} from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// PRESUPUESTO ANUAL
//  · Admin: crea, edita, aprueba y reabre el presupuesto; clasifica egresos.
//  · Contador: solo lectura (la base de datos también lo impide: RLS).
//  · Gastos: se comparan con `egresos` usando las mismas categorías de Egresos.
//  · Ingresos: se comparan en total contra `pagos` (recaudo real).
// Tablas: presupuesto_anual (estado por año) y presupuesto_lineas (valor por
// año + tipo + rubro + mes). Una vez APROBADO, las líneas quedan bloqueadas.
// ─────────────────────────────────────────────────────────────────────────────

const FONDO_OSCURO = "linear-gradient(135deg, #1c2430 0%, #151c27 100%)";
const SOMBRA_OSCURA = "shadow-[0_10px_30px_-12px_rgba(15,23,42,0.5)]";

const MESES_CORTO = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const MESES_LARGO = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const INGRESO_RUBROS = [
    "Cuotas de administración",
    "Parqueaderos",
    "Arriendo de tienda",
    "Cuotas extraordinarias",
    "Multas e intereses",
    "Reservas de zonas comunes",
    "Otros ingresos",
];
const GASTO_RUBROS: string[] = CATEGORIAS_GASTO;
const SIN_CLASIFICAR = "Sin clasificar";

type Tipo = "INGRESO" | "GASTO";
type Matriz = Record<string, number[]>; // "TIPO|rubro" -> 12 valores (ene..dic)
type Pestana = "resumen" | "presupuesto" | "ejecucion";

const clave = (t: Tipo, r: string) => `${t}|${r}`;
const doce = () => Array(12).fill(0) as number[];
const suma = (a: number[], hasta = 12) => a.slice(0, hasta).reduce((x, y) => x + y, 0);
const fmtNum = (n: number) => Math.round(n).toLocaleString("es-CO");
const fmtMoneda = (n: number) => `${n < 0 ? "-" : ""}$${fmtNum(Math.abs(n))}`;
const pct = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 100) : 0);

function normalizar(s: any): string {
    return String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
}

const categoriaValida = (c: any) => GASTO_RUBROS.includes(String(c ?? ""));
const rubroDeEgreso = (e: any) => (categoriaValida(e.categoria) ? e.categoria : SIN_CLASIFICAR);

function textoSobre(hex: string): string {
    let h = (hex || "").replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    if (h.length !== 6) return "#ffffff";
    const [r, g, b] = [0, 2, 4]
        .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#111114" : "#ffffff";
}

// Reglas de palabras clave para sugerir la categoría de un egreso (el orden importa).
const REGLAS_CATEGORIA: { categoria: string; patron: RegExp }[] = [
    { categoria: "Impuestos y tasas", patron: /\bDIAN\b|RETENCION|IMPUESTO|PREDIAL|\bICA\b|\bTASA\b/ },
    { categoria: "Seguros", patron: /\bSEGUROS?\b|POLIZA/ },
    { categoria: "Servicios públicos", patron: /\bENEL\b|CODENSA|ACUEDUCTO|ALCANTARILLADO|\bGAS NATURAL\b|INTERNET|CELULAR|\bTIGO\b|\bCLARO\b|ENERGIA|SERVICIO PUBLICO/ },
    { categoria: "Honorarios profesionales", patron: /CONTABLE|CONTADOR|ABOGADO|JURIDIC|SOFTWARE|HONORARIOS|REVISOR/ },
    { categoria: "Administración y nómina", patron: /SERVICIOS? ADMINISTRATIVOS?|NOMINA|SALARIO|BONIFICACION|PRESTACIONES|SEGURIDAD SOCIAL/ },
    { categoria: "Vigilancia y seguridad", patron: /VIGILANCIA|SEGURIDAD/ },
    { categoria: "Aseo y jardinería", patron: /\bASEO\b|TODERO|JARDIN|GUADA[NÑ]A|FUMIGACION|PLAGAS|TRAPERO|ESCOBA|JABON/ },
    { categoria: "Mantenimiento y reparaciones", patron: /MANTENIMIENTO|REPARA|ARREGLO|PLOMERIA|TUBERIA|TUBO|CABLE|MATERIALES|FERRETERIA|FERRETORNILLOS|DEPOSITO|LADRILLO|CEMENTO|PINTURA|REFLECTOR|SOLDADURA|MANO DE OBRA|DESTAPONAMIENTO|SONDA|TANQUE|INSTALACION|MALLA|LUMIELECTRICOS|ESTRUCTURAS METALICAS/ },
    { categoria: "Vigilancia y seguridad", patron: /CAMARAS?|CCTV|ELECTRIFICADOR|CERCA ELECTRICA|CONTROL DE ACCESO|\bCHIPS?\b|\bLECTOR\b/ },
    { categoria: "Insumos y suministros", patron: /ELEMENTOS|PAPELERIA|TONER|REFRIGERIO|TELEVISOR|MAUSE|\bHUB\b|GASOLINA|ACEITE|TAPETES?|SUMINISTROS?/ },
    { categoria: "Otros", patron: /RESERVA PRESUPUESTAL|\bBANCO\b|COMISION|\bGMF\b/ },
];

function sugerirCategoria(e: any): string {
    const texto = normalizar(`${e.pagado_a ?? ""} ${String(e.concepto ?? "").replace(/\|\|/g, " ; ").replace(/\|/g, " ")}`);
    return REGLAS_CATEGORIA.find((r) => r.patron.test(texto))?.categoria ?? "";
}

// Trae todas las filas aunque pasen de 1.000 (límite por consulta de Supabase).
async function traerTodo(
    consulta: (desde: number, hasta: number) => PromiseLike<{ data: any[] | null; error: any }>
): Promise<any[]> {
    const out: any[] = [];
    const PAG = 1000;
    for (let desde = 0; ; desde += PAG) {
        const { data, error } = await consulta(desde, desde + PAG - 1);
        if (error) throw error;
        out.push(...(data || []));
        if (!data || data.length < PAG) break;
    }
    return out;
}

const mesDeFecha = (f: any) => {
    const m = parseInt(String(f ?? "").slice(5, 7), 10);
    return m >= 1 && m <= 12 ? m - 1 : -1;
};

function matrizDesdeFilas(filas: any[]): Matriz {
    const m: Matriz = {};
    INGRESO_RUBROS.forEach((r) => (m[clave("INGRESO", r)] = doce()));
    GASTO_RUBROS.forEach((r) => (m[clave("GASTO", r)] = doce()));
    filas.forEach((f) => {
        const k = clave(f.tipo, f.rubro);
        if (!m[k]) m[k] = doce();
        if (f.mes >= 1 && f.mes <= 12) m[k][f.mes - 1] = Number(f.valor) || 0;
    });
    return m;
}

const copiarMatriz = (m: Matriz): Matriz => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, [...v]]));

// ═════════════════════════════════════════════════════════════════════════════
// PIEZAS DE UI
// ═════════════════════════════════════════════════════════════════════════════
function HojasMarca({ color, className = "" }: { color: string; className?: string }) {
    return (
        <div aria-hidden="true" className={`absolute pointer-events-none select-none aspect-[150/56] ${className}`}>
            <HeaderLeaves color={color} className="w-full h-full" />
        </div>
    );
}

function KpiOscuro({ icono, color, label, valor, sub }: { icono: ReactNode; color: string; label: string; valor: string; sub?: string }) {
    return (
        <div className="rounded-2xl bg-white/[0.05] border border-white/[0.07] p-3 sm:p-4 min-w-0 flex items-center gap-3">
            <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center shrink-0 ring-1"
                style={{ backgroundColor: hexToRgba(color, 0.18), color, ["--tw-ring-color" as any]: hexToRgba(color, 0.35) }}>
                {icono}
            </span>
            <div className="min-w-0">
                <p className="text-[10px] font-bold text-slate-400 leading-tight">{label}</p>
                <p className="text-white font-extrabold text-lg sm:text-xl tabular-nums leading-tight mt-0.5 truncate">{valor}</p>
                {sub && <p className="text-[10px] sm:text-[11px] text-slate-500 font-semibold mt-0.5 truncate">{sub}</p>}
            </div>
        </div>
    );
}

function CeldaValor({ valor, editable, onCommit, fuerte = false }: { valor: number; editable: boolean; onCommit: (n: number) => void; fuerte?: boolean }) {
    const [editando, setEditando] = useState(false);
    const [txt, setTxt] = useState("");
    if (!editable) {
        return <span className={`block px-1.5 text-right tabular-nums ${fuerte ? "font-black text-slate-900" : "font-semibold text-slate-700"}`}>{valor ? fmtNum(valor) : "—"}</span>;
    }
    return (
        <input
            inputMode="numeric"
            placeholder="0"
            className={`w-full h-8 px-1.5 text-right tabular-nums rounded-lg border border-transparent bg-slate-50 hover:border-slate-300 focus:border-slate-500 focus:bg-white outline-none transition ${fuerte ? "font-black text-slate-900" : "font-semibold text-slate-700"}`}
            value={editando ? txt : valor ? fmtNum(valor) : ""}
            onFocus={(e) => { setEditando(true); setTxt(valor ? String(Math.round(valor)) : ""); const el = e.currentTarget; requestAnimationFrame(() => el.select()); }}
            onChange={(e) => setTxt(e.target.value.replace(/\D/g, ""))}
            onBlur={() => { setEditando(false); const n = parseInt(txt || "0", 10) || 0; if (n !== Math.round(valor)) onCommit(n); }}
            onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
        />
    );
}

function colorProgreso(p: number) {
    return p > 100 ? "#f43f5e" : p > 75 ? "#f59e0b" : "#10b981";
}

function BarraProgreso({ valor }: { valor: number }) {
    return (
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, valor)}%`, backgroundColor: colorProgreso(valor) }} />
        </div>
    );
}

function BarrasMensuales({ titulo, presup, real, acento }: { titulo: string; presup: number[]; real: number[]; acento: string }) {
    const max = Math.max(1, ...presup, ...real);
    const ALTO = 110;
    return (
        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 min-w-0">
            <div className="flex items-center justify-between gap-3 flex-wrap">
                <p className="text-[13px] font-extrabold text-slate-800">{titulo}</p>
                <div className="flex items-center gap-3 text-[10.5px] font-semibold text-slate-500">
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-slate-300" />Presupuestado</span>
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: acento }} />Real</span>
                </div>
            </div>
            <div className="mt-4 flex items-end gap-1 sm:gap-2" style={{ height: ALTO + 18 }}>
                {MESES_CORTO.map((m, i) => (
                    <div key={m} className="flex-1 min-w-0 flex flex-col items-center justify-end gap-1">
                        <div className="w-full flex items-end justify-center gap-[2px]" style={{ height: ALTO }}>
                            <div className="w-1/2 max-w-[14px] rounded-t bg-slate-300" style={{ height: Math.round((presup[i] / max) * ALTO) }} title={`${m}: presupuestado ${fmtMoneda(presup[i])}`} />
                            <div className="w-1/2 max-w-[14px] rounded-t" style={{ height: Math.round((real[i] / max) * ALTO), backgroundColor: presup[i] > 0 && real[i] > presup[i] ? "#f43f5e" : acento }} title={`${m}: real ${fmtMoneda(real[i])}`} />
                        </div>
                        <span className="text-[9.5px] font-bold text-slate-400">{m}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// CLASIFICADOR DE EGRESOS (solo admin)
// Los egresos antiguos quedaron con la categoría "Gasto Operativo" (valor por
// defecto de la base de datos); aquí se les asigna una categoría real para que
// la ejecución del presupuesto sea por rubro.
// ═════════════════════════════════════════════════════════════════════════════
function ClasificadorEgresos({ items, acento, onClose, onGuardado }: {
    items: any[]; acento: string; onClose: () => void; onGuardado: () => void;
}) {
    const filas = useMemo(
        () => [...items].sort((a, b) => normalizar(a.pagado_a).localeCompare(normalizar(b.pagado_a)) || String(a.fecha).localeCompare(String(b.fecha))),
        [items]
    );
    const [sel, setSel] = useState<Record<number, string>>(() => {
        const inicial: Record<number, string> = {};
        items.forEach((e) => { const s = sugerirCategoria(e); if (s) inicial[e.id] = s; });
        return inicial;
    });
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState("");
    const txtAcento = textoSobre(acento);
    const prellenadas = useMemo(() => items.filter((e) => sugerirCategoria(e)).length, [items]);
    const asignados = filas.filter((e) => sel[e.id]).length;

    function elegir(e: any, categoria: string) {
        setSel((prev) => {
            const nuevo = { ...prev };
            if (categoria) nuevo[e.id] = categoria; else delete nuevo[e.id];
            // Mismo proveedor y aún sin categoría -> se le aplica la misma, para ahorrar clics.
            if (categoria) {
                const prov = normalizar(e.pagado_a);
                filas.forEach((o) => { if (o.id !== e.id && normalizar(o.pagado_a) === prov && !nuevo[o.id]) nuevo[o.id] = categoria; });
            }
            return nuevo;
        });
    }

    async function guardar() {
        setGuardando(true);
        setError("");
        try {
            const porCategoria: Record<string, number[]> = {};
            Object.entries(sel).forEach(([id, c]) => { if (c) (porCategoria[c] ||= []).push(Number(id)); });
            for (const [categoria, ids] of Object.entries(porCategoria)) {
                for (let i = 0; i < ids.length; i += 200) {
                    const { error: e } = await supabase.from("egresos").update({ categoria }).in("id", ids.slice(i, i + 200));
                    if (e) throw e;
                }
            }
            onGuardado();
        } catch (e: any) {
            console.error(e);
            setError("No se pudo guardar la clasificación. Intenta de nuevo.");
            setGuardando(false);
        }
    }

    return (
        <div className="fixed inset-0 z-[400] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
            <div className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-3xl bg-white shadow-2xl overflow-hidden">
                <div className="relative overflow-hidden shrink-0 flex items-center gap-3 px-4 sm:px-5 py-4 border-b border-white/[0.07]" style={{ background: FONDO_OSCURO }}>
                    <HojasMarca color={acento} className="bottom-0 right-0 h-full opacity-50" />
                    <span className="relative w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-white/[0.06] ring-1 ring-white/[0.07]" style={{ color: acento }}><Tags size={19} /></span>
                    <div className="relative min-w-0 flex-1">
                        <h3 className="text-white font-bold text-[16px] sm:text-lg leading-tight truncate">Clasificar egresos</h3>
                        <p className="mt-1 text-[11px] font-medium text-slate-400 truncate">Asigna una categoría para comparar contra el presupuesto</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Cerrar" className="relative shrink-0 w-9 h-9 flex items-center justify-center rounded-xl bg-white/[0.06] ring-1 ring-white/[0.07] text-slate-300 hover:text-white hover:bg-white/10 transition"><X size={17} /></button>
                </div>

                <div className="px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 text-[12px] font-medium text-slate-600 leading-relaxed">
                    {prellenadas > 0
                        ? <>Dejé sugerida la categoría de <b>{prellenadas}</b> de {filas.length} egresos según el proveedor y el concepto. Revísalas y cambia las que no coincidan. Al elegir una categoría, se aplica a los demás egresos del mismo proveedor que estén sin categoría.</>
                        : <>Elige la categoría de cada egreso. Al elegirla, se aplica a los demás egresos del mismo proveedor que estén sin categoría.</>}
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
                    {filas.map((e) => (
                        <div key={e.id} className="flex items-center gap-3 px-4 sm:px-5 py-2.5">
                            <div className="min-w-0 flex-1">
                                <p className="text-[12px] font-bold text-slate-800 truncate">{e.pagado_a || "—"}</p>
                                <p className="text-[11px] font-medium text-slate-400 truncate">{String(e.concepto || "").split("||")[0].split("|")[0]}</p>
                            </div>
                            <span className="hidden sm:block shrink-0 text-[12px] font-black text-slate-700 tabular-nums w-24 text-right">{fmtMoneda(Number(e.monto) || 0)}</span>
                            <select
                                value={sel[e.id] || ""}
                                onChange={(ev) => elegir(e, ev.target.value)}
                                className={`shrink-0 h-9 w-[150px] sm:w-[210px] px-2 rounded-lg border text-[12px] font-semibold outline-none focus:ring-2 focus:ring-slate-200 ${sel[e.id] ? "border-slate-300 bg-white text-slate-800" : "border-amber-300 bg-amber-50 text-amber-800"}`}
                            >
                                <option value="">Sin categoría</option>
                                {GASTO_RUBROS.map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </div>
                    ))}
                </div>

                <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-t border-slate-200">
                    <div className="min-w-0">
                        <p className="text-[12.5px] font-black text-slate-800 tabular-nums">{asignados} de {filas.length} con categoría</p>
                        {error && <p className="text-[11px] font-semibold text-rose-600">{error}</p>}
                    </div>
                    <button type="button" onClick={guardar} disabled={guardando || asignados === 0}
                        className="h-11 px-5 rounded-xl flex items-center gap-2 text-xs font-black uppercase tracking-wide disabled:opacity-40 active:scale-[0.98] transition shrink-0"
                        style={{ backgroundColor: acento, color: txtAcento }}>
                        {guardando ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                        Guardar clasificación
                    </button>
                </div>
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// COMPONENTE PRINCIPAL
// ═════════════════════════════════════════════════════════════════════════════
export default function Presupuesto({ role }: { role?: string }) {
    const { config } = useConfigGlobal();
    const acento = config.colorAcento;
    const txtAcento = textoSobre(acento);
    const puedeEditar = role === "admin";

    const hoy = fechaColStr();
    const anioActual = parseInt(hoy.slice(0, 4), 10);
    const mesActual = parseInt(hoy.slice(5, 7), 10);

    const [anio, setAnio] = useState(anioActual);
    const [pestana, setPestana] = useState<Pestana>("resumen");
    const [cargando, setCargando] = useState(true);
    const [errorCarga, setErrorCarga] = useState("");
    const [anual, setAnual] = useState<any | null>(null);
    const [original, setOriginal] = useState<Matriz>({});
    const [draft, setDraft] = useState<Matriz>({});
    const [egresos, setEgresos] = useState<any[]>([]);
    const [pagos, setPagos] = useState<any[]>([]);
    const [guardando, setGuardando] = useState(false);
    const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
    const [aumento, setAumento] = useState("");
    const [copiaPct, setCopiaPct] = useState("0");
    const [mostrarClasificador, setMostrarClasificador] = useState(false);
    const [nombreUsuario, setNombreUsuario] = useState("");
    const [vistaEjec, setVistaEjec] = useState<"rubro" | "mes">("rubro");
    const [baseEjec, setBaseEjec] = useState<"acumulado" | "anual">("acumulado");
    const [rubroAbierto, setRubroAbierto] = useState<string | null>(null);

    // Meses transcurridos del año elegido (para el presupuesto "acumulado a la fecha")
    const mesCorte = anio < anioActual ? 12 : anio === anioActual ? mesActual : 0;

    const mostrarAviso = (tipo: "ok" | "error", texto: string) => {
        setAviso({ tipo, texto });
        setTimeout(() => setAviso(null), 4500);
    };

    const cargar = useCallback(async (a: number) => {
        setCargando(true);
        setErrorCarga("");
        try {
            const ini = `${a}-01-01`;
            const fin = `${a + 1}-01-01`;
            const [anualRes, lineasRes, egresosRows, pagosRows] = await Promise.all([
                supabase.from("presupuesto_anual").select("*").eq("anio", a).maybeSingle(),
                supabase.from("presupuesto_lineas").select("tipo, rubro, mes, valor").eq("anio", a).limit(1000),
                traerTodo((d, h) => supabase.from("egresos").select("id, fecha, monto, categoria, pagado_a, concepto").gte("fecha", ini).lt("fecha", fin).order("id").range(d, h)),
                traerTodo((d, h) => supabase.from("pagos").select("id, monto_total, fecha_pago").gte("fecha_pago", ini).lt("fecha_pago", fin).order("id").range(d, h)),
            ]);
            if (anualRes.error) throw anualRes.error;
            if (lineasRes.error) throw lineasRes.error;
            const m = matrizDesdeFilas(lineasRes.data || []);
            setAnual(anualRes.data || null);
            setOriginal(m);
            setDraft(copiarMatriz(m));
            setEgresos(egresosRows);
            setPagos(pagosRows);
            setRubroAbierto(null);
        } catch (e: any) {
            console.error(e);
            setErrorCarga("No se pudo cargar el presupuesto. Revisa tu conexión e intenta de nuevo.");
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => { cargar(anio); }, [anio, cargar]);

    useEffect(() => {
        if (!puedeEditar) return;
        (async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;
            const { data } = await supabase.from("perfiles_admin").select("nombre").eq("auth_user_id", user.id).maybeSingle();
            if (data?.nombre) setNombreUsuario(data.nombre);
        })();
    }, [puedeEditar]);

    useEffect(() => { setBaseEjec(anio === anioActual ? "acumulado" : "anual"); }, [anio, anioActual]);

    // ── Cambios sin guardar ──────────────────────────────────────────────────
    const celdasCambiadas = useMemo(() => {
        const out: { tipo: Tipo; rubro: string; mes: number; valor: number }[] = [];
        Object.keys(draft).forEach((k) => {
            const [tipo, rubro] = k.split("|") as [Tipo, string];
            const base = original[k] || doce();
            draft[k].forEach((v, i) => { if (Math.round(v) !== Math.round(base[i])) out.push({ tipo, rubro, mes: i + 1, valor: Math.round(v) }); });
        });
        return out;
    }, [draft, original]);
    const hayCambios = celdasCambiadas.length > 0;

    const esBorrador = anual?.estado === "BORRADOR";
    const editable = puedeEditar && esBorrador;

    function cambiarAnio(nuevo: number) {
        if (nuevo < 2020 || nuevo > 2100 || nuevo === anio) return;
        if (hayCambios && !window.confirm("Tienes cambios sin guardar en este presupuesto. Si cambias de año se perderán. ¿Continuar?")) return;
        setAnio(nuevo);
    }

    // ── Edición ──────────────────────────────────────────────────────────────
    function setCelda(tipo: Tipo, rubro: string, mes: number, valor: number) {
        setDraft((d) => { const k = clave(tipo, rubro); const fila = [...(d[k] || doce())]; fila[mes] = valor; return { ...d, [k]: fila }; });
    }

    function repartirAnual(tipo: Tipo, rubro: string, total: number) {
        const base = Math.floor(total / 12);
        const resto = total - base * 12;
        const fila = Array.from({ length: 12 }, (_, i) => base + (i < resto ? 1 : 0));
        setDraft((d) => ({ ...d, [clave(tipo, rubro)]: fila }));
    }

    function aplicarAumento() {
        const p = parseFloat(aumento.replace(",", "."));
        if (isNaN(p) || p === 0) return;
        setDraft((d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.map((x) => Math.round(x * (1 + p / 100)))])));
        setAumento("");
    }

    async function guardarCambios() {
        if (!hayCambios) return;
        setGuardando(true);
        try {
            const ahora = new Date().toISOString();
            const filas = celdasCambiadas.map((c) => ({ anio, tipo: c.tipo, rubro: c.rubro, mes: c.mes, valor: c.valor, updated_at: ahora }));
            for (let i = 0; i < filas.length; i += 500) {
                const { error } = await supabase.from("presupuesto_lineas").upsert(filas.slice(i, i + 500), { onConflict: "anio,tipo,rubro,mes" });
                if (error) throw error;
            }
            await supabase.from("presupuesto_anual").update({ updated_at: ahora }).eq("anio", anio);
            setOriginal(copiarMatriz(draft));
            mostrarAviso("ok", "Presupuesto guardado.");
        } catch (e: any) {
            console.error(e);
            mostrarAviso("error", "No se pudo guardar. Si el presupuesto ya fue aprobado, reábrelo para editarlo.");
        } finally {
            setGuardando(false);
        }
    }

    async function crearPresupuesto(copiarAnterior: boolean) {
        setGuardando(true);
        try {
            const { error } = await supabase.from("presupuesto_anual").insert({ anio, estado: "BORRADOR" });
            if (error) throw error;
            if (copiarAnterior) {
                const { data: previas, error: e2 } = await supabase.from("presupuesto_lineas").select("tipo, rubro, mes, valor").eq("anio", anio - 1).limit(1000);
                if (e2) throw e2;
                const factor = 1 + (parseFloat(copiaPct.replace(",", ".")) || 0) / 100;
                const filas = (previas || []).filter((f) => Number(f.valor) > 0).map((f) => ({ anio, tipo: f.tipo, rubro: f.rubro, mes: f.mes, valor: Math.round(Number(f.valor) * factor) }));
                for (let i = 0; i < filas.length; i += 500) {
                    const { error: e3 } = await supabase.from("presupuesto_lineas").insert(filas.slice(i, i + 500));
                    if (e3) throw e3;
                }
            }
            await cargar(anio);
            setPestana("presupuesto");
            mostrarAviso("ok", `Presupuesto ${anio} creado en borrador.`);
        } catch (e: any) {
            console.error(e);
            mostrarAviso("error", "No se pudo crear el presupuesto.");
        } finally {
            setGuardando(false);
        }
    }

    async function cambiarEstado(aprobar: boolean) {
        if (aprobar && hayCambios) { mostrarAviso("error", "Guarda los cambios antes de aprobar el presupuesto."); return; }
        const msg = aprobar
            ? `Al aprobar el presupuesto ${anio} quedará bloqueado y no se podrá editar hasta que lo reabras. ¿Aprobarlo?`
            : `Al reabrir el presupuesto ${anio} volverá a ser un borrador editable. ¿Reabrirlo?`;
        if (!window.confirm(msg)) return;
        setGuardando(true);
        try {
            const cambios = aprobar
                ? { estado: "APROBADO", aprobado_en: new Date().toISOString(), aprobado_por: nombreUsuario || null, updated_at: new Date().toISOString() }
                : { estado: "BORRADOR", aprobado_en: null, aprobado_por: null, updated_at: new Date().toISOString() };
            const { error } = await supabase.from("presupuesto_anual").update(cambios).eq("anio", anio);
            if (error) throw error;
            setAnual((a: any) => ({ ...a, ...cambios }));
            mostrarAviso("ok", aprobar ? "Presupuesto aprobado." : "Presupuesto reabierto como borrador.");
        } catch (e: any) {
            console.error(e);
            mostrarAviso("error", "No se pudo cambiar el estado del presupuesto.");
        } finally {
            setGuardando(false);
        }
    }

    // ── Cifras derivadas (usan lo GUARDADO, no los cambios sin guardar) ─────
    const real = useMemo(() => {
        const gasto: Record<string, number[]> = {};
        [...GASTO_RUBROS, SIN_CLASIFICAR].forEach((r) => (gasto[r] = doce()));
        egresos.forEach((e) => { const i = mesDeFecha(e.fecha); if (i >= 0) gasto[rubroDeEgreso(e)][i] += Number(e.monto) || 0; });
        const ingreso = doce();
        pagos.forEach((p) => { const i = mesDeFecha(p.fecha_pago); if (i >= 0) ingreso[i] += Number(p.monto_total) || 0; });
        return { gasto, ingreso };
    }, [egresos, pagos]);

    const presupGastoMes = useMemo(() => {
        const t = doce();
        GASTO_RUBROS.forEach((r) => (original[clave("GASTO", r)] || doce()).forEach((v, i) => (t[i] += v)));
        return t;
    }, [original]);
    const presupIngresoMes = useMemo(() => {
        const t = doce();
        INGRESO_RUBROS.forEach((r) => (original[clave("INGRESO", r)] || doce()).forEach((v, i) => (t[i] += v)));
        return t;
    }, [original]);
    const realGastoMes = useMemo(() => {
        const t = doce();
        Object.values(real.gasto).forEach((arr) => arr.forEach((v, i) => (t[i] += v)));
        return t;
    }, [real]);

    const totGastoPres = suma(presupGastoMes);
    const totGastoReal = suma(realGastoMes);
    const totIngPres = suma(presupIngresoMes);
    const totIngReal = suma(real.ingreso);
    const gastoPresAcum = suma(presupGastoMes, mesCorte);
    const sinClasificar = useMemo(() => egresos.filter((e) => !categoriaValida(e.categoria)), [egresos]);
    const totSinClasificar = sinClasificar.reduce((a, e) => a + (Number(e.monto) || 0), 0);

    const alertas = useMemo(() => {
        const lista: { rubro: string; nivel: "rojo" | "amarillo"; texto: string; orden: number }[] = [];
        GASTO_RUBROS.forEach((r) => {
            const pres = suma(original[clave("GASTO", r)] || doce());
            const gast = suma(real.gasto[r]);
            if (pres === 0 && gast > 0) lista.push({ rubro: r, nivel: "amarillo", texto: `Tiene gastos por ${fmtMoneda(gast)} y no tiene presupuesto asignado.`, orden: 1 });
            else if (pres > 0 && gast > pres) lista.push({ rubro: r, nivel: "rojo", texto: `Superó el presupuesto anual: ${pct(gast, pres)}% (${fmtMoneda(gast - pres)} de más).`, orden: 3 });
            else if (pres > 0 && pct(gast, pres) >= 90) lista.push({ rubro: r, nivel: "amarillo", texto: `Ha usado el ${pct(gast, pres)}% del presupuesto anual.`, orden: 2 });
        });
        return lista.sort((a, b) => b.orden - a.orden);
    }, [original, real]);

    // ═══════════════════════════════════════════════════════════════════════
    // RENDER
    // ═══════════════════════════════════════════════════════════════════════
    const badgeEstado = anual
        ? anual.estado === "APROBADO"
            ? { txt: "Aprobado", cls: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300", icono: <Lock size={12} /> }
            : { txt: "Borrador", cls: "border-amber-400/40 bg-amber-400/10 text-amber-300", icono: <Unlock size={12} /> }
        : null;

    const pestanas: { id: Pestana; label: string }[] = [
        { id: "resumen", label: "Resumen" },
        { id: "presupuesto", label: "Presupuesto" },
        { id: "ejecucion", label: "Ejecución" },
    ];

    return (
        <div className="w-full max-w-none space-y-4 sm:space-y-5 pb-28 font-sans text-slate-800">
            {/* Encabezado */}
            <section className={`relative rounded-2xl overflow-hidden ${SOMBRA_OSCURA}`} style={{ background: FONDO_OSCURO }}>
                <div className="relative overflow-hidden flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 sm:py-5">
                    <HojasMarca color={acento} className="bottom-0 right-0 h-[72%] sm:h-full opacity-60" />
                    <div className="relative flex items-center gap-3 sm:gap-4 min-w-0">
                        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: txtAcento }}>
                            <PiggyBank size={21} />
                        </div>
                        <span className="w-px h-9 bg-white/10 shrink-0 hidden sm:block" />
                        <div className="min-w-0">
                            <h2 className="text-white font-bold text-[16px] sm:text-xl leading-tight truncate">Presupuesto {anio}</h2>
                            <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-1.5 truncate">
                                {puedeEditar ? "Planea y controla los ingresos y gastos del año" : "Consulta del presupuesto del año (solo lectura)"}
                            </p>
                        </div>
                    </div>

                    <div className="relative flex items-center gap-2 sm:gap-3">
                        {badgeEstado && (
                            <span className={`flex items-center gap-1.5 border px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider ${badgeEstado.cls}`}>
                                {badgeEstado.icono}{badgeEstado.txt}
                            </span>
                        )}
                        {!puedeEditar && (
                            <span className="flex items-center gap-1.5 border border-white/15 bg-white/5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider text-slate-300">
                                <Eye size={12} />Solo lectura
                            </span>
                        )}
                        <div className="flex items-center rounded-xl bg-white/[0.06] ring-1 ring-white/[0.07]">
                            <button type="button" onClick={() => cambiarAnio(anio - 1)} aria-label="Año anterior" className="w-9 h-9 flex items-center justify-center text-slate-300 hover:text-white"><ChevronLeft size={16} /></button>
                            <span className="px-1 text-white font-black text-sm tabular-nums min-w-[3rem] text-center">{anio}</span>
                            <button type="button" onClick={() => cambiarAnio(anio + 1)} aria-label="Año siguiente" className="w-9 h-9 flex items-center justify-center text-slate-300 hover:text-white"><ChevronRight size={16} /></button>
                        </div>
                    </div>
                </div>

                {anual && (
                    <div className="relative flex gap-1.5 px-3 sm:px-5 pb-3 sm:pb-4">
                        {pestanas.map((p) => (
                            <button key={p.id} type="button" onClick={() => setPestana(p.id)}
                                className={`h-9 px-4 rounded-xl text-[12px] font-bold transition ${pestana === p.id ? "" : "text-slate-300 hover:text-white hover:bg-white/[0.07]"}`}
                                style={pestana === p.id ? { backgroundColor: acento, color: txtAcento } : undefined}>
                                {p.label}
                            </button>
                        ))}
                    </div>
                )}
            </section>

            {aviso && (
                <div className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-[13px] font-semibold ${aviso.tipo === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-700"}`}>
                    {aviso.tipo === "ok" ? <Check size={16} /> : <AlertTriangle size={16} />}{aviso.texto}
                </div>
            )}

            {cargando ? (
                <div className="flex items-center justify-center py-24"><CargandoInline acento={acento} mensaje="Cargando presupuesto" /></div>
            ) : errorCarga ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
                    <p className="text-sm font-bold text-rose-700">{errorCarga}</p>
                    <button type="button" onClick={() => cargar(anio)} className="mt-3 h-10 px-5 rounded-xl bg-rose-600 text-white text-xs font-black uppercase tracking-wide">Reintentar</button>
                </div>
            ) : !anual ? (
                // ── Año sin presupuesto ──
                <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-10 text-center">
                    <div className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center" style={{ backgroundColor: hexToRgba(acento, 0.14), color: acento }}><PiggyBank size={26} /></div>
                    <h3 className="mt-4 text-lg font-extrabold text-slate-900">Aún no hay presupuesto para {anio}</h3>
                    {puedeEditar ? (
                        <>
                            <p className="mt-1.5 text-sm font-medium text-slate-500 max-w-md mx-auto">Empieza con uno en blanco o parte del presupuesto del año anterior y ajústalo.</p>
                            <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                                <button type="button" onClick={() => crearPresupuesto(false)} disabled={guardando}
                                    className="h-11 px-5 rounded-xl flex items-center justify-center gap-2 text-xs font-black uppercase tracking-wide disabled:opacity-50 active:scale-[0.98] transition"
                                    style={{ backgroundColor: acento, color: txtAcento }}>
                                    {guardando ? <Loader2 size={15} className="animate-spin" /> : <FilePlus2 size={15} />}Crear en blanco
                                </button>
                                <div className="flex items-center gap-2 justify-center">
                                    <button type="button" onClick={() => crearPresupuesto(true)} disabled={guardando}
                                        className="h-11 px-5 rounded-xl flex items-center justify-center gap-2 text-xs font-black uppercase tracking-wide border-2 border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 active:scale-[0.98] transition">
                                        <Copy size={15} />Copiar del {anio - 1}
                                    </button>
                                    <label className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-500">
                                        con
                                        <input inputMode="decimal" value={copiaPct} onChange={(e) => setCopiaPct(e.target.value.replace(/[^\d.,]/g, ""))}
                                            className="w-14 h-11 px-2 text-center rounded-xl border border-slate-200 font-bold text-slate-800 outline-none focus:border-slate-400" />
                                        % de aumento
                                    </label>
                                </div>
                            </div>
                            <p className="mt-3 text-[11.5px] font-medium text-slate-400">Si el {anio - 1} no tiene presupuesto, la copia quedará en ceros.</p>
                        </>
                    ) : (
                        <p className="mt-1.5 text-sm font-medium text-slate-500">El administrador todavía no lo ha creado.</p>
                    )}
                </div>
            ) : (
                <>
                    {/* ═══════════════ RESUMEN ═══════════════ */}
                    {pestana === "resumen" && (
                        <div className="space-y-4 sm:space-y-5">
                            <section className={`rounded-2xl p-3 sm:p-4 ${SOMBRA_OSCURA}`} style={{ background: FONDO_OSCURO }}>
                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3">
                                    <KpiOscuro icono={<TrendingDown size={18} />} color={acento} label="Gastos presupuestados" valor={fmtMoneda(totGastoPres)} sub={`Disponible: ${fmtMoneda(totGastoPres - totGastoReal)}`} />
                                    <KpiOscuro icono={<TrendingDown size={18} />} color="#f59e0b" label="Gastado en el año" valor={fmtMoneda(totGastoReal)} sub={totGastoPres > 0 ? `${pct(totGastoReal, totGastoPres)}% del presupuesto anual` : "Sin presupuesto de gastos"} />
                                    <KpiOscuro icono={<TrendingUp size={18} />} color={acento} label="Ingresos presupuestados" valor={fmtMoneda(totIngPres)} sub={`Faltan: ${fmtMoneda(Math.max(0, totIngPres - totIngReal))}`} />
                                    <KpiOscuro icono={<TrendingUp size={18} />} color="#38bdf8" label="Recaudado en el año" valor={fmtMoneda(totIngReal)} sub={totIngPres > 0 ? `${pct(totIngReal, totIngPres)}% del presupuesto anual` : "Sin presupuesto de ingresos"} />
                                </div>
                            </section>

                            {mesCorte > 0 && mesCorte < 12 && totGastoPres > 0 && (
                                <div className="rounded-2xl bg-white border border-slate-200 px-4 sm:px-5 py-4">
                                    <p className="text-[13px] font-extrabold text-slate-800">Gastos a {MESES_LARGO[mesCorte - 1]}</p>
                                    <p className="mt-1 text-[12.5px] font-medium text-slate-500">
                                        Lo presupuestado acumulado es {fmtMoneda(gastoPresAcum)} y se han gastado {fmtMoneda(totGastoReal)}.{" "}
                                        {totGastoReal <= gastoPresAcum
                                            ? <b className="text-emerald-700">Vas {fmtMoneda(gastoPresAcum - totGastoReal)} por debajo de lo planeado.</b>
                                            : <b className="text-rose-700">Vas {fmtMoneda(totGastoReal - gastoPresAcum)} por encima de lo planeado.</b>}
                                    </p>
                                </div>
                            )}

                            {sinClasificar.length > 0 && (
                                <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-start gap-3 min-w-0">
                                        <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
                                        <p className="text-[12.5px] font-semibold text-amber-900 leading-relaxed">
                                            {sinClasificar.length} egresos por {fmtMoneda(totSinClasificar)} no tienen categoría, así que no se pueden comparar por rubro.
                                        </p>
                                    </div>
                                    {puedeEditar && (
                                        <button type="button" onClick={() => setMostrarClasificador(true)}
                                            className="h-10 px-4 rounded-xl flex items-center gap-2 text-xs font-black uppercase tracking-wide bg-amber-600 text-white hover:bg-amber-700 active:scale-[0.98] transition shrink-0">
                                            <Sparkles size={14} />Clasificar ahora
                                        </button>
                                    )}
                                </div>
                            )}

                            {alertas.length > 0 && (
                                <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
                                    <p className="text-[13px] font-extrabold text-slate-800 mb-3">Rubros que requieren atención</p>
                                    <div className="space-y-2">
                                        {alertas.map((a) => (
                                            <div key={a.rubro} className={`flex items-start gap-3 rounded-xl px-3.5 py-2.5 ${a.nivel === "rojo" ? "bg-rose-50" : "bg-amber-50"}`}>
                                                <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${a.nivel === "rojo" ? "bg-rose-500" : "bg-amber-500"}`} />
                                                <p className="text-[12.5px] font-medium text-slate-700"><b className="font-extrabold text-slate-900">{a.rubro}.</b> {a.texto}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-5">
                                <BarrasMensuales titulo="Gastos por mes" presup={presupGastoMes} real={realGastoMes} acento={acento} />
                                <BarrasMensuales titulo="Ingresos por mes" presup={presupIngresoMes} real={real.ingreso} acento={acento} />
                            </div>

                            {anual.estado === "APROBADO" && anual.aprobado_en && (
                                <p className="text-[12px] font-medium text-slate-400 text-center">
                                    Aprobado el {new Date(anual.aprobado_en).toLocaleDateString("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "long", year: "numeric" })}
                                    {anual.aprobado_por ? ` por ${anual.aprobado_por}` : ""}.
                                </p>
                            )}
                        </div>
                    )}

                    {/* ═══════════════ PRESUPUESTO (EDITOR) ═══════════════ */}
                    {pestana === "presupuesto" && (
                        <div className="space-y-4">
                            {puedeEditar && (
                                <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                                    {esBorrador ? (
                                        <>
                                            <div className="flex items-center gap-2">
                                                <Percent size={15} className="text-slate-400" />
                                                <input inputMode="decimal" placeholder="Ej: 5" value={aumento} onChange={(e) => setAumento(e.target.value.replace(/[^\d.,-]/g, ""))}
                                                    onKeyDown={(e) => { if (e.key === "Enter") aplicarAumento(); }}
                                                    className="w-20 h-10 px-2.5 text-center rounded-xl border border-slate-200 text-sm font-bold text-slate-800 outline-none focus:border-slate-400" />
                                                <button type="button" onClick={aplicarAumento} disabled={!aumento}
                                                    className="h-10 px-4 rounded-xl text-xs font-black uppercase tracking-wide border-2 border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition">
                                                    Aumentar todo
                                                </button>
                                            </div>
                                            <button type="button" onClick={() => cambiarEstado(true)} disabled={guardando}
                                                className="h-10 px-4 rounded-xl flex items-center gap-2 text-xs font-black uppercase tracking-wide bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 active:scale-[0.98] transition">
                                                <Lock size={14} />Aprobar presupuesto
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <p className="text-[12.5px] font-medium text-slate-500">Este presupuesto está aprobado y bloqueado. Para modificarlo, reábrelo.</p>
                                            <button type="button" onClick={() => cambiarEstado(false)} disabled={guardando}
                                                className="h-10 px-4 rounded-xl flex items-center gap-2 text-xs font-black uppercase tracking-wide border-2 border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition">
                                                <Unlock size={14} />Reabrir para editar
                                            </button>
                                        </>
                                    )}
                                </div>
                            )}

                            <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[1040px] text-[12px] border-collapse">
                                        <thead>
                                            <tr className="bg-slate-50 text-slate-500">
                                                <th className="sticky left-0 z-[1] bg-slate-50 text-left font-bold px-3 py-2.5 w-[210px] min-w-[210px]">Rubro</th>
                                                {MESES_CORTO.map((m) => <th key={m} className="font-bold px-1 py-2.5 text-right min-w-[78px]">{m}</th>)}
                                                <th className="font-bold px-2 py-2.5 text-right min-w-[104px]">Total año</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {([["INGRESO", "Ingresos", INGRESO_RUBROS], ["GASTO", "Gastos", GASTO_RUBROS]] as [Tipo, string, string[]][]).map(([tipo, titulo, rubros]) => {
                                                const totalesMes = doce();
                                                rubros.forEach((r) => (draft[clave(tipo, r)] || doce()).forEach((v, i) => (totalesMes[i] += v)));
                                                return (
                                                    <FragmentoSeccion key={tipo}>
                                                        <tr><td colSpan={14} className="sticky left-0 px-3 pt-4 pb-1.5 text-[11px] font-black uppercase tracking-wide text-slate-400 bg-white">{titulo}</td></tr>
                                                        {rubros.map((r) => {
                                                            const fila = draft[clave(tipo, r)] || doce();
                                                            return (
                                                                <tr key={r} className="border-t border-slate-100 hover:bg-slate-50/60">
                                                                    <td className="sticky left-0 z-[1] bg-white px-3 py-1 font-semibold text-slate-700 whitespace-nowrap">{r}</td>
                                                                    {fila.map((v, i) => (
                                                                        <td key={i} className="px-0.5 py-1"><CeldaValor valor={v} editable={editable} onCommit={(n) => setCelda(tipo, r, i, n)} /></td>
                                                                    ))}
                                                                    <td className="px-1 py-1 bg-slate-50/60"><CeldaValor fuerte valor={suma(fila)} editable={editable} onCommit={(n) => repartirAnual(tipo, r, n)} /></td>
                                                                </tr>
                                                            );
                                                        })}
                                                        <tr className="border-t-2 border-slate-200 bg-slate-50">
                                                            <td className="sticky left-0 z-[1] bg-slate-50 px-3 py-2 font-black text-slate-900">Total {titulo.toLowerCase()}</td>
                                                            {totalesMes.map((v, i) => <td key={i} className="px-1.5 py-2 text-right font-black text-slate-900 tabular-nums">{v ? fmtNum(v) : "—"}</td>)}
                                                            <td className="px-2 py-2 text-right font-black text-slate-900 tabular-nums">{fmtNum(suma(totalesMes))}</td>
                                                        </tr>
                                                    </FragmentoSeccion>
                                                );
                                            })}
                                            {(() => {
                                                const ing = doce(); const gas = doce();
                                                INGRESO_RUBROS.forEach((r) => (draft[clave("INGRESO", r)] || doce()).forEach((v, i) => (ing[i] += v)));
                                                GASTO_RUBROS.forEach((r) => (draft[clave("GASTO", r)] || doce()).forEach((v, i) => (gas[i] += v)));
                                                const res = ing.map((v, i) => v - gas[i]);
                                                return (
                                                    <tr className="border-t-2 border-slate-300">
                                                        <td className="sticky left-0 z-[1] bg-white px-3 py-3 font-black text-slate-900">Resultado (ingresos − gastos)</td>
                                                        {res.map((v, i) => <td key={i} className={`px-1.5 py-3 text-right font-black tabular-nums ${v < 0 ? "text-rose-600" : "text-emerald-700"}`}>{v ? fmtNum(v) : "—"}</td>)}
                                                        <td className={`px-2 py-3 text-right font-black tabular-nums ${suma(res) < 0 ? "text-rose-600" : "text-emerald-700"}`}>{fmtMoneda(suma(res))}</td>
                                                    </tr>
                                                );
                                            })()}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            {editable && <p className="text-[11.5px] font-medium text-slate-400">Consejo: escribe un valor en “Total año” de una fila y se reparte en partes iguales entre los 12 meses.</p>}
                        </div>
                    )}

                    {/* ═══════════════ EJECUCIÓN ═══════════════ */}
                    {pestana === "ejecucion" && (
                        <div className="space-y-4 sm:space-y-5">
                            <div className="flex flex-wrap items-center gap-3">
                                <div className="flex rounded-xl bg-white border border-slate-200 p-1">
                                    {([["rubro", "Por rubro"], ["mes", "Por mes"]] as const).map(([id, label]) => (
                                        <button key={id} type="button" onClick={() => setVistaEjec(id)}
                                            className={`h-8 px-4 rounded-lg text-[12px] font-bold transition ${vistaEjec === id ? "text-white bg-slate-900" : "text-slate-500 hover:text-slate-800"}`}>{label}</button>
                                    ))}
                                </div>
                                {vistaEjec === "rubro" && mesCorte > 0 && mesCorte < 12 && (
                                    <div className="flex rounded-xl bg-white border border-slate-200 p-1">
                                        {([["acumulado", `Hasta ${MESES_LARGO[mesCorte - 1]}`], ["anual", "Año completo"]] as const).map(([id, label]) => (
                                            <button key={id} type="button" onClick={() => setBaseEjec(id)}
                                                className={`h-8 px-4 rounded-lg text-[12px] font-bold transition ${baseEjec === id ? "text-white bg-slate-900" : "text-slate-500 hover:text-slate-800"}`}>{label}</button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {vistaEjec === "rubro" ? (
                                <>
                                    {(() => {
                                        const hasta = baseEjec === "acumulado" ? mesCorte : 12;
                                        const filas = [...GASTO_RUBROS, SIN_CLASIFICAR].map((r) => {
                                            const pres = r === SIN_CLASIFICAR ? 0 : suma(original[clave("GASTO", r)] || doce(), hasta);
                                            const gast = suma(real.gasto[r], hasta);
                                            return { r, pres, gast };
                                        }).filter((f) => f.pres > 0 || f.gast > 0 || f.r !== SIN_CLASIFICAR);
                                        const totPres = filas.reduce((a, f) => a + f.pres, 0);
                                        const totGast = filas.reduce((a, f) => a + f.gast, 0);
                                        return (
                                            <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                                                <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100">
                                                    <p className="text-[13px] font-extrabold text-slate-800">Gastos por rubro</p>
                                                </div>
                                                <div className="divide-y divide-slate-100">
                                                    {filas.map((f) => {
                                                        const p = f.pres > 0 ? pct(f.gast, f.pres) : f.gast > 0 ? 101 : 0;
                                                        const abierto = rubroAbierto === f.r;
                                                        const lista = abierto ? egresos.filter((e) => rubroDeEgreso(e) === f.r && (baseEjec === "anual" || mesDeFecha(e.fecha) < mesCorte)).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))) : [];
                                                        return (
                                                            <div key={f.r}>
                                                                <button type="button" onClick={() => setRubroAbierto(abierto ? null : f.r)} className="w-full text-left px-4 sm:px-5 py-3.5 hover:bg-slate-50/70 transition">
                                                                    <div className="flex items-center justify-between gap-3">
                                                                        <div className="flex items-center gap-2 min-w-0">
                                                                            <ChevronDown size={15} className={`shrink-0 text-slate-400 transition-transform ${abierto ? "rotate-180" : ""}`} />
                                                                            <span className={`text-[13px] font-bold truncate ${f.r === SIN_CLASIFICAR ? "text-amber-700" : "text-slate-800"}`}>{f.r}</span>
                                                                        </div>
                                                                        <div className="text-right shrink-0">
                                                                            <span className="text-[13px] font-black text-slate-900 tabular-nums">{fmtMoneda(f.gast)}</span>
                                                                            <span className="text-[11.5px] font-semibold text-slate-400 tabular-nums"> / {fmtMoneda(f.pres)}</span>
                                                                        </div>
                                                                    </div>
                                                                    {f.r !== SIN_CLASIFICAR && (
                                                                        <div className="mt-2.5 flex items-center gap-3">
                                                                            <div className="flex-1"><BarraProgreso valor={p} /></div>
                                                                            <span className="w-24 text-right text-[11.5px] font-bold tabular-nums" style={{ color: f.pres > 0 || f.gast > 0 ? colorProgreso(p) : "#94a3b8" }}>
                                                                                {f.pres === 0 ? (f.gast > 0 ? "Sin presupuesto" : "—") : `${p}%`}
                                                                            </span>
                                                                        </div>
                                                                    )}
                                                                </button>
                                                                {abierto && (
                                                                    <div className="bg-slate-50 px-4 sm:px-5 py-2 border-t border-slate-100">
                                                                        {lista.length === 0 ? (
                                                                            <p className="py-3 text-[12px] font-medium text-slate-400">No hay egresos en este rubro.</p>
                                                                        ) : (
                                                                            <>
                                                                                {lista.slice(0, 60).map((e) => (
                                                                                    <div key={e.id} className="flex items-center gap-3 py-1.5 text-[12px]">
                                                                                        <span className="w-[76px] shrink-0 font-semibold text-slate-400 tabular-nums">{String(e.fecha).slice(8, 10)}/{String(e.fecha).slice(5, 7)}/{String(e.fecha).slice(0, 4)}</span>
                                                                                        <span className="min-w-0 flex-1 truncate font-semibold text-slate-700">{e.pagado_a}</span>
                                                                                        <span className="shrink-0 font-black text-slate-800 tabular-nums">{fmtMoneda(Number(e.monto) || 0)}</span>
                                                                                    </div>
                                                                                ))}
                                                                                {lista.length > 60 && <p className="py-2 text-[11.5px] font-medium text-slate-400">Mostrando 60 de {lista.length} egresos. Consulta el resto en la sección Egresos.</p>}
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                                <div className="px-4 sm:px-5 py-4 bg-slate-50 border-t-2 border-slate-200 flex items-center justify-between gap-3">
                                                    <span className="text-[13px] font-black text-slate-900">Total gastos</span>
                                                    <div className="text-right">
                                                        <span className="text-[13.5px] font-black text-slate-900 tabular-nums">{fmtMoneda(totGast)}</span>
                                                        <span className="text-[11.5px] font-semibold text-slate-400 tabular-nums"> / {fmtMoneda(totPres)}</span>
                                                        <span className="ml-3 text-[12px] font-black tabular-nums" style={{ color: colorProgreso(pct(totGast, totPres)) }}>{totPres > 0 ? `${pct(totGast, totPres)}%` : ""}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })()}

                                    {(() => {
                                        const hasta = baseEjec === "acumulado" ? mesCorte : 12;
                                        const pres = suma(presupIngresoMes, hasta);
                                        const rec = suma(real.ingreso, hasta);
                                        const p = pct(rec, pres);
                                        return (
                                            <div className="rounded-2xl bg-white border border-slate-200 px-4 sm:px-5 py-4">
                                                <div className="flex items-center justify-between gap-3">
                                                    <p className="text-[13px] font-extrabold text-slate-800">Ingresos (recaudo total)</p>
                                                    <div className="text-right">
                                                        <span className="text-[13px] font-black text-slate-900 tabular-nums">{fmtMoneda(rec)}</span>
                                                        <span className="text-[11.5px] font-semibold text-slate-400 tabular-nums"> / {fmtMoneda(pres)}</span>
                                                    </div>
                                                </div>
                                                <div className="mt-2.5 flex items-center gap-3">
                                                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.min(100, p)}%`, backgroundColor: acento }} /></div>
                                                    <span className="w-12 text-right text-[11.5px] font-bold text-slate-600 tabular-nums">{pres > 0 ? `${p}%` : "—"}</span>
                                                </div>
                                                <p className="mt-2.5 text-[11.5px] font-medium text-slate-400">Los ingresos se comparan en total: los pagos no guardan el concepto de forma completa para separarlos por rubro.</p>
                                            </div>
                                        );
                                    })()}
                                </>
                            ) : (
                                <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                                    <div className="overflow-x-auto">
                                        <table className="w-full min-w-[760px] text-[12px] border-collapse">
                                            <thead>
                                                <tr className="bg-slate-50 text-slate-500">
                                                    <th className="text-left font-bold px-4 py-2.5">Mes</th>
                                                    <th className="text-right font-bold px-2 py-2.5">Gasto presupuestado</th>
                                                    <th className="text-right font-bold px-2 py-2.5">Gasto real</th>
                                                    <th className="text-right font-bold px-2 py-2.5">Disponible</th>
                                                    <th className="text-right font-bold px-2 py-2.5">Ingreso presupuestado</th>
                                                    <th className="text-right font-bold px-2 py-2.5">Recaudo real</th>
                                                    <th className="text-right font-bold px-4 py-2.5">Diferencia</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {MESES_LARGO.map((m, i) => {
                                                    const disp = presupGastoMes[i] - realGastoMes[i];
                                                    const dif = real.ingreso[i] - presupIngresoMes[i];
                                                    const futuro = i >= mesCorte;
                                                    return (
                                                        <tr key={m} className={`border-t border-slate-100 ${futuro ? "text-slate-400" : ""}`}>
                                                            <td className="px-4 py-2.5 font-bold capitalize text-slate-700">{m}</td>
                                                            <td className="px-2 py-2.5 text-right tabular-nums">{fmtNum(presupGastoMes[i])}</td>
                                                            <td className="px-2 py-2.5 text-right tabular-nums font-semibold">{fmtNum(realGastoMes[i])}</td>
                                                            <td className={`px-2 py-2.5 text-right tabular-nums font-bold ${futuro ? "" : disp < 0 ? "text-rose-600" : "text-emerald-700"}`}>{fmtNum(disp)}</td>
                                                            <td className="px-2 py-2.5 text-right tabular-nums">{fmtNum(presupIngresoMes[i])}</td>
                                                            <td className="px-2 py-2.5 text-right tabular-nums font-semibold">{fmtNum(real.ingreso[i])}</td>
                                                            <td className={`px-4 py-2.5 text-right tabular-nums font-bold ${futuro ? "" : dif < 0 ? "text-rose-600" : "text-emerald-700"}`}>{fmtNum(dif)}</td>
                                                        </tr>
                                                    );
                                                })}
                                                <tr className="border-t-2 border-slate-300 bg-slate-50 font-black text-slate-900">
                                                    <td className="px-4 py-3">Total</td>
                                                    <td className="px-2 py-3 text-right tabular-nums">{fmtNum(totGastoPres)}</td>
                                                    <td className="px-2 py-3 text-right tabular-nums">{fmtNum(totGastoReal)}</td>
                                                    <td className="px-2 py-3 text-right tabular-nums">{fmtNum(totGastoPres - totGastoReal)}</td>
                                                    <td className="px-2 py-3 text-right tabular-nums">{fmtNum(totIngPres)}</td>
                                                    <td className="px-2 py-3 text-right tabular-nums">{fmtNum(totIngReal)}</td>
                                                    <td className="px-4 py-3 text-right tabular-nums">{fmtNum(totIngReal - totIngPres)}</td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}

            {/* Barra de guardado (solo admin y con cambios) */}
            {puedeEditar && hayCambios && (
                <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[150] flex items-center gap-2 sm:gap-3 bg-[#111114]/95 backdrop-blur border border-white/10 rounded-2xl shadow-2xl pl-4 pr-2 py-2">
                    <span className="text-[12px] font-bold text-slate-200 whitespace-nowrap">{celdasCambiadas.length} {celdasCambiadas.length === 1 ? "cambio" : "cambios"} sin guardar</span>
                    <button type="button" onClick={() => setDraft(copiarMatriz(original))} disabled={guardando}
                        className="h-10 px-3 rounded-xl flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-slate-300 hover:text-white hover:bg-white/10 transition">
                        <Undo2 size={14} />Descartar
                    </button>
                    <button type="button" onClick={guardarCambios} disabled={guardando}
                        className="h-10 px-4 rounded-xl flex items-center gap-2 text-[11px] font-black uppercase tracking-wide disabled:opacity-60 active:scale-[0.98] transition"
                        style={{ backgroundColor: acento, color: txtAcento }}>
                        {guardando ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}Guardar
                    </button>
                </div>
            )}

            {mostrarClasificador && puedeEditar && (
                <ClasificadorEgresos
                    items={sinClasificar}
                    acento={acento}
                    onClose={() => setMostrarClasificador(false)}
                    onGuardado={() => { setMostrarClasificador(false); cargar(anio); mostrarAviso("ok", "Egresos clasificados."); }}
                />
            )}
        </div>
    );
}

// Agrupa filas de tabla sin añadir un nodo extra al DOM.
function FragmentoSeccion({ children }: { children: ReactNode }) {
    return <>{children}</>;
}