"use client";
import React, { useRef } from "react";
import { ZoomIn, ZoomOut, Maximize2, PawPrint } from "lucide-react";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { useDocZoom } from "@/lib/useDocZoom";
import DocumentToolbar from "@/components/ui/DocumentToolbar";
import jsPDF from "jspdf";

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

const ANCHO_DOC = 780;

export default function MultaMascota({ datos, onClose }: MultaMascotaProps) {
    const { config } = useConfigGlobal();
    const acento = config.colorAcento;
    const printRef = useRef<HTMLDivElement>(null);
    const {
        contentRef, zoom, necesitaZoom, altoContenido,
        acercar, alejar, restablecer, ZOOM_MIN, ZOOM_MAX,
    } = useDocZoom(ANCHO_DOC);

    // Impresión en pestaña nueva (en vez de iframe oculto): window.print()
    // no congela el modal mientras el equipo procesa la impresión, porque
    // corre en el hilo de JS de otra pestaña.
    const handlePrint = () => {
        const content = printRef.current;
        if (!content) return;
        const html = `<html><head><meta charset="utf-8" /><title>Multa Mascota Nº ${datos.numero}</title>
      <style>
        @page { size: letter; margin: 0; }
        html, body { margin: 0; padding: 0; background: #fff; }
        * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; box-sizing: border-box; }
      </style>
    </head><body>${content.outerHTML}
    <script>
      window.onload = () => { window.focus(); window.print(); };
      window.onafterprint = () => { window.close(); };
    <\/script>
    </body></html>`;
        const blob = new Blob([html], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        const ventana = window.open(url, "_blank");
        if (!ventana) console.warn("El navegador bloqueó la ventana de impresión (popup).");
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
    };

    const handleGuardarPDF = async () => {
        const content = printRef.current;
        if (!content) return null;
        const nombreArchivo = `Multa-Mascota-${String(datos.numero).padStart(4, "0")}`;
        try {
            const html2canvas = (await import("html2canvas")).default;
            const canvas = await html2canvas(content, {
                scale: 2.5, useCORS: true, backgroundColor: "#ffffff", logging: false, allowTaint: false,
            });
            const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" });
            const pageW = pdf.internal.pageSize.getWidth();
            const pageH = pdf.internal.pageSize.getHeight();
            const usableW = pageW;
            const imgH = (canvas.height * usableW) / canvas.width;
            const yOffset = imgH < pageH ? (pageH - imgH) / 2 : 0;
            pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, yOffset, usableW, imgH);
            pdf.save(`${nombreArchivo}.pdf`);
            const blob = pdf.output("blob");
            return new File([blob], `${nombreArchivo}.pdf`, { type: "application/pdf" });
        } catch (err) {
            console.error("Error generando PDF:", err);
            return null;
        }
    };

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
                                <div
                                    ref={printRef}
                                    id="doc-multa-mascota"
                                    className="w-full bg-white border border-slate-200 shadow-sm"
                                    style={{
                                        fontFamily: "Arial, Helvetica, sans-serif",
                                        fontSize: "10.5pt",
                                        lineHeight: "1.55",
                                        color: "#1e293b",
                                        padding: "1.8cm 2cm",
                                        minHeight: "27.9cm",
                                        boxSizing: "border-box",
                                        display: "flex",
                                        flexDirection: "column",
                                    }}
                                >

                    {/* ENCABEZADO */}
                    <div style={{ display: "flex", alignItems: "center", gap: "16px", borderBottom: "2.5px solid #1a5c3a", paddingBottom: "12px", marginBottom: "20px" }}>
                        <div style={{ width: "88px", flexShrink: 0 }}>
                            <img src={config.logoUrl} alt="Logo" style={{ width: "100%", height: "auto", objectFit: "contain" }} />
                        </div>
                        <div style={{ flex: 1, textAlign: "center" }}>
                            <p style={{ fontWeight: 900, fontSize: "10pt", color: "#1a5c3a", textTransform: "uppercase", margin: "0 0 3px" }}>
                                {config.nombreConjunto.toUpperCase()}
                            </p>
                            <p style={{ fontSize: "9pt", fontWeight: 700, color: "#444", margin: "0 0 1px" }}>
                                NIT. {config.nit} &nbsp;|&nbsp; {config.direccion}
                            </p>
                            <p style={{ fontSize: "9pt", fontWeight: 700, color: "#444", margin: 0 }}>
                                Tel: {config.telefono} &nbsp;|&nbsp; {config.email}
                            </p>
                        </div>
                        <div style={{ width: "84px", flexShrink: 0, border: "2px solid #1a5c3a", borderRadius: "4px", padding: "6px", textAlign: "center" }}>
                            <p style={{ fontSize: "7.5pt", fontWeight: 900, color: "#888", textTransform: "uppercase", letterSpacing: "0.15em", margin: "0 0 2px" }}>No.</p>
                            <p style={{ fontSize: "20pt", fontWeight: 900, color: "#111", lineHeight: 1, margin: 0 }}>
                                {String(datos.numero).padStart(4, "0")}
                            </p>
                        </div>
                    </div>

                    {/* TÍTULO */}
                    <h2 style={{ textAlign: "center", fontWeight: 900, fontSize: "13pt", textTransform: "uppercase", letterSpacing: "0.12em", margin: "0 0 18px" }}>
                        REQUERIMIENTO MULTA MASCOTA
                    </h2>

                    {/* PÁRRAFO INTRO */}
                    <p style={{ textAlign: "justify", marginBottom: "16px" }}>
                        De acuerdo con nuestro reglamento de propiedad horizontal escritura pública 1343 del 2002, código de
                        policía, reunión en el salón comunal con los residentes tenedores de mascotas se acordaron
                        procedimientos, responsabilidades de las mascotas en nuestro conjunto y multas por desacato a las normas.
                    </p>

                    <p style={{ fontWeight: 900, marginBottom: "10px" }}>
                        Obligaciones para los dueños de mascotas caninas en {config.nombreConjunto}
                    </p>

                    <ul style={{ paddingLeft: "24px", marginBottom: "18px", lineHeight: "1.75" }}>
                        <li>Responder por cualquier daño que ocasione su mascota a terceros o bienes ajenos.</li>
                        <li>Velar por el bienestar del animal en todo momento al interior del apartamento que no ocasione ruidos molestos para garantizar una sana convivencia con sus vecinos.</li>
                        <li>Recoger los excrementos y depositarla en la caneca que es destinada para las mascotas en el shut de basuras.</li>
                        <li>Llevar siempre a su mascota en las zonas comunes con correa todo tipo de canino.</li>
                        <li>Se establece <strong>MULTA POR NO SER RESPONSABLE CON LA MASCOTA DE $35.000</strong> &ldquo;TREINTA Y CINCO MIL PESOS&rdquo;.</li>
                    </ul>

                    {/* TABLA */}
                    <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "18px", marginTop: "4px" }}>
                        <tbody>
                            <tr>
                                <td style={{ border: "1px solid #222", padding: "7px 10px", width: "60%" }}>
                                    <strong>FECHA:</strong>&nbsp;&nbsp;
                                    <span style={{ borderBottom: "1px solid #888", display: "inline-block", minWidth: "200px" }}>{datos.fecha}</span>
                                </td>
                                <td style={{ border: "1px solid #222", padding: "7px 10px" }}>
                                    <strong>HORA:</strong>&nbsp;&nbsp;
                                    <span style={{ borderBottom: "1px solid #888", display: "inline-block", minWidth: "80px" }}>{datos.hora}</span>
                                </td>
                            </tr>
                            <tr>
                                <td colSpan={2} style={{ border: "1px solid #222", padding: 0 }}>
                                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                                        <tbody>
                                            <tr>
                                                <td style={{ padding: "7px 10px", width: "28%", borderRight: "1px solid #222" }}>
                                                    <strong>TORRE:</strong>&nbsp;&nbsp;
                                                    <span style={{ borderBottom: "1px solid #888", display: "inline-block", minWidth: "60px" }}>{datos.torre}</span>
                                                </td>
                                                <td style={{ padding: "7px 10px", width: "34%", borderRight: "1px solid #222" }}>
                                                    <strong>APARTAMENTO:</strong>&nbsp;&nbsp;
                                                    <span style={{ borderBottom: "1px solid #888", display: "inline-block", minWidth: "40px" }}>{datos.apartamento}</span>
                                                </td>
                                                <td style={{ padding: "7px 10px" }}>
                                                    <strong>RESIDENTE:</strong>&nbsp;&nbsp;
                                                    <span style={{ borderBottom: "1px solid #888", display: "inline-block", minWidth: "100px" }}>{datos.residente}</span>
                                                </td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </td>
                            </tr>
                            <tr>
                                <td colSpan={2} style={{ border: "1px solid #222", padding: "7px 10px" }}>
                                    <strong>MOTIVO DE LA MULTA:</strong>&nbsp;&nbsp;
                                    <span style={{ borderBottom: "1px solid #888", display: "inline-block", minWidth: "350px" }}>{datos.motivo}</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>

                    {/* NOTAS */}
                    <p style={{ marginBottom: "4px" }}>
                        Este documento será entregado al infractor y en caso de que sea arrendatario se envía copia al propietario
                        ya que esta multa es causada al apartamento.
                    </p>
                    <p style={{ marginBottom: 0 }}>
                        Se envía registro fílmico de la situación por la cual fue la multa al responsable de la mascota.
                    </p>

                    {/* FIRMA */}
                    <div style={{ marginTop: "36px" }}>
                        <p style={{ fontStyle: "italic", marginBottom: "4px" }}>Atentamente,</p>
                        <div style={{ height: "56px" }} />
                        <p style={{ fontWeight: 900, textTransform: "uppercase", margin: "0 0 2px" }}>ADRIANA CONSTANZA MUÑOZ BELLO</p>
                        <p style={{ margin: 0 }}>Administradora</p>
                    </div>

                    {/* PIE */}
                    <div style={{ marginTop: "auto", paddingTop: "14px", borderTop: "1px solid #ccc", textAlign: "center", fontSize: "8pt", color: "#888", fontWeight: 700 }}>
                        Página 1 de 1
                    </div>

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