"use client";
import React, { useRef, useState, useEffect } from "react";
import { ZoomIn, ZoomOut, Maximize2, Receipt } from "lucide-react";
import { numeroALetras, hexToRgba } from "@/lib/utils";
import jsPDF from "jspdf";
import { useConfigGlobal, ConfigGlobal, LOGO_GENERICO } from "@/lib/useConfigGlobal";
import DocumentToolbar from "@/components/ui/DocumentToolbar";

interface ReciboProps {
  datos: {
    numero: string; fecha: string; nombre: string; unidad: string;
    valor: number; concepto: string; metodo: string; comprobante: string;
    saldoAnterior: number; email: string;
    fechaTransaccion?: string;
  };
  onClose: () => void;
}

// ── Recibo de caja: UN solo diseño (estilos inline) que se usa en pantalla,
// impresión y PDF. Así no pueden desalinearse entre sí. Colores del conjunto
// tomados de config.colorAcento (Configuración › Apariencia). ──────────────

const IconoCirculo = ({ color, children }: { color: string; children: React.ReactNode }) => (
  <div style={{ width: 42, height: 42, borderRadius: "50%", background: hexToRgba(color, 0.12), display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
    {children}
  </div>
);

const SvgIcono = ({ color, children }: { color: string; children: React.ReactNode }) => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

// Hojas decorativas de fondo (esquina superior izquierda o derecha)
const Hojas = ({ color, derecha = false }: { color: string; derecha?: boolean }) => (
  <svg
    width="170" height="120" viewBox="0 0 170 120" aria-hidden="true"
    style={{ position: "absolute", top: 0, left: derecha ? undefined : 0, right: derecha ? 0 : undefined, opacity: 0.12, pointerEvents: "none", transform: derecha ? "scaleX(-1)" : undefined }}
  >
    <path d="M0 120 C 20 60, 70 20, 160 0 C 150 60, 100 110, 0 120 Z" fill={color} />
    <path d="M20 120 C 60 95, 95 90, 130 70 C 115 105, 75 120, 20 120 Z" fill={color} />
  </svg>
);

const Casilla = ({ marcada, color }: { marcada: boolean; color: string }) => (
  <div style={{ width: 15, height: 15, borderRadius: 3, border: `1.5px solid ${marcada ? color : "#94a3b8"}`, background: marcada ? color : "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
    {marcada && (
      <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="M2.5 6.2l2.3 2.3L9.5 3.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )}
  </div>
);

const ReciboDocumento = ({ datos, config }: { datos: any; config: ConfigGlobal }) => {
  const acento = config.colorAcento;
  const oscuro = "#0f172a";
  const apagado = "#64748b";
  const borde = `1px solid ${hexToRgba(acento, 0.35)}`;

  const saldoAnterior = Number(datos.saldoAnterior) || 0;
  const abonoRealizado = Number(datos.valor) || 0;
  const nuevoSaldoRaw = saldoAnterior - abonoRealizado;
  const esSaldoAFavor = nuevoSaldoRaw < 0;
  const colorPendiente = esSaldoAFavor ? acento : "#e11d48";
  const cargos = datos.concepto.includes("||") ? datos.concepto.split("||") : [datos.concepto];
  const ciudad = (config.ciudad || "Soacha").split(",")[0].trim();
  const lineasPie = config.textoPieRecibo.split("\n").filter(Boolean);
  const esEfectivo = datos.metodo === "Efectivo";

  const lbl = { fontSize: 8.5, fontWeight: 900, letterSpacing: "0.06em", textTransform: "uppercase", color: oscuro, marginRight: 8, whiteSpace: "nowrap" } as const;
  const caja = { border: borde, borderRadius: 10, overflow: "hidden", marginTop: 10 } as const;

  // Espacio de firma: si hay imagen configurada la muestra, si no queda en blanco.
  const bloqueFirma = (url: string | null, etiqueta: string) => (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", minWidth: 0 }}>
      <div style={{ height: 100, width: "100%", display: "flex", alignItems: "flex-end", justifyContent: "center", marginBottom: 4 }}>
        {url && <img src={url} alt={etiqueta} style={{ maxHeight: 100, maxWidth: "100%", objectFit: "contain" }} />}
      </div>
      <div style={{ width: "100%", borderTop: `1.5px solid ${oscuro}`, paddingTop: 6, textAlign: "center", fontSize: 9, fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.08em", color: apagado, fontStyle: "italic" }}>
        {etiqueta}
      </div>
    </div>
  );

  return (
    <div style={{ width: 896, boxSizing: "border-box", background: "#fff", fontFamily: "Arial, Helvetica, sans-serif", color: oscuro, border: borde, borderRadius: 14, overflow: "hidden", position: "relative", fontSize: 11, lineHeight: 1.3 }}>

      {/* ENCABEZADO */}
      <div style={{ position: "relative", background: `linear-gradient(180deg, ${hexToRgba(acento, 0.1)} 0%, #ffffff 100%)`, padding: "22px 36px 18px", display: "flex", alignItems: "center", gap: 16 }}>
        <Hojas color={acento} />
        <Hojas color={acento} derecha />

        <div style={{ width: 170, flexShrink: 0, position: "relative", zIndex: 1 }}>
          <img src={config.logoUrl} alt="Logo" style={{ width: "100%", maxHeight: 130, objectFit: "contain", display: "block" }} />
        </div>

        <div style={{ flex: 1, textAlign: "center", padding: "0 12px", position: "relative", zIndex: 1 }}>
          <div style={{ fontWeight: 900, fontSize: 12.5, textTransform: "uppercase", marginBottom: 2 }}>{config.nombreConjunto}</div>
          <div style={{ fontWeight: 900, fontSize: 11, textTransform: "uppercase", marginBottom: 6 }}>NIT. {config.nit}</div>
          <div style={{ color: apagado, fontSize: 10, fontWeight: 700 }}>{config.direccion}</div>
          {config.telefono && <div style={{ color: apagado, fontSize: 10, fontWeight: 700 }}>Celular: {config.telefono}</div>}
          {lineasPie.map((linea, i) => (
            <div key={i} style={{ color: apagado, fontSize: 10, fontWeight: 700 }}>{linea}</div>
          ))}
          {config.email && <div style={{ color: apagado, fontSize: 10, fontWeight: 700 }}>E-MAIL: {config.email}</div>}
        </div>

        <div style={{ width: 210, flexShrink: 0, position: "relative", zIndex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ background: acento, color: "#fff", borderRadius: 999, padding: "9px 12px", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontWeight: 900, fontSize: 11.5, letterSpacing: "0.06em", textTransform: "uppercase" }}>
            <SvgIcono color="#fff">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6M8 13h8M8 17h8" />
            </SvgIcono>
            Recibo de Caja
          </div>
          <div style={{ background: "#fff", border: borde, borderRadius: 12, padding: "10px 8px", textAlign: "center" }}>
            <div style={{ fontSize: 27, fontWeight: 900, color: acento, lineHeight: 1, whiteSpace: "nowrap" }}>Nº {datos.numero}</div>
          </div>
        </div>
      </div>

      <div style={{ padding: "16px 36px 0" }}>

        {/* CIUDAD / FECHA  ·  VALOR / UNIDAD */}
        <div style={{ border: borde, borderRadius: 10, display: "flex", overflow: "hidden" }}>
          <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 14, padding: "12px 16px" }}>
            <IconoCirculo color={acento}>
              <SvgIcono color={acento}>
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </SvgIcono>
            </IconoCirculo>
            <div>
              <div style={{ ...lbl, marginRight: 0, fontSize: 8.5, color: apagado }}>Ciudad y fecha:</div>
              <div style={{ fontWeight: 900, fontSize: 15, textTransform: "uppercase", marginTop: 2 }}>{ciudad}, {datos.fecha}</div>
            </div>
          </div>
          <div style={{ width: 270, borderLeft: borde, background: hexToRgba(acento, 0.06), padding: "10px 16px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={lbl}>Valor:</span>
              <span style={{ fontWeight: 900, fontSize: 21, color: acento, fontVariantNumeric: "tabular-nums" }}>${abonoRealizado.toLocaleString("es-CO")}</span>
            </div>
            <div style={{ borderTop: borde, paddingTop: 6, display: "flex", alignItems: "center" }}>
              <span style={lbl}>Unidad:</span>
              <span style={{ fontWeight: 900, fontSize: 13, textTransform: "uppercase" }}>{datos.unidad}</span>
            </div>
          </div>
        </div>

        {/* RECIBIDO DE */}
        <div style={{ ...caja, marginTop: 10, display: "flex", alignItems: "center", gap: 14, padding: "12px 16px" }}>
          <IconoCirculo color={acento}>
            <SvgIcono color={acento}>
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
            </SvgIcono>
          </IconoCirculo>
          <div>
            <div style={{ ...lbl, marginRight: 0, color: apagado }}>Recibido de:</div>
            <div style={{ fontWeight: 900, fontSize: 15, textTransform: "uppercase", marginTop: 2 }}>{datos.nombre}</div>
          </div>
        </div>

        {/* LA SUMA DE */}
        <div style={{ ...caja, display: "flex", alignItems: "center", gap: 14, padding: "12px 16px" }}>
          <IconoCirculo color={acento}>
            <SvgIcono color={acento}>
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6M8 13h8M8 17h8" />
            </SvgIcono>
          </IconoCirculo>
          <div style={{ minWidth: 0 }}>
            <div style={{ ...lbl, marginRight: 0, color: apagado }}>La suma de:</div>
            <div style={{ fontWeight: 700, fontStyle: "italic", textTransform: "uppercase", fontSize: 11.5, marginTop: 2 }}>{numeroALetras(datos.valor)}</div>
          </div>
        </div>

        {/* DETALLE DE CONCEPTOS */}
        <div style={caja}>
          <div style={{ padding: "9px 16px", background: hexToRgba(acento, 0.12), fontSize: 10, fontWeight: 900, letterSpacing: "0.14em", textTransform: "uppercase", color: oscuro }}>
            Detalle de conceptos pagados
          </div>
          <div style={{ padding: "4px 16px" }}>
            {cargos.map((cargo: string, idx: number) => {
              const parts = cargo.split("|");
              return (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "8px 0", borderTop: idx === 0 ? "none" : `1px dotted ${hexToRgba(acento, 0.4)}`, textTransform: "uppercase", fontWeight: 700, fontSize: 11 }}>
                  <span style={{ color: "#334155", flex: 1 }}>{parts[0] || "Pago"}</span>
                  <span style={{ color: oscuro, fontWeight: 900, fontVariantNumeric: "tabular-nums" }}>{parts[1] || ""}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* MÉTODO DE PAGO */}
        <div style={{ ...caja, display: "flex", alignItems: "center", gap: 36, padding: "10px 16px", background: hexToRgba(acento, 0.05), fontSize: 10, fontWeight: 900 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Casilla marcada={esEfectivo} color={acento} />
            <span>EFECTIVO</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Casilla marcada={!esEfectivo} color={acento} />
            <span>TRANSFERENCIA</span>
          </div>
          <div style={{ flex: 1, textAlign: "right", fontSize: 9, color: apagado, fontStyle: "italic", fontWeight: 700 }}>
            Ref: {datos.comprobante || "N/A"}
            {datos.fechaTransaccion && <span style={{ color: "#475569", marginLeft: 8 }}>• Fecha Trx: {datos.fechaTransaccion}</span>}
          </div>
        </div>

        {/* SALDOS */}
        <div style={{ ...caja, display: "flex", alignItems: "stretch", padding: "16px 12px" }}>
          <div style={{ flex: 1, textAlign: "center" }}>
            <div style={{ fontSize: 8.5, fontWeight: 900, letterSpacing: "0.12em", textTransform: "uppercase", color: oscuro, marginBottom: 6 }}>Saldo anterior</div>
            <div style={{ fontWeight: 900, fontSize: 16, fontVariantNumeric: "tabular-nums" }}>${Math.abs(saldoAnterior).toLocaleString("es-CO")}</div>
          </div>
          <div style={{ width: 1, background: hexToRgba(acento, 0.35) }} />
          <div style={{ flex: 1, textAlign: "center" }}>
            <div style={{ fontSize: 8.5, fontWeight: 900, letterSpacing: "0.12em", textTransform: "uppercase", color: acento, marginBottom: 6 }}>Abono realizado</div>
            <div style={{ fontWeight: 900, fontSize: 16, color: acento, fontVariantNumeric: "tabular-nums" }}>${abonoRealizado.toLocaleString("es-CO")}</div>
          </div>
          <div style={{ width: 1, background: hexToRgba(acento, 0.35) }} />
          <div style={{ flex: 1, textAlign: "center" }}>
            <div style={{ fontSize: 8.5, fontWeight: 900, letterSpacing: "0.12em", textTransform: "uppercase", color: colorPendiente, marginBottom: 6 }}>
              {esSaldoAFavor ? "Saldo a favor" : "Saldo pendiente"}
            </div>
            <div style={{ fontWeight: 900, fontSize: 18, color: colorPendiente, fontStyle: "italic", fontVariantNumeric: "tabular-nums" }}>${Math.abs(nuevoSaldoRaw).toLocaleString("es-CO")}</div>
          </div>
        </div>

        {/* FIRMAS — el espacio es grande; si no se subió imagen, queda en blanco */}
        <div style={{ display: "flex", gap: 56, padding: "22px 12px 26px" }}>
          {bloqueFirma(config.firmaAdministracionUrl, "Firma Administración")}
          {bloqueFirma(config.firmaContadorUrl, "Firma Contador")}
        </div>
      </div>
    </div>
  );
};

export default function ReciboCaja({ datos, onClose }: ReciboProps) {
  const { config } = useConfigGlobal();
  const printRef = useRef<HTMLDivElement>(null);
  const ANCHO_RECIBO = 896; // mismo ancho que max-w-4xl, así desktop queda idéntico

  // ── ZOOM (se activa siempre que el recibo de 896px no quepa completo en
  // la pantalla; en monitores de escritorio donde sí cabe, queda igual que antes) ──
  const [zoom, setZoom] = useState(1);
  const [zoomAjuste, setZoomAjuste] = useState(1); // el "100%" real para esta pantalla
  const [necesitaZoom, setNecesitaZoom] = useState(false);
  const [altoRecibo, setAltoRecibo] = useState(0);

  useEffect(() => {
    function calcularAjuste() {
      const MARGEN = 24; // 12px a cada lado, para que no quede pegado al borde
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

  // Mide el alto real (sin escalar) del recibo, para reservarle al contenedor
  // exactamente alto*zoom de espacio y que no queden huecos ni recortes.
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
      .map(s => s.outerHTML).join("");

  const baseStyles = `
    @page { size: letter; margin: 15mm; }
    body { background: white !important; margin: 0; padding: 0; font-family: sans-serif; }
    .print-wrap { width: 100%; height: auto; }
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  `;

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;
    // Se imprime en una PESTAÑA NUEVA (en vez de un iframe oculto en esta
    // misma pestaña) para que el diálogo/spooler de impresión no congele el
    // hilo de JS de la app. Así el modal del recibo sigue respondiendo al
    // instante (botón de cerrar, etc.) aunque el equipo tarde en procesar
    // la impresión.
    const html = `<html><head><meta charset="utf-8" /><base href="${window.location.origin}/" /><title>RC-${datos.numero}</title>${getStyles()}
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
    // Si el navegador bloquea la ventana emergente, se avisa en consola;
    // el usuario puede permitir popups para este sitio y reintentar.
    if (!ventana) console.warn("El navegador bloqueó la ventana de impresión (popup).");
    // Se libera el objeto URL cuando la ventana ya no lo necesita.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const handleGuardarPDF = async () => {
    const nombreArchivo = `RC-${datos.numero}_${datos.unidad.replace(/\s/g, "")}`;
    try {
      // Renderizar ReciboDocumento (estilos inline fijos 896px) en div oculto,
      // igual que hace PortalEstadoCuenta, para que el PDF sea siempre consistente
      const container = document.createElement("div");
      container.style.cssText = "position:fixed;left:-9999px;top:0;width:896px;background:#fff;";
      document.body.appendChild(container);

      const { createRoot } = await import("react-dom/client");
      const { flushSync } = await import("react-dom");
      const root = createRoot(container);
      flushSync(() => { root.render(<ReciboDocumento datos={datos} config={config} />); });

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
      const yOffset = imgH < (pageH - margin * 2) ? (pageH - imgH) / 2 : margin;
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
    `Unidad: ${datos.unidad}`,
    `Concepto: ${datos.concepto.replace(/\|\|/g, " · ")}`,
    `Valor: $${Number(datos.valor).toLocaleString()}`,
    `Fecha: ${datos.fecha}`,
  ].join("\n");

  return (
    <div className="fixed inset-0 bg-[#111114]/90 backdrop-blur-md z-[500] flex flex-col items-center overflow-y-auto no-scrollbar p-3 sm:p-6 md:p-8">

      {/* BARRA DE ACCIONES (tema oscuro + color de acento) */}
      <DocumentToolbar
        acento={config.colorAcento}
        icon={<Receipt size={17} />}
        titulo="Recibo de Caja"
        subtitulo={`RC-${datos.numero} · ${datos.unidad}`}
        onPrint={handlePrint}
        onGuardarPDF={handleGuardarPDF}
        onClose={onClose}
        compartirDatos={{
          titulo: `Recibo de Caja RC-${datos.numero}`,
          resumen: resumenCompartir,
          email: datos.email,
        }}
      />

      {/* RECIBO VISIBLE EN PANTALLA — ancho de diseño fijo (896px), igual en cualquier dispositivo.
          En móvil se reduce con transform: scale (no con CSS responsivo), por eso se ve idéntico
          al de escritorio, solo en miniatura, y el usuario puede acercar con los botones de zoom. */}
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
                <ReciboDocumento datos={datos} config={config} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CONTROLES DE ZOOM — solo cuando el recibo no cabe completo a 100% en la pantalla */}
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