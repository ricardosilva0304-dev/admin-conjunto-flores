"use client";
import React, { useRef, useState, useEffect } from "react";
import { ZoomIn, ZoomOut, Maximize2, ReceiptText } from "lucide-react";
import { numeroALetras } from "@/lib/utils";
import jsPDF from "jspdf";
import { useConfigGlobal, ConfigGlobal, LOGO_GENERICO } from "@/lib/useConfigGlobal";
import DocumentToolbar from "@/components/ui/DocumentToolbar";

interface EgresoProps {
  datos: {
    numero: string;
    fecha: string;
    pagado_a: string;
    valor: number;
    concepto: string;
    metodo: string;
    referencia?: string;
  };
  onClose: () => void;
}

// ── Comprobante de Egreso: MISMO diseño que el Recibo de Caja ──────────────
// Un solo documento con estilos inline que se usa en pantalla, impresión y PDF.
// Paleta neutra (fondo blanco, textos oscuros, sin verde salvo las hojas del recibo),
// mismos bloques y mismas proporciones. Las firmas usan las mismas imágenes de Configuración.
// (La paleta y los pequeños componentes son copia de ReciboCaja.tsx para que ambos queden iguales.)

const FUENTE = "var(--font-jakarta), 'Plus Jakarta Sans', Arial, sans-serif";

const PALETA = {
  borde: "#cfd6dc",
  tituloNit: "#0f172a",
  textoSuave: "#475569",
  textoOscuro: "#0f172a",
  etiqueta: "#64748b",
  iconoFondo: "#f1f5f9",
  iconoTrazo: "#334155",
  cabeceraConceptos: "#ffffff",
  tituloConceptos: "#0f172a",
  filaTexto: "#334155",
  filaMonto: "#0f172a",
  separador: "#e2e8f0",
  metodoFondo: "#ffffff",
  casilla: "#0f172a",
  firmaEtiqueta: "#475569",
  firmaLinea: "#334155",
};

const IconoCirculoEgreso = ({ children }: { children: React.ReactNode }) => (
  <div style={{ width: 38, height: 38, borderRadius: "50%", background: PALETA.iconoFondo, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
    {children}
  </div>
);

const SvgIconoEgreso = ({ children, size = 18 }: { children: React.ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={PALETA.iconoTrazo} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const CasillaEgreso = ({ marcada }: { marcada: boolean }) => (
  <div style={{ width: 14, height: 14, borderRadius: 3, border: `1.5px solid ${marcada ? PALETA.casilla : "#7f9aa3"}`, background: marcada ? PALETA.casilla : "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
    {marcada && (
      <svg width="9" height="9" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="M2.5 6.2l2.3 2.3L9.5 3.5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )}
  </div>
);

const ComprobanteDocumento = ({ datos, config }: { datos: any; config: ConfigGlobal }) => {
  const P = PALETA;
  const borde = `1px solid ${P.borde}`;

  const ciudad = (config.ciudad || "Soacha").split(",")[0].trim();
  const cargos =
    datos.concepto && datos.concepto.includes("|")
      ? datos.concepto.includes("||")
        ? datos.concepto.split("||")
        : [datos.concepto]
      : [`${datos.concepto}|${Number(datos.valor).toLocaleString("es-CO")}`];
  const lineasPie = config.textoPieRecibo.split("\n").filter(Boolean);
  const esEfectivo = datos.metodo === "Efectivo";

  const etiqueta = { fontSize: 8.5, fontWeight: 500, letterSpacing: "0.05em", textTransform: "uppercase", color: P.etiqueta, marginRight: 7, whiteSpace: "nowrap" } as const;
  const caja = { border: borde, borderRadius: 8, overflow: "hidden", marginTop: 6, background: "#fff" } as const;

  // Espacio de firma: si hay imagen configurada la muestra; si no, queda en blanco.
  const bloqueFirma = (url: string | null, texto: string) => (
    <div style={{ width: 262, display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ height: 56, width: "100%", display: "flex", alignItems: "flex-end", justifyContent: "center", marginBottom: 3 }}>
        {url && <img src={url} alt={texto} style={{ maxHeight: 56, maxWidth: "100%", objectFit: "contain" }} />}
      </div>
      <div style={{ width: "100%", borderTop: `1.2px solid ${P.firmaLinea}`, paddingTop: 5, textAlign: "center", fontSize: 7.5, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em", color: P.firmaEtiqueta, fontStyle: "italic" }}>
        {texto}
      </div>
    </div>
  );

  return (
    <div style={{ width: 896, boxSizing: "border-box", background: "#ffffff", fontFamily: FUENTE, color: P.textoOscuro, border: borde, borderRadius: 10, overflow: "hidden", position: "relative", fontSize: 11, lineHeight: 1.3 }}>

      {/* ENCABEZADO */}
      <div style={{ position: "relative", background: "#ffffff", padding: "14px 30px 12px", display: "flex", alignItems: "center", gap: 12, height: 150, boxSizing: "border-box" }}>
        <div style={{ width: 170, flexShrink: 0, position: "relative", zIndex: 1, display: "flex", justifyContent: "center" }}>
          <img src={config.logoUrl} alt="Logo" style={{ width: 160, maxHeight: 124, objectFit: "contain", display: "block" }} />
        </div>

        <div style={{ flex: 1, textAlign: "center", padding: "0 6px", position: "relative", zIndex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 11.5, textTransform: "uppercase", color: P.tituloNit, marginBottom: 2 }}>{config.nombreConjunto}</div>
          <div style={{ fontWeight: 700, fontSize: 10.5, color: P.tituloNit, marginBottom: 4 }}>NIT. {config.nit}</div>
          <div style={{ color: P.textoSuave, fontSize: 9.6, fontWeight: 500, lineHeight: 1.22 }}>{config.direccion}</div>
          {config.telefono && <div style={{ color: P.textoSuave, fontSize: 9.6, fontWeight: 500, lineHeight: 1.22 }}>Celular: {config.telefono}</div>}
          {lineasPie.map((linea, i) => (
            <div key={i} style={{ color: P.textoSuave, fontSize: 9.6, fontWeight: 500, lineHeight: 1.22 }}>{linea}</div>
          ))}
          {config.email && <div style={{ color: P.textoSuave, fontSize: 9.6, fontWeight: 500, lineHeight: 1.22 }}>E-MAIL: {config.email}</div>}
        </div>

        <div style={{ width: 176, flexShrink: 0, position: "relative", zIndex: 1, borderRadius: 12, overflow: "hidden", border: borde, background: "#fff" }}>
          <div style={{ borderBottom: borde, color: P.textoOscuro, padding: "8px 10px", display: "flex", alignItems: "center", justifyContent: "center", gap: 7, fontWeight: 700, fontSize: 10, textTransform: "uppercase", letterSpacing: "0.02em", lineHeight: 1.2, textAlign: "center" }}>
            <SvgIconoEgreso size={14}>
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6M8 13h8M8 17h8" />
            </SvgIconoEgreso>
            Comprobante de egreso
          </div>
          <div style={{ padding: "10px 6px 12px", textAlign: "center" }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: P.textoOscuro, lineHeight: 1, whiteSpace: "nowrap" }}>Nº {datos.numero}</div>
          </div>
        </div>
      </div>

      <div style={{ padding: "12px 30px 0", position: "relative", zIndex: 1 }}>

        {/* CIUDAD / FECHA  ·  VALOR / UNIDAD */}
        <div style={{ border: borde, borderRadius: 8, display: "flex", overflow: "hidden", background: "#fff" }}>
          <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 12, padding: "7px 14px" }}>
            <IconoCirculoEgreso>
              <SvgIconoEgreso>
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </SvgIconoEgreso>
            </IconoCirculoEgreso>
            <div>
              <div style={{ ...etiqueta, marginRight: 0 }}>Ciudad y fecha:</div>
              <div style={{ fontWeight: 700, fontSize: 11.8, textTransform: "uppercase", color: P.textoOscuro, marginTop: 2 }}>{ciudad}, {datos.fecha}</div>
            </div>
          </div>
          <div style={{ width: 220, borderLeft: borde, background: "#ffffff", padding: "7px 14px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 3 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={etiqueta}>Valor:</span>
              <span style={{ fontWeight: 800, fontSize: 16.8, color: P.textoOscuro, fontVariantNumeric: "tabular-nums" }}>${Number(datos.valor).toLocaleString("es-CO")}</span>
            </div>
            <div style={{ borderTop: borde, paddingTop: 4, display: "flex", alignItems: "center" }}>
              <span style={etiqueta}>Método:</span>
              <span style={{ fontWeight: 700, fontSize: 11, textTransform: "uppercase", color: P.textoOscuro }}>{esEfectivo ? "Efectivo" : "Transferencia"}</span>
            </div>
          </div>
        </div>

        {/* PAGADO A + LA SUMA DE (una sola línea) */}
        <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
          <div style={{ ...caja, marginTop: 0, flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12, padding: "6px 14px" }}>
            <IconoCirculoEgreso>
              <SvgIconoEgreso>
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
              </SvgIconoEgreso>
            </IconoCirculoEgreso>
            <div style={{ minWidth: 0 }}>
              <div style={{ ...etiqueta, marginRight: 0 }}>Pagado a:</div>
              <div style={{ fontWeight: 700, fontSize: 12, textTransform: "uppercase", color: P.textoOscuro, marginTop: 2 }}>{datos.pagado_a}</div>
            </div>
          </div>

          <div style={{ ...caja, marginTop: 0, flex: 1.35, minWidth: 0, display: "flex", alignItems: "center", gap: 12, padding: "6px 14px" }}>
            <IconoCirculoEgreso>
              <SvgIconoEgreso>
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6M8 13h8M8 17h8" />
              </SvgIconoEgreso>
            </IconoCirculoEgreso>
            <div style={{ minWidth: 0 }}>
              <div style={{ ...etiqueta, marginRight: 0 }}>La suma de:</div>
              <div style={{ fontWeight: 500, fontStyle: "italic", textTransform: "uppercase", fontSize: 10.6, color: P.textoOscuro, marginTop: 2 }}>{numeroALetras(Number(datos.valor))}</div>
            </div>
          </div>
        </div>

        {/* DETALLE DE CONCEPTOS */}
        <div style={{ ...caja, marginTop: 8 }}>
          <div style={{ padding: "6px 14px", background: P.cabeceraConceptos, borderBottom: borde, fontSize: 9.9, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: P.tituloConceptos }}>
            Por concepto detallado de
          </div>
          <div style={{ padding: "0 14px 2px" }}>
            {cargos.map((cargo: string, idx: number) => {
              const parts = cargo.split("|");
              return (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "6px 0", borderTop: idx === 0 ? "none" : `1px solid ${P.separador}`, textTransform: "uppercase", fontSize: 9.7 }}>
                  <span style={{ color: P.filaTexto, fontWeight: 500, flex: 1 }}>{parts[0] || "Pago"}</span>
                  <span style={{ color: P.filaMonto, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{parts[1] || ""}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* MÉTODO DE PAGO */}
        <div style={{ ...caja, display: "flex", alignItems: "center", gap: 34, padding: "7px 14px", background: P.metodoFondo, fontSize: 9.5, fontWeight: 600, color: P.textoOscuro }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <CasillaEgreso marcada={esEfectivo} />
            <span>EFECTIVO</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <CasillaEgreso marcada={!esEfectivo} />
            <span>BANCO / TRANSF.</span>
          </div>
          <div style={{ flex: 1, textAlign: "right", fontSize: 9, color: P.textoSuave, fontStyle: "italic", fontWeight: 500 }}>
            {datos.referencia && <span>Ref: {datos.referencia} • </span>}
            Soporte original debe adjuntarse a este folio
          </div>
        </div>
      </div>

      {/* FIRMAS — si no se subió imagen, el espacio queda en blanco */}
      <div style={{ display: "flex", justifyContent: "center", gap: 84, padding: "34px 30px 16px", position: "relative", zIndex: 1 }}>
        {bloqueFirma(config.firmaAdministracionUrl, "Firma Administración")}
        {bloqueFirma(config.firmaContadorUrl, "Firma Contador")}
      </div>
    </div>
  );
};


export default function ComprobanteEgreso({ datos, onClose }: EgresoProps) {
  const { config } = useConfigGlobal();
  const printRef = useRef<HTMLDivElement>(null);
  const ANCHO_RECIBO = 896;

  // ── ZOOM (igual que ReciboCaja) ──────────────────────────────────────────
  const [zoom, setZoom] = useState(1);
  const [zoomAjuste, setZoomAjuste] = useState(1);
  const [necesitaZoom, setNecesitaZoom] = useState(false);
  const [altoRecibo, setAltoRecibo] = useState(0);

  useEffect(() => {
    function calcularAjuste() {
      const MARGEN = 24;
      const disponible = window.innerWidth - MARGEN;
      const noCabe = disponible < ANCHO_RECIBO;
      setNecesitaZoom(noCabe);
      if (noCabe) {
        const ajuste = Math.min(1, disponible / ANCHO_RECIBO);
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
  }, []);

  useEffect(() => {
    const el = printRef.current;
    if (!el) return;
    const medir = () => setAltoRecibo(el.offsetHeight);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [datos]);

  const ZOOM_MIN = 0.4;
  const ZOOM_MAX = 1.8;
  const acercar = () => setZoom(z => Math.min(ZOOM_MAX, Math.round((z + 0.15) * 100) / 100));
  const alejar = () => setZoom(z => Math.max(ZOOM_MIN, Math.round((z - 0.15) * 100) / 100));
  const restablecer = () => setZoom(zoomAjuste);

  const getStyles = () =>
    Array.from(document.querySelectorAll("style, link[rel='stylesheet']"))
      .map(s => s.outerHTML)
      .join("");

  // La variable de fuente (--font-jakarta) se define en el <body> de la app; la
  // ventana de impresión es otro documento, así que la copiamos a su :root.
  const fuenteVar = (typeof window !== "undefined" && getComputedStyle(document.body).getPropertyValue("--font-jakarta").trim()) || "'Plus Jakarta Sans', Arial, sans-serif";
  const baseStyles = `
    :root { --font-jakarta: ${fuenteVar}; }
    @page { size: letter; margin: 15mm; }
    body { background: white !important; margin: 0; padding: 0; font-family: sans-serif; }
    .print-wrap { width: 100%; height: auto; }
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  `;

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;
    // Pestaña nueva en vez de iframe oculto: window.print() bloquea el hilo
    // de JS de toda la pestaña, así que imprimir en una pestaña aparte evita
    // que el modal se congele mientras el equipo procesa la impresión.
    const html = `<html><head><meta charset="utf-8" /><base href="${window.location.origin}/" /><title>CE-${datos.numero}</title>${getStyles()}
      <style>${baseStyles}</style>
    </head><body><div class="print-wrap">${content.innerHTML}</div>
    <script>
      window.onload = () => { window.focus(); window.print(); };
      window.onafterprint = () => { window.close(); };
    <\/script>
    </body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const ventana = window.open(url, "_blank");
    if (!ventana) console.warn("El navegador bloqueó la ventana de impresión (popup).");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const handleGuardarPDF = async () => {
    const nombreArchivo = `CE-${datos.numero}`;
    try {
      const container = document.createElement("div");
      container.style.cssText = "position:fixed;left:-9999px;top:0;width:896px;background:#fff;";
      document.body.appendChild(container);

      const { createRoot } = await import("react-dom/client");
      const { flushSync } = await import("react-dom");
      const root = createRoot(container);
      flushSync(() => { root.render(<ComprobanteDocumento datos={datos} config={config} />); });

      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(container, {
        scale: 2.5, useCORS: true, backgroundColor: "#ffffff",
        logging: false, allowTaint: false, windowWidth: 896,
      });

      root.unmount();
      document.body.removeChild(container);

      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const usableW = pageW - margin * 2;
      const imgH = (canvas.height * usableW) / canvas.width;
      const yOffset = imgH < pageH - margin * 2 ? (pageH - imgH) / 2 : margin;
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", margin, yOffset, usableW, imgH);
      pdf.save(`${nombreArchivo}.pdf`);
      const blob = pdf.output("blob");
      return new File([blob], `${nombreArchivo}.pdf`, { type: "application/pdf" });
    } catch (err) {
      console.error("Error generando PDF:", err);
      return null;
    }
  };

  const resumenCompartir = [
    `Pagado a: ${datos.pagado_a}`,
    `Concepto: ${datos.concepto}`,
    `Valor: $${Number(datos.valor).toLocaleString()}`,
    `Fecha: ${datos.fecha}`,
  ].join("\n");

  return (
    <div className="fixed inset-0 bg-[#111114]/90 backdrop-blur-md z-[300] flex flex-col items-center overflow-y-auto no-scrollbar p-3 sm:p-6 md:p-8">

      {/* BARRA DE ACCIONES (tema oscuro + color de acento) */}
      <DocumentToolbar
        acento={config.colorAcento}
        icon={<ReceiptText size={17} />}
        titulo="Comprobante de Egreso"
        subtitulo={`CE-${datos.numero}`}
        onPrint={handlePrint}
        onGuardarPDF={handleGuardarPDF}
        onClose={onClose}
        compartirDatos={{
          titulo: `Comprobante de Egreso CE-${datos.numero}`,
          resumen: resumenCompartir,
        }}
      />

      {/* COMPROBANTE VISIBLE EN PANTALLA — ancho fijo 896px, reducido con transform: scale en móvil */}
      <div className="w-full max-w-4xl flex-1 flex flex-col items-center animate-in zoom-in-95 duration-500 pb-24">
        <div
          className="overflow-auto w-full no-scrollbar"
          style={altoRecibo ? { height: altoRecibo * zoom } : undefined}
        >
          <div
            style={{
              width: ANCHO_RECIBO * zoom,
              minWidth: "100%",
              display: "flex",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: ANCHO_RECIBO,
                transform: `scale(${zoom})`,
                transformOrigin: "top center",
                flexShrink: 0,
              }}
            >
              <div ref={printRef}>
                <ComprobanteDocumento datos={datos} config={config} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CONTROLES DE ZOOM — solo cuando no cabe completo a 100% */}
      {necesitaZoom && (
        <div className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 bg-[#111114]/95 backdrop-blur border border-white/10 rounded-lg shadow-2xl px-2 py-2">
          <button
            onClick={alejar}
            disabled={zoom <= ZOOM_MIN}
            className="p-2.5 rounded-lg text-white disabled:text-slate-600 active:bg-white/10 transition-colors"
            aria-label="Alejar"
          >
            <ZoomOut size={18} />
          </button>
          <button
            onClick={restablecer}
            className="px-3 py-2.5 rounded-lg text-white text-xs font-black tabular-nums min-w-[3.5rem] text-center active:bg-white/10 transition-colors"
            aria-label="Restablecer zoom"
            title="Ajustar a pantalla"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            onClick={acercar}
            disabled={zoom >= ZOOM_MAX}
            className="p-2.5 rounded-lg text-white disabled:text-slate-600 active:bg-white/10 transition-colors"
            aria-label="Acercar"
          >
            <ZoomIn size={18} />
          </button>
          <div className="w-px h-6 bg-white/15 mx-1" />
          <button
            onClick={restablecer}
            className="p-2.5 rounded-lg text-white active:bg-white/10 transition-colors"
            aria-label="Ajustar a pantalla"
            title="Ajustar a pantalla"
          >
            <Maximize2 size={16} />
          </button>
        </div>
      )}

    </div>
  );
}