// ══════════════════════════════════════════════════════════════════
// Set de íconos disponibles para el favicon (ícono de la pestaña del
// navegador), estilo "insignia": cuadrado redondeado con el color de
// acento de fondo y un glifo simple encima.
//
// El trazo de cada glifo NO se guarda con un color fijo: se calcula al
// vuelo a partir del color de acento actual (colorGlifoParaFondo), así
// que si el administrador cambia el color de acento, el favicon se
// re-colorea automáticamente sin tocar nada más.
// ══════════════════════════════════════════════════════════════════

export interface FaviconIconDef {
  id: string;
  label: string;
  /** Trazos SVG (viewBox 24x24), formato idéntico al de lucide-react. */
  paths: string[];
  circles?: { cx: number; cy: number; r: number }[];
}

/** Ícono usado si en la base de datos no hay nada configurado todavía. */
export const FAVICON_ICON_DEFAULT = "flor";

/** Id especial: usar el logo subido por el administrador tal cual, en vez
 *  de uno de los íconos genéricos de abajo. */
export const FAVICON_LOGO_ID = "logo";

export const FAVICON_ICONS: FaviconIconDef[] = [
  {
    id: "flor",
    label: "Flor",
    paths: [
      "M12 5a3 3 0 1 1 3 3m-3-3a3 3 0 1 0-3 3m3-3v1M9 8a3 3 0 1 0 3 3M9 8h1m5 0a3 3 0 1 1-3 3m3-3h-1m-2 3v-1",
      "M12 10v12",
      "M12 22c4.2 0 7-1.667 7-5-4.2 0-7 1.667-7 5Z",
    ],
    circles: [{ cx: 12, cy: 8, r: 2 }],
  },
  {
    id: "casa",
    label: "Casa",
    paths: [
      "M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8",
      "M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
    ],
  },
  {
    id: "edificio",
    label: "Edificio",
    paths: [
      "M10 12h4",
      "M10 8h4",
      "M14 21v-3a2 2 0 0 0-4 0v3",
      "M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2",
      "M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16",
    ],
  },
  {
    id: "escudo",
    label: "Seguridad",
    paths: [
      "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
    ],
  },
  {
    id: "hoja",
    label: "Hoja",
    paths: [
      "M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z",
      "M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12",
    ],
  },
  {
    id: "arboles",
    label: "Árboles",
    paths: [
      "M10 10v.2A3 3 0 0 1 8.9 16H5a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0Z",
      "M7 16v6",
      "M13 19v3",
      "M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L13 3l-1.4 1.5",
    ],
  },
  {
    id: "llave",
    label: "Llave",
    paths: [
      "m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4",
      "m21 2-9.6 9.6",
    ],
    circles: [{ cx: 7.5, cy: 15.5, r: 5.5 }],
  },
  {
    id: "estrella",
    label: "Estrella",
    paths: [
      "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z",
    ],
  },
  {
    id: "comunidad",
    label: "Comunidad",
    paths: [
      "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
      "M16 3.128a4 4 0 0 1 0 7.744",
      "M22 21v-2a4 4 0 0 0-3-3.87",
    ],
    circles: [{ cx: 9, cy: 7, r: 4 }],
  },
  {
    id: "institucional",
    label: "Institucional",
    paths: [
      "M10 18v-7",
      "M11.12 2.198a2 2 0 0 1 1.76.006l7.866 3.847c.476.233.31.949-.22.949H3.474c-.53 0-.695-.716-.22-.949z",
      "M14 18v-7",
      "M18 18v-7",
      "M3 22h18",
      "M6 18v-7",
    ],
  },
];

function hexToRgb(hex: string) {
  const limpio = hex.replace("#", "").trim();
  const normalizado = limpio.length === 3
    ? limpio.split("").map((c) => c + c).join("")
    : limpio;
  const entero = parseInt(normalizado, 16) || 0;
  return { r: (entero >> 16) & 255, g: (entero >> 8) & 255, b: entero & 255 };
}

function mezclar(base: number, objetivo: number, cantidad: number) {
  return Math.round(base + (objetivo - base) * cantidad);
}

/**
 * Calcula el color del glifo (trazo del ícono) con buen contraste sobre un
 * fondo dado: lo oscurece si el fondo es claro, lo aclara si es oscuro.
 * Así el favicon siempre se ve bien sin importar qué color de acento elija
 * el administrador.
 */
export function colorGlifoParaFondo(hexFondo: string): string {
  const { r, g, b } = hexToRgb(hexFondo);
  const luminancia = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const objetivo = luminancia > 0.55 ? 0 : 255;
  const cantidad = 0.62;
  return `rgb(${mezclar(r, objetivo, cantidad)}, ${mezclar(g, objetivo, cantidad)}, ${mezclar(b, objetivo, cantidad)})`;
}

/** Arma el SVG completo de una insignia (fondo + glifo) como texto. */
export function construirSvgFavicon(icono: FaviconIconDef, colorFondo: string): string {
  const glifo = colorGlifoParaFondo(colorFondo);
  const pathsMarkup = icono.paths.map((d) => `<path d="${d}"/>`).join("");
  const circlesMarkup = (icono.circles || [])
    .map((c) => `<circle cx="${c.cx}" cy="${c.cy}" r="${c.r}"/>`)
    .join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
    `<rect width="64" height="64" rx="15" fill="${colorFondo}"/>` +
    `<g transform="translate(12,12) scale(1.6667)" fill="none" stroke="${glifo}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">` +
    pathsMarkup + circlesMarkup +
    `</g></svg>`
  );
}

/** Convierte el SVG de una insignia en un data-URI listo para usar como href de favicon. */
export function faviconDataUri(icono: FaviconIconDef, colorFondo: string): string {
  return `data:image/svg+xml,${encodeURIComponent(construirSvgFavicon(icono, colorFondo))}`;
}

/**
 * Resuelve el href final que debe tener el <link rel="icon"> según la
 * selección guardada en configuración:
 *  - Un id de FAVICON_ICONS  → insignia SVG coloreada con el acento.
 *  - FAVICON_LOGO_ID         → el logo real subido por el administrador.
 *  - Cualquier otro caso     → el ícono por defecto.
 */
export function obtenerHrefFavicon(
  iconoId: string | undefined | null,
  colorAcento: string,
  logoUrl?: string | null
): string | null {
  const id = iconoId || FAVICON_ICON_DEFAULT;
  if (id === FAVICON_LOGO_ID) {
    return logoUrl || null;
  }
  const def = FAVICON_ICONS.find((i) => i.id === id) || FAVICON_ICONS.find((i) => i.id === FAVICON_ICON_DEFAULT);
  if (!def) return null;
  return faviconDataUri(def, colorAcento || "#10b981");
}
