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
// impresión y PDF. Paleta FIJA del diseño de referencia (no usa el color de
// acento). Fuente: la misma que usa la app (Plus Jakarta Sans, vía --font-jakarta). ──

const FUENTE = "var(--font-jakarta), 'Plus Jakarta Sans', Arial, sans-serif";

const PALETA = {
  fondoCabecera: "#eef8f3",
  fondoPagina: "#f6fbf9",
  borde: "#cfe5dc",
  tituloNit: "#10455d",
  textoSuave: "#4a6572",
  verdePastilla: "#2f8a5f",
  verdeNumero: "#04594a",
  verdeValor: "#037249",
  textoOscuro: "#0b2636",
  etiqueta: "#4f6a75",
  iconoFondo: "#dfefe7",
  iconoTrazo: "#5f8a7e",
  cabeceraConceptos: "#e9f5f0",
  tituloConceptos: "#0a4a4a",
  filaTexto: "#274653",
  filaMonto: "#0f2f3d",
  separador: "#d5e8e1",
  metodoFondo: "#eff7f3",
  casilla: "#0a6d5f",
  saldoEtiqueta: "#0c5949",
  saldoValor: "#0b4f45",
  abono: "#007347",
  pendiente: "#e72957",
  firmaEtiqueta: "#6b8496",
  firmaLinea: "#4e6577",
  hoja: "#b4d8c4",
};

const IconoCirculo = ({ children }: { children: React.ReactNode }) => (
  <div style={{ width: 38, height: 38, borderRadius: "50%", background: PALETA.iconoFondo, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
    {children}
  </div>
);

const SvgIcono = ({ children, color = PALETA.iconoTrazo, size = 18 }: { children: React.ReactNode; color?: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

// Hojas decorativas en las esquinas (cabecera y pie)
const Hojas = ({ posicion }: { posicion: "arriba-izq" | "arriba-der" | "abajo-izq" | "abajo-der" }) => {
  const arriba = posicion.startsWith("arriba");
  const derecha = posicion.endsWith("der");
  return (
    <svg
      width="130" height="112" viewBox="0 0 150 120" aria-hidden="true"
      style={{
        position: "absolute",
        top: arriba ? 0 : undefined,
        bottom: arriba ? undefined : 0,
        left: derecha ? undefined : 0,
        right: derecha ? 0 : undefined,
        transform: `${derecha ? "scaleX(-1)" : ""} ${arriba ? "" : "scaleY(-1)"}`.trim() || undefined,
        opacity: 0.55,
        pointerEvents: "none",
      }}
    >
      <path d="M0 0 C 45 6, 100 26, 146 4 C 136 44, 92 80, 14 96 C 24 60, 14 24, 0 0 Z" fill={PALETA.hoja} />
      <path d="M8 110 C 36 84, 70 76, 104 88 C 90 106, 52 118, 8 110 Z" fill={PALETA.hoja} opacity="0.75" />
    </svg>
  );
};

const Casilla = ({ marcada }: { marcada: boolean }) => (
  <div style={{ width: 14, height: 14, borderRadius: 3, border: `1.5px solid ${marcada ? PALETA.casilla : "#7f9aa3"}`, background: marcada ? PALETA.casilla : "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
    {marcada && (
      <svg width="9" height="9" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="M2.5 6.2l2.3 2.3L9.5 3.5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )}
  </div>
);

const ReciboDocumento = ({ datos, config }: { datos: any; config: ConfigGlobal }) => {
  const P = PALETA;
  const borde = `1px solid ${P.borde}`;

  const saldoAnterior = Number(datos.saldoAnterior) || 0;
  const abonoRealizado = Number(datos.valor) || 0;
  const nuevoSaldoRaw = saldoAnterior - abonoRealizado;
  const esSaldoAFavor = nuevoSaldoRaw < 0;
  const colorPendiente = esSaldoAFavor ? P.abono : P.pendiente;
  const cargos = datos.concepto.includes("||") ? datos.concepto.split("||") : [datos.concepto];
  const ciudad = (config.ciudad || "Soacha").split(",")[0].trim();
  const lineasPie = config.textoPieRecibo.split("\n").filter(Boolean);
  const esEfectivo = datos.metodo === "Efectivo";

  const etiqueta = { fontSize: 8.5, fontWeight: 500, letterSpacing: "0.05em", textTransform: "uppercase", color: P.etiqueta, marginRight: 7, whiteSpace: "nowrap" } as const;
  const caja = { border: borde, borderRadius: 8, overflow: "hidden", marginTop: 6, background: "#fff" } as const;
  const rotuloSaldo = { fontSize: 7.4, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: P.saldoEtiqueta, marginBottom: 5 } as const;

  // Espacio de firma: si hay imagen configurada la muestra; si no, queda en blanco.
  const bloqueFirma = (url: string | null, texto: string) => (
    <div style={{ width: 262, display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ height: 76, width: "100%", display: "flex", alignItems: "flex-end", justifyContent: "center", marginBottom: 3 }}>
        {url && <img src={url} alt={texto} style={{ maxHeight: 76, maxWidth: "100%", objectFit: "contain" }} />}
      </div>
      <div style={{ width: "100%", borderTop: `1.2px solid ${P.firmaLinea}`, paddingTop: 5, textAlign: "center", fontSize: 7.5, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em", color: P.firmaEtiqueta, fontStyle: "italic" }}>
        {texto}
      </div>
    </div>
  );

  return (
    <div style={{ width: 896, boxSizing: "border-box", background: "#ffffff", fontFamily: FUENTE, color: P.textoOscuro, border: borde, borderRadius: 10, overflow: "hidden", position: "relative", fontSize: 11, lineHeight: 1.3 }}>

      {/* ENCABEZADO */}
      <div style={{ position: "relative", background: `linear-gradient(90deg, ${P.fondoCabecera} 0%, #ffffff 55%, ${P.fondoCabecera} 100%)`, padding: "14px 30px 12px", display: "flex", alignItems: "center", gap: 12, height: 150, boxSizing: "border-box" }}>
        <Hojas posicion="arriba-izq" />
        <Hojas posicion="arriba-der" />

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

        <div style={{ width: 168, flexShrink: 0, position: "relative", zIndex: 1, display: "flex", flexDirection: "column" }}>
          <div style={{ background: P.verdePastilla, color: "#fff", borderRadius: "16px 16px 0 0", padding: "8px 8px", display: "flex", alignItems: "center", justifyContent: "center", gap: 7, fontWeight: 700, fontSize: 11.5, textTransform: "uppercase", letterSpacing: "0.01em" }}>
            <SvgIcono color="#fff" size={15}>
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6M8 13h8M8 17h8" />
            </SvgIcono>
            Recibo de caja
          </div>
          <div style={{ background: "#fff", border: borde, borderTop: "none", borderRadius: "0 0 14px 14px", padding: "8px 6px 10px", textAlign: "center" }}>
            <div style={{ fontSize: 24, fontWeight: 800, color: P.verdeNumero, lineHeight: 1, whiteSpace: "nowrap" }}>Nº {datos.numero}</div>
          </div>
        </div>
      </div>

      <div style={{ padding: "12px 30px 0", position: "relative", zIndex: 1 }}>

        {/* CIUDAD / FECHA  ·  VALOR / UNIDAD */}
        <div style={{ border: borde, borderRadius: 8, display: "flex", overflow: "hidden", background: "#fff" }}>
          <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 12, padding: "7px 14px" }}>
            <IconoCirculo>
              <SvgIcono>
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </SvgIcono>
            </IconoCirculo>
            <div>
              <div style={{ ...etiqueta, marginRight: 0 }}>Ciudad y fecha:</div>
              <div style={{ fontWeight: 700, fontSize: 11.8, textTransform: "uppercase", color: P.textoOscuro, marginTop: 2 }}>{ciudad}, {datos.fecha}</div>
            </div>
          </div>
          <div style={{ width: 220, borderLeft: borde, background: P.fondoCabecera, padding: "7px 14px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 3 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={etiqueta}>Valor:</span>
              <span style={{ fontWeight: 800, fontSize: 16.8, color: P.verdeValor, fontVariantNumeric: "tabular-nums" }}>${abonoRealizado.toLocaleString("es-CO")}</span>
            </div>
            <div style={{ borderTop: borde, paddingTop: 4, display: "flex", alignItems: "center" }}>
              <span style={etiqueta}>Unidad:</span>
              <span style={{ fontWeight: 700, fontSize: 11, textTransform: "uppercase", color: P.textoOscuro }}>{datos.unidad}</span>
            </div>
          </div>
        </div>

        {/* RECIBIDO DE + LA SUMA DE (una sola línea) */}
        <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
          <div style={{ ...caja, marginTop: 0, flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12, padding: "6px 14px" }}>
            <IconoCirculo>
              <SvgIcono>
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
              </SvgIcono>
            </IconoCirculo>
            <div>
              <div style={{ ...etiqueta, marginRight: 0 }}>Recibido de:</div>
              <div style={{ fontWeight: 700, fontSize: 12, textTransform: "uppercase", color: P.textoOscuro, marginTop: 2 }}>{datos.nombre}</div>
            </div>
          </div>

          {/* LA SUMA DE */}
          <div style={{ ...caja, marginTop: 0, flex: 1.35, minWidth: 0, display: "flex", alignItems: "center", gap: 12, padding: "6px 14px" }}>
            <IconoCirculo>
              <SvgIcono>
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6M8 13h8M8 17h8" />
              </SvgIcono>
            </IconoCirculo>
            <div style={{ minWidth: 0 }}>
              <div style={{ ...etiqueta, marginRight: 0 }}>La suma de:</div>
              <div style={{ fontWeight: 500, fontStyle: "italic", textTransform: "uppercase", fontSize: 10.6, color: P.textoOscuro, marginTop: 2 }}>{numeroALetras(datos.valor)}</div>
            </div>
          </div>

        </div>

        {/* DETALLE DE CONCEPTOS */}
        <div style={{ ...caja, marginTop: 8 }}>
          <div style={{ padding: "6px 14px", background: P.cabeceraConceptos, fontSize: 9.9, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: P.tituloConceptos }}>
            Detalle de conceptos pagados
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
            <Casilla marcada={esEfectivo} />
            <span>EFECTIVO</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <Casilla marcada={!esEfectivo} />
            <span>TRANSFERENCIA</span>
          </div>
          <div style={{ flex: 1, textAlign: "right", fontSize: 9, color: P.textoSuave, fontStyle: "italic", fontWeight: 500 }}>
            Ref: {datos.comprobante || "N/A"}
            {datos.fechaTransaccion && <span style={{ marginLeft: 8 }}>• Fecha Trx: {datos.fechaTransaccion}</span>}
          </div>
        </div>
      </div>

      {/* SALDOS + FIRMAS (pie con fondo degradado y hojas) */}
      <div style={{ position: "relative", marginTop: 10, padding: "10px 30px 14px", background: "linear-gradient(180deg, #f2f9f6 0%, #f6fbf9 60%, #eef7f2 100%)", zIndex: 1 }}>
        <div style={{ display: "flex", alignItems: "stretch", padding: "6px 0 10px", position: "relative", zIndex: 1 }}>
          <div style={{ flex: 1, textAlign: "center" }}>
            <div style={rotuloSaldo}>Saldo anterior</div>
            <div style={{ fontWeight: 800, fontSize: 14.4, color: P.saldoValor, fontVariantNumeric: "tabular-nums" }}>${Math.abs(saldoAnterior).toLocaleString("es-CO")}</div>
          </div>
          <div style={{ width: 1, background: P.borde }} />
          <div style={{ flex: 1, textAlign: "center" }}>
            <div style={{ ...rotuloSaldo, color: P.abono }}>Abono realizado</div>
            <div style={{ fontWeight: 800, fontSize: 14.4, color: P.abono, fontVariantNumeric: "tabular-nums" }}>${abonoRealizado.toLocaleString("es-CO")}</div>
          </div>
          <div style={{ width: 1, background: P.borde }} />
          <div style={{ flex: 1, textAlign: "center" }}>
            <div style={{ ...rotuloSaldo, color: colorPendiente }}>{esSaldoAFavor ? "Saldo a favor" : "Saldo pendiente"}</div>
            <div style={{ fontWeight: 800, fontSize: 14.4, color: colorPendiente, fontVariantNumeric: "tabular-nums" }}>${Math.abs(nuevoSaldoRaw).toLocaleString("es-CO")}</div>
          </div>
        </div>

        {/* FIRMAS — si no se subió imagen, el espacio queda en blanco */}
        <div style={{ display: "flex", justifyContent: "center", gap: 84, paddingTop: 10, position: "relative", zIndex: 1 }}>
          {bloqueFirma(config.firmaAdministracionUrl, "Firma Administración")}
          {bloqueFirma(config.firmaContadorUrl, "Firma Contador")}
        </div>

        <Hojas posicion="abajo-izq" />
        <Hojas posicion="abajo-der" />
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