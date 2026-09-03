"use client";
import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { PawPrint, FileText, Plus, Eye, Trash2, Search, Loader2, X, ChevronRight, ShieldCheck, Calendar, Building2, Pencil } from "lucide-react";
import MultaMascota from "./MultaMascota";
import PazYSalvo from "./PazYSalvo";
import { hoyCol, formatearUnidad, hexToRgba } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";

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
];

const LABEL_TIPO: Record<string, string> = {
    multa_mascota: "Multa Mascota",
    paz_y_salvo: "Paz y Salvo",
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
        if (plantillaActiva === "multa_mascota") {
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

        setGuardando(true);
        setError("");

        // ── MODO EDICIÓN: actualiza el registro existente, conserva su número ──
        if (editandoDocId) {
            const { error: err } = await supabase.from("documentos_generados").update({
                fecha: form.fecha,
                hora: form.hora,
                torre: form.torre,
                apartamento: form.apartamento,
                residente: form.residente,
                motivo: form.motivo,
            }).eq("id", editandoDocId);

            setGuardando(false);

            if (err) {
                setError("Error al guardar los cambios. Intenta de nuevo.");
                return;
            }

            const docExistente = documentos.find((d) => d.id === editandoDocId);
            setPlantillaActiva(null);
            setEditandoDocId(null);
            if (docExistente) {
                setVistaPrevia({ ...docExistente, ...form });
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
            fecha: form.fecha,
            hora: form.hora,
            torre: form.torre,
            apartamento: form.apartamento,
            residente: form.residente,
            motivo: form.motivo,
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
            ...form,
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
    const totalMostrados = (mostrarMulta ? docsMulta.length : 0) + (mostrarPaz ? docsPaz.length : 0);

    const plantillaInfo = PLANTILLAS.find((p) => p.id === plantillaActiva);

    // ── ESTADÍSTICAS ──
    const totalDocs = documentos.length;
    const totalMultas = documentos.filter((d) => d.tipo_documento === "multa_mascota").length;
    const totalPaz = documentos.filter((d) => d.tipo_documento === "paz_y_salvo").length;

    // ── RENDER ──────────────────────────────────────────────────────────────────
    return (
        <div className="space-y-5 sm:space-y-6 max-w-6xl mx-auto pb-10" style={{ ["--accent" as any]: acento }}>

            {/* ══ HERO ══════════════════════════════════════════════════════════════ */}
            <section className="bg-[#111114] rounded-lg border border-slate-800 shadow-sm">
                <div className="p-4 xs:p-5 sm:p-6">
                    <div className="flex items-center gap-3 min-w-0 mb-5 sm:mb-6">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border flex items-center justify-center flex-shrink-0"
                            style={{ backgroundColor: hexToRgba(acento, 0.15), borderColor: hexToRgba(acento, 0.3) }}>
                            <FileText size={17} style={{ color: acento }} />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-white font-black text-base sm:text-lg tracking-tight uppercase leading-none truncate">Documentos oficiales</h1>
                            <p className="text-slate-400 text-[10px] sm:text-[11px] font-semibold mt-1.5">Genera, imprime y consulta certificados y requerimientos de la propiedad horizontal</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                        <div className="bg-white/5 border border-white/10 rounded-lg p-3.5 sm:p-4 min-w-0">
                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-2">Total</p>
                            <p className="text-base sm:text-xl font-black tabular-nums leading-none" style={{ color: acento }}>{totalDocs}</p>
                        </div>
                        <div className="bg-white/5 border border-white/10 rounded-lg p-3.5 sm:p-4 min-w-0">
                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-2">Multas</p>
                            <p className="text-base sm:text-xl font-black tabular-nums leading-none" style={{ color: acento }}>{totalMultas}</p>
                        </div>
                        <div className="bg-white/5 border border-white/10 rounded-lg p-3.5 sm:p-4 min-w-0">
                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-2">Paz y Salvo</p>
                            <p className="text-base sm:text-xl font-black tabular-nums leading-none" style={{ color: acento }}>{totalPaz}</p>
                        </div>
                    </div>
                </div>
            </section>

            {/* ══ SECCIÓN: PLANTILLAS (solo admin) ══════════════════════════════════ */}
            {soloAdmin && (
                <div>
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1.5 h-4 rounded-full" style={{ backgroundColor: acento }} />
                        <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">
                            Plantillas disponibles
                        </h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {PLANTILLAS.map((p) => (
                            <button
                                key={p.id}
                                onClick={() => abrirFormulario(p.id)}
                                className="group relative text-left bg-white border border-slate-100 rounded-lg p-5 pt-6 shadow-sm hover:shadow-lg transition-all active:scale-[0.98] overflow-hidden"
                                onMouseEnter={e => { e.currentTarget.style.borderColor = hexToRgba(acento, 0.35); }}
                                onMouseLeave={e => { e.currentTarget.style.borderColor = ''; }}
                            >
                                <div className="absolute top-0 left-0 right-0 h-1" style={{ backgroundColor: acento }} />
                                <div className="flex items-start gap-4">
                                    <div
                                        className="w-13 h-13 sm:w-14 sm:h-14 rounded-lg flex items-center justify-center shrink-0 transition-all"
                                        style={{ backgroundColor: hexToRgba(acento, 0.12), color: acento }}
                                    >
                                        {p.icono}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-black text-slate-900 text-[13.5px] leading-tight">{p.label}</p>
                                        <p className="text-[10.5px] text-slate-400 mt-1.5 leading-snug">{p.descripcion}</p>
                                        <span
                                            className="inline-flex items-center gap-1 mt-3 text-[9px] font-black uppercase tracking-widest transition-transform group-hover:translate-x-0.5"
                                            style={{ color: acento }}
                                        >
                                            Generar documento <ChevronRight size={12} />
                                        </span>
                                    </div>
                                </div>
                            </button>
                        ))}

                        {/* Tarjeta "próximamente" */}
                        <div className="text-left bg-slate-50/50 border border-dashed border-slate-200 rounded-lg p-5 flex items-center gap-4 opacity-50">
                            <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-lg flex items-center justify-center shrink-0">
                                <Plus size={22} />
                            </div>
                            <div>
                                <p className="font-black text-slate-500 text-[12px]">Más plantillas</p>
                                <p className="text-[10px] text-slate-400 mt-0.5">Próximamente disponibles</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ══ SECCIÓN: HISTORIAL ════════════════════════════════════════════════ */}
            <div>
                <div className="flex items-center gap-2 mb-4">
                    <div className="w-1.5 h-4 rounded-full" style={{ backgroundColor: acento }} />
                    <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">
                        Historial de documentos
                    </h2>
                </div>

                <div className="bg-white rounded-lg border border-slate-100 shadow-sm overflow-hidden">
                    {/* Buscador + filtros por tipo */}
                    <div className="p-3.5 sm:p-4 border-b border-slate-100 space-y-3">
                        <div className="relative w-full">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                placeholder="Buscar por residente, torre, motivo…"
                                value={busqueda}
                                onChange={(e) => setBusqueda(e.target.value)}
                                className="w-full pl-9 pr-4 py-2.5 text-[11px] bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-[var(--accent)] focus:bg-white transition font-semibold text-slate-700"
                            />
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 bg-slate-50 rounded-lg p-1">
                            {[
                                { key: "TODOS", label: "Todos" },
                                { key: "multa_mascota", label: "Multa Mascota" },
                                { key: "paz_y_salvo", label: "Paz y Salvo" },
                            ].map(({ key, label }) => {
                                const activo = filtroTipo === key;
                                return (
                                    <button
                                        key={key}
                                        onClick={() => setFiltroTipo(key)}
                                        className="py-2 rounded-lg text-[9.5px] sm:text-[10px] font-black uppercase tracking-wide transition-all leading-tight"
                                        style={activo ? { backgroundColor: acento, color: "#fff" } : { color: "#64748b" }}
                                    >
                                        {label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {cargando ? (
                        <div className="flex justify-center py-20">
                            <Loader2 className="animate-spin" size={28} style={{ color: hexToRgba(acento, 0.5) }} />
                        </div>
                    ) : totalMostrados === 0 ? (
                        <div className="text-center py-20 text-slate-300">
                            <FileText size={48} className="mx-auto mb-3 opacity-30" />
                            <p className="font-black text-[12px] uppercase tracking-widest">
                                {busqueda || filtroTipo !== "TODOS" ? "Sin resultados" : "No hay documentos generados aún"}
                            </p>
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {/* ── TABLA: MULTA MASCOTA ── */}
                            {mostrarMulta && docsMulta.length > 0 && (
                                <div>
                                    {filtroTipo === "TODOS" && (
                                        <div className="px-4 sm:px-5 pt-4 pb-1 flex items-center gap-1.5">
                                            <PawPrint size={12} style={{ color: acento }} />
                                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                                                Multa Mascota · {docsMulta.length}
                                            </p>
                                        </div>
                                    )}

                                    {/* Desktop */}
                                    <div className="hidden md:block overflow-x-auto">
                                        <table className="w-full text-[11px]">
                                            <thead>
                                                <tr className="border-b border-slate-100 bg-slate-50/80">
                                                    <th className="text-left px-5 py-3 font-black uppercase tracking-wider text-slate-400 text-[9px]">No.</th>
                                                    <th className="text-left px-4 py-3 font-black uppercase tracking-wider text-slate-400 text-[9px]">Fecha</th>
                                                    <th className="text-left px-4 py-3 font-black uppercase tracking-wider text-slate-400 text-[9px]">Hora</th>
                                                    <th className="text-left px-4 py-3 font-black uppercase tracking-wider text-slate-400 text-[9px]">Torre / Apto</th>
                                                    <th className="text-left px-4 py-3 font-black uppercase tracking-wider text-slate-400 text-[9px]">Residente</th>
                                                    <th className="text-left px-4 py-3 font-black uppercase tracking-wider text-slate-400 text-[9px] hidden xl:table-cell">Motivo</th>
                                                    <th className="px-4 py-3 text-[9px]"></th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-50">
                                                {docsMulta.map((doc) => (
                                                    <tr key={doc.id} className="hover:bg-slate-50/60 transition-colors group">
                                                        <td className="px-5 py-3 font-black text-slate-900 tabular-nums">
                                                            {String(doc.numero).padStart(4, "0")}
                                                        </td>
                                                        <td className="px-4 py-3 text-slate-500">{doc.fecha}</td>
                                                        <td className="px-4 py-3 text-slate-500">{doc.hora}</td>
                                                        <td className="px-4 py-3 font-bold text-slate-700">
                                                            {formatearUnidad(doc.torre, doc.apartamento, config.formatoUnidad)}
                                                        </td>
                                                        <td className="px-4 py-3 text-slate-600">{doc.residente}</td>
                                                        <td className="px-4 py-3 text-slate-400 hidden xl:table-cell max-w-[200px] truncate">{doc.motivo}</td>
                                                        <td className="px-4 py-3">
                                                            <div className="flex items-center gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                                                                <button
                                                                    onClick={() => setVistaPrevia(doc)}
                                                                    className="p-2 rounded-lg transition-colors"
                                                                    style={{ color: acento }}
                                                                    onMouseEnter={e => (e.currentTarget.style.backgroundColor = hexToRgba(acento, 0.1))}
                                                                    onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}
                                                                    title="Ver / Imprimir"
                                                                >
                                                                    <Eye size={14} />
                                                                </button>
                                                                {soloAdmin && (
                                                                    <button
                                                                        onClick={() => abrirEdicion(doc)}
                                                                        className="p-2 hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
                                                                        title="Editar"
                                                                    >
                                                                        <Pencil size={14} />
                                                                    </button>
                                                                )}
                                                                {soloAdmin && (
                                                                    <button
                                                                        onClick={() => eliminarDocumento(doc.id)}
                                                                        className="p-2 hover:bg-rose-50 text-rose-400 rounded-lg transition-colors"
                                                                        title="Eliminar"
                                                                    >
                                                                        <Trash2 size={14} />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Móvil */}
                                    <div className="md:hidden divide-y divide-slate-50">
                                        {docsMulta.map((doc) => (
                                            <div key={doc.id} className="p-4 flex flex-col gap-2.5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span
                                                        className="inline-flex items-center gap-1.5 font-black text-[9px] uppercase px-2.5 py-1 rounded-lg"
                                                        style={{ backgroundColor: hexToRgba(acento, 0.1), color: acento }}
                                                    >
                                                        <PawPrint size={10} /> Multa Mascota
                                                    </span>
                                                    <span className="text-[10px] font-black text-slate-300 tabular-nums">
                                                        #{String(doc.numero).padStart(4, "0")}
                                                    </span>
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="font-black text-slate-900 text-[13px] truncate">{doc.residente}</p>
                                                    <div className="flex items-center gap-2.5 mt-1 flex-wrap">
                                                        <span className="flex items-center gap-1 text-[10.5px] font-bold text-slate-500">
                                                            <Building2 size={10} className="text-slate-300" />
                                                            {formatearUnidad(doc.torre, doc.apartamento, config.formatoUnidad)}
                                                        </span>
                                                        <span className="flex items-center gap-1 text-[10.5px] font-semibold text-slate-400">
                                                            <Calendar size={10} className="text-slate-300" />
                                                            {doc.fecha} · {doc.hora}
                                                        </span>
                                                    </div>
                                                </div>
                                                {doc.motivo && (
                                                    <p className="text-[10.5px] text-slate-400 line-clamp-2 leading-snug">{doc.motivo}</p>
                                                )}
                                                <div className="flex items-center gap-2 pt-1">
                                                    <button
                                                        onClick={() => setVistaPrevia(doc)}
                                                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors"
                                                        style={{ backgroundColor: hexToRgba(acento, 0.1), color: acento }}
                                                    >
                                                        <Eye size={13} /> Ver
                                                    </button>
                                                    {soloAdmin && (
                                                        <button
                                                            onClick={() => abrirEdicion(doc)}
                                                            className="p-2.5 rounded-lg bg-slate-100 text-slate-500"
                                                            title="Editar"
                                                        >
                                                            <Pencil size={14} />
                                                        </button>
                                                    )}
                                                    {soloAdmin && (
                                                        <button
                                                            onClick={() => eliminarDocumento(doc.id)}
                                                            className="p-2.5 rounded-lg bg-rose-50 text-rose-400"
                                                            title="Eliminar"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* ── TABLA: PAZ Y SALVO ── */}
                            {mostrarPaz && docsPaz.length > 0 && (
                                <div>
                                    {filtroTipo === "TODOS" && (
                                        <div className="px-4 sm:px-5 pt-4 pb-1 flex items-center gap-1.5">
                                            <ShieldCheck size={12} style={{ color: acento }} />
                                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                                                Paz y Salvo · {docsPaz.length}
                                            </p>
                                        </div>
                                    )}

                                    {/* Desktop */}
                                    <div className="hidden md:block overflow-x-auto">
                                        <table className="w-full text-[11px]">
                                            <thead>
                                                <tr className="border-b border-slate-100 bg-slate-50/80">
                                                    <th className="text-left px-5 py-3 font-black uppercase tracking-wider text-slate-400 text-[9px]">No.</th>
                                                    <th className="text-left px-4 py-3 font-black uppercase tracking-wider text-slate-400 text-[9px]">Expedido</th>
                                                    <th className="text-left px-4 py-3 font-black uppercase tracking-wider text-slate-400 text-[9px]">Torre / Apto</th>
                                                    <th className="text-left px-4 py-3 font-black uppercase tracking-wider text-slate-400 text-[9px]">Propietario</th>
                                                    <th className="text-left px-4 py-3 font-black uppercase tracking-wider text-slate-400 text-[9px] hidden lg:table-cell">Cédula</th>
                                                    <th className="text-left px-4 py-3 font-black uppercase tracking-wider text-slate-400 text-[9px]">Cuota</th>
                                                    <th className="text-left px-4 py-3 font-black uppercase tracking-wider text-slate-400 text-[9px] hidden xl:table-cell">Válido hasta</th>
                                                    <th className="px-4 py-3 text-[9px]"></th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-50">
                                                {docsPaz.map((doc) => (
                                                    <tr key={doc.id} className="hover:bg-slate-50/60 transition-colors group">
                                                        <td className="px-5 py-3 font-black text-slate-900 tabular-nums">
                                                            {String(doc.numero).padStart(4, "0")}
                                                        </td>
                                                        <td className="px-4 py-3 text-slate-500">
                                                            {new Date(doc.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" })}
                                                        </td>
                                                        <td className="px-4 py-3 font-bold text-slate-700">
                                                            {formatearUnidad(doc.torre, doc.apartamento, config.formatoUnidad)}
                                                        </td>
                                                        <td className="px-4 py-3 text-slate-600">{doc.residente}</td>
                                                        <td className="px-4 py-3 text-slate-400 hidden lg:table-cell">{doc.motivo}</td>
                                                        <td className="px-4 py-3 text-slate-500 max-w-[160px] truncate">{doc.fecha}</td>
                                                        <td className="px-4 py-3 text-slate-400 hidden xl:table-cell max-w-[200px] truncate">{doc.hora}</td>
                                                        <td className="px-4 py-3">
                                                            <div className="flex items-center gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                                                                <button
                                                                    onClick={() => setVistaPrevia(doc)}
                                                                    className="p-2 rounded-lg transition-colors"
                                                                    style={{ color: acento }}
                                                                    onMouseEnter={e => (e.currentTarget.style.backgroundColor = hexToRgba(acento, 0.1))}
                                                                    onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}
                                                                    title="Ver / Imprimir"
                                                                >
                                                                    <Eye size={14} />
                                                                </button>
                                                                {soloAdmin && (
                                                                    <button
                                                                        onClick={() => abrirEdicion(doc)}
                                                                        className="p-2 hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
                                                                        title="Editar"
                                                                    >
                                                                        <Pencil size={14} />
                                                                    </button>
                                                                )}
                                                                {soloAdmin && (
                                                                    <button
                                                                        onClick={() => eliminarDocumento(doc.id)}
                                                                        className="p-2 hover:bg-rose-50 text-rose-400 rounded-lg transition-colors"
                                                                        title="Eliminar"
                                                                    >
                                                                        <Trash2 size={14} />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Móvil */}
                                    <div className="md:hidden divide-y divide-slate-50">
                                        {docsPaz.map((doc) => (
                                            <div key={doc.id} className="p-4 flex flex-col gap-2.5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span
                                                        className="inline-flex items-center gap-1.5 font-black text-[9px] uppercase px-2.5 py-1 rounded-lg"
                                                        style={{ backgroundColor: hexToRgba(acento, 0.1), color: acento }}
                                                    >
                                                        <ShieldCheck size={10} /> Paz y Salvo
                                                    </span>
                                                    <span className="text-[10px] font-black text-slate-300 tabular-nums">
                                                        #{String(doc.numero).padStart(4, "0")}
                                                    </span>
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="font-black text-slate-900 text-[13px] truncate">{doc.residente}</p>
                                                    <div className="flex items-center gap-2.5 mt-1 flex-wrap">
                                                        <span className="flex items-center gap-1 text-[10.5px] font-bold text-slate-500">
                                                            <Building2 size={10} className="text-slate-300" />
                                                            {formatearUnidad(doc.torre, doc.apartamento, config.formatoUnidad)}
                                                        </span>
                                                        <span className="flex items-center gap-1 text-[10.5px] font-semibold text-slate-400">
                                                            <Calendar size={10} className="text-slate-300" />
                                                            {new Date(doc.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" })}
                                                        </span>
                                                    </div>
                                                </div>
                                                <p className="text-[10.5px] text-slate-400 leading-snug">{doc.fecha}</p>
                                                <p className="text-[10.5px] text-slate-400 line-clamp-2 leading-snug">{doc.hora}</p>
                                                <div className="flex items-center gap-2 pt-1">
                                                    <button
                                                        onClick={() => setVistaPrevia(doc)}
                                                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors"
                                                        style={{ backgroundColor: hexToRgba(acento, 0.1), color: acento }}
                                                    >
                                                        <Eye size={13} /> Ver
                                                    </button>
                                                    {soloAdmin && (
                                                        <button
                                                            onClick={() => abrirEdicion(doc)}
                                                            className="p-2.5 rounded-lg bg-slate-100 text-slate-500"
                                                            title="Editar"
                                                        >
                                                            <Pencil size={14} />
                                                        </button>
                                                    )}
                                                    {soloAdmin && (
                                                        <button
                                                            onClick={() => eliminarDocumento(doc.id)}
                                                            className="p-2.5 rounded-lg bg-rose-50 text-rose-400"
                                                            title="Eliminar"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* ══ MODAL: FORMULARIO ═════════════════════════════════════════════════ */}
            {plantillaActiva && (
                <div className="fixed inset-0 bg-[#0a0c0e]/80 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
                    <div className="bg-white rounded-lg shadow-2xl w-full max-w-lg border border-slate-100 animate-in zoom-in-95 duration-300 max-h-[90vh] overflow-y-auto">

                        {/* Header modal */}
                        <div className="flex items-center justify-between px-7 pt-7 pb-5 border-b border-slate-100 sticky top-0 bg-white rounded-t-lg z-10">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: hexToRgba(acento, 0.12), color: acento }}>
                                    {plantillaInfo?.icono}
                                </div>
                                <div>
                                    <p className="font-black text-slate-900 text-[13px]">{editandoDocId ? "Editar" : "Nuevo"}: {plantillaInfo?.label}</p>
                                    <p className="text-[10px] text-slate-400 font-semibold">
                                        {editandoDocId ? `Corrigiendo el documento #${documentos.find(d => d.id === editandoDocId)?.numero.toString().padStart(4, "0") ?? ""}` : "Completa los datos del documento"}
                                    </p>
                                </div>
                            </div>
                            <button onClick={() => { setPlantillaActiva(null); setEditandoDocId(null); }} className="p-2 hover:bg-slate-50 rounded-lg text-slate-300 transition-colors">
                                <X size={20} />
                            </button>
                        </div>

                        {/* ── CAMPOS MULTA MASCOTA ── */}
                        {plantillaActiva === "multa_mascota" && (
                            <div className="px-7 py-6 space-y-4">
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1 mb-1 block">Fecha</label>
                                        <input type="text" value={form.fecha}
                                            onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-[11px] font-bold text-slate-700 outline-none focus:border-[var(--accent)] transition" />
                                    </div>
                                    <div>
                                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1 mb-1 block">Hora</label>
                                        <input type="text" value={form.hora}
                                            onChange={(e) => setForm({ ...form, hora: e.target.value })}
                                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-[11px] font-bold text-slate-700 outline-none focus:border-[var(--accent)] transition" />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1 mb-1 block">Torre</label>
                                        <select value={form.torre} onChange={(e) => setForm({ ...form, torre: e.target.value, apartamento: "" })}
                                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-[11px] font-bold text-slate-700 outline-none focus:border-[var(--accent)] transition">
                                            <option value="">Seleccionar</option>
                                            {Object.keys(ESTRUCTURA_TORRES).map((t) => <option key={t} value={t}>{t}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1 mb-1 block">Apartamento</label>
                                        <select value={form.apartamento} onChange={(e) => setForm({ ...form, apartamento: e.target.value })} disabled={!form.torre}
                                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-[11px] font-bold text-slate-700 outline-none focus:border-[var(--accent)] transition disabled:opacity-50">
                                            <option value="">Seleccionar</option>
                                            {(ESTRUCTURA_TORRES[form.torre] || []).map((a) => <option key={a} value={a}>{a}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1 mb-1 block">Nombre del residente</label>
                                    <input type="text" value={form.residente}
                                        onChange={(e) => setForm({ ...form, residente: e.target.value.toUpperCase() })}
                                        placeholder="Ej: JUAN CARLOS GÓMEZ"
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-[11px] font-bold text-slate-700 uppercase placeholder:normal-case placeholder:text-slate-300 outline-none focus:border-[var(--accent)] transition" />
                                </div>
                                <div>
                                    <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1 mb-1 block">Motivo de la multa</label>
                                    <textarea value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })}
                                        placeholder="Describe el motivo de la multa..." rows={3}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-[11px] font-bold text-slate-700 outline-none focus:border-[var(--accent)] transition resize-none" />
                                </div>
                            </div>
                        )}

                        {/* ── CAMPOS PAZ Y SALVO ── */}
                        {plantillaActiva === "paz_y_salvo" && (
                            <div className="px-7 py-6 space-y-4">
                                <div>
                                    <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1 mb-1 block">Nombre del propietario</label>
                                    <input type="text" value={form.residente}
                                        onChange={(e) => setForm({ ...form, residente: e.target.value.toUpperCase() })}
                                        placeholder="Ej: JUAN CARLOS GÓMEZ"
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-[11px] font-bold text-slate-700 uppercase placeholder:normal-case placeholder:text-slate-300 outline-none focus:border-[var(--accent)] transition" />
                                </div>
                                <div>
                                    <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1 mb-1 block">Número de cédula</label>
                                    <input type="text" value={form.motivo}
                                        onChange={(e) => setForm({ ...form, motivo: e.target.value })}
                                        placeholder="Ej: 1.234.567.890"
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-[11px] font-bold text-slate-700 outline-none focus:border-[var(--accent)] transition" />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1 mb-1 block">Torre</label>
                                        <select value={form.torre} onChange={(e) => setForm({ ...form, torre: e.target.value, apartamento: "" })}
                                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-[11px] font-bold text-slate-700 outline-none focus:border-[var(--accent)] transition">
                                            <option value="">Seleccionar</option>
                                            {Object.keys(ESTRUCTURA_TORRES).map((t) => <option key={t} value={t}>{t}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1 mb-1 block">Apartamento</label>
                                        <select value={form.apartamento} onChange={(e) => setForm({ ...form, apartamento: e.target.value })} disabled={!form.torre}
                                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-[11px] font-bold text-slate-700 outline-none focus:border-[var(--accent)] transition disabled:opacity-50">
                                            <option value="">Seleccionar</option>
                                            {(ESTRUCTURA_TORRES[form.torre] || []).map((a) => <option key={a} value={a}>{a}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1 mb-1 block">Período certificado (hasta)</label>
                                    <input type="text" value={form.hora}
                                        onChange={(e) => setForm({ ...form, hora: e.target.value })}
                                        className="w-full bg-slate-50 border border-[var(--accent)]/40 rounded-lg px-3 py-2.5 text-[11px] font-bold text-slate-700 outline-none focus:border-[var(--accent)] transition" />
                                    <p className="text-[9px] text-slate-400 ml-1 mt-1">Auto-calculado · editable si es necesario</p>
                                </div>
                                <div>
                                    <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-1 mb-1 block">Cuota de administración</label>
                                    <input type="text" value={form.fecha}
                                        onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                                        className="w-full bg-slate-50 border border-[var(--accent)]/40 rounded-lg px-3 py-2.5 text-[11px] font-bold text-slate-700 outline-none focus:border-[var(--accent)] transition" />
                                    <p className="text-[9px] text-slate-400 ml-1 mt-1">Pre-llenado · editable si cambia el valor</p>
                                </div>
                            </div>
                        )}

                        {error && (
                            <div className="px-7 pb-2">
                                <p className="text-rose-500 text-center text-[10px] font-black bg-rose-50 py-3 rounded-lg border border-rose-100">{error}</p>
                            </div>
                        )}

                        {/* Acciones */}
                        <div className="px-7 pb-7 pt-2 flex gap-3">
                            <button onClick={() => { setPlantillaActiva(null); setEditandoDocId(null); }}
                                className="flex-1 py-3 rounded-lg border border-slate-200 text-slate-500 font-black text-[11px] uppercase tracking-widest hover:bg-slate-50 transition active:scale-95">
                                Cancelar
                            </button>
                            <button onClick={guardarDocumento} disabled={guardando}
                                className="flex-1 py-3 rounded-lg text-white font-black text-[11px] uppercase tracking-widest transition active:scale-95 disabled:opacity-40 flex items-center justify-center gap-2 shadow-lg hover:opacity-90"
                                style={{ backgroundColor: acento, boxShadow: `0 12px 24px -8px ${hexToRgba(acento, 0.4)}` }}>
                                {guardando ? <Loader2 size={16} className="animate-spin" /> : null}
                                {guardando ? "Guardando..." : editandoDocId ? "Guardar cambios" : "Guardar y Ver"}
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