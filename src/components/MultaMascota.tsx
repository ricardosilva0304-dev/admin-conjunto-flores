"use client";
import React, { forwardRef, useRef } from "react";
import { ZoomIn, ZoomOut, Maximize2, PawPrint } from "lucide-react";
import { useConfigGlobal, type ConfigGlobal } from "@/lib/useConfigGlobal";
import { useDocZoom } from "@/lib/useDocZoom";
import DocumentToolbar from "@/components/ui/DocumentToolbar";
import {
    ANCHO_HOJA, HojaCarta, imprimirHoja, exportarPDFHoja,
    COLOR_DOC, CabeceraOficial, TituloOficial, PieOficial,
} from "@/components/ui/DocumentoOficial";

interface MultaMascotaProps {
    datos: {
        numero: number;
        fecha: string;
        hora: string;
        torre: string;
        apartamento: string;
        residente: string;
        motivo: string;
    };
    onClose: () => void;
}

const ANCHO_DOC = ANCHO_HOJA; // hoja carta (816 px)

type MultaMascotaDatos = MultaMascotaProps["datos"];

// ── Piezas de la tabla de datos ──────────────────────────────────────────────
const BORDE_TABLA = `1.5px solid ${COLOR_DOC.verde}`;

const etiqueta: React.CSSProperties = { fontWeight: 800, fontSize: "14.5px", color: COLOR_DOC.verdeOscuro, textTransform: "uppercase" };
const valorBase: React.CSSProperties = { fontWeight: 500, fontSize: "14.5px", color: COLOR_DOC.azul, textTransform: "uppercase" };

// Campo en línea: "ETIQUETA:  valor subrayado"
function CampoLinea({ label, valor, ancho, mayusculas = true }: { label: string; valor: string; ancho: number; mayusculas?: boolean }) {
    return (
        <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
            <span style={etiqueta}>{label}:</span>
            <span style={{
                ...valorBase, textTransform: mayusculas ? "uppercase" : "none",
                display: "inline-block", minWidth: `${ancho}px`, borderBottom: `1px solid ${COLOR_DOC.verdeLinea}`,
                paddingBottom: "1px", overflowWrap: "anywhere",
            }}>{valor || "\u00A0"}</span>
        </div>
    );
}

// ── La hoja: se imprime/exporta tal cual ─────────────────────────────────────
export const HojaMultaMascota = forwardRef<HTMLDivElement, { datos: MultaMascotaDatos; config: ConfigGlobal }>(
    function HojaMultaMascota({ datos, config }, ref) {
        const parrafo: React.CSSProperties = { margin: 0, padding: "0 10px" };
        return (
            <HojaCarta ref={ref} id="doc-multa-mascota" lineHeight={1.6}>

                <CabeceraOficial config={config} numero={datos.numero} />

                <TituloOficial titulo="Requerimiento multa mascota" margen="2px 0 12px" />

                {/* PÁRRAFO INTRO */}
                <p style={{ ...parrafo, textAlign: "justify", marginBottom: "10px" }}>
                    De acuerdo con nuestro reglamento de propiedad horizontal escritura pública 1343 del 2002, código de
                    policía, reunión en el salón comunal con los residentes tenedores de mascotas se acordaron
                    procedimientos, responsabilidades de las mascotas en nuestro conjunto y multas por desacato a las normas.
                </p>

                <h3 style={{ ...parrafo, fontWeight: 800, fontSize: "18.5px", lineHeight: 1.35, color: COLOR_DOC.verde, marginBottom: "8px" }}>
                    Obligaciones para los dueños de mascotas caninas en {config.nombreConjunto}
                </h3>

                <ul style={{ padding: "0 10px", marginBottom: "12px" }}>
                    {[
                        <>Responder por cualquier daño que ocasione su mascota a terceros o bienes ajenos.</>,
                        <>Velar por el bienestar del animal en todo momento al interior del apartamento que no ocasione ruidos molestos para garantizar una sana convivencia con sus vecinos.</>,
                        <>Recoger los excrementos y depositarla en la caneca que es destinada para las mascotas en el shut de basuras.</>,
                        <>Llevar siempre a su mascota en las zonas comunes con correa todo tipo de canino.</>,
                        <>Se establece <strong style={{ color: COLOR_DOC.azul }}>MULTA POR NO SER RESPONSABLE CON LA MASCOTA DE $35.000</strong> &ldquo;TREINTA Y CINCO MIL PESOS&rdquo;.</>,
                    ].map((item, i) => (
                        <li key={i} style={{ display: "flex", gap: "14px", alignItems: "flex-start", paddingLeft: "6px" }}>
                            <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: COLOR_DOC.verde, flexShrink: 0, marginTop: "0.78em" }} />
                            <span style={{ flex: 1, textAlign: "justify" }}>{item}</span>
                        </li>
                    ))}
                </ul>

                {/* TABLA DE DATOS */}
                <div style={{ border: `2px solid ${COLOR_DOC.verde}`, borderRadius: "8px", overflow: "hidden", marginBottom: "12px" }}>
                    <div style={{ display: "flex" }}>
                        <div style={{ width: "58%", borderRight: BORDE_TABLA, padding: "9px 14px" }}>
                            <CampoLinea label="Fecha" valor={datos.fecha} ancho={236} />
                        </div>
                        <div style={{ flex: 1, padding: "9px 14px" }}>
                            <CampoLinea label="Hora" valor={datos.hora} ancho={100} />
                        </div>
                    </div>
                    <div style={{ display: "flex", borderTop: BORDE_TABLA }}>
                        <div style={{ width: "27%", borderRight: BORDE_TABLA, padding: "9px 14px" }}>
                            <CampoLinea label="Torre" valor={datos.torre} ancho={70} mayusculas={false} />
                        </div>
                        <div style={{ width: "31%", borderRight: BORDE_TABLA, padding: "9px 14px" }}>
                            <CampoLinea label="Apartamento" valor={datos.apartamento} ancho={46} />
                        </div>
                        <div style={{ flex: 1, padding: "9px 14px", minWidth: 0 }}>
                            <span style={etiqueta}>Residente:</span>
                            <p style={{ ...valorBase, borderBottom: `1px solid ${COLOR_DOC.verdeLinea}`, paddingBottom: "1px", marginTop: "2px", overflowWrap: "anywhere" }}>
                                {datos.residente || "\u00A0"}
                            </p>
                        </div>
                    </div>
                    <div style={{ borderTop: BORDE_TABLA, padding: "9px 14px 10px" }}>
                        <span style={etiqueta}>Motivo de la multa:</span>
                        <p style={{ ...valorBase, marginTop: "2px", lineHeight: 1.6, overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>
                            {datos.motivo}
                        </p>
                    </div>
                </div>

                {/* NOTAS */}
                <p style={{ ...parrafo, marginBottom: "6px" }}>
                    Este documento será entregado al infractor y en caso de que sea arrendatario se envía copia al propietario
                    ya que esta multa es causada al apartamento.
                </p>
                <p style={{ ...parrafo, marginBottom: 0 }}>
                    Se envía registro fílmico de la situación por la cual fue la multa al responsable de la mascota.
                </p>

                {/* FIRMA */}
                <div style={{ marginTop: "16px", padding: "0 10px" }}>
                    <p style={{ fontStyle: "italic", fontWeight: 500, marginBottom: "4px" }}>Atentamente,</p>
                    <div style={{ height: "30px" }} />
                    <p style={{ fontWeight: 800, fontSize: "16px", color: COLOR_DOC.azul, textTransform: "uppercase", margin: "0 0 1px" }}>ADRIANA CONSTANZA MUÑOZ BELLO</p>
                    <p style={{ margin: 0 }}>Administradora</p>
                </div>

                <PieOficial />

            </HojaCarta>
        );
    }
);

export default function MultaMascota({ datos, onClose }: MultaMascotaProps) {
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
    const handlePrint = () => imprimirHoja(printRef.current, `Multa Mascota Nº ${datos.numero}`);
    const handleGuardarPDF = () => exportarPDFHoja(printRef.current, `Multa-Mascota-${String(datos.numero).padStart(4, "0")}`);

    const resumenCompartir = [
        `Residente: ${datos.residente}`,
        `Unidad: Torre ${datos.torre} - Apto ${datos.apartamento}`,
        `Fecha: ${datos.fecha} ${datos.hora}`,
        `Motivo: ${datos.motivo}`,
    ].join("\n");

    return (
        <div className="fixed inset-0 bg-[#0a0c0e]/95 backdrop-blur-md z-[300] flex flex-col items-center p-0 overflow-y-auto no-scrollbar">

            {/* BARRA DE ACCIONES (tema oscuro + color de acento) */}
            <DocumentToolbar
                acento={acento}
                icon={<PawPrint size={17} />}
                titulo="Requerimiento Multa Mascota"
                subtitulo={`N.º ${String(datos.numero).padStart(4, "0")} · ${datos.residente}`}
                onPrint={handlePrint}
                onGuardarPDF={handleGuardarPDF}
                onClose={onClose}
                compartirDatos={{
                    titulo: `Requerimiento Multa Mascota N.º ${String(datos.numero).padStart(4, "0")}`,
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
                                    <HojaMultaMascota ref={printRef} datos={datos} config={config} />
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