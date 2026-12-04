"use client";
import React, { forwardRef, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import jsPDF from "jspdf";
import type { ConfigGlobal } from "@/lib/useConfigGlobal";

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

// Hasta cuánto se permite reducir el contenido (0.5 = a la mitad). Más allá se recorta.
const ESCALA_MINIMA = 0.5;

// Fuente de TODO el programa: Plus Jakarta Sans (la carga next/font en layout.tsx y expone
// la variable --font-jakarta). En la pestaña de impresión esa variable y los @font-face se
// copian (ver imprimirHoja), así que papel, PDF y pantalla usan exactamente la misma fuente.
const FUENTE = `var(--font-jakarta, 'Plus Jakarta Sans'), 'Plus Jakarta Sans', ui-sans-serif, system-ui, Arial, sans-serif`;

// Paleta FIJA de los documentos oficiales (a propósito NO usa el color de acento del panel).
export const COLOR_DOC = {
    verde: "#0a5a31",        // títulos, líneas y bordes
    verdeOscuro: "#08391f",  // etiquetas y número
    verdeSuave: "#eef6f1",   // fondos tenues
    verdeLinea: "#6fa88a",   // subrayados de los campos
    azul: "#0e1a4a",         // títulos y textos destacados
    texto: "#1b2656",        // texto de cuerpo
} as const;

const CSS_HOJA = `
.hoja-carta, .hoja-carta *, .hoja-carta *::before, .hoja-carta *::after {
  box-sizing: border-box; margin: 0; padding: 0; border: 0 solid;
  font-family: ${FUENTE};
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
}
.hoja-carta { word-spacing: 0.07em; -webkit-text-size-adjust: 100%; text-size-adjust: 100%; font-kerning: normal; -webkit-font-smoothing: antialiased; }
.hoja-carta h1, .hoja-carta h2, .hoja-carta h3 { font-size: inherit; font-weight: inherit; }
.hoja-carta b, .hoja-carta strong { font-weight: 800; }
.hoja-carta img { display: block; max-width: 100%; height: auto; }
.hoja-carta svg { display: block; flex-shrink: 0; }
.hoja-carta table { border-collapse: collapse; text-indent: 0; border-color: inherit; }
.hoja-carta ul, .hoja-carta ol { list-style: none; }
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
                    background: "#fff", color: COLOR_DOC.texto, padding: "0.9cm 1cm 0.8cm",
                    fontFamily: FUENTE, fontSize: "14px", lineHeight,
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

// ── Bloques compartidos por todos los documentos oficiales ────────────────────
// Brote de tres hojas del pie de página.
function Brote() {
    return (
        <svg width="40" height="30" viewBox="0 0 44 32" aria-hidden="true">
            <path d="M22 30 L22 17" stroke={COLOR_DOC.verde} strokeWidth="2" strokeLinecap="round" fill="none" />
            <path d="M22 3 C29 9 29 19 22 26 C15 19 15 9 22 3 Z" fill={COLOR_DOC.verde} />
            <path d="M20 26 C10 27 3 21 2 12 C12 12 19 16 20 26 Z" fill={COLOR_DOC.verde} />
            <path d="M24 26 C34 27 41 21 42 12 C32 12 25 16 24 26 Z" fill={COLOR_DOC.verde} />
        </svg>
    );
}

/** Encabezado: logo + datos del conjunto + (opcional) recuadro con el número. */
export function CabeceraOficial({ config, numero }: { config: ConfigGlobal; numero?: number }) {
    const datos: React.CSSProperties = { fontSize: "12.5px", fontWeight: 500, color: COLOR_DOC.texto, lineHeight: 1.5, margin: 0 };
    return (
        <div style={{ borderBottom: `2px solid ${COLOR_DOC.verde}`, paddingBottom: "10px", marginBottom: "14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
                <div style={{ width: "128px", flexShrink: 0 }}>
                    <img src={config.logoUrl} alt="Logo" style={{ width: "100%", height: "auto", objectFit: "contain" }} />
                </div>
                <div style={{ flex: 1, textAlign: "center", minWidth: 0 }}>
                    <p style={{ fontWeight: 800, fontSize: "15.5px", color: COLOR_DOC.verde, textTransform: "uppercase", margin: "0 0 6px", lineHeight: 1.25 }}>
                        {config.nombreConjunto}
                    </p>
                    <p style={datos}>NIT. {config.nit} &nbsp;|&nbsp; {config.direccion}</p>
                    <p style={datos}>Tel: {config.telefono} &nbsp;|&nbsp; {config.email}</p>
                </div>
                {numero !== undefined && (
                    <div style={{ width: "104px", flexShrink: 0, border: `2px solid ${COLOR_DOC.verde}`, borderRadius: "9px", padding: "8px 4px 6px", textAlign: "center" }}>
                        <p style={{ fontSize: "14px", fontWeight: 800, color: COLOR_DOC.verde, margin: "0 0 1px", lineHeight: 1.1 }}>No.</p>
                        <p style={{ fontSize: "34px", fontWeight: 800, color: COLOR_DOC.verdeOscuro, lineHeight: 1.05, margin: 0, letterSpacing: "0.01em" }}>
                            {String(numero).padStart(4, "0")}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}

/** Título centrado y en mayúsculas. */
export function TituloOficial({ titulo, subtitulo, margen = "0 0 16px" }: { titulo: string; subtitulo?: string; margen?: string }) {
    return (
        <div style={{ margin: margen, textAlign: "center" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
                <h2 style={{ fontWeight: 800, fontSize: "28px", lineHeight: 1.15, color: COLOR_DOC.azul, textTransform: "uppercase", letterSpacing: "0.005em" }}>
                    {titulo}
                </h2>
            </div>
            {subtitulo && (
                <p style={{ fontStyle: "italic", fontWeight: 500, fontSize: "14px", color: COLOR_DOC.texto, margin: "8px 0 0" }}>{subtitulo}</p>
            )}
        </div>
    );
}

/** Pie: línea verde con un brote al centro y "Página 1 de 1". */
/**
 * Espacio para la firma en los documentos oficiales. Si hay imagen configurada (Configuración ›
 * Firma de los Documentos) la dibuja apoyada sobre la línea del nombre; si no, deja el espacio en
 * blanco con la altura de siempre. Con firma, el espacio crece un poco (mínimo 52 px) para que se
 * vea bien; la hoja ya se reduce sola si el contenido no cabe en una página.
 */
export function EspacioFirma({ url, alto = 34, alineacion = "flex-start" }: { url?: string | null; alto?: number; alineacion?: "flex-start" | "center" | "flex-end" }) {
    const altoFinal = url ? Math.max(alto, 52) : alto;
    return (
        <div style={{ height: `${altoFinal}px`, display: "flex", alignItems: "flex-end", justifyContent: alineacion }}>
            {url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt="Firma" style={{ maxHeight: `${altoFinal}px`, maxWidth: "230px", objectFit: "contain", display: "block" }} />
            )}
        </div>
    );
}

export function PieOficial({ pagina = 1, total = 1 }: { pagina?: number; total?: number }) {
    return (
        <div style={{ marginTop: "auto", paddingTop: "14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <div style={{ flex: 1, height: "1.5px", background: COLOR_DOC.verde }} />
                <Brote />
                <div style={{ flex: 1, height: "1.5px", background: COLOR_DOC.verde }} />
            </div>
            <p style={{ textAlign: "center", fontSize: "12px", fontWeight: 600, color: COLOR_DOC.texto, margin: "4px 0 0" }}>
                Página {pagina} de {total}
            </p>
        </div>
    );
}

// ── Impresión ────────────────────────────────────────────────────────────────
// Abre la hoja en una pestaña nueva y lanza la impresión.
//  · <!DOCTYPE html>: sin él el navegador usa "modo quirks" y dibuja las tablas con
//    otra fuente/tamaño que en la vista previa.
//  · <base>: para que el logo con ruta relativa (p. ej. /logo-generico.svg) también
//    cargue; una pestaña blob: no sabe resolver rutas relativas.
//  · html/body de una sola carta con overflow oculto: nunca puede salir una 2.ª hoja.
export function imprimirHoja(el: HTMLElement | null, titulo: string) {
    if (!el) return;
    abrirImpresion([el], titulo);
}

// Igual que imprimirHoja, pero para documentos de varias hojas carta (p. ej. el Listado de
// Propietarios: una hoja por torre). Cada hoja sale en su propia página, en orden.
export function imprimirHojas(els: (HTMLElement | null)[], titulo: string) {
    const hojas = els.filter((e): e is HTMLElement => !!e);
    if (hojas.length === 0) return;
    abrirImpresion(hojas, titulo);
}

function abrirImpresion(hojas: HTMLElement[], titulo: string) {
    const tituloSeguro = titulo.replace(/[<>&"]/g, "");
    const { fontFaces, variableFuente } = fuenteDelPrograma();
    const varias = hojas.length > 1;
    // Una sola hoja: html/body de exactamente una carta (nunca sale una 2.ª hoja).
    // Varias hojas: el alto lo da el contenido y cada hoja corta página al terminar.
    const cssPagina = varias
        ? `html, body { margin: 0; padding: 0; background: #fff; width: 8.5in; }
  .hoja-carta { display: block; break-inside: avoid; page-break-inside: avoid; break-after: page; page-break-after: always; }
  .hoja-carta:last-of-type { break-after: auto; page-break-after: auto; }`
        : `html, body { margin: 0; padding: 0; background: #fff; width: 8.5in; height: 11in; overflow: hidden; }`;
    const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8" />
<base href="${window.location.origin}/" />
<title>${tituloSeguro}</title>
<style>
  ${fontFaces}
  .hoja-carta { ${variableFuente ? `--font-jakarta: ${variableFuente};` : ""} }
  @page { size: letter; margin: 0; }
  ${cssPagina}
  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
</style></head><body>${hojas.map((h) => h.outerHTML).join("\n")}
<script>
  (function () {
    var lanzado = false;
    function imprimir() { if (lanzado) return; lanzado = true; window.focus(); window.print(); }
    // Espera a que Plus Jakarta Sans esté cargada para que el papel salga igual que la vista previa.
    window.onload = function () {
      var listo = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      listo.then(function () { setTimeout(imprimir, 150); });
      setTimeout(imprimir, 2500); // red de seguridad
    };
    window.onafterprint = function () { window.close(); };
  })();
<\/script></body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const ventana = window.open(url, "_blank");
    if (!ventana) console.warn("El navegador bloqueó la ventana de impresión (popup).");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// Copia los @font-face de Plus Jakarta Sans (autoalojados por next/font) y el valor de la
// variable --font-jakarta para que la pestaña de impresión use la misma fuente que la app.
function fuenteDelPrograma(): { fontFaces: string; variableFuente: string } {
    let fontFaces = "";
    try {
        for (const hoja of Array.from(document.styleSheets)) {
            let reglas: CSSRuleList;
            try { reglas = hoja.cssRules; } catch { continue; }
            for (const regla of Array.from(reglas)) {
                if (regla instanceof CSSFontFaceRule && /jakarta/i.test(regla.style.getPropertyValue("font-family"))) {
                    fontFaces += regla.cssText + "\n";
                }
            }
        }
    } catch { /* sin acceso a las hojas de estilo: se usa la fuente de respaldo */ }
    const variableFuente = getComputedStyle(document.body).getPropertyValue("--font-jakarta").trim();
    return { fontFaces, variableFuente };
}

// ── PDF ──────────────────────────────────────────────────────────────────────
export async function exportarPDFHoja(el: HTMLElement | null, nombreArchivo: string): Promise<File | null> {
    if (!el) return null;
    try {
        await document.fonts?.ready;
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