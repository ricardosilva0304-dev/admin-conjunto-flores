// ─────────────────────────────────────────────────────────────────────────
// fuenteImpresion.ts
// La impresión de varios documentos se hace en una PESTAÑA NUEVA (blob). Esa
// pestaña es otro documento: no hereda la variable --font-jakarta (que next/font
// define en el <body> de la app) ni, en algunos casos, los @font-face de
// Plus Jakarta Sans. Sin esto el papel sale en Arial/Times en vez de la fuente
// que se ve en la vista previa.
//
// Uso dentro del HTML de impresión (la pestaña debe tener <base href="origin/">
// para que las URL de los archivos de fuente se resuelvan):
//   <style> ...estilos del documento... ${cssFuenteImpresion()} </style>
//   <script>${SCRIPT_IMPRIMIR_CON_FUENTE}<\/script>
// ─────────────────────────────────────────────────────────────────────────

const RESPALDO = "'Plus Jakarta Sans', ui-sans-serif, system-ui, Arial, sans-serif";

/**
 * Devuelve el CSS que hace que la pestaña de impresión use Plus Jakarta Sans:
 *  1. Copia los @font-face de Jakarta (autoalojados por next/font).
 *  2. Define --font-jakarta en :root con el mismo valor que tiene la app.
 *  3. Fuerza esa fuente en body y tablas (en modo "quirks" las tablas no heredan).
 * Debe ir al FINAL de los estilos para ganarle a cualquier `font-family: Arial`.
 */
export function cssFuenteImpresion(): string {
  if (typeof document === "undefined") return "";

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

  const variable = getComputedStyle(document.body).getPropertyValue("--font-jakarta").trim();
  const pila = variable ? `${variable}, ${RESPALDO}` : RESPALDO;

  return `
${fontFaces}
:root { --font-jakarta: ${variable || "'Plus Jakarta Sans'"}; }
html, body, table, th, td, input, button, textarea, select { font-family: ${pila} !important; }
body { -webkit-font-smoothing: antialiased; }
`;
}

/**
 * Script de la pestaña de impresión: espera a que Plus Jakarta Sans termine de
 * cargar antes de abrir el diálogo, para que el papel salga igual que la vista previa.
 */
export const SCRIPT_IMPRIMIR_CON_FUENTE = `
(function () {
  var lanzado = false;
  function imprimir() { if (lanzado) return; lanzado = true; window.focus(); window.print(); }
  window.onload = function () {
    var fuentes = document.fonts;
    if (!fuentes) { setTimeout(imprimir, 150); return; }
    var cargas = [];
    try { fuentes.forEach(function (f) { cargas.push(f.load().catch(function () {})); }); } catch (e) {}
    Promise.all(cargas)
      .then(function () { return fuentes.ready; })
      .then(function () { setTimeout(imprimir, 150); });
    setTimeout(imprimir, 2500); // red de seguridad si la fuente no responde
  };
  window.onafterprint = function () { window.close(); };
})();
`;
