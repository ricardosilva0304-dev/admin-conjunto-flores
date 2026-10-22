"use client";
import React, { forwardRef, useRef } from "react";
import { ZoomIn, ZoomOut, Maximize2, ShieldCheck } from "lucide-react";
import { useConfigGlobal, type ConfigGlobal } from "@/lib/useConfigGlobal";
import { useDocZoom } from "@/lib/useDocZoom";
import DocumentToolbar from "@/components/ui/DocumentToolbar";
import {
    ANCHO_HOJA, HojaCarta, imprimirHoja, exportarPDFHoja,
    COLOR_DOC, CabeceraOficial, TituloOficial, PieOficial,
} from "@/components/ui/DocumentoOficial";

interface PazYSalvoProps {
    datos: {
        numero: number;
        propietario: string;
        cedula: string;
        torre: string;
        apartamento: string;
        periodo: string;
        cuota: string;
        fecha_expedicion: string;
    };
    onClose: () => void;
}

const ANCHO_DOC = ANCHO_HOJA; // hoja carta (816 px)

type PazYSalvoDatos = PazYSalvoProps["datos"];

// ── La hoja: se imprime/exporta tal cual ─────────────────────────────────────
export const HojaPazYSalvo = forwardRef<HTMLDivElement, { datos: PazYSalvoDatos; config: ConfigGlobal }>(
    function HojaPazYSalvo({ datos, config }, ref) {
        const parrafo: React.CSSProperties = { margin: 0, padding: "0 10px", textAlign: "justify" };
        const filas: { etiqueta: string; valor: string; fuerte?: boolean }[] = [
            { etiqueta: "Propietario", valor: datos.propietario, fuerte: true },
            { etiqueta: "No. de Cédula", valor: datos.cedula },
            { etiqueta: "Inmueble", valor: `Apartamento ${datos.apartamento}, ${datos.torre}` },
            { etiqueta: "Período certificado", valor: datos.periodo },
            { etiqueta: "Cuota de administración", valor: `${datos.cuota} mensuales` },
        ];
        return (
            <HojaCarta ref={ref} id="doc-paz-salvo" lineHeight={1.65}>

                <CabeceraOficial config={config} numero={datos.numero} />

                <TituloOficial titulo="Paz y salvo" subtitulo="Certificado de Paz y Salvo por Expensas Comunes" margen="6px 0 22px" />

                <p style={{ ...parrafo, marginBottom: "16px" }}>
                    En calidad de Administradora y Representante Legal de la{" "}
                    <strong style={{ color: COLOR_DOC.azul }}>{config.nombreConjunto}</strong>, NIT{" "}
                    <strong style={{ color: COLOR_DOC.azul }}>{config.nit}</strong>, de conformidad con lo establecido en la{" "}
                    <strong style={{ color: COLOR_DOC.azul }}>Ley 675 de 2001 (Ley de Propiedad Horizontal)</strong>,{" "}
                    <strong style={{ color: COLOR_DOC.azul }}>CERTIFICO</strong> que:
                </p>

                {/* TABLA DE DATOS */}
                <div style={{ border: `2px solid ${COLOR_DOC.verde}`, borderRadius: "8px", overflow: "hidden", marginBottom: "18px" }}>
                    {filas.map((f, i) => (
                        <div key={f.etiqueta} style={{ display: "flex", borderTop: i === 0 ? undefined : `1.5px solid ${COLOR_DOC.verde}` }}>
                            <div style={{ width: "36%", background: COLOR_DOC.verdeSuave, borderRight: `1.5px solid ${COLOR_DOC.verde}`, padding: "10px 14px", fontWeight: 800, fontSize: "14.5px", color: COLOR_DOC.verdeOscuro }}>
                                {f.etiqueta}
                            </div>
                            <div style={{ flex: 1, minWidth: 0, padding: "10px 14px", fontSize: "14.5px", fontWeight: f.fuerte ? 800 : 500, color: COLOR_DOC.azul, textTransform: f.fuerte ? "uppercase" : "none", overflowWrap: "anywhere" }}>
                                {f.valor}
                            </div>
                        </div>
                    ))}
                </div>

                <p style={{ ...parrafo, marginBottom: "12px" }}>
                    El propietario mencionado se encuentra a <strong style={{ color: COLOR_DOC.azul }}>PAZ Y SALVO</strong> por concepto de expensas
                    comunes, no presenta obligaciones pendientes, pecuniarias ni no pecuniarias, incluyendo
                    cuotas ordinarias, extraordinarias y multas, hasta la fecha indicada.
                </p>

                <p style={{ ...parrafo, marginBottom: "16px" }}>
                    El presente certificado se expide a solicitud del interesado, para los fines que estime
                    conveniente, en el municipio de {config.ciudad}.
                </p>

                {/* NOTA */}
                <div style={{
                    margin: "0 10px 22px", borderLeft: `4px solid ${COLOR_DOC.verde}`, background: COLOR_DOC.verdeSuave,
                    borderRadius: "0 8px 8px 0", padding: "10px 14px", fontSize: "13px", fontStyle: "italic", fontWeight: 500,
                }}>
                    <strong style={{ fontStyle: "normal", color: COLOR_DOC.verde }}>Nota:</strong>{" "}
                    Este certificado tiene una vigencia de 30 días a partir de la fecha de expedición ({datos.fecha_expedicion}).
                    Para verificar su autenticidad, comuníquese con la administración al correo{" "}
                    <span style={{ fontWeight: 800, fontStyle: "normal", color: COLOR_DOC.azul }}>{config.email}</span>.
                </div>

                {/* FIRMA */}
                <div style={{ padding: "0 10px" }}>
                    <p style={{ fontStyle: "italic", fontWeight: 500, marginBottom: "4px" }}>Cordialmente,</p>
                    <div style={{ height: "40px" }} />
                    <p style={{ fontWeight: 800, fontSize: "16px", color: COLOR_DOC.azul, textTransform: "uppercase", margin: "0 0 1px" }}>
                        ADRIANA CONSTANZA MUÑOZ BELLO
                    </p>
                    <p style={{ margin: 0 }}>Administradora</p>
                </div>

                <PieOficial />

            </HojaCarta>
        );
    }
);

export default function PazYSalvo({ datos, onClose }: PazYSalvoProps) {
    const { config } = useConfigGlobal();
    const acento = config.colorAcento;
    const printRef = useRef<HTMLDivElement>(null);
    const {
        contentRef, zoom, necesitaZoom, altoContenido,
        acercar, alejar, restablecer, ZOOM_MIN, ZOOM_MAX,
    } = useDocZoom(ANCHO_DOC);

    // Impresión en pestaña nueva (en vez de iframe oculto): así el zoom en pantalla
    // (transform: scale) nunca afecta lo impreso, y window.print() no congela el modal.
    // La hoja y la impresión comparten estilos y fuente (ver DocumentoOficial.tsx).
    const handlePrint = () => imprimirHoja(printRef.current, `Paz y Salvo Nº ${datos.numero}`);
    const handleGuardarPDF = () => exportarPDFHoja(printRef.current, `Paz-y-Salvo-${String(datos.numero).padStart(4, "0")}`);

    const resumenCompartir = [
        `Propietario: ${datos.propietario}`,
        `Cédula: ${datos.cedula}`,
        `Unidad: Torre ${datos.torre} - Apto ${datos.apartamento}`,
        `Periodo: ${datos.periodo}`,
        `Fecha de expedición: ${datos.fecha_expedicion}`,
    ].join("\n");

    return (
        <div className="fixed inset-0 bg-[#0a0c0e]/95 backdrop-blur-md z-[300] flex flex-col items-center p-0 overflow-y-auto no-scrollbar">

            {/* BARRA DE ACCIONES (tema oscuro + color de acento) */}
            <DocumentToolbar
                acento={acento}
                icon={<ShieldCheck size={17} />}
                titulo="Paz y Salvo"
                subtitulo={`N.º ${String(datos.numero).padStart(4, "0")} · ${datos.propietario}`}
                onPrint={handlePrint}
                onGuardarPDF={handleGuardarPDF}
                onClose={onClose}
                compartirDatos={{
                    titulo: `Paz y Salvo N.º ${String(datos.numero).padStart(4, "0")}`,
                    resumen: resumenCompartir,
                }}
            />

            {/* DOCUMENTO — ancho de diseño fijo, escalado con zoom en pantallas pequeñas */}
            <div className="w-full max-w-4xl flex-1 flex flex-col items-center animate-in zoom-in-95 duration-500 pb-24">
                <div className="overflow-auto w-full no-scrollbar" style={altoContenido ? { height: altoContenido * zoom } : undefined}>
                    <div style={{ width: ANCHO_DOC * zoom, minWidth: "100%", display: "flex", justifyContent: "center" }}>
                        <div style={{ width: ANCHO_DOC, transform: `scale(${zoom})`, transformOrigin: "top center", flexShrink: 0 }}>
                            <div ref={contentRef}>
                                <div style={{ boxShadow: "0 18px 50px -18px rgba(0,0,0,0.6)" }}>
                                    <HojaPazYSalvo ref={printRef} datos={datos} config={config} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <p className="no-print mt-6 text-center text-[10px] text-slate-500/60 font-black uppercase tracking-[0.4em]">
                    Vista de documento finalizada
                </p>
            </div>

            {/* CONTROLES DE ZOOM */}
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
                    <button onClick={restablecer} className="p-2.5 rounded-lg active:bg-white/10 transition-colors" style={{ color: acento }} aria-label="Ajustar a pantalla" title="Ajustar a pantalla">
                        <Maximize2 size={16} />
                    </button>
                </div>
            )}
        </div>
    );
}