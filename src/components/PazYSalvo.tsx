"use client";
import React, { forwardRef, useRef } from "react";
import { ZoomIn, ZoomOut, Maximize2, ShieldCheck } from "lucide-react";
import { useConfigGlobal, type ConfigGlobal } from "@/lib/useConfigGlobal";
import { useDocZoom } from "@/lib/useDocZoom";
import DocumentToolbar from "@/components/ui/DocumentToolbar";
import {
    ANCHO_HOJA, HojaOficial, EncabezadoOficial, TituloOficial, FirmaOficial, PieOficial,
    imprimirHoja, exportarPDFHoja, numeroDoc,
} from "@/components/ui/DocumentoOficial";

export interface PazYSalvoDatos {
    numero: number;
    propietario: string;
    cedula: string;
    torre: string;
    apartamento: string;
    periodo: string;
    cuota: string;
    fecha_expedicion: string;
}

interface PazYSalvoProps {
    datos: PazYSalvoDatos;
    onClose: () => void;
}

// ── La hoja (se imprime tal cual) ────────────────────────────────────────────
export const HojaPazYSalvo = forwardRef<HTMLDivElement, { datos: PazYSalvoDatos; config: ConfigGlobal }>(
    function HojaPazYSalvo({ datos, config }, ref) {
        return (
            <HojaOficial ref={ref} id="doc-paz-salvo" acento={config.colorAcento}>
                <EncabezadoOficial config={config} numero={datos.numero} />

                <TituloOficial
                    icono={<ShieldCheck size={24} strokeWidth={2} />}
                    titulo="Paz y Salvo"
                    subtitulo="Certificado de paz y salvo por expensas comunes"
                />

                <p className="of-p" style={{ marginTop: 20 }}>
                    En calidad de Administradora y Representante Legal de la{" "}
                    <strong>{config.nombreConjunto}</strong>, NIT <strong>{config.nit}</strong>, de conformidad
                    con lo establecido en la <strong>Ley 675 de 2001 (Ley de Propiedad Horizontal)</strong>,{" "}
                    <strong>CERTIFICO</strong> que:
                </p>

                <table className="of-ficha">
                    <tbody>
                        <tr><td className="k">Propietario</td><td className="v grande">{datos.propietario}</td></tr>
                        <tr><td className="k">No. de cédula</td><td className="v">{datos.cedula}</td></tr>
                        <tr><td className="k">Inmueble</td><td className="v">Apartamento {datos.apartamento} · {datos.torre}</td></tr>
                        <tr><td className="k">Período certificado</td><td className="v">{datos.periodo}</td></tr>
                        <tr><td className="k">Cuota de administración</td><td className="v">{datos.cuota} mensuales</td></tr>
                    </tbody>
                </table>

                <p className="of-p">
                    El propietario mencionado se encuentra a <strong>PAZ Y SALVO</strong> por concepto de expensas
                    comunes, no presenta obligaciones pendientes, pecuniarias ni no pecuniarias, incluyendo
                    cuotas ordinarias, extraordinarias y multas, hasta la fecha indicada.
                </p>

                <p className="of-p">
                    El presente certificado se expide a solicitud del interesado, para los fines que estime
                    conveniente, en el municipio de {config.ciudad}, el {datos.fecha_expedicion}.
                </p>

                <div className="of-nota">
                    <strong>Nota:</strong> Este certificado tiene una vigencia de 30 días a partir de la fecha de
                    expedición ({datos.fecha_expedicion}). Para verificar su autenticidad, comuníquese con la
                    administración al correo <strong>{config.email}</strong>.
                </div>

                <FirmaOficial saludo="Cordialmente," />

                <div className="of-espacio" />
                <PieOficial
                    izquierda={`Documento N.º ${numeroDoc(datos.numero)} · Expedido el ${datos.fecha_expedicion}`}
                    derecha={`${config.email} · Tel. ${config.telefono}`}
                />
            </HojaOficial>
        );
    }
);

// ── Modal con vista previa ───────────────────────────────────────────────────
export default function PazYSalvo({ datos, onClose }: PazYSalvoProps) {
    const { config } = useConfigGlobal();
    const acento = config.colorAcento;
    const printRef = useRef<HTMLDivElement>(null);
    const {
        contentRef, zoom, necesitaZoom, altoContenido,
        acercar, alejar, restablecer, ZOOM_MIN, ZOOM_MAX,
    } = useDocZoom(ANCHO_HOJA);

    const numero = numeroDoc(datos.numero);

    // Impresión en pestaña nueva: el zoom en pantalla (transform: scale) nunca afecta lo impreso,
    // y window.print() no congela el modal mientras el equipo procesa la impresión.
    const handlePrint = () => imprimirHoja(printRef.current, `Paz y Salvo Nº ${numero}`);
    const handleGuardarPDF = () => exportarPDFHoja(printRef.current, `Paz-y-Salvo-${numero}`);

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
                subtitulo={`N.º ${numero} · ${datos.propietario}`}
                onPrint={handlePrint}
                onGuardarPDF={handleGuardarPDF}
                onClose={onClose}
                compartirDatos={{ titulo: `Paz y Salvo N.º ${numero}`, resumen: resumenCompartir }}
            />

            {/* DOCUMENTO — ancho de diseño fijo (carta), escalado con zoom en pantallas pequeñas */}
            <div className="w-full max-w-4xl flex-1 flex flex-col items-center animate-in zoom-in-95 duration-500 pb-24">
                <div className="overflow-auto w-full no-scrollbar" style={altoContenido ? { height: altoContenido * zoom } : undefined}>
                    <div style={{ width: ANCHO_HOJA * zoom, minWidth: "100%", display: "flex", justifyContent: "center" }}>
                        <div style={{ width: ANCHO_HOJA, transform: `scale(${zoom})`, transformOrigin: "top center", flexShrink: 0 }}>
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