"use client";
import { useState, useEffect, useMemo, useRef, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { fechaColStr, hexToRgba } from "@/lib/utils";
import { ReciboDocumento } from "./ReciboCaja";
import DocumentToolbar from "@/components/ui/DocumentToolbar";
import { HeaderLeaves } from "@/components/ui/BrandDecor";
import {
    Printer, X, Loader2, CalendarDays, Calendar, Hash, Search,
    Eye, AlertTriangle, Receipt, ZoomIn, ZoomOut, Maximize2,
} from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// IMPRESIÓN DE RECIBOS EN LOTE
//  1) El usuario filtra: "Hoy", "Este mes" o "Personalizado" (del recibo N° a N°).
//  2) Puede quitar de la selección los recibos que no quiera.
//  3) Vista previa: todos los recibos seleccionados, uno tras otro, ordenados.
//  4) Imprimir: mismo mecanismo que el recibo individual (pestaña nueva +
//     window.print()), un recibo por hoja.
// Es solo LECTURA: no modifica pagos, deudas ni saldos.
// ─────────────────────────────────────────────────────────────────────────────

const FONDO_OSCURO = "linear-gradient(135deg, #1c2430 0%, #151c27 100%)";
const SELECT_PAGOS = `*, residentes (id, nombre, torre, apartamento, email)`;
const MAX_RANGO = 1000;          // máximo de números en un rango personalizado
const AVISO_LOTE_GRANDE = 100;   // desde aquí se pide confirmación antes de la vista previa
const ANCHO_RECIBO = 896;        // mismo ancho de diseño que ReciboCaja

type Modo = "hoy" | "mes" | "rango";

// Texto legible (blanco u oscuro) sobre el color de acento.
function textoSobre(hex: string): string {
    let h = (hex || "").replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    if (h.length !== 6) return "#ffffff";
    const [r, g, b] = [0, 2, 4]
        .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#111114" : "#ffffff";
}

function numRecibo(s: any): number {
    const n = parseInt(String(s ?? "").replace(/\D/g, ""), 10);
    return isNaN(n) ? Number.MAX_SAFE_INTEGER : n;
}

function ordenarRecibos(lista: any[]): any[] {
    return [...lista].sort((a, b) => {
        const d = numRecibo(a.numero_recibo) - numRecibo(b.numero_recibo);
        return d !== 0 ? d : String(a.numero_recibo).localeCompare(String(b.numero_recibo));
    });
}

function fmtFecha(f: any): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(f ?? ""));
    return m ? `${m[3]}/${m[2]}/${m[1]}` : String(f ?? "");
}

const fmtMoneda = (v: any) => `$${(Number(v) || 0).toLocaleString("es-CO")}`;

// Convierte una fila de `pagos` en los datos que espera el diseño del recibo
// (misma conversión que usa HistorialRecibos al reimprimir).
function datosDesdePago(p: any) {
    return {
        numero: p.numero_recibo,
        fecha: p.fecha_pago,
        nombre: p.residentes?.nombre || "N/A",
        unidad: p.unidad,
        valor: p.monto_total,
        concepto: p.concepto_texto || "GESTIÓN CARTERA (RESUMEN)",
        metodo: p.metodo_pago,
        comprobante: p.comprobante,
        fechaTransaccion: p.fecha_transaccion,
        saldoAnterior: p.saldo_anterior || p.monto_total,
        email: p.residentes?.email,
    };
}

// ═════════════════════════════════════════════════════════════════════════════
// VISTA PREVIA + IMPRESIÓN
// ═════════════════════════════════════════════════════════════════════════════
function VistaPreviaLote({ pagos, onClose }: { pagos: any[]; onClose: () => void }) {
    const { config } = useConfigGlobal();
    const printRef = useRef<HTMLDivElement>(null);

    // ── ZOOM (misma lógica que ReciboCaja) ──
    const [zoom, setZoom] = useState(1);
    const [zoomAjuste, setZoomAjuste] = useState(1);
    const [necesitaZoom, setNecesitaZoom] = useState(false);
    const [altoTotal, setAltoTotal] = useState(0);

    useEffect(() => {
        function calcularAjuste() {
            const disponible = window.innerWidth - 24;
            const noCabe = disponible < ANCHO_RECIBO;
            setNecesitaZoom(noCabe);
            const ajuste = noCabe ? Math.min(1, disponible / ANCHO_RECIBO) : 1;
            setZoomAjuste(ajuste);
            setZoom(ajuste);
        }
        calcularAjuste();
        window.addEventListener("resize", calcularAjuste);
        return () => window.removeEventListener("resize", calcularAjuste);
    }, []);

    useEffect(() => {
        const el = printRef.current;
        if (!el) return;
        const medir = () => setAltoTotal(el.offsetHeight);
        medir();
        const ro = new ResizeObserver(medir);
        ro.observe(el);
        return () => ro.disconnect();
    }, [pagos]);

    const ZOOM_MIN = 0.4;
    const ZOOM_MAX = 1.8;
    const acercar = () => setZoom((z) => Math.min(ZOOM_MAX, Math.round((z + 0.15) * 100) / 100));
    const alejar = () => setZoom((z) => Math.max(ZOOM_MIN, Math.round((z - 0.15) * 100) / 100));
    const restablecer = () => setZoom(zoomAjuste);

    const getStyles = () =>
        Array.from(document.querySelectorAll("style, link[rel='stylesheet']"))
            .map((s) => s.outerHTML).join("");

    const primero = pagos[0]?.numero_recibo;
    const ultimo = pagos[pagos.length - 1]?.numero_recibo;
    const etiquetaRango = pagos.length === 1 ? `RC-${primero}` : `RC-${primero} a RC-${ultimo}`;

    const handlePrint = () => {
        const content = printRef.current;
        if (!content) return;
        const fuenteVar =
            getComputedStyle(document.body).getPropertyValue("--font-jakarta").trim() ||
            "'Plus Jakarta Sans', Arial, sans-serif";
        // Igual que el recibo individual, más un salto de página entre recibos
        // (un recibo por hoja, sin hoja en blanco al final).
        const baseStyles = `
      :root { --font-jakarta: ${fuenteVar}; }
      @page { size: letter; margin: 15mm; }
      body { background: white !important; margin: 0; padding: 0; font-family: sans-serif; }
      .print-wrap { width: 100%; height: auto; }
      .recibo-hoja { margin: 0 !important; padding: 0 !important; break-after: page; page-break-after: always; break-inside: avoid; page-break-inside: avoid; }
      .recibo-hoja:last-child { break-after: auto; page-break-after: auto; }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    `;
        const html = `<html><head><meta charset="utf-8" /><base href="${window.location.origin}/" /><title>Recibos ${etiquetaRango}</title>${getStyles()}
      <style>${baseStyles}</style>
    </head><body><div class="print-wrap">${content.innerHTML}</div>
    <script>
      window.onload = () => { window.focus(); window.print(); };
      window.onafterprint = () => { window.close(); };
    <\/script>
    </body></html>`;
        const blob = new Blob([html], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        const ventana = window.open(url, "_blank");
        if (!ventana) console.warn("El navegador bloqueó la ventana de impresión (popup).");
        setTimeout(() => URL.revokeObjectURL(url), 120_000);
    };

    return (
        <div className="fixed inset-0 bg-[#111114]/90 backdrop-blur-md z-[500] flex flex-col items-center overflow-y-auto no-scrollbar p-3 sm:p-6 md:p-8">
            <DocumentToolbar
                acento={config.colorAcento}
                icon={<Receipt size={17} />}
                titulo="Vista previa de recibos"
                subtitulo={`${pagos.length} ${pagos.length === 1 ? "recibo" : "recibos"} · ${etiquetaRango}`}
                onPrint={handlePrint}
                onClose={onClose}
            />

            <div className="w-full max-w-4xl flex-1 flex flex-col items-center pb-24">
                <div
                    className="overflow-x-auto w-full no-scrollbar"
                    style={altoTotal ? { height: altoTotal * zoom } : undefined}
                >
                    <div style={{ width: ANCHO_RECIBO * zoom, minWidth: "100%", display: "flex", justifyContent: "center" }}>
                        <div style={{ width: ANCHO_RECIBO, transform: `scale(${zoom})`, transformOrigin: "top center", flexShrink: 0 }}>
                            <div ref={printRef}>
                                {pagos.map((p) => (
                                    <div key={p.id} className="recibo-hoja mb-6">
                                        <ReciboDocumento datos={datosDesdePago(p)} config={config} />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {necesitaZoom && (
                <div className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 bg-[#111114]/95 backdrop-blur border border-white/10 rounded-lg shadow-2xl px-2 py-2">
                    <button onClick={alejar} disabled={zoom <= ZOOM_MIN} className="p-2.5 rounded-lg text-white disabled:text-slate-600 active:bg-white/10 transition-colors" aria-label="Alejar">
                        <ZoomOut size={18} />
                    </button>
                    <button onClick={restablecer} className="px-3 py-2.5 rounded-lg text-white text-xs font-black tabular-nums min-w-[3.5rem] text-center active:bg-white/10 transition-colors" aria-label="Restablecer zoom" title="Ajustar a pantalla">
                        {Math.round(zoom * 100)}%
                    </button>
                    <button onClick={acercar} disabled={zoom >= ZOOM_MAX} className="p-2.5 rounded-lg text-white disabled:text-slate-600 active:bg-white/10 transition-colors" aria-label="Acercar">
                        <ZoomIn size={18} />
                    </button>
                    <div className="w-px h-6 bg-white/15 mx-1" />
                    <button onClick={restablecer} className="p-2.5 rounded-lg text-white active:bg-white/10 transition-colors" aria-label="Ajustar a pantalla" title="Ajustar a pantalla">
                        <Maximize2 size={16} />
                    </button>
                </div>
            )}
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════════════
// MODAL DE FILTROS Y SELECCIÓN
// ═════════════════════════════════════════════════════════════════════════════
export default function ImpresionRecibosLote({ onClose }: { onClose: () => void }) {
    const { config } = useConfigGlobal();
    const acento = config.colorAcento;
    const txtAcento = textoSobre(acento);

    const [modo, setModo] = useState<Modo>("hoy");
    const [desde, setDesde] = useState("");
    const [hasta, setHasta] = useState("");

    const [cargando, setCargando] = useState(false);
    const [error, setError] = useState("");
    const [pagos, setPagos] = useState<any[]>([]);
    const [faltantes, setFaltantes] = useState<string[]>([]);
    const [buscado, setBuscado] = useState(false);
    const [seleccion, setSeleccion] = useState<Set<any>>(new Set());
    const [verPrevia, setVerPrevia] = useState(false);
    const reqRef = useRef(0); // ignora respuestas viejas si se busca de nuevo rápido

    async function buscar(modoBusqueda: Modo = modo) {
        setError("");
        setFaltantes([]);

        // Validación del rango personalizado (antes de consultar)
        let a = 0, b = 0;
        if (modoBusqueda === "rango") {
            a = parseInt(desde, 10);
            b = parseInt(hasta, 10);
            if (isNaN(a) || isNaN(b)) { setError("Escribe el número de recibo inicial y el final."); return; }
            if (a > b) { setError("El recibo inicial debe ser menor o igual al final."); return; }
            if (b - a + 1 > MAX_RANGO) { setError(`El rango es muy grande (máximo ${MAX_RANGO} recibos por vez).`); return; }
        }

        const id = ++reqRef.current;
        setCargando(true);
        try {
            let lista: any[] = [];
            let faltan: string[] = [];

            if (modoBusqueda === "hoy") {
                const { data, error: e } = await supabase.from("pagos").select(SELECT_PAGOS).eq("fecha_pago", fechaColStr());
                if (e) throw e;
                lista = data || [];
            } else if (modoBusqueda === "mes") {
                // Rango del mes actual: [día 1, día 1 del mes siguiente) — igual que los KPIs de Ingresos
                const [anio, mes] = fechaColStr().split("-").map(Number);
                const ini = `${anio}-${String(mes).padStart(2, "0")}-01`;
                const sig = mes === 12 ? `${anio + 1}-01-01` : `${anio}-${String(mes + 1).padStart(2, "0")}-01`;
                const { data, error: e } = await supabase.from("pagos").select(SELECT_PAGOS).gte("fecha_pago", ini).lt("fecha_pago", sig);
                if (e) throw e;
                lista = data || [];
            } else {
                const numeros: string[] = [];
                for (let i = a; i <= b; i++) numeros.push(String(i));
                for (let i = 0; i < numeros.length; i += 200) {
                    const { data, error: e } = await supabase
                        .from("pagos").select(SELECT_PAGOS).in("numero_recibo", numeros.slice(i, i + 200));
                    if (e) throw e;
                    lista = lista.concat(data || []);
                }
                const hallados = new Set(lista.map((p) => String(p.numero_recibo)));
                faltan = numeros.filter((n) => !hallados.has(n));
            }

            if (id !== reqRef.current) return;
            const ordenada = ordenarRecibos(lista);
            setPagos(ordenada);
            setFaltantes(faltan);
            setSeleccion(new Set(ordenada.map((p) => p.id)));
            setBuscado(true);
        } catch (e: any) {
            if (id !== reqRef.current) return;
            setPagos([]);
            setSeleccion(new Set());
            setBuscado(false);
            setError("No se pudieron cargar los recibos. Intenta de nuevo.");
            console.error(e);
        } finally {
            if (id === reqRef.current) setCargando(false);
        }
    }

    // "Hoy" y "Este mes" buscan solos al elegirlos; "Personalizado" espera el botón Buscar.
    useEffect(() => {
        if (modo === "rango") {
            reqRef.current++;
            setPagos([]); setSeleccion(new Set()); setFaltantes([]); setBuscado(false); setError(""); setCargando(false);
            return;
        }
        buscar(modo);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [modo]);

    const seleccionados = useMemo(() => pagos.filter((p) => seleccion.has(p.id)), [pagos, seleccion]);
    const totalSeleccion = useMemo(
        () => seleccionados.reduce((acc, p) => acc + (Number(p.monto_total) || 0), 0),
        [seleccionados]
    );
    const todosMarcados = pagos.length > 0 && seleccion.size === pagos.length;

    function alternar(id: any) {
        setSeleccion((prev) => {
            const nuevo = new Set(prev);
            if (nuevo.has(id)) nuevo.delete(id); else nuevo.add(id);
            return nuevo;
        });
    }

    function abrirVistaPrevia() {
        if (seleccionados.length === 0) return;
        if (seleccionados.length > AVISO_LOTE_GRANDE) {
            const ok = window.confirm(
                `Vas a previsualizar ${seleccionados.length} recibos. Puede tardar un poco y la impresión será de ${seleccionados.length} hojas. ¿Continuar?`
            );
            if (!ok) return;
        }
        setVerPrevia(true);
    }

    const opciones: { id: Modo; titulo: string; detalle: string; icono: ReactNode }[] = [
        { id: "hoy", titulo: "Hoy", detalle: "Recibos de hoy", icono: <Calendar size={18} /> },
        { id: "mes", titulo: "Este mes", detalle: "Recibos del mes", icono: <CalendarDays size={18} /> },
        { id: "rango", titulo: "Personalizado", detalle: "De N° a N°", icono: <Hash size={18} /> },
    ];

    const inputCls =
        "w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-800 tabular-nums outline-none focus:border-slate-400 focus:ring-4 focus:ring-slate-100 transition";

    return (
        <>
            <div className="fixed inset-0 z-[400] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
                <div className="relative w-full max-w-2xl max-h-[92vh] flex flex-col rounded-3xl bg-white shadow-2xl overflow-hidden">

                    {/* Encabezado oscuro */}
                    <div className="relative overflow-hidden shrink-0 flex items-center gap-3 px-4 sm:px-5 py-4 border-b border-white/[0.07]" style={{ background: FONDO_OSCURO }}>
                        <div aria-hidden="true" className="absolute bottom-0 right-0 h-full aspect-[150/56] opacity-50 pointer-events-none select-none">
                            <HeaderLeaves color={acento} className="w-full h-full" />
                        </div>
                        <span className="relative w-1 h-9 rounded-full shrink-0" style={{ backgroundColor: acento }} />
                        <span className="relative w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-white/[0.06] ring-1 ring-white/[0.07]" style={{ color: acento }}>
                            <Printer size={19} />
                        </span>
                        <div className="relative min-w-0 flex-1">
                            <h3 className="text-white font-bold text-[16px] sm:text-lg leading-tight truncate">Imprimir recibos</h3>
                            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 truncate">Vista previa e impresión en lote</p>
                        </div>
                        <button type="button" onClick={onClose} aria-label="Cerrar"
                            className="relative shrink-0 w-9 h-9 flex items-center justify-center rounded-xl bg-white/[0.06] ring-1 ring-white/[0.07] text-slate-300 hover:text-white hover:bg-white/10 transition">
                            <X size={17} />
                        </button>
                    </div>

                    {/* Cuerpo */}
                    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">

                        {/* Filtros */}
                        <div className="grid grid-cols-3 gap-2 sm:gap-3">
                            {opciones.map((o) => {
                                const activo = modo === o.id;
                                return (
                                    <button key={o.id} type="button" onClick={() => setModo(o.id)}
                                        className="flex flex-col items-center gap-1 rounded-2xl border-2 px-2 py-3 text-center transition active:scale-[0.98]"
                                        style={activo
                                            ? { borderColor: acento, backgroundColor: hexToRgba(acento, 0.1) }
                                            : { borderColor: "#e2e8f0", backgroundColor: "#fff" }}>
                                        <span className={activo ? "text-slate-900" : "text-slate-400"}>{o.icono}</span>
                                        <span className={`text-[12px] sm:text-[13px] font-black ${activo ? "text-slate-900" : "text-slate-600"}`}>{o.titulo}</span>
                                        <span className="text-[9.5px] sm:text-[10.5px] font-semibold text-slate-400">{o.detalle}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Rango personalizado */}
                        {modo === "rango" && (
                            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4">
                                <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
                                    <label className="block">
                                        <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">Desde el recibo N°</span>
                                        <input className={inputCls} inputMode="numeric" placeholder="Ej: 2820" value={desde}
                                            onChange={(e) => setDesde(e.target.value.replace(/\D/g, ""))}
                                            onKeyDown={(e) => { if (e.key === "Enter") buscar("rango"); }} />
                                    </label>
                                    <label className="block">
                                        <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">Hasta el recibo N°</span>
                                        <input className={inputCls} inputMode="numeric" placeholder="Ej: 2825" value={hasta}
                                            onChange={(e) => setHasta(e.target.value.replace(/\D/g, ""))}
                                            onKeyDown={(e) => { if (e.key === "Enter") buscar("rango"); }} />
                                    </label>
                                    <button type="button" onClick={() => buscar("rango")} disabled={cargando}
                                        className="h-11 px-5 rounded-xl flex items-center justify-center gap-2 text-xs font-black uppercase tracking-wide disabled:opacity-60 active:scale-[0.98] transition"
                                        style={{ backgroundColor: acento, color: txtAcento }}>
                                        {cargando ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
                                        Buscar
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Errores / avisos */}
                        {error && (
                            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[12.5px] font-semibold text-rose-700">
                                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                                <span>{error}</span>
                            </div>
                        )}
                        {faltantes.length > 0 && (
                            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[12.5px] font-semibold text-amber-800">
                                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                                <span>
                                    No se encontraron estos recibos: {faltantes.slice(0, 20).join(", ")}
                                    {faltantes.length > 20 ? ` y ${faltantes.length - 20} más` : ""}.
                                </span>
                            </div>
                        )}

                        {/* Resultados */}
                        {cargando ? (
                            <div className="flex items-center justify-center py-14">
                                <Loader2 className="animate-spin text-slate-300" size={28} />
                            </div>
                        ) : buscado && pagos.length === 0 ? (
                            <div className="rounded-2xl border border-dashed border-slate-200 py-12 text-center">
                                <Receipt size={28} className="mx-auto text-slate-300 mb-2" />
                                <p className="text-sm font-bold text-slate-500">No hay recibos para este filtro</p>
                            </div>
                        ) : pagos.length > 0 ? (
                            <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-slate-50 border-b border-slate-200">
                                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                                        <input type="checkbox" className="w-4 h-4 accent-slate-800" checked={todosMarcados}
                                            onChange={() => setSeleccion(todosMarcados ? new Set() : new Set(pagos.map((p) => p.id)))} />
                                        <span className="text-[11px] font-black uppercase tracking-wide text-slate-600">
                                            {todosMarcados ? "Quitar todos" : "Seleccionar todos"}
                                        </span>
                                    </label>
                                    <span className="text-[11px] font-bold text-slate-400 tabular-nums">{pagos.length} encontrados</span>
                                </div>
                                <div className="max-h-[38vh] overflow-y-auto divide-y divide-slate-100">
                                    {pagos.map((p) => {
                                        const marcado = seleccion.has(p.id);
                                        return (
                                            <label key={p.id}
                                                className={`flex items-center gap-3 px-3.5 py-2.5 cursor-pointer transition ${marcado ? "bg-white" : "bg-slate-50/70 opacity-60"} hover:bg-slate-50`}>
                                                <input type="checkbox" className="w-4 h-4 accent-slate-800 shrink-0" checked={marcado} onChange={() => alternar(p.id)} />
                                                <span className="w-[68px] shrink-0 text-[13px] font-black text-slate-900 tabular-nums">N° {p.numero_recibo}</span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="block text-[12px] font-bold uppercase text-slate-700 truncate">{p.residentes?.nombre || "N/A"}</span>
                                                    <span className="block text-[10.5px] font-semibold text-slate-400 truncate">{p.unidad} · {fmtFecha(p.fecha_pago)} · {p.metodo_pago}</span>
                                                </span>
                                                <span className="shrink-0 text-[12.5px] font-black text-slate-800 tabular-nums">{fmtMoneda(p.monto_total)}</span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        ) : null}
                    </div>

                    {/* Pie: resumen + acción */}
                    <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-t border-slate-200 bg-white">
                        <div className="min-w-0">
                            <p className="text-[12px] sm:text-[13px] font-black text-slate-800 tabular-nums">
                                {seleccionados.length} {seleccionados.length === 1 ? "recibo" : "recibos"} seleccionados
                            </p>
                            <p className="text-[11px] font-semibold text-slate-400 tabular-nums">Total {fmtMoneda(totalSeleccion)}</p>
                        </div>
                        <button type="button" onClick={abrirVistaPrevia} disabled={seleccionados.length === 0 || cargando}
                            className="h-11 px-5 sm:px-6 rounded-xl flex items-center justify-center gap-2 text-xs font-black uppercase tracking-wide disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] transition shrink-0"
                            style={{ backgroundColor: acento, color: txtAcento, boxShadow: `0 6px 18px -6px ${hexToRgba(acento, 0.6)}` }}>
                            <Eye size={16} />
                            Vista previa
                        </button>
                    </div>
                </div>
            </div>

            {verPrevia && <VistaPreviaLote pagos={seleccionados} onClose={() => setVerPrevia(false)} />}
        </>
    );
}