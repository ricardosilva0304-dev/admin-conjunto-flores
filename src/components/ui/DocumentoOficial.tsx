"use client";
import React, { forwardRef, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import jsPDF from "jspdf";

// ─────────────────────────────────────────────────────────────────────────────
// Hoja carta de los documentos oficiales (Paz y Salvo, Multa Mascota, …)
//
// Garantiza dos cosas que antes fallaban:
//
//  1) MISMA FUENTE Y MISMO ESPACIADO en la vista previa y en el papel.
//     La vista previa vive dentro de la app (con el reseteo de Tailwind), pero la
//     impresión se abre en una pestaña nueva SIN esos estilos. Por eso la hoja
//     lleva su propio reseteo (equivalente al de Tailwind) y fija la fuente en
//     TODOS sus elementos. Así pantalla, impresión y PDF se dibujan igual.
//
//  2) SIEMPRE UNA SOLA HOJA. La hoja mide exactamente una carta. Si el contenido
//     es más alto que el espacio disponible (por ejemplo, un motivo muy largo), se
//     reduce proporcionalmente hasta que quepa, en vez de pasar a una segunda hoja.
//     La reducción se aplica sobre el propio DOM, así que la impresión y el PDF
//     salen exactamente como se ve en pantalla.
// ─────────────────────────────────────────────────────────────────────────────

// Carta = 8.5 × 11 pulgadas a 96 dpi. Se resta 2 px de alto para que un redondeo
// de la impresora nunca genere una segunda hoja en blanco.
export const ANCHO_HOJA = 816;
export const ALTO_HOJA = 1054;

// Márgenes de la hoja: 1.1 cm arriba/abajo y 2 cm a los lados. (El original usaba 1.8 cm arriba/abajo;
// con eso el contenido ya no cabía en una carta ni en los casos normales.)

// Hasta cuánto se permite reducir el contenido (0.5 = a la mitad). Más allá se recorta.
const ESCALA_MINIMA = 0.5;

const FUENTE = `Arial, Helvetica, sans-serif`;

const CSS_HOJA = `
.hoja-carta, .hoja-carta *, .hoja-carta *::before, .hoja-carta *::after {
  box-sizing: border-box; margin: 0; padding: 0; border: 0 solid;
  font-family: ${FUENTE};
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
}
.hoja-carta { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
.hoja-carta h1, .hoja-carta h2, .hoja-carta h3 { font-size: inherit; font-weight: inherit; }
.hoja-carta b, .hoja-carta strong { font-weight: bolder; }
.hoja-carta img { display: block; max-width: 100%; height: auto; }
.hoja-carta table { border-collapse: collapse; text-indent: 0; border-color: inherit; }
.hoja-carta ul { list-style: disc outside; }
.hoja-carta ol { list-style: decimal outside; }
`;

export const HojaCarta = forwardRef<HTMLDivElement, { id?: string; lineHeight?: number; children: ReactNode }>(
    function HojaCarta({ id, lineHeight = 1.6, children }, ref) {
        const interiorRef = useRef<HTMLDivElement>(null);
        const contenidoRef = useRef<HTMLDivElement>(null);
        const [escala, setEscala] = useState(1);

        useLayoutEffect(() => {
            const interior = interiorRef.current;
            const contenido = contenidoRef.current;
            if (!interior || !contenido) return;

            const ajustar = () => {
                const disponible = interior.clientHeight;   // alto útil de la hoja (sin márgenes)
                const natural = contenido.scrollHeight;     // alto real del contenido (no le afecta la escala)
                const nueva = natural > disponible + 1 ? Math.max(ESCALA_MINIMA, disponible / natural) : 1;
                setEscala(prev => (Math.abs(prev - nueva) < 0.002 ? prev : nueva));
            };

            ajustar();
            const ro = new ResizeObserver(ajustar);   // p. ej. cuando termina de cargar el logo
            ro.observe(contenido);
            document.fonts?.ready.then(ajustar);       // cuando la fuente termina de cargar
            return () => ro.disconnect();
        }, []);

        return (
            <div
                ref={ref}
                id={id}
                className="hoja-carta"
                style={{
                    width: ANCHO_HOJA, height: ALTO_HOJA, position: "relative", overflow: "hidden",
                    background: "#fff", color: "#1e293b", padding: "1.1cm 2cm",
                    fontFamily: FUENTE, fontSize: "10.5pt", lineHeight,
                }}
            >
                <style dangerouslySetInnerHTML={{ __html: CSS_HOJA }} />
                <div ref={interiorRef} style={{ width: "100%", height: "100%", position: "relative" }}>
                    <div
                        ref={contenidoRef}
                        style={{
                            width: "100%", minHeight: "100%", display: "flex", flexDirection: "column",
                            transform: escala < 1 ? `scale(${escala})` : undefined, transformOrigin: "top center",
                        }}
                    >
                        {children}
                    </div>
                </div>
            </div>
        );
    }
);

// ── Impresión ────────────────────────────────────────────────────────────────
// Abre la hoja en una pestaña nueva y lanza la impresión.
//  · <!DOCTYPE html>: sin él el navegador usa "modo quirks" y dibuja las tablas con
//    otra fuente/tamaño que en la vista previa.
//  · <base>: para que el logo con ruta relativa (p. ej. /logo-generico.svg) también
//    cargue; una pestaña blob: no sabe resolver rutas relativas.
//  · html/body de una sola carta con overflow oculto: nunca puede salir una 2.ª hoja.
export function imprimirHoja(el: HTMLElement | null, titulo: string) {
    if (!el) return;
    const tituloSeguro = titulo.replace(/[<>&"]/g, "");
    const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8" />
<base href="${window.location.origin}/" />
<title>${tituloSeguro}</title>
<style>
  @page { size: letter; margin: 0; }
  html, body { margin: 0; padding: 0; background: #fff; width: 8.5in; height: 11in; overflow: hidden; }
  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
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