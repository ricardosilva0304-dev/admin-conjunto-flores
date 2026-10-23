"use client";
import { useState, useEffect, useRef } from "react";

/**
 * Hook de zoom para documentos imprimibles a ancho fijo de diseño.
 * Mismo patrón usado en ReciboCaja: si el documento (a `anchoDiseno` px)
 * no cabe en el viewport, se calcula un zoom automático de "ajuste a
 * pantalla", y además se ofrecen controles manuales de acercar/alejar.
 */
export function useDocZoom(anchoDiseno: number) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [zoomAjuste, setZoomAjuste] = useState(1); // el "100%" real para esta pantalla
  const [necesitaZoom, setNecesitaZoom] = useState(false);
  const [altoContenido, setAltoContenido] = useState(0);

  useEffect(() => {
    function calcularAjuste() {
      const MARGEN = 24; // 12px a cada lado
      const disponible = window.innerWidth - MARGEN;
      const noCabe = disponible < anchoDiseno;
      setNecesitaZoom(noCabe);
      if (noCabe) {
        const ajuste = Math.min(1, disponible / anchoDiseno);
        setZoomAjuste(ajuste);
        setZoom(ajuste);
      } else {
        setZoomAjuste(1);
        setZoom(1);
      }
    }
    calcularAjuste();
    window.addEventListener("resize", calcularAjuste);
    return () => window.removeEventListener("resize", calcularAjuste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchoDiseno]);

  // Mide el alto real (sin escalar) del contenido para reservarle al
  // contenedor exactamente alto*zoom de espacio, sin huecos ni recortes.
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const medir = () => setAltoContenido(el.offsetHeight);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ZOOM_MIN = 0.4;
  const ZOOM_MAX = 1.8;
  const acercar = () => setZoom(z => Math.min(ZOOM_MAX, Math.round((z + 0.15) * 100) / 100));
  const alejar = () => setZoom(z => Math.max(ZOOM_MIN, Math.round((z - 0.15) * 100) / 100));
  const restablecer = () => setZoom(zoomAjuste);

  return {
    contentRef, zoom, zoomAjuste, necesitaZoom, altoContenido,
    acercar, alejar, restablecer, ZOOM_MIN, ZOOM_MAX,
  };
}
