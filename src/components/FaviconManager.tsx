"use client";
import { useEffect } from "react";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { obtenerHrefFavicon, FAVICON_ICON_DEFAULT } from "@/lib/faviconIcons";

/**
 * Mantiene el favicon (ícono de la pestaña del navegador) sincronizado con
 * lo que el administrador elija en Configuración → Apariencia.
 *
 * Se monta una sola vez en el layout raíz. Como usa el mismo hook
 * `useConfigGlobal` que ya está suscrito a Supabase Realtime, cualquier
 * cambio de ícono o de color de acento hecho por cualquier persona con el
 * panel abierto se refleja de inmediato aquí también — sin recargar la
 * página — tanto en computador como en celular.
 */
export default function FaviconManager() {
  const { config } = useConfigGlobal();

  useEffect(() => {
    const href = obtenerHrefFavicon(
      config.iconoFavicon || FAVICON_ICON_DEFAULT,
      config.colorAcento,
      config.logoUrl
    );
    if (!href) return;

    // Se retiran los <link rel="icon"> existentes (incluido el favicon.ico
    // estático que Next.js agrega automáticamente) para evitar que el
    // navegador se quede con una versión vieja en caché.
    document.querySelectorAll("link[rel~='icon']").forEach((el) => el.parentElement?.removeChild(el));

    const link = document.createElement("link");
    link.rel = "icon";
    link.href = href;
    document.head.appendChild(link);

    // apple-touch-icon: usado por iOS al agregar el panel a la pantalla de inicio.
    let appleLink = document.querySelector<HTMLLinkElement>("link[rel='apple-touch-icon']");
    if (!appleLink) {
      appleLink = document.createElement("link");
      appleLink.rel = "apple-touch-icon";
      document.head.appendChild(appleLink);
    }
    appleLink.href = href;
  }, [config.iconoFavicon, config.colorAcento, config.logoUrl]);

  return null;
}
