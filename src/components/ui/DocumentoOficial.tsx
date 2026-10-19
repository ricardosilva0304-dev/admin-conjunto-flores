"use client";
import React, { forwardRef, type ReactNode } from "react";
import jsPDF from "jspdf";
import { hexToRgba } from "@/lib/utils";
import type { ConfigGlobal } from "@/lib/useConfigGlobal";

// ─────────────────────────────────────────────────────────────────────────────
// Hoja oficial tamaño carta (Paz y Salvo, Requerimiento Multa Mascota, …)
//
// Todo lo visual vive en un <style> DENTRO de la propia hoja. Así la misma hoja
// se ve igual en pantalla, en la impresión (pestaña nueva sin CSS de la app) y
// en el PDF. Los colores de acento solo se usan en líneas, bandas y fondos
// suaves; los textos van siempre en tinta oscura para que se lean con cualquier
// color de acento y gasten poca tinta al imprimir.
// ─────────────────────────────────────────────────────────────────────────────

// Carta = 8.5 × 11 pulgadas a 96 dpi
export const ANCHO_HOJA = 816;
export const ALTO_HOJA = 1056;

// Nombre y cargo que firman estos documentos. (No existe aún un campo en la
// configuración global; se define aquí, en un solo lugar, para ambos documentos.)
export const NOMBRE_ADMINISTRADORA = "ADRIANA CONSTANZA MUÑOZ BELLO";
export const CARGO_ADMINISTRADORA = "Administradora y Representante Legal";

export const numeroDoc = (n: number | string) => String(n).padStart(4, "0");

function cssHoja(acento: string): string {
    const suave = hexToRgba(acento, 0.1);
    const suaveFuerte = hexToRgba(acento, 0.16);
    return `
.hoja-oficial{
  box-sizing:border-box; position:relative; display:flex; flex-direction:column;
  width:8.5in; min-height:10.96in; margin:0 auto; background:#fff; color:#0f172a;
  padding:1.3cm 1.9cm .95cm;
  font-family:Arial,Helvetica,sans-serif; font-size:10.5pt; line-height:1.55;
  -webkit-print-color-adjust:exact; print-color-adjust:exact;
}
.hoja-oficial *{box-sizing:border-box}
.hoja-oficial p{margin:0}
.hoja-oficial .of-banda{position:absolute;top:0;left:0;right:0;height:8px;background:${acento}}

/* Encabezado */
.hoja-oficial .of-head{position:relative;display:flex;align-items:center;gap:16px;padding-bottom:14px;border-bottom:1px solid #cbd5e1}
.hoja-oficial .of-subrayado{position:absolute;left:0;bottom:-1px;width:92px;height:3px;background:${acento}}
.hoja-oficial .of-logo{flex:none;width:80px;height:80px;display:flex;align-items:center;justify-content:center}
.hoja-oficial .of-logo img{max-width:100%;max-height:100%;object-fit:contain}
.hoja-oficial .of-ent{flex:1;min-width:0}
.hoja-oficial .of-ent .nombre{font-weight:800;font-size:11pt;line-height:1.25;text-transform:uppercase;letter-spacing:.02em}
.hoja-oficial .of-ent .dato{margin-top:3px;font-size:8.6pt;line-height:1.5;color:#475569}
.hoja-oficial .of-num{flex:none;min-width:98px;text-align:center;padding:7px 14px 8px;border:1.5px solid ${acento};border-radius:9px;background:${suave}}
.hoja-oficial .of-num .et{font-size:7pt;font-weight:800;letter-spacing:.22em;text-transform:uppercase;color:#475569}
.hoja-oficial .of-num .n{font-size:21pt;font-weight:900;line-height:1.05;letter-spacing:.03em}

/* Título */
.hoja-oficial .of-titulo{text-align:center;margin:16px 0 4px}
.hoja-oficial .of-titulo .ico{display:inline-flex;align-items:center;justify-content:center;width:46px;height:46px;border-radius:50%;background:${suaveFuerte};border:1.5px solid ${acento};color:#0f172a;margin-bottom:8px}
.hoja-oficial .of-titulo h1{margin:0;font-size:21pt;line-height:1.15;font-weight:900;letter-spacing:.14em;text-transform:uppercase}
.hoja-oficial .of-titulo .sub{margin-top:5px;font-size:10.5pt;font-style:italic;color:#475569}

/* Variante compacta (documentos con más contenido) */
.hoja-oficial.compacta{font-size:10pt;line-height:1.45;padding:1.1cm 1.8cm .85cm}
.hoja-oficial.compacta .of-p{margin-bottom:9px}
.hoja-oficial.compacta .of-h{margin:10px 0 6px}
.hoja-oficial.compacta .of-lista{margin-bottom:9px}
.hoja-oficial.compacta .of-lista li{margin-bottom:2px}
.hoja-oficial.compacta .of-monto{margin:2px 0 11px;padding:9px 16px}
.hoja-oficial.compacta .of-monto .m b{font-size:18pt}
.hoja-oficial.compacta .of-grid{margin:8px 0 10px}
.hoja-oficial.compacta .of-grid .c{padding:5px 12px}
.hoja-oficial.compacta .of-grid .c.motivo .v{min-height:2.6em}
.hoja-oficial.compacta .of-chico{font-size:9.2pt;line-height:1.42;margin-bottom:3px}
.hoja-oficial.compacta .of-head{padding-bottom:11px}
.hoja-oficial.compacta .of-logo{width:64px;height:64px}

/* Título en línea (icono a la izquierda) */
.hoja-oficial .of-titulo.linea{display:flex;align-items:center;justify-content:center;gap:12px;margin:10px 0 2px}
.hoja-oficial .of-titulo.linea .ico{width:38px;height:38px;margin:0}
.hoja-oficial .of-titulo.linea h1{font-size:18pt;letter-spacing:.12em}

/* Cierre: firma a la izquierda y constancia de recibido a la derecha */
.hoja-oficial .of-cierre{display:flex;align-items:flex-end;gap:22px;margin-top:10px;break-inside:avoid}
.hoja-oficial .of-cierre .of-firma{flex:1;margin-top:0}
.hoja-oficial .of-cierre .of-firma .linea{width:100%;max-width:270px}
.hoja-oficial .of-cierre .of-recibido{flex:1.15;margin-top:0}
.hoja-oficial .of-cierre .of-recibido .fila{grid-template-columns:1fr 1fr;gap:16px 16px;margin-top:12px}
.hoja-oficial .of-cierre .of-recibido .campo.ancho{grid-column:span 2}

/* Texto */
.hoja-oficial .of-p{text-align:justify;margin:0 0 12px}
.hoja-oficial .of-h{display:flex;align-items:center;gap:8px;margin:14px 0 8px;font-weight:800;font-size:10.5pt}
.hoja-oficial .of-barra{flex:none;width:4px;height:15px;border-radius:2px;background:${acento}}
.hoja-oficial .of-lista{list-style:none;margin:0 0 12px;padding:0}
.hoja-oficial .of-lista li{position:relative;margin:0 0 5px;padding-left:22px;text-align:justify}
.hoja-oficial .of-lista li .of-vineta{position:absolute;left:4px;top:.55em;width:8px;height:8px;border-radius:2px;background:${acento}}

/* Ficha de datos (2 columnas: etiqueta / valor) */
.hoja-oficial .of-ficha{width:100%;margin:12px 0 14px;border-collapse:separate;border-spacing:0;border:1px solid #cbd5e1;border-radius:9px;overflow:hidden}
.hoja-oficial .of-ficha td{padding:8px 14px;border-bottom:1px solid #e2e8f0;vertical-align:middle}
.hoja-oficial .of-ficha tr:last-child td{border-bottom:0}
.hoja-oficial .of-ficha td.k{width:33%;background:${suave};font-size:8.4pt;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:#334155}
.hoja-oficial .of-ficha td.v{font-weight:700}
.hoja-oficial .of-ficha td.v.grande{font-size:12.5pt;font-weight:900;text-transform:uppercase;letter-spacing:.01em}

/* Cuadrícula de campos (6 columnas) */
.hoja-oficial .of-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:1px;margin:10px 0 14px;background:#cbd5e1;border:1px solid #cbd5e1;border-radius:9px;overflow:hidden}
.hoja-oficial .of-grid .c{background:#fff;padding:8px 13px;min-width:0}
.hoja-oficial .of-grid .c .k{font-size:7.4pt;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#475569}
.hoja-oficial .of-grid .c .v{margin-top:2px;font-size:11pt;font-weight:700;overflow-wrap:anywhere}
.hoja-oficial .of-grid .c.motivo .v{font-weight:600;min-height:2.9em;line-height:1.45}
.hoja-oficial .s2{grid-column:span 2}.hoja-oficial .s3{grid-column:span 3}.hoja-oficial .s4{grid-column:span 4}.hoja-oficial .s6{grid-column:span 6}

/* Destacado de monto (multa) */
.hoja-oficial .of-monto{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:4px 0 14px;padding:11px 18px;border:1.5px solid ${acento};border-radius:10px;background:${suave}}
.hoja-oficial .of-monto .t{font-size:9.5pt;font-weight:800;text-transform:uppercase;letter-spacing:.04em;line-height:1.35}
.hoja-oficial .of-monto .m{flex:none;text-align:right}
.hoja-oficial .of-monto .m b{display:block;font-size:20pt;font-weight:900;line-height:1.05}
.hoja-oficial .of-monto .m span{font-size:8.5pt;font-style:italic;color:#475569}

/* Nota */
.hoja-oficial .of-nota{margin:2px 0 14px;padding:10px 14px;border-left:4px solid ${acento};border-radius:0 9px 9px 0;background:${suave};font-size:9.5pt;line-height:1.5;color:#334155}

.hoja-oficial .of-chico{font-size:9.6pt;line-height:1.5;color:#334155;text-align:justify;margin:0 0 5px}

/* Firma */
.hoja-oficial .of-firma{margin-top:18px;break-inside:avoid}
.hoja-oficial .of-firma .saludo{font-size:10.5pt}
.hoja-oficial .of-firma .espacio{height:60px}
.hoja-oficial .of-firma .linea{width:270px;margin-top:4px;padding-top:6px;border-top:1.5px solid #0f172a}
.hoja-oficial .of-firma .nom{font-weight:800;font-size:10.5pt;text-transform:uppercase}
.hoja-oficial .of-firma .cargo{font-size:9.5pt;color:#475569}

/* Constancia de recibido (se entrega al infractor) */
.hoja-oficial .of-recibido{margin-top:16px;padding:10px 14px 12px;border:1px dashed #94a3b8;border-radius:9px;break-inside:avoid}
.hoja-oficial .of-recibido .tit{font-size:7.6pt;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#475569}
.hoja-oficial .of-recibido .fila{display:grid;grid-template-columns:1.7fr 1.1fr 1fr;gap:20px;margin-top:20px}
.hoja-oficial .of-recibido .campo{border-top:1px solid #64748b;padding-top:3px;font-size:8pt;color:#64748b;font-weight:700}

/* Pie */
.hoja-oficial .of-pie{margin-top:auto;padding-top:9px;border-top:1px solid #cbd5e1;display:flex;justify-content:space-between;gap:14px;font-size:7.8pt;line-height:1.4;color:#64748b;font-weight:600}
.hoja-oficial .of-espacio{flex:1 1 12px;min-height:12px}
`;
}

// ── Hoja (la que se imprime / exporta) ───────────────────────────────────────
export const HojaOficial = forwardRef<HTMLDivElement, { acento: string; id?: string; compacta?: boolean; children: ReactNode }>(
    function HojaOficial({ acento, id, compacta, children }, ref) {
        return (
            <div ref={ref} id={id} className={compacta ? "hoja-oficial compacta" : "hoja-oficial"}>
                <style dangerouslySetInnerHTML={{ __html: cssHoja(acento) }} />
                <div className="of-banda" />
                {children}
            </div>
        );
    }
);

type DatosEntidad = Pick<ConfigGlobal, "nombreConjunto" | "nit" | "direccion" | "telefono" | "email" | "logoUrl">;

export function EncabezadoOficial({ config, numero }: { config: DatosEntidad; numero: number }) {
    return (
        <div className="of-head">
            <span className="of-subrayado" />
            <div className="of-logo">
                <img src={config.logoUrl} alt="Logo" />
            </div>
            <div className="of-ent">
                <p className="nombre">{config.nombreConjunto}</p>
                <p className="dato">NIT. {config.nit} &nbsp;·&nbsp; {config.direccion}</p>
                <p className="dato">Tel. {config.telefono} &nbsp;·&nbsp; {config.email}</p>
            </div>
            <div className="of-num">
                <p className="et">N.º</p>
                <p className="n">{numeroDoc(numero)}</p>
            </div>
        </div>
    );
}

export function TituloOficial({ icono, titulo, subtitulo, enLinea }: { icono: ReactNode; titulo: string; subtitulo?: string; enLinea?: boolean }) {
    return (
        <div className={enLinea ? "of-titulo linea" : "of-titulo"}>
            <span className="ico">{icono}</span>
            <h1>{titulo}</h1>
            {subtitulo && <p className="sub">{subtitulo}</p>}
        </div>
    );
}

// Firma: estos documentos se firman a mano, por eso solo se deja el espacio en blanco sobre la línea.
export function FirmaOficial({ saludo }: { saludo: string }) {
    return (
        <div className="of-firma">
            <p className="saludo">{saludo}</p>
            <div className="espacio" />
            <div className="linea">
                <p className="nom">{NOMBRE_ADMINISTRADORA}</p>
                <p className="cargo">{CARGO_ADMINISTRADORA}</p>
            </div>
        </div>
    );
}

export function PieOficial({ izquierda, derecha }: { izquierda: string; derecha: string }) {
    return (
        <div className="of-pie">
            <span>{izquierda}</span>
            <span style={{ textAlign: "right" }}>{derecha}</span>
        </div>
    );
}

// ── Impresión ────────────────────────────────────────────────────────────────
// Abre la hoja en una pestaña nueva y lanza la impresión. Esa pestaña no tiene el
// CSS de la app, por eso la hoja lleva sus estilos incrustados. Se agrega <base>
// para que el logo/firma con ruta relativa (p. ej. /logo-generico.svg) también
// carguen en la impresión; una pestaña blob: no sabe resolver rutas relativas.
export function imprimirHoja(el: HTMLElement | null, titulo: string) {
    if (!el) return;
    const tituloSeguro = titulo.replace(/[<>&"]/g, "");
    const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8" />
<base href="${window.location.origin}/" />
<title>${tituloSeguro}</title>
<style>
  @page { size: letter; margin: 0; }
  html, body { margin: 0; padding: 0; background: #fff; }
  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; box-sizing: border-box; }
</style></head><body>${el.outerHTML}
<script>
  window.onload = function () { window.focus(); window.print(); };
  window.onafterprint = function () { window.close(); };
<\/script></body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const ventana = window.open(url, "_blank");
    if (!ventana) console.warn("El navegador bloqueó la ventana de impresión (popup).");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// ── PDF ──────────────────────────────────────────────────────────────────────
export async function exportarPDFHoja(el: HTMLElement | null, nombreArchivo: string): Promise<File | null> {
    if (!el) return null;
    try {
        const html2canvas = (await import("html2canvas")).default;
        const canvas = await html2canvas(el, {
            scale: 2.5, useCORS: true, backgroundColor: "#ffffff", logging: false, allowTaint: false,
        });
        const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" });
        const pageW = pdf.internal.pageSize.getWidth();
        const pageH = pdf.internal.pageSize.getHeight();
        const imgH = (canvas.height * pageW) / canvas.width;
        // La hoja ya tiene proporción carta: ocupa la página completa. Si fuera más corta se centra.
        const yOffset = imgH < pageH ? (pageH - imgH) / 2 : 0;
        pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, yOffset, pageW, imgH);
        pdf.save(`${nombreArchivo}.pdf`);
        const blob = pdf.output("blob");
        return new File([blob], `${nombreArchivo}.pdf`, { type: "application/pdf" });
    } catch (err) {
        console.error("Error generando PDF:", err);
        return null;
    }
}