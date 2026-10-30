"use client";
import { useEffect, useState } from "react";

// El navegador avisa una sola vez que la app se puede instalar; se guarda para usarlo desde Ajustes.
let promptInstalacion: any = null;
const oyentes = new Set<() => void>();

/** Registra el service worker del portal (pantalla sin conexión y notificaciones push). */
export default function PortalPwa() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { scope: "/portal" }).catch(() => { /* sin SW no pasa nada */ });
    const alPrompt = (e: Event) => { e.preventDefault(); promptInstalacion = e; oyentes.forEach(f => f()); };
    const alInstalar = () => { promptInstalacion = null; oyentes.forEach(f => f()); };
    window.addEventListener("beforeinstallprompt", alPrompt);
    window.addEventListener("appinstalled", alInstalar);
    return () => { window.removeEventListener("beforeinstallprompt", alPrompt); window.removeEventListener("appinstalled", alInstalar); };
  }, []);
  return null;
}

export function useInstalacion() {
  const [, forzar] = useState(0);
  useEffect(() => { const f = () => forzar(x => x + 1); oyentes.add(f); return () => { oyentes.delete(f); }; }, []);
  const standalone = typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true);
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const esIos = /iphone|ipad|ipod/i.test(ua);
  return {
    instalada: standalone,
    puedeInstalar: !!promptInstalacion && !standalone,
    esIos: esIos && !standalone,
    instalar: async () => { if (!promptInstalacion) return; promptInstalacion.prompt(); await promptInstalacion.userChoice.catch(() => null); promptInstalacion = null; oyentes.forEach(f => f()); },
  };
}
