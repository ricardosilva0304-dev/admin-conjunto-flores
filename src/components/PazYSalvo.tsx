"use client";
import React, { useRef } from "react";
import { ZoomIn, ZoomOut, Maximize2, ShieldCheck } from "lucide-react";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { useDocZoom } from "@/lib/useDocZoom";
import DocumentToolbar from "@/components/ui/DocumentToolbar";
import jsPDF from "jspdf";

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

const ANCHO_DOC = 780; // mismo ancho de diseño que antes (max-w-[780px])

export default function PazYSalvo({ datos, onClose }: PazYSalvoProps) {
    const { config } = useConfigGlobal();
    const acento = config.colorAcento;
    const printRef = useRef<HTMLDivElement>(null);
    const {
        contentRef, zoom, necesitaZoom, altoContenido,
        acercar, alejar, restablecer, ZOOM_MIN, ZOOM_MAX,
    } = useDocZoom(ANCHO_DOC);

    // Impresión en pestaña nueva (en vez de iframe oculto): así el zoom en
    // pantalla (transform: scale) nunca afecta el resultado impreso, y
    // window.print() no congela el modal mientras el equipo procesa la
    // impresión, porque corre en el hilo de JS de otra pestaña.
    const handlePrint = () => {
        const content = printRef.current;
        if (!content) return;
        const html = `<html><head><meta charset="utf-8" /><title>Paz y Salvo Nº ${datos.numero}</title>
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
        const nombreArchivo = `Paz-y-Salvo-${String(datos.numero).padStart(4, "0")}`;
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
                                <div
                                    ref={printRef}
                                    id="doc-paz-salvo"
                                    className="w-full bg-white border border-slate-200 shadow-sm"
                                    style={{
                                        fontFamily: "Arial, Helvetica, sans-serif",
                                        fontSize: "10.5pt",
                                        lineHeight: "1.6",
                                        color: "#1e293b",
                                        padding: "1.8cm 2cm",
                                        minHeight: "27.9cm",
                                        boxSizing: "border-box",
                                        display: "flex",
                                        flexDirection: "column",
                                    }}
                                >

                    {/* ── ENCABEZADO ─────────────────────────────────────── */}
                    <div style={{ display: "flex", alignItems: "center", gap: "16px", borderBottom: "2px solid #cbd5e1", paddingBottom: "12px", marginBottom: "28px" }}>
                        <div style={{ width: "88px", flexShrink: 0 }}>
                            <img src={config.logoUrl} alt="Logo" style={{ width: "100%", height: "auto", objectFit: "contain" }} />
                        </div>
                        <div style={{ flex: 1, textAlign: "center" }}>
                            <p style={{ fontWeight: 900, fontSize: "10pt", color: "#1a5c3a", textTransform: "uppercase", margin: "0 0 3px" }}>
                                {config.nombreConjunto.toUpperCase()}
                            </p>
                            <p style={{ fontSize: "9pt", fontWeight: 700, color: "#555", margin: "0 0 1px" }}>
                                NIT. {config.nit} &nbsp;|&nbsp; {config.direccion}
                            </p>
                            <p style={{ fontSize: "9pt", fontWeight: 700, color: "#555", margin: 0 }}>
                                Tel: {config.telefono} &nbsp;|&nbsp; {config.email}
                            </p>
                        </div>
                    </div>

                    {/* ── TÍTULO ─────────────────────────────────────────── */}
                    <h1 style={{ textAlign: "center", fontWeight: 900, fontSize: "20pt", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 6px" }}>
                        PAZ Y SALVO
                    </h1>
                    <p style={{ textAlign: "center", fontStyle: "italic", fontSize: "11pt", color: "#444", margin: "0 0 28px" }}>
                        Certificado de Paz y Salvo por Expensas Comunes
                    </p>

                    {/* ── PÁRRAFO INTRO ──────────────────────────────────── */}
                    <p style={{ textAlign: "justify", marginBottom: "22px", fontSize: "10.5pt" }}>
                        En calidad de Administradora y Representante Legal de la{" "}
                        <strong>{config.nombreConjunto}</strong>, NIT{" "}
                        <strong>{config.nit}</strong>, de conformidad con lo establecido en la{" "}
                        <strong>Ley 675 de 2001 (Ley de Propiedad Horizontal)</strong>,{" "}
                        <strong>CERTIFICO</strong> que:
                    </p>

                    {/* ── TABLA DE DATOS ─────────────────────────────────── */}
                    <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "22px", fontSize: "10.5pt" }}>
                        <tbody>
                            <tr>
                                <td style={{ border: "1px solid #888", padding: "8px 12px", width: "38%", fontWeight: 700, backgroundColor: "#f8fafc" }}>
                                    Propietario
                                </td>
                                <td style={{ border: "1px solid #888", padding: "8px 12px", fontWeight: 900, textTransform: "uppercase" }}>
                                    {datos.propietario}
                                </td>
                            </tr>
                            <tr>
                                <td style={{ border: "1px solid #888", padding: "8px 12px", fontWeight: 700, backgroundColor: "#f8fafc" }}>
                                    No. de Cédula
                                </td>
                                <td style={{ border: "1px solid #888", padding: "8px 12px" }}>
                                    {datos.cedula}
                                </td>
                            </tr>
                            <tr>
                                <td style={{ border: "1px solid #888", padding: "8px 12px", fontWeight: 700, backgroundColor: "#f8fafc" }}>
                                    Inmueble
                                </td>
                                <td style={{ border: "1px solid #888", padding: "8px 12px" }}>
                                    Apartamento {datos.apartamento}, {datos.torre}
                                </td>
                            </tr>
                            <tr>
                                <td style={{ border: "1px solid #888", padding: "8px 12px", fontWeight: 700, backgroundColor: "#f8fafc" }}>
                                    Período certificado
                                </td>
                                <td style={{ border: "1px solid #888", padding: "8px 12px" }}>
                                    {datos.periodo}
                                </td>
                            </tr>
                            <tr>
                                <td style={{ border: "1px solid #888", padding: "8px 12px", fontWeight: 700, backgroundColor: "#f8fafc" }}>
                                    Cuota de administración
                                </td>
                                <td style={{ border: "1px solid #888", padding: "8px 12px" }}>
                                    {datos.cuota} mensuales
                                </td>
                            </tr>
                        </tbody>
                    </table>

                    {/* ── CUERPO ─────────────────────────────────────────── */}
                    <p style={{ textAlign: "justify", marginBottom: "16px", fontSize: "10.5pt" }}>
                        El propietario mencionado se encuentra a <strong>PAZ Y SALVO</strong> por concepto de expensas
                        comunes, no presenta obligaciones pendientes, pecuniarias ni no pecuniarias, incluyendo
                        cuotas ordinarias, extraordinarias y multas, hasta la fecha indicada.
                    </p>

                    <p style={{ textAlign: "justify", marginBottom: "20px", fontSize: "10.5pt" }}>
                        El presente certificado se expide a solicitud del interesado, para los fines que estime
                        conveniente, en el municipio de {config.ciudad}.
                    </p>

                    {/* ── NOTA ───────────────────────────────────────────── */}
                    <div style={{
                        borderLeft: "4px solid #1a5c3a",
                        backgroundColor: "#f0fdf4",
                        padding: "10px 14px",
                        marginBottom: "28px",
                        fontSize: "10pt",
                        fontStyle: "italic",
                        color: "#374151",
                    }}>
                        <strong style={{ fontStyle: "normal" }}>Nota:</strong>{" "}
                        Este certificado tiene una vigencia de 30 días a partir de la fecha de expedición ({datos.fecha_expedicion}).
                        Para verificar su autenticidad, comuníquese con la administración al correo{" "}
                        <span style={{ fontWeight: 700 }}>{config.email}</span>.
                    </div>

                    {/* ── FIRMA ──────────────────────────────────────────── */}
                    <div style={{ marginTop: "8px" }}>
                        <p style={{ fontSize: "10.5pt", marginBottom: "4px" }}>Cordialmente,</p>
                        <div style={{ height: "60px" }} />
                        <p style={{ fontWeight: 900, fontSize: "10.5pt", textTransform: "uppercase", margin: "0 0 2px" }}>
                            ADRIANA CONSTANZA MUÑOZ BELLO
                        </p>
                        <p style={{ fontSize: "10.5pt", margin: 0 }}>Administradora</p>
                    </div>

                    {/* ── PIE ────────────────────────────────────────────── */}
                    <div style={{ marginTop: "auto", paddingTop: "12px", borderTop: "1px solid #ccc", textAlign: "center", fontSize: "8pt", color: "#888", fontWeight: 700 }}>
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