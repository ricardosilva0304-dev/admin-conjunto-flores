"use client";
import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import {
    PawPrint, FileText, Plus, Eye, Trash2, Search, Loader2, X, ChevronRight,
    ShieldCheck, Calendar, Pencil, Check, FilePlus2, History, RotateCcw
} from "lucide-react";
import MultaMascota from "./MultaMascota";
import PazYSalvo from "./PazYSalvo";
import VisorPlantilla from "./PlantillasOficiales";
import EditorListado from "./EditorListado";
import { TIPO_LISTADO } from "@/lib/listadoPropietarios";
import {
    PLANTILLAS_NUEVAS, MAPA_NUEVAS, esPlantillaNueva, datosDesdeDoc, filaDesdeDatos,
    soloDigitos, miles, type Datos, type PlantillaDef,
} from "@/lib/plantillasDocumentos";
import { hoyCol, formatearUnidad, hexToRgba } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { HeaderLeaves } from "./ui/BrandDecor";
import { CargandoInline } from "@/components/ui/PantallaCarga";

// ── TIPOS ─────────────────────────────────────────────────────────────────────

interface DocumentoGuardado {
    id: string;
    tipo_documento: string;
    numero: number;
    fecha: string;
    hora: string;
    torre: string;
    apartamento: string;
    residente: string;
    motivo: string;
    created_at: string;
}

interface FormData {
    fecha: string;
    hora: string;
    torre: string;
    apartamento: string;
    residente: string;
    motivo: string;
}

// ── ESTILO COMPARTIDO ─────────────────────────────────────────────────────────

// Mismo oscuro del AppHeader / Sidebar / Centro de Recaudo de Ingresos.
// Negro puro, igual que Recaudo.
const FONDO_PANEL = "#000";
const SOMBRA_OSCURA = "shadow-[0_10px_30px_-12px_rgba(15,23,42,0.5)]";

// Hojas del AppHeader a su proporción real (150×56) para que nunca se recorten.
function HojasMarca({ color, className = "" }: { color: string; className?: string }) {
    return (
        <div aria-hidden="true" className={`absolute pointer-events-none select-none aspect-[150/56] ${className}`}>
            <HeaderLeaves color={color} className="w-full h-full" />
        </div>
    );
}

// Texto legible (blanco u oscuro) sobre el color de acento que elija el usuario.
function textoSobre(hex: string): string {
    let h = (hex || "").replace("#", "");
    if (h.length === 3) h = h.split("").map(c => c + c).join("");
    if (h.length !== 6) return "#ffffff";
    const [r, g, b] = [0, 2, 4]
        .map(i => parseInt(h.slice(i, i + 2), 16) / 255)
        .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#111114" : "#ffffff";
}

// Tarjeta KPI del panel oscuro. En celular se oculta el icono para que quepan 3 en fila.
function KpiOscuro({ icono: Icono, color, label, valor, sub }: {
    icono: React.ComponentType<{ size?: number }>; color: string; label: string; valor: React.ReactNode; sub?: string;
}) {
    return (
        <div className="rounded-xl bg-white/[0.05] border border-white/[0.08] p-2.5 sm:p-3 min-w-0 flex items-center gap-2.5 sm:gap-3">
            <span className="hidden sm:flex w-10 h-10 rounded-full items-center justify-center shrink-0 ring-1"
                style={{ backgroundColor: hexToRgba(color, 0.18), color, ["--tw-ring-color" as any]: hexToRgba(color, 0.35) }}>
                <Icono size={16} />
            </span>
            <span className="hidden sm:block w-px h-8 bg-white/10 shrink-0" />
            <div className="min-w-0">
                <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight truncate">{label}</p>
                <p className="text-white font-extrabold text-xl sm:text-2xl tabular-nums leading-tight truncate">{valor}</p>
                {sub && <p className="hidden sm:block text-[10.5px] text-slate-500 font-semibold truncate">{sub}</p>}
            </div>
        </div>
    );
}

const thCls = "text-left px-4 py-3 font-black uppercase tracking-wider text-slate-400 text-[9px]";
const campoCls = "w-full h-12 bg-slate-50 border border-slate-200 rounded-xl px-3.5 text-sm text-slate-800 outline-none focus:bg-white focus:border-[var(--accent)] focus:ring-4 transition-all placeholder:text-slate-400 placeholder:font-normal";
const ringStyle = (acento: string) => ({ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) });

function NumeroDoc({ n }: { n: string }) {
    return (
        <span className="inline-block min-w-[52px] text-center text-[10.5px] font-black tabular-nums px-2.5 py-1 rounded-lg bg-[#151c27] text-white">
            {n}
        </span>
    );
}

// Acciones siempre visibles (antes solo aparecían al pasar el cursor: invisibles en tablet)
function AccionesDoc({ soloAdmin, onVer, onEditar, onEliminar }: {
    soloAdmin: boolean; onVer: () => void; onEditar: () => void; onEliminar: () => void;
}) {
    const base = "h-9 w-9 shrink-0 flex items-center justify-center rounded-xl border bg-white transition-all active:scale-95";
    return (
        <div className="flex items-center gap-1.5">
            <button onClick={onVer} title="Ver / Imprimir" aria-label="Ver o imprimir"
                className={`${base} border-slate-200 text-slate-400 hover:bg-[var(--accent)] hover:border-[var(--accent)] hover:text-white`}>
                <Eye size={15} />
            </button>
            {soloAdmin && (
                <button onClick={onEditar} title="Editar" aria-label="Editar"
                    className={`${base} border-slate-200 text-slate-400 hover:text-[var(--accent)] hover:border-[var(--accent)]`}>
                    <Pencil size={14} />
                </button>
            )}
            {soloAdmin && (
                <button onClick={onEliminar} title="Eliminar" aria-label="Eliminar"
                    className={`${base} border-slate-200 text-slate-400 hover:bg-rose-500 hover:border-rose-500 hover:text-white`}>
                    <Trash2 size={14} />
                </button>
            )}
        </div>
    );
}

function AccionesMovil({ soloAdmin, onVer, onEditar, onEliminar }: {
    soloAdmin: boolean; onVer: () => void; onEditar: () => void; onEliminar: () => void;
}) {
    return (
        <div className="flex items-center gap-2">
            <button onClick={onVer}
                className="flex-1 h-11 flex items-center justify-center gap-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 bg-[var(--accent)] hover:opacity-90"
                style={{ color: "var(--accent-txt)" }}>
                <Eye size={14} /> Ver / Imprimir
            </button>
            {soloAdmin && (
                <button onClick={onEditar} aria-label="Editar"
                    className="h-11 w-11 shrink-0 flex items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-500 active:scale-95">
                    <Pencil size={15} />
                </button>
            )}
            {soloAdmin && (
                <button onClick={onEliminar} aria-label="Eliminar"
                    className="h-11 w-11 shrink-0 flex items-center justify-center rounded-xl bg-rose-50 border border-rose-100 text-rose-500 active:scale-95">
                    <Trash2 size={15} />
                </button>
            )}
        </div>
    );
}

function Campo({ label, ayuda, children }: { label: string; ayuda?: string; children: React.ReactNode }) {
    return (
        <div className="space-y-1.5">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">{label}</label>
            {children}
            {ayuda && <p className="text-[10px] text-slate-400 font-medium ml-0.5">{ayuda}</p>}
        </div>
    );
}

// Torre y apartamento como botones tocables (en vez de <select> nativos)
function SelectorUnidad({ form, setForm, estructura, acento, txtAcento, formato }: {
    form: FormData; setForm: (f: FormData) => void; estructura: Record<string, string[]>;
    acento: string; txtAcento: string; formato: Parameters<typeof formatearUnidad>[2];
}) {
    const aptos = form.torre ? (estructura[form.torre] || []) : [];
    const preview = form.torre && form.apartamento ? formatearUnidad(form.torre, form.apartamento, formato) : "";
    return (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    <span className="w-1 h-3.5 rounded-full" style={{ backgroundColor: acento }} /> Unidad
                </p>
                {preview && (
                    <span className="px-3 py-1 rounded-lg text-[11px] font-black text-white bg-[#151c27] animate-in fade-in zoom-in-95 duration-200">{preview}</span>
                )}
            </div>

            <div className="flex flex-wrap gap-2">
                {Object.keys(estructura).map((t) => {
                    const activo = form.torre === t;
                    return (
                        <button key={t} type="button"
                            onClick={() => setForm({ ...form, torre: t, apartamento: t === form.torre ? form.apartamento : "" })}
                            className="h-11 px-4 rounded-xl text-xs font-black border transition-all active:scale-95"
                            style={activo
                                ? { backgroundColor: acento, color: txtAcento, borderColor: acento }
                                : { backgroundColor: "#fff", color: "#475569", borderColor: "#e2e8f0" }}>
                            {t}
                        </button>
                    );
                })}
            </div>

            {!form.torre ? (
                <div className="h-11 flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white/70 text-[11px] font-semibold text-slate-400 italic">
                    Elige primero una torre
                </div>
            ) : aptos.length === 0 ? (
                <div className="h-11 flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white/70 text-[11px] font-semibold text-slate-400 italic">
                    Esta torre no tiene apartamentos configurados
                </div>
            ) : (
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 max-h-40 overflow-y-auto p-1.5 rounded-xl bg-white border border-slate-200">
                    {aptos.map((a) => {
                        const activo = form.apartamento === a;
                        return (
                            <button key={a} type="button" onClick={() => setForm({ ...form, apartamento: a })}
                                className="h-10 rounded-lg text-xs font-black tabular-nums border transition-all active:scale-95 flex items-center justify-center gap-1"
                                style={activo
                                    ? { backgroundColor: acento, color: txtAcento, borderColor: acento }
                                    : { backgroundColor: "#f8fafc", color: "#475569", borderColor: "#e2e8f0" }}>
                                {activo && <Check size={11} strokeWidth={3} />}{a}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

// Formulario genérico de las plantillas nuevas: se arma solo a partir del catálogo.
function CamposPlantilla({ def, datos, setDatos, estructura, acento, txtAcento, formato }: {
    def: PlantillaDef; datos: Datos; setDatos: React.Dispatch<React.SetStateAction<Datos>>;
    estructura: Record<string, string[]>; acento: string; txtAcento: string; formato: Parameters<typeof formatearUnidad>[2];
}) {
    const poner = (k: string, v: string) => setDatos((prev) => ({ ...prev, [k]: v }));
    const formUnidad: FormData = { fecha: "", hora: "", residente: "", motivo: "", torre: datos.torre || "", apartamento: datos.apartamento || "" };
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {def.campos.map((c) => {
                const ancho = c.mitad ? "" : "sm:col-span-2";
                const valor = datos[c.key] ?? "";
                if (c.tipo === "unidad") {
                    return (
                        <div key={c.key} className="sm:col-span-2">
                            <SelectorUnidad form={formUnidad} estructura={estructura} acento={acento} txtAcento={txtAcento} formato={formato}
                                setForm={(f) => setDatos((prev) => ({ ...prev, torre: f.torre, apartamento: f.apartamento }))} />
                        </div>
                    );
                }
                return (
                    <div key={c.key} className={ancho}>
                        <Campo label={c.label} ayuda={c.ayuda}>
                            {c.tipo === "textarea" ? (
                                <textarea value={valor} rows={c.filas || 3} placeholder={c.placeholder}
                                    onChange={(e) => poner(c.key, e.target.value)}
                                    className={`${campoCls} h-auto py-3 font-semibold resize-none`} style={ringStyle(acento)} />
                            ) : c.tipo === "select" ? (
                                <div className="flex flex-wrap gap-2">
                                    {(c.opciones || []).map((o) => {
                                        const activo = valor === o;
                                        return (
                                            <button key={o} type="button" onClick={() => poner(c.key, o)}
                                                className="h-11 px-4 rounded-xl text-xs font-black border transition-all active:scale-95"
                                                style={activo
                                                    ? { backgroundColor: acento, color: txtAcento, borderColor: acento }
                                                    : { backgroundColor: "#fff", color: "#475569", borderColor: "#e2e8f0" }}>
                                                {o}
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : c.tipo === "dinero" ? (
                                <input type="text" inputMode="numeric" placeholder={c.placeholder}
                                    value={valor ? `$${miles(Number(soloDigitos(valor)))}` : ""}
                                    onChange={(e) => poner(c.key, soloDigitos(e.target.value))}
                                    className={`${campoCls} font-bold tabular-nums`} style={ringStyle(acento)} />
                            ) : c.tipo === "numero" ? (
                                <input type="text" inputMode="numeric" placeholder={c.placeholder} value={valor}
                                    onChange={(e) => poner(c.key, soloDigitos(e.target.value))}
                                    className={`${campoCls} font-bold tabular-nums`} style={ringStyle(acento)} />
                            ) : (
                                <input type="text" value={valor} placeholder={c.placeholder}
                                    onChange={(e) => poner(c.key, c.mayusculas ? e.target.value.toUpperCase() : e.target.value)}
                                    className={`${campoCls} font-bold ${c.mayusculas ? "uppercase placeholder:normal-case" : ""}`} style={ringStyle(acento)} />
                            )}
                        </Campo>
                    </div>
                );
            })}
        </div>
    );
}

// ── CATÁLOGO DE PLANTILLAS ────────────────────────────────────────────────────

const PLANTILLAS = [
    {
        id: "multa_mascota",
        label: "Multa Mascota",
        descripcion: "Requerimiento por incumplimiento de normas de mascotas. Multa $35.000.",
        icono: <PawPrint size={28} />,
    },
    {
        id: "paz_y_salvo",
        label: "Paz y Salvo",
        descripcion: "Certificado de paz y salvo por expensas comunes para el propietario.",
        icono: <ShieldCheck size={28} />,
    },
    ...PLANTILLAS_NUEVAS.map((p) => ({ id: p.id, label: p.label, descripcion: p.descripcion, icono: p.icono(28) })),
];

const LABEL_TIPO: Record<string, string> = {
    multa_mascota: "Multa Mascota",
    paz_y_salvo: "Paz y Salvo",
    ...Object.fromEntries(PLANTILLAS_NUEVAS.map((p) => [p.id, p.label])),
};

const ICONO_TIPO: Record<string, React.ReactElement> = {
    multa_mascota: <PawPrint size={10} />,
    paz_y_salvo: <ShieldCheck size={10} />,
};

// ── COMPONENTE PRINCIPAL ──────────────────────────────────────────────────────

export default function Documentos({ role }: { role?: string }) {
    const { config } = useConfigGlobal();
    const acento = config.colorAcento;
    const ESTRUCTURA_TORRES = config.estructuraTorres;
    const [documentos, setDocumentos] = useState<DocumentoGuardado[]>([]);
    const [cargando, setCargando] = useState(true);
    const [busqueda, setBusqueda] = useState("");
    const [filtroTipo, setFiltroTipo] = useState<string>("TODOS");

    // Estado del formulario
    const [plantillaActiva, setPlantillaActiva] = useState<string | null>(null);
    const [form, setForm] = useState<FormData>({
        fecha: "",
        hora: "",
        torre: "",
        apartamento: "",
        residente: "",
        motivo: "",
    });
    // Datos de las plantillas nuevas (se arman a partir de src/lib/plantillasDocumentos.tsx)
    const [datosNuevo, setDatosNuevo] = useState<Datos>({});
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState("");
    // Id del documento que se está editando (null = se está creando uno nuevo)
    const [editandoDocId, setEditandoDocId] = useState<string | null>(null);

    // Vista previa del documento imprimible
    const [vistaPrevia, setVistaPrevia] = useState<DocumentoGuardado | null>(null);

    const soloAdmin = role === "admin";

    // ── CARGAR DOCUMENTOS ──
    useEffect(() => {
        cargarDocumentos();

        const canal = supabase.channel("documentos-rt")
            .on("postgres_changes", { event: "*", schema: "public", table: "documentos_generados" }, cargarDocumentos)
            .subscribe();
        return () => { supabase.removeChannel(canal); };
    }, []);

    async function cargarDocumentos() {
        setCargando(true);
        const { data } = await supabase
            .from("documentos_generados")
            .select("*")
            .order("created_at", { ascending: false });
        setDocumentos(data || []);
        setCargando(false);
    }

    // ── PRE-RELLENAR FECHA Y HORA AL ABRIR FORMULARIO ──
    function abrirFormulario(tipo: string) {
        const ahora = hoyCol();
        const fecha = ahora.toLocaleDateString("es-CO", {
            day: "2-digit", month: "long", year: "numeric",
        }).toUpperCase();
        const hora = ahora.toLocaleTimeString("es-CO", {
            hour: "2-digit", minute: "2-digit", hour12: false,
        });

        if (esPlantillaNueva(tipo)) {
            setDatosNuevo(MAPA_NUEVAS[tipo].defaults(ahora));
            setPlantillaActiva(tipo);
            setEditandoDocId(null);
            setError("");
            return;
        }

        // Para paz y salvo: calcular último día del mes actual
        let periodoHasta = hora;
        let cuota = fecha;
        if (tipo === "paz_y_salvo") {
            const ultimoDia = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 0).getDate();
            const nombreMes = ahora.toLocaleDateString("es-CO", { month: "long" });
            periodoHasta = `Hasta el ${ultimoDia} de ${nombreMes} de ${ahora.getFullYear()}`;
            cuota = "$146.000 (Ciento Cuarenta y Seis Mil Pesos)";
        }

        setForm({
            fecha: tipo === "paz_y_salvo" ? cuota : fecha,
            hora: tipo === "paz_y_salvo" ? periodoHasta : hora,
            torre: "",
            apartamento: "",
            residente: "",
            motivo: "",
        });
        setPlantillaActiva(tipo);
        setEditandoDocId(null);
        setError("");
    }

    // ── ABRIR UN DOCUMENTO YA EXISTENTE PARA EDITARLO ──
    function abrirEdicion(doc: DocumentoGuardado) {
        if (esPlantillaNueva(doc.tipo_documento)) {
            setDatosNuevo(datosDesdeDoc(doc));
            setPlantillaActiva(doc.tipo_documento);
            setEditandoDocId(doc.id);
            setError("");
            return;
        }
        setForm({
            fecha: doc.fecha,
            hora: doc.hora,
            torre: doc.torre,
            apartamento: doc.apartamento,
            residente: doc.residente,
            motivo: doc.motivo,
        });
        setPlantillaActiva(doc.tipo_documento);
        setEditandoDocId(doc.id);
        setError("");
    }

    // ── GUARDAR DOCUMENTO (crea uno nuevo o actualiza uno existente) ──
    async function guardarDocumento() {
        // Validación según tipo de plantilla
        const nueva = esPlantillaNueva(plantillaActiva);
        if (nueva) {
            const faltan = MAPA_NUEVAS[plantillaActiva!].requeridos.some((k) => !(datosNuevo[k] || "").trim());
            if (faltan) {
                setError("Por favor completa todos los campos obligatorios.");
                return;
            }
        } else if (plantillaActiva === "multa_mascota") {
            if (!form.fecha || !form.hora || !form.torre || !form.apartamento || !form.residente || !form.motivo) {
                setError("Por favor completa todos los campos.");
                return;
            }
        } else if (plantillaActiva === "paz_y_salvo") {
            if (!form.torre || !form.apartamento || !form.residente || !form.motivo || !form.hora || !form.fecha) {
                setError("Por favor completa todos los campos.");
                return;
            }
        }

        // Lo que realmente se guarda en la tabla (las plantillas nuevas empaquetan sus campos extra en `motivo`)
        const fila = nueva
            ? filaDesdeDatos(datosNuevo)
            : { fecha: form.fecha, hora: form.hora, torre: form.torre, apartamento: form.apartamento, residente: form.residente, motivo: form.motivo };

        setGuardando(true);
        setError("");

        // ── MODO EDICIÓN: actualiza el registro existente, conserva su número ──
        if (editandoDocId) {
            const { error: err } = await supabase.from("documentos_generados").update(fila).eq("id", editandoDocId);

            setGuardando(false);

            if (err) {
                setError("Error al guardar los cambios. Intenta de nuevo.");
                return;
            }

            const docExistente = documentos.find((d) => d.id === editandoDocId);
            setPlantillaActiva(null);
            setEditandoDocId(null);
            if (docExistente) {
                setVistaPrevia({ ...docExistente, ...fila });
            }
            await cargarDocumentos();
            return;
        }

        // ── MODO CREACIÓN: pide número correlativo nuevo ──
        const { data: numData } = await supabase.rpc("siguiente_numero_documento", {
            p_tipo: plantillaActiva,
        });
        const numero = numData || 1;

        const { error: err } = await supabase.from("documentos_generados").insert([{
            tipo_documento: plantillaActiva,
            numero,
            ...fila,
        }]);

        setGuardando(false);

        if (err) {
            setError("Error al guardar. Intenta de nuevo.");
            return;
        }

        const docCreado: DocumentoGuardado = {
            id: "",
            tipo_documento: plantillaActiva!,
            numero,
            ...fila,
            created_at: new Date().toISOString(),
        };
        setPlantillaActiva(null);
        setVistaPrevia(docCreado);
        await cargarDocumentos();
    }

    // ── ELIMINAR ──
    async function eliminarDocumento(id: string) {
        if (!confirm("¿Eliminar este documento del historial?")) return;
        await supabase.from("documentos_generados").delete().eq("id", id);
        cargarDocumentos();
    }

    // ── FILTRO (por búsqueda, sin importar el tipo — el tipo decide qué tabla se ve) ──
    const docsBusqueda = documentos.filter((d) =>
        [d.residente, d.torre, d.apartamento, d.motivo, LABEL_TIPO[d.tipo_documento] || d.tipo_documento]
            .join(" ").toLowerCase().includes(busqueda.toLowerCase())
    );
    // Cada plantilla tiene su propia tabla con sus propias columnas — se separan aquí.
    const docsMulta = docsBusqueda.filter((d) => d.tipo_documento === "multa_mascota");
    const docsPaz = docsBusqueda.filter((d) => d.tipo_documento === "paz_y_salvo");
    const mostrarMulta = filtroTipo === "TODOS" || filtroTipo === "multa_mascota";
    const mostrarPaz = filtroTipo === "TODOS" || filtroTipo === "paz_y_salvo";
    const visibleTipo = (id: string) => filtroTipo === "TODOS" || filtroTipo === id;
    const totalNuevasMostradas = PLANTILLAS_NUEVAS
        .filter((p) => visibleTipo(p.id))
        .reduce((acc, p) => acc + docsBusqueda.filter((d) => d.tipo_documento === p.id).length, 0);
    const totalMostrados = (mostrarMulta ? docsMulta.length : 0) + (mostrarPaz ? docsPaz.length : 0) + totalNuevasMostradas;

    const plantillaInfo = PLANTILLAS.find((p) => p.id === plantillaActiva);

    // ── ESTADÍSTICAS ──
    const totalDocs = documentos.length;
    const totalMultas = documentos.filter((d) => d.tipo_documento === "multa_mascota").length;
    const totalPaz = documentos.filter((d) => d.tipo_documento === "paz_y_salvo").length;

    // ── RENDER ──────────────────────────────────────────────────────────────────
    const txtAcento = textoSobre(acento);
    const hayFiltros = busqueda.trim() !== "" || filtroTipo !== "TODOS";
    const limpiarFiltros = () => { setBusqueda(""); setFiltroTipo("TODOS"); };
    const cerrarFormulario = () => { setPlantillaActiva(null); setEditandoDocId(null); };
    const numDoc = (n: number) => String(n).padStart(4, "0");
    const fechaExp = (d: DocumentoGuardado) =>
        new Date(d.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
    const unidadDe = (d: DocumentoGuardado) => formatearUnidad(d.torre, d.apartamento, config.formatoUnidad);
    const tiposFiltro = [
        { key: "TODOS", label: "Todos", count: totalDocs },
        { key: "multa_mascota", label: "Multa Mascota", count: totalMultas },
        { key: "paz_y_salvo", label: "Paz y Salvo", count: totalPaz },
        ...PLANTILLAS_NUEVAS.map((p) => ({ key: p.id, label: p.corto, count: documentos.filter((d) => d.tipo_documento === p.id).length })),
    ];

    return (
        <div className="w-full max-w-none space-y-4 sm:space-y-6 pb-24 font-sans text-slate-800" style={{ ["--accent" as any]: acento, ["--accent-txt" as any]: txtAcento }}>

            {/* ══════════════════════════════════════════════════════════════
                CENTRO DE DOCUMENTOS — panel oscuro con KPIs
            ══════════════════════════════════════════════════════════════ */}
            <section className={`relative rounded-2xl ${SOMBRA_OSCURA}`} style={{ background: FONDO_PANEL }}>
                <div className="relative overflow-hidden rounded-t-2xl flex items-center gap-3 sm:gap-3.5 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.08]">
                    <HojasMarca color={acento} className="bottom-0 right-0 h-[80%] sm:h-full opacity-60" />
                    <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
                        <FileText size={19} style={{ color: txtAcento }} />
                    </div>
                    <span className="relative w-px h-8 bg-white/10 shrink-0 hidden sm:block" />
                    <div className="relative min-w-0 flex-1">
                        <h2 className="text-white font-bold text-[15px] sm:text-lg tracking-normal leading-tight">Centro de Documentos</h2>
                        <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-1 truncate">
                            Genera, imprime y consulta certificados y requerimientos
                        </p>
                    </div>
                </div>

                <div className="relative p-2.5 sm:p-3 grid grid-cols-3 gap-2">
                    <KpiOscuro icono={FileText} color={acento} label="Total" valor={totalDocs} sub="Documentos generados" />
                    <KpiOscuro icono={PawPrint} color="#fbbf24" label="Multas" valor={totalMultas} sub="Multa Mascota" />
                    <KpiOscuro icono={ShieldCheck} color="#34d399" label="Paz y Salvo" valor={totalPaz} sub="Certificados" />
                </div>
            </section>

            {/* ══════════════════════════════════════════════════════════════
                PLANTILLAS (solo admin)
            ══════════════════════════════════════════════════════════════ */}
            {soloAdmin && (
                <section className="relative bg-white rounded-2xl border border-slate-200 shadow-sm">
                    <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
                        <HojasMarca color={acento} className="top-0 right-0 h-[52px] sm:h-[64px] rotate-180 opacity-70" />
                    </div>

                    <div className="relative p-3 sm:p-4 space-y-2.5 sm:space-y-3">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.16) }}>
                                <FilePlus2 size={19} style={{ color: acento }} />
                            </div>
                            <div className="min-w-0">
                                <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Nuevo documento</p>
                                <h3 className="text-base sm:text-[17px] font-black text-slate-900 tracking-tight leading-tight mt-0.5">Plantillas disponibles</h3>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className="w-4 h-[3px] rounded-full shrink-0" style={{ backgroundColor: acento }} />
                                    <p className="text-[11px] sm:text-xs text-slate-400 font-semibold">Elige una plantilla para generarlo</p>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                            {PLANTILLAS.map((p) => (
                                <button key={p.id} onClick={() => abrirFormulario(p.id)}
                                    className="group text-left rounded-xl border border-slate-200 bg-white p-3 hover:shadow-md hover:border-[var(--accent)] transition-all active:scale-[0.98] flex items-start gap-3">
                                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.14), color: acento }}>
                                        {p.icono}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-black text-slate-900 text-[13px] leading-tight">{p.label}</p>
                                        <p className="text-[11px] text-slate-500 mt-1 leading-snug line-clamp-2">{p.descripcion}</p>
                                        <span className="inline-flex items-center gap-1 mt-1.5 text-[10px] font-black uppercase tracking-widest transition-transform group-hover:translate-x-0.5" style={{ color: acento }}>
                                            Generar documento <ChevronRight size={13} />
                                        </span>
                                    </div>
                                </button>
                            ))}

                            <div className="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/60 p-3 flex items-center gap-3 opacity-60">
                                <div className="w-10 h-10 sm:w-11 sm:h-11 bg-slate-100 text-slate-400 rounded-xl flex items-center justify-center shrink-0">
                                    <Plus size={19} />
                                </div>
                                <div>
                                    <p className="font-black text-slate-500 text-[12px]">Más plantillas</p>
                                    <p className="text-[10.5px] text-slate-400 mt-0.5">Próximamente disponibles</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {/* ══════════════════════════════════════════════════════════════
                HISTORIAL
            ══════════════════════════════════════════════════════════════ */}
            <section className="relative bg-white rounded-2xl border border-slate-200 shadow-sm">
                <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
                    <HojasMarca color={acento} className="top-0 right-0 h-[52px] sm:h-[64px] rotate-180 opacity-70" />
                </div>

                <div className="relative p-3 sm:p-4 space-y-2.5 sm:space-y-3">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.16) }}>
                            <History size={19} style={{ color: acento }} />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Registro</p>
                            <h3 className="text-base sm:text-[17px] font-black text-slate-900 tracking-tight leading-tight mt-0.5">Historial de documentos</h3>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <span className="w-4 h-[3px] rounded-full shrink-0" style={{ backgroundColor: acento }} />
                                <p className="text-[11px] sm:text-xs text-slate-400 font-semibold">
                                    {totalMostrados} de {totalDocs} {totalDocs === 1 ? "documento" : "documentos"}
                                </p>
                                {hayFiltros && (
                                    <button onClick={limpiarFiltros}
                                        className="flex items-center gap-1 text-[9px] sm:text-[10px] font-black uppercase tracking-wide px-2.5 py-1 rounded-lg border transition-all active:scale-95 hover:opacity-80"
                                        style={{ color: acento, borderColor: hexToRgba(acento, 0.35), backgroundColor: hexToRgba(acento, 0.08) }}>
                                        <RotateCcw size={11} /> Limpiar
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Buscador */}
                    <div className="relative group">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[var(--accent)] transition-colors pointer-events-none" size={16} />
                        <input
                            type="text"
                            placeholder="Buscar por residente, torre, motivo…"
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                            className="w-full h-10 pl-10 pr-3 font-bold text-slate-900 text-sm outline-none bg-slate-50 border border-slate-200 rounded-xl placeholder:text-slate-400 placeholder:font-normal focus:bg-white focus:border-[var(--accent)] focus:ring-4 transition-all"
                            style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }}
                        />
                    </div>

                    {/* Tipo */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
                        {tiposFiltro.map(({ key, label, count }) => {
                            const activo = filtroTipo === key;
                            return (
                                <button key={key} onClick={() => setFiltroTipo(key)}
                                    className="h-8 flex items-center justify-center gap-1.5 px-1.5 rounded-md text-[10px] sm:text-xs font-black transition-all active:scale-[0.97]"
                                    style={activo ? { backgroundColor: acento, color: txtAcento } : { color: "#64748b" }}>
                                    <span className="truncate">{label}</span>
                                    <span className="hidden sm:inline text-[10px] tabular-nums px-1.5 py-0.5 rounded-md leading-none shrink-0"
                                        style={activo ? { backgroundColor: "rgba(255,255,255,0.22)" } : { backgroundColor: "#e2e8f0", color: "#64748b" }}>
                                        {count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Resultados */}
                    {cargando ? (
                        <div className="flex justify-center py-16">
                            <CargandoInline acento={acento} mensaje="Buscando documentos" />
                        </div>
                    ) : totalMostrados === 0 ? (
                        <div className="py-14 text-center border-2 border-dashed border-slate-200 rounded-2xl">
                            <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                                <FileText size={24} className="text-slate-300" />
                            </div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
                                {hayFiltros ? "Sin resultados" : "No hay documentos generados aún"}
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">

                            {/* ── MULTA MASCOTA ── */}
                            {mostrarMulta && docsMulta.length > 0 && (
                                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                                    {filtroTipo === "TODOS" && (
                                        <div className="px-4 sm:px-5 py-3 flex items-center gap-2 border-b border-slate-100" style={{ background: FONDO_PANEL }}>
                                            <span className="w-1 h-4 rounded-full" style={{ backgroundColor: acento }} />
                                            <PawPrint size={13} className="text-slate-300" />
                                            <p className="text-[10px] font-black uppercase tracking-widest text-white">Multa Mascota</p>
                                            <span className="text-[10px] font-bold text-slate-300 bg-white/10 px-2 py-0.5 rounded-full">{docsMulta.length}</span>
                                        </div>
                                    )}

                                    {/* Escritorio */}
                                    <div className="hidden md:block overflow-x-auto">
                                        <table className="w-full text-[11px]">
                                            <thead>
                                                <tr className="border-b border-slate-100 bg-slate-50/80">
                                                    <th className={thCls + " pl-5"}>No.</th>
                                                    <th className={thCls}>Fecha</th>
                                                    <th className={thCls}>Hora</th>
                                                    <th className={thCls}>Unidad</th>
                                                    <th className={thCls}>Residente</th>
                                                    <th className={thCls + " hidden xl:table-cell"}>Motivo</th>
                                                    <th className="px-4 py-3"></th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {docsMulta.map((doc) => (
                                                    <tr key={doc.id} className="hover:bg-slate-50/60 transition-colors">
                                                        <td className="pl-5 pr-4 py-3"><NumeroDoc n={numDoc(doc.numero)} /></td>
                                                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{doc.fecha}</td>
                                                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{doc.hora}</td>
                                                        <td className="px-4 py-3 font-bold text-slate-700 whitespace-nowrap">{unidadDe(doc)}</td>
                                                        <td className="px-4 py-3 font-semibold text-slate-700 uppercase">{doc.residente}</td>
                                                        <td className="px-4 py-3 text-slate-400 hidden xl:table-cell max-w-[240px] truncate">{doc.motivo}</td>
                                                        <td className="px-4 py-3">
                                                            <div className="flex justify-end">
                                                                <AccionesDoc soloAdmin={soloAdmin} onVer={() => setVistaPrevia(doc)} onEditar={() => abrirEdicion(doc)} onEliminar={() => eliminarDocumento(doc.id)} />
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Móvil */}
                                    <div className="md:hidden divide-y divide-slate-100">
                                        {docsMulta.map((doc) => (
                                            <div key={doc.id} className="p-4 flex flex-col gap-3">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="inline-flex items-center gap-1.5 font-black text-[9px] uppercase tracking-wide px-2.5 py-1 rounded-lg"
                                                        style={{ backgroundColor: hexToRgba(acento, 0.1), color: acento }}>
                                                        <PawPrint size={10} /> Multa Mascota
                                                    </span>
                                                    <NumeroDoc n={numDoc(doc.numero)} />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="font-black text-slate-900 text-[14px] uppercase leading-tight">{doc.residente}</p>
                                                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                                        <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black text-white bg-[#151c27]">{unidadDe(doc)}</span>
                                                        <span className="flex items-center gap-1 text-[10.5px] font-semibold text-slate-400">
                                                            <Calendar size={10} /> {doc.fecha} · {doc.hora}
                                                        </span>
                                                    </div>
                                                </div>
                                                {doc.motivo && <p className="text-[11px] text-slate-500 line-clamp-2 leading-snug">{doc.motivo}</p>}
                                                <AccionesMovil soloAdmin={soloAdmin} onVer={() => setVistaPrevia(doc)} onEditar={() => abrirEdicion(doc)} onEliminar={() => eliminarDocumento(doc.id)} />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* ── PAZ Y SALVO ── */}
                            {mostrarPaz && docsPaz.length > 0 && (
                                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                                    {filtroTipo === "TODOS" && (
                                        <div className="px-4 sm:px-5 py-3 flex items-center gap-2 border-b border-slate-100" style={{ background: FONDO_PANEL }}>
                                            <span className="w-1 h-4 rounded-full" style={{ backgroundColor: acento }} />
                                            <ShieldCheck size={13} className="text-slate-300" />
                                            <p className="text-[10px] font-black uppercase tracking-widest text-white">Paz y Salvo</p>
                                            <span className="text-[10px] font-bold text-slate-300 bg-white/10 px-2 py-0.5 rounded-full">{docsPaz.length}</span>
                                        </div>
                                    )}

                                    {/* Escritorio */}
                                    <div className="hidden md:block overflow-x-auto">
                                        <table className="w-full text-[11px]">
                                            <thead>
                                                <tr className="border-b border-slate-100 bg-slate-50/80">
                                                    <th className={thCls + " pl-5"}>No.</th>
                                                    <th className={thCls}>Expedido</th>
                                                    <th className={thCls}>Unidad</th>
                                                    <th className={thCls}>Propietario</th>
                                                    <th className={thCls + " hidden lg:table-cell"}>Cédula</th>
                                                    <th className={thCls}>Cuota</th>
                                                    <th className={thCls + " hidden xl:table-cell"}>Válido hasta</th>
                                                    <th className="px-4 py-3"></th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {docsPaz.map((doc) => (
                                                    <tr key={doc.id} className="hover:bg-slate-50/60 transition-colors">
                                                        <td className="pl-5 pr-4 py-3"><NumeroDoc n={numDoc(doc.numero)} /></td>
                                                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{fechaExp(doc)}</td>
                                                        <td className="px-4 py-3 font-bold text-slate-700 whitespace-nowrap">{unidadDe(doc)}</td>
                                                        <td className="px-4 py-3 font-semibold text-slate-700 uppercase">{doc.residente}</td>
                                                        <td className="px-4 py-3 text-slate-400 hidden lg:table-cell whitespace-nowrap">{doc.motivo}</td>
                                                        <td className="px-4 py-3 text-slate-500 max-w-[180px] truncate">{doc.fecha}</td>
                                                        <td className="px-4 py-3 text-slate-400 hidden xl:table-cell max-w-[220px] truncate">{doc.hora}</td>
                                                        <td className="px-4 py-3">
                                                            <div className="flex justify-end">
                                                                <AccionesDoc soloAdmin={soloAdmin} onVer={() => setVistaPrevia(doc)} onEditar={() => abrirEdicion(doc)} onEliminar={() => eliminarDocumento(doc.id)} />
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Móvil */}
                                    <div className="md:hidden divide-y divide-slate-100">
                                        {docsPaz.map((doc) => (
                                            <div key={doc.id} className="p-4 flex flex-col gap-3">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="inline-flex items-center gap-1.5 font-black text-[9px] uppercase tracking-wide px-2.5 py-1 rounded-lg"
                                                        style={{ backgroundColor: hexToRgba(acento, 0.1), color: acento }}>
                                                        <ShieldCheck size={10} /> Paz y Salvo
                                                    </span>
                                                    <NumeroDoc n={numDoc(doc.numero)} />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="font-black text-slate-900 text-[14px] uppercase leading-tight">{doc.residente}</p>
                                                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                                        <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black text-white bg-[#151c27]">{unidadDe(doc)}</span>
                                                        <span className="flex items-center gap-1 text-[10.5px] font-semibold text-slate-400">
                                                            <Calendar size={10} /> {fechaExp(doc)}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-1 gap-1 rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5 text-[11px]">
                                                    {doc.motivo && <p className="flex justify-between gap-3"><span className="font-black text-slate-400 uppercase text-[9px] tracking-widest">Cédula</span><span className="font-semibold text-slate-600">{doc.motivo}</span></p>}
                                                    <p className="flex justify-between gap-3"><span className="font-black text-slate-400 uppercase text-[9px] tracking-widest shrink-0">Cuota</span><span className="font-semibold text-slate-600 text-right">{doc.fecha}</span></p>
                                                    <p className="flex justify-between gap-3"><span className="font-black text-slate-400 uppercase text-[9px] tracking-widest shrink-0">Válido</span><span className="font-semibold text-slate-600 text-right">{doc.hora}</span></p>
                                                </div>
                                                <AccionesMovil soloAdmin={soloAdmin} onVer={() => setVistaPrevia(doc)} onEditar={() => abrirEdicion(doc)} onEliminar={() => eliminarDocumento(doc.id)} />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* ── PLANTILLAS NUEVAS (una sección por tipo) ── */}
                            {PLANTILLAS_NUEVAS.map((def) => {
                                const docs = docsBusqueda.filter((d) => d.tipo_documento === def.id);
                                if (!visibleTipo(def.id) || docs.length === 0) return null;
                                return (
                                    <div key={def.id} className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                                        {filtroTipo === "TODOS" && (
                                            <div className="px-4 sm:px-5 py-3 flex items-center gap-2 border-b border-slate-100" style={{ background: FONDO_PANEL }}>
                                                <span className="w-1 h-4 rounded-full" style={{ backgroundColor: acento }} />
                                                <span className="text-slate-300">{def.icono(13)}</span>
                                                <p className="text-[10px] font-black uppercase tracking-widest text-white">{def.label}</p>
                                                <span className="text-[10px] font-bold text-slate-300 bg-white/10 px-2 py-0.5 rounded-full">{docs.length}</span>
                                            </div>
                                        )}

                                        {/* Escritorio */}
                                        <div className="hidden md:block overflow-x-auto">
                                            <table className="w-full text-[11px]">
                                                <thead>
                                                    <tr className="border-b border-slate-100 bg-slate-50/80">
                                                        <th className={thCls + " pl-5"}>No.</th>
                                                        <th className={thCls}>Expedido</th>
                                                        <th className={thCls}>Unidad</th>
                                                        <th className={thCls}>Dirigido a</th>
                                                        <th className={thCls + " hidden lg:table-cell"}>Detalle</th>
                                                        <th className="px-4 py-3"></th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {docs.map((doc) => {
                                                        const dd = datosDesdeDoc(doc);
                                                        return (
                                                            <tr key={doc.id} className="hover:bg-slate-50/60 transition-colors">
                                                                <td className="pl-5 pr-4 py-3"><NumeroDoc n={numDoc(doc.numero)} /></td>
                                                                <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{fechaExp(doc)}</td>
                                                                <td className="px-4 py-3 font-bold text-slate-700 whitespace-nowrap">{def.conUnidad ? unidadDe(doc) : "General"}</td>
                                                                <td className="px-4 py-3 font-semibold text-slate-700 uppercase">{def.destinatario(dd)}</td>
                                                                <td className="px-4 py-3 text-slate-400 hidden lg:table-cell max-w-[280px] truncate">{def.resumen(dd)}</td>
                                                                <td className="px-4 py-3">
                                                                    <div className="flex justify-end">
                                                                        <AccionesDoc soloAdmin={soloAdmin} onVer={() => setVistaPrevia(doc)} onEditar={() => abrirEdicion(doc)} onEliminar={() => eliminarDocumento(doc.id)} />
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>

                                        {/* Móvil */}
                                        <div className="md:hidden divide-y divide-slate-100">
                                            {docs.map((doc) => {
                                                const dd = datosDesdeDoc(doc);
                                                return (
                                                    <div key={doc.id} className="p-4 flex flex-col gap-3">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="inline-flex items-center gap-1.5 font-black text-[9px] uppercase tracking-wide px-2.5 py-1 rounded-lg"
                                                                style={{ backgroundColor: hexToRgba(acento, 0.1), color: acento }}>
                                                                {def.icono(10)} {def.corto}
                                                            </span>
                                                            <NumeroDoc n={numDoc(doc.numero)} />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="font-black text-slate-900 text-[14px] uppercase leading-tight">{def.destinatario(dd)}</p>
                                                            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                                                {def.conUnidad && <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black text-white bg-[#151c27]">{unidadDe(doc)}</span>}
                                                                <span className="flex items-center gap-1 text-[10.5px] font-semibold text-slate-400">
                                                                    <Calendar size={10} /> {fechaExp(doc)}
                                                                </span>
                                                            </div>
                                                        </div>
                                                        {def.resumen(dd) && <p className="text-[11px] text-slate-500 line-clamp-2 leading-snug">{def.resumen(dd)}</p>}
                                                        <AccionesMovil soloAdmin={soloAdmin} onVer={() => setVistaPrevia(doc)} onEditar={() => abrirEdicion(doc)} onEliminar={() => eliminarDocumento(doc.id)} />
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </section>

            {/* ══════════════════════════════════════════════════════════════
                MODAL: FORMULARIO
            ══════════════════════════════════════════════════════════════ */}
            {plantillaActiva && (
                <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
                    onClick={(e) => { if (e.target === e.currentTarget) cerrarFormulario(); }}>
                    <div className={`bg-white w-full ${plantillaActiva === TIPO_LISTADO ? "sm:max-w-3xl" : "sm:max-w-lg"} rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[94dvh] sm:max-h-[90vh] overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300`}>

                        {/* Cabecera oscura */}
                        <div className="relative overflow-hidden flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/[0.08] shrink-0" style={{ background: FONDO_PANEL }}>
                            <HojasMarca color={acento} className="bottom-0 right-0 h-[72%] sm:h-full opacity-60" />
                            <div className="relative flex items-center gap-3 sm:gap-4 min-w-0">
                                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: txtAcento }}>
                                    {editandoDocId ? <Pencil size={19} />
                                        : esPlantillaNueva(plantillaActiva) ? MAPA_NUEVAS[plantillaActiva!].icono(21)
                                            : plantillaActiva === "multa_mascota" ? <PawPrint size={21} /> : <ShieldCheck size={21} />}
                                </div>
                                <span className="w-px h-9 bg-white/10 shrink-0 hidden sm:block" />
                                <div className="min-w-0">
                                    <h3 className="text-white font-bold text-[16px] sm:text-xl leading-tight truncate">
                                        {editandoDocId ? "Editar" : "Nuevo"}: {plantillaInfo?.label}
                                    </h3>
                                    <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-1 sm:mt-1.5 truncate">
                                        {editandoDocId
                                            ? `Corrigiendo el documento #${documentos.find(d => d.id === editandoDocId)?.numero.toString().padStart(4, "0") ?? ""}`
                                            : "Completa los datos del documento"}
                                    </p>
                                </div>
                            </div>
                            <button onClick={cerrarFormulario} aria-label="Cerrar"
                                className="relative h-10 w-10 shrink-0 flex items-center justify-center bg-white/10 hover:bg-white/15 rounded-xl text-slate-300 hover:text-white transition-colors">
                                <X size={18} />
                            </button>
                        </div>

                        {/* Cuerpo */}
                        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-5">

                            {plantillaActiva === TIPO_LISTADO && (
                                <EditorListado datos={datosNuevo} setDatos={setDatosNuevo}
                                    estructura={ESTRUCTURA_TORRES} acento={acento} txtAcento={txtAcento} />
                            )}

                            {esPlantillaNueva(plantillaActiva) && plantillaActiva !== TIPO_LISTADO && (
                                <CamposPlantilla def={MAPA_NUEVAS[plantillaActiva!]} datos={datosNuevo} setDatos={setDatosNuevo}
                                    estructura={ESTRUCTURA_TORRES} acento={acento} txtAcento={txtAcento} formato={config.formatoUnidad} />
                            )}

                            {plantillaActiva === "multa_mascota" && (
                                <>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <Campo label="Fecha">
                                            <input type="text" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                                                className={`${campoCls} font-bold`} style={ringStyle(acento)} />
                                        </Campo>
                                        <Campo label="Hora">
                                            <input type="text" value={form.hora} onChange={(e) => setForm({ ...form, hora: e.target.value })}
                                                className={`${campoCls} font-bold`} style={ringStyle(acento)} />
                                        </Campo>
                                    </div>
                                    <SelectorUnidad form={form} setForm={setForm} estructura={ESTRUCTURA_TORRES} acento={acento} txtAcento={txtAcento} formato={config.formatoUnidad} />
                                    <Campo label="Nombre del residente">
                                        <input type="text" value={form.residente}
                                            onChange={(e) => setForm({ ...form, residente: e.target.value.toUpperCase() })}
                                            placeholder="Ej: JUAN CARLOS GÓMEZ"
                                            className={`${campoCls} font-bold uppercase placeholder:normal-case`} style={ringStyle(acento)} />
                                    </Campo>
                                    <Campo label="Motivo de la multa">
                                        <textarea value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })}
                                            placeholder="Describe el motivo de la multa…" rows={3}
                                            className={`${campoCls} h-auto py-3 font-semibold resize-none`} style={ringStyle(acento)} />
                                    </Campo>
                                </>
                            )}

                            {plantillaActiva === "paz_y_salvo" && (
                                <>
                                    <Campo label="Nombre del propietario">
                                        <input type="text" value={form.residente}
                                            onChange={(e) => setForm({ ...form, residente: e.target.value.toUpperCase() })}
                                            placeholder="Ej: JUAN CARLOS GÓMEZ"
                                            className={`${campoCls} font-bold uppercase placeholder:normal-case`} style={ringStyle(acento)} />
                                    </Campo>
                                    <Campo label="Número de cédula">
                                        <input type="text" inputMode="numeric" value={form.motivo}
                                            onChange={(e) => setForm({ ...form, motivo: e.target.value })}
                                            placeholder="Ej: 1.234.567.890"
                                            className={`${campoCls} font-bold`} style={ringStyle(acento)} />
                                    </Campo>
                                    <SelectorUnidad form={form} setForm={setForm} estructura={ESTRUCTURA_TORRES} acento={acento} txtAcento={txtAcento} formato={config.formatoUnidad} />
                                    <Campo label="Período certificado (hasta)" ayuda="Auto-calculado · editable si es necesario">
                                        <input type="text" value={form.hora} onChange={(e) => setForm({ ...form, hora: e.target.value })}
                                            className={`${campoCls} font-bold`} style={{ ...ringStyle(acento), borderColor: hexToRgba(acento, 0.4) }} />
                                    </Campo>
                                    <Campo label="Cuota de administración" ayuda="Pre-llenado · editable si cambia el valor">
                                        <input type="text" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                                            className={`${campoCls} font-bold`} style={{ ...ringStyle(acento), borderColor: hexToRgba(acento, 0.4) }} />
                                    </Campo>
                                </>
                            )}

                            {error && (
                                <p className="text-rose-600 text-center text-[11px] font-black bg-rose-50 py-3 px-3 rounded-xl border border-rose-100">{error}</p>
                            )}
                        </div>

                        {/* Pie */}
                        <div className="px-4 py-3.5 sm:px-6 sm:py-4 flex gap-2.5 border-t border-slate-100 bg-white shrink-0">
                            <button onClick={cerrarFormulario}
                                className="h-12 px-5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-black text-[11px] uppercase tracking-widest transition-colors active:scale-95">
                                Cancelar
                            </button>
                            <button onClick={guardarDocumento} disabled={guardando}
                                className="flex-1 h-12 rounded-xl font-black text-[11px] uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 hover:opacity-90"
                                style={{ backgroundColor: acento, color: txtAcento, boxShadow: `0 12px 24px -12px ${hexToRgba(acento, 0.6)}` }}>
                                {guardando && <Loader2 size={16} className="animate-spin" />}
                                {guardando ? "Guardando…" : editandoDocId ? "Guardar cambios" : "Guardar y ver"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ══ VISTA PREVIA ══════════════════════════════════════════════════════ */}
            {vistaPrevia?.tipo_documento === "multa_mascota" && (
                <MultaMascota
                    datos={vistaPrevia}
                    onClose={() => setVistaPrevia(null)}
                />
            )}
            {vistaPrevia && esPlantillaNueva(vistaPrevia.tipo_documento) && (
                <VisorPlantilla
                    tipo={vistaPrevia.tipo_documento}
                    datos={datosDesdeDoc(vistaPrevia)}
                    numero={vistaPrevia.numero}
                    onClose={() => setVistaPrevia(null)}
                />
            )}
            {vistaPrevia?.tipo_documento === "paz_y_salvo" && (
                <PazYSalvo
                    datos={{
                        numero: vistaPrevia.numero,
                        propietario: vistaPrevia.residente,
                        cedula: vistaPrevia.motivo,
                        torre: vistaPrevia.torre,
                        apartamento: vistaPrevia.apartamento,
                        periodo: vistaPrevia.hora,
                        cuota: vistaPrevia.fecha,
                        fecha_expedicion: new Date(vistaPrevia.created_at).toLocaleDateString("es-CO", {
                            day: "2-digit", month: "long", year: "numeric",
                        }),
                    }}
                    onClose={() => setVistaPrevia(null)}
                />
            )}
        </div>
    );
} 