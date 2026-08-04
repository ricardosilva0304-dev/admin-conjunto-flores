"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export const LOGO_GENERICO = "/logo-generico.svg";

export interface ConfigGlobal {
  nombreConjunto: string;
  nit: string;
  direccion: string;
  ciudad: string;
  telefono: string;
  email: string;
  logoUrl: string;
  textoPieRecibo: string;
  tasaMora: number;
}

const DEFAULTS: ConfigGlobal = {
  nombreConjunto: "Agrupación Residencial El Parque de las Flores PH",
  nit: "832.011.421-3",
  direccion: "Diagonal 9 # 4B - 90, Soacha, Cundinamarca",
  ciudad: "Soacha, Cundinamarca",
  telefono: "315 340 0657",
  email: "cr.parquedelasflores@gmail.com",
  logoUrl: LOGO_GENERICO,
  textoPieRecibo: "Banco Caja Social\nCuenta de Ahorros 24511819298\nConvenio 15939402 • Ref.: Torre y Apat.",
  tasaMora: 0,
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
        textoPieRecibo: data.texto_pie_recibo || DEFAULTS.textoPieRecibo,
        tasaMora: Number(data.tasa_mora) || 0,
      });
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

  return { config, loading, refrescar: cargar };
}
