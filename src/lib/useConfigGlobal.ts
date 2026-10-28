"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { FAVICON_ICON_DEFAULT } from "@/lib/faviconIcons";

export const LOGO_GENERICO = "/logo-generico.svg";

// Color de acento por defecto (verde esmeralda, el look original del panel)
export const COLOR_ACENTO_DEFAULT = "#10b981";

/** Clave de localStorage con el color y nombre del conjunto. La pantalla de carga la usa
 *  para mostrar la marca real desde el primer instante, antes de que llegue la configuración. */
export const MARCA_CACHE_KEY = "marca_cache_v1";
function guardarMarcaCache(color: string, nombre: string) {
  try {
    if (typeof window !== "undefined") window.localStorage.setItem(MARCA_CACHE_KEY, JSON.stringify({ color, nombre }));
  } catch { /* almacenamiento no disponible: no pasa nada */ }
}

// Estructura de torres/bloques por defecto — se usa solo si en la base de
// datos aún no hay nada configurado (primer arranque / instalación nueva).
export const ESTRUCTURA_TORRES_DEFAULT: Record<string, string[]> = {
  "Torre 1": ["101", "102", "103", "104", "105", "106", "107", "108", "109", "110"],
  "Torre 5": generarAptosEstandar(),
  "Torre 6": generarAptosEstandar(),
  "Torre 7": generarAptosEstandar(),
  "Torre 8": generarAptosEstandar(),
};

export function generarAptosEstandar() {
  const aptos: string[] = [];
  for (let piso = 1; piso <= 6; piso++)
    for (let apto = 1; apto <= 4; apto++)
      aptos.push(`${piso}0${apto}`);
  return aptos;
}

export type FormatoUnidad = "guion" | "junto";

// Estilos visuales disponibles para el Recibo de Caja y el Comprobante de
// Egreso. "clasico" es el diseño original/predeterminado de la aplicación;
// los otros 4 son plantillas alternativas que el administrador puede elegir
// desde Configuración › Apariencia. Ver src/lib/reciboEstilos.tsx y
// src/lib/egresoEstilos.tsx para las implementaciones visuales.
export type EstiloRecibo = "clasico" | "moderno" | "minimalista" | "corporativo" | "elegante";
export type EstiloComprobante = "clasico" | "moderno" | "minimalista" | "corporativo" | "elegante";

export const ESTILO_RECIBO_DEFAULT: EstiloRecibo = "clasico";
export const ESTILO_COMPROBANTE_DEFAULT: EstiloComprobante = "clasico";

const ESTILOS_VALIDOS: EstiloRecibo[] = ["clasico", "moderno", "minimalista", "corporativo", "elegante"];

export interface ConfigGlobal {
  nombreConjunto: string;
  nit: string;
  direccion: string;
  ciudad: string;
  telefono: string;
  email: string;
  logoUrl: string;
  /** Imagen de la firma de la administración (Recibo de Caja). null = espacio en blanco. */
  firmaAdministracionUrl: string | null;
  /** Imagen de la firma del contador (Recibo de Caja). null = espacio en blanco. */
  firmaContadorUrl: string | null;
  /** Imagen de la firma que se coloca en los DOCUMENTOS oficiales (paz y salvo, cartas,
   *  certificados, multas, acuerdos…). Es independiente de las firmas del Recibo de Caja.
   *  null = espacio en blanco. */
  firmaDocumentosUrl: string | null;
  textoPieRecibo: string;
  tasaMora: number;
  cobroInteresesActivo: boolean;
  estructuraTorres: Record<string, string[]>;
  colorAcento: string;
  /** Ícono del panel mostrado en la pestaña del navegador (favicon).
   *  Ver src/lib/faviconIcons.ts para las opciones disponibles. */
  iconoFavicon: string;
  formatoUnidad: FormatoUnidad;
  estiloReciboCaja: EstiloRecibo;
  estiloComprobanteEgreso: EstiloComprobante;
}

const DEFAULTS: ConfigGlobal = {
  nombreConjunto: "Agrupación Residencial El Parque de las Flores PH",
  nit: "832.011.421-3",
  direccion: "Diagonal 9 # 4B - 90, Soacha, Cundinamarca",
  ciudad: "Soacha, Cundinamarca",
  telefono: "315 340 0657",
  email: "cr.parquedelasflores@gmail.com",
  logoUrl: LOGO_GENERICO,
  firmaAdministracionUrl: null,
  firmaContadorUrl: null,
  firmaDocumentosUrl: null,
  textoPieRecibo: "Banco Caja Social\nCuenta de Ahorros 24511819298\nConvenio 15939402 • Ref.: Torre y Apat.",
  tasaMora: 0,
  cobroInteresesActivo: false,
  estructuraTorres: ESTRUCTURA_TORRES_DEFAULT,
  colorAcento: COLOR_ACENTO_DEFAULT,
  iconoFavicon: FAVICON_ICON_DEFAULT,
  formatoUnidad: "guion",
  estiloReciboCaja: ESTILO_RECIBO_DEFAULT,
  estiloComprobanteEgreso: ESTILO_COMPROBANTE_DEFAULT,
};

/**
 * Hook central de configuración del conjunto: logo, nombre, NIT, dirección, etc.
 * Se usa en todos los comprobantes/reportes/portal para que un solo cambio en
 * Configuración se refleje en toda la aplicación de inmediato.
 */
export function useConfigGlobal() {
  const [config, setConfig] = useState<ConfigGlobal>(DEFAULTS);
  const [loading, setLoading] = useState(true);

  async function cargar() {
    const { data } = await supabase.from("configuracion_global").select("*").eq("id", 1).maybeSingle();
    if (data) {
      setConfig({
        nombreConjunto: data.nombre_conjunto || DEFAULTS.nombreConjunto,
        nit: data.nit || DEFAULTS.nit,
        direccion: data.direccion || DEFAULTS.direccion,
        ciudad: data.ciudad || DEFAULTS.ciudad,
        telefono: data.telefono || "",
        email: data.email || "",
        logoUrl: data.logo_url || LOGO_GENERICO,
        firmaAdministracionUrl: data.firma_administracion_url || null,
        firmaContadorUrl: data.firma_contador_url || null,
        firmaDocumentosUrl: data.firma_documentos_url || null,
        textoPieRecibo: data.texto_pie_recibo || DEFAULTS.textoPieRecibo,
        tasaMora: Number(data.tasa_mora) || 0,
        cobroInteresesActivo: !!data.cobro_intereses_activo,
        estructuraTorres: (data.estructura_torres && Object.keys(data.estructura_torres).length > 0)
          ? data.estructura_torres : ESTRUCTURA_TORRES_DEFAULT,
        colorAcento: data.color_acento || COLOR_ACENTO_DEFAULT,
        iconoFavicon: data.icono_favicon || FAVICON_ICON_DEFAULT,
        formatoUnidad: (data.formato_unidad === "junto" ? "junto" : "guion"),
        estiloReciboCaja: ESTILOS_VALIDOS.includes(data.estilo_recibo_caja) ? data.estilo_recibo_caja : ESTILO_RECIBO_DEFAULT,
        estiloComprobanteEgreso: ESTILOS_VALIDOS.includes(data.estilo_comprobante_egreso) ? data.estilo_comprobante_egreso : ESTILO_COMPROBANTE_DEFAULT,
      });
      guardarMarcaCache(data.color_acento || COLOR_ACENTO_DEFAULT, data.nombre_conjunto || DEFAULTS.nombreConjunto);
    }
    setLoading(false);
  }

  useEffect(() => {
    cargar();
    const canal = supabase
      .channel("config-global-rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "configuracion_global" }, cargar)
      .subscribe();
    return () => { supabase.removeChannel(canal); };
  }, []);

  // Permite que otros componentes (p. ej. Configuración) reflejen un cambio
  // de inmediato en toda la app, sin esperar al round-trip de Supabase
  // Realtime (que puede no estar habilitado o tardar unos segundos).
  function actualizarLocal(cambios: Partial<ConfigGlobal>) {
    setConfig(prev => ({ ...prev, ...cambios }));
    if (cambios.colorAcento || cambios.nombreConjunto) {
      guardarMarcaCache(cambios.colorAcento ?? config.colorAcento, cambios.nombreConjunto ?? config.nombreConjunto);
    }
  }

  return { config, loading, refrescar: cargar, actualizarLocal };
}