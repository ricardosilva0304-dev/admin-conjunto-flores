"use client";
import React, { forwardRef, useRef } from "react";
import { ZoomIn, ZoomOut, Maximize2, PawPrint } from "lucide-react";
import { useConfigGlobal, type ConfigGlobal } from "@/lib/useConfigGlobal";
import { useDocZoom } from "@/lib/useDocZoom";
import DocumentToolbar from "@/components/ui/DocumentToolbar";
import {
    ANCHO_HOJA, HojaOficial, EncabezadoOficial, TituloOficial, FirmaOficial, PieOficial,
    imprimirHoja, exportarPDFHoja, numeroDoc,
} from "@/components/ui/DocumentoOficial";

export interface MultaMascotaDatos {
    numero: number;
    fecha: string;
    hora: string;
    torre: string;
    apartamento: string;
    residente: string;
    motivo: string;
}

interface MultaMascotaProps {
    datos: MultaMascotaDatos;
    onClose: () => void;
}

// El requerimiento se entrega al infractor: se incluye una constancia de recibido para firmar.
// Ponla en false si no quieres que aparezca en la hoja.
const MOSTRAR_RECIBIDO = true;

// ── La hoja (se imprime tal cual) ────────────────────────────────────────────
export const HojaMultaMascota = forwardRef<HTMLDivElement, { datos: MultaMascotaDatos; config: ConfigGlobal }>(
    function HojaMultaMascota({ datos, config }, ref) {
        return (
            <HojaOficial ref={ref} id="doc-multa-mascota" acento={config.colorAcento} compacta>
                <EncabezadoOficial config={config} numero={datos.numero} />

                <TituloOficial
                    icono={<PawPrint size={23} strokeWidth={2} />}
                    titulo="Requerimiento Multa Mascota"
                    enLinea
                />

                <p className="of-p" style={{ marginTop: 12 }}>
                    De acuerdo con nuestro reglamento de propiedad horizontal escritura pública 1343 del 2002, código de
                    policía, reunión en el salón comunal con los residentes tenedores de mascotas se acordaron
                    procedimientos, responsabilidades de las mascotas en nuestro conjunto y multas por desacato a las normas.
                </p>

                <p className="of-h"><span className="of-barra" />Obligaciones para los dueños de mascotas caninas en {config.nombreConjunto}</p>
                <ul className="of-lista">
                    <li><span className="of-vineta" />Responder por cualquier daño que ocasione su mascota a terceros o bienes ajenos.</li>
                    <li><span className="of-vineta" />Velar por el bienestar del animal en todo momento al interior del apartamento que no ocasione ruidos molestos para garantizar una sana convivencia con sus vecinos.</li>
                    <li><span className="of-vineta" />Recoger los excrementos y depositarla en la caneca que es destinada para las mascotas en el shut de basuras.</li>
                    <li><span className="of-vineta" />Llevar siempre a su mascota en las zonas comunes con correa todo tipo de canino.</li>
                </ul>

                <div className="of-monto">
                    <p className="t">Se establece multa por no ser responsable<br />con la mascota</p>
                    <div className="m">
                        <b>$35.000</b>
                        <span>&ldquo;Treinta y cinco mil pesos&rdquo;</span>
                    </div>
                </div>

                <div className="of-grid">
                    <div className="c s3"><p className="k">Fecha</p><p className="v">{datos.fecha}</p></div>
                    <div className="c s3"><p className="k">Hora</p><p className="v">{datos.hora}</p></div>
                    <div className="c s2"><p className="k">Torre</p><p className="v">{datos.torre}</p></div>
                    <div className="c s2"><p className="k">Apartamento</p><p className="v">{datos.apartamento}</p></div>
                    <div className="c s2"><p className="k">Residente</p><p className="v" style={{ textTransform: "uppercase" }}>{datos.residente}</p></div>
                    <div className="c s6 motivo"><p className="k">Motivo de la multa</p><p className="v">{datos.motivo}</p></div>
                </div>

                <p className="of-chico">
                    Este documento será entregado al infractor y en caso de que sea arrendatario se envía copia al propietario
                    ya que esta multa es causada al apartamento.
                </p>
                <p className="of-chico">
                    Se envía registro fílmico de la situación por la cual fue la multa al responsable de la mascota.
                </p>

                <div className="of-cierre">
                    <FirmaOficial saludo="Atentamente," />

                    {MOSTRAR_RECIBIDO && (
                        <div className="of-recibido">
                            <p className="tit">Constancia de recibido</p>
                            <div className="fila">
                                <div className="campo ancho">Nombre y firma de quien recibe</div>
                                <div className="campo">C.C.</div>
                                <div className="campo">Fecha de entrega</div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="of-espacio" />
                <PieOficial
                    izquierda={`Requerimiento N.º ${numeroDoc(datos.numero)} · ${datos.fecha}`}
                    derecha={`${config.email} · Tel. ${config.telefono}`}
                />
            </HojaOficial>
        );
    }
);

// ── Modal con vista previa ───────────────────────────────────────────────────
export default function MultaMascota({ datos, onClose }: MultaMascotaProps) {
    const { config } = useConfigGlobal();
    const acento = config.colorAcento;
    const printRef = useRef<HTMLDivElement>(null);
    const {
        contentRef, zoom, necesitaZoom, altoContenido,
        acercar, alejar, restablecer, ZOOM_MIN, ZOOM_MAX,
    } = useDocZoom(ANCHO_HOJA);

    const numero = numeroDoc(datos.numero);

    // Impresión en pestaña nueva: window.print() no congela el modal mientras el equipo procesa la impresión.
    const handlePrint = () => imprimirHoja(printRef.current, `Multa Mascota Nº ${numero}`);
    const handleGuardarPDF = () => exportarPDFHoja(printRef.current, `Multa-Mascota-${numero}`);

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
                subtitulo={`N.º ${numero} · ${datos.residente}`}
                onPrint={handlePrint}
                onGuardarPDF={handleGuardarPDF}
                onClose={onClose}
                compartirDatos={{ titulo: `Requerimiento Multa Mascota N.º ${numero}`, resumen: resumenCompartir }}
            />

            {/* DOCUMENTO — ancho de diseño fijo (carta), escalado con zoom en pantallas pequeñas */}
            <div className="w-full max-w-4xl flex-1 flex flex-col items-center animate-in zoom-in-95 duration-500 pb-24">
                <div className="overflow-auto w-full no-scrollbar" style={altoContenido ? { height: altoContenido * zoom } : undefined}>
                    <div style={{ width: ANCHO_HOJA * zoom, minWidth: "100%", display: "flex", justifyContent: "center" }}>
                        <div style={{ width: ANCHO_HOJA, transform: `scale(${zoom})`, transformOrigin: "top center", flexShrink: 0 }}>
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