"use client";
import React from "react";
import { Check } from "lucide-react";
import { numeroALetras, hexToRgba } from "@/lib/utils";
import type { ConfigGlobal, EstiloRecibo } from "@/lib/useConfigGlobal";

// ════════════════════════════════════════════════════════════════════════
// CATÁLOGO DE ESTILOS — Recibo de Caja
// ════════════════════════════════════════════════════════════════════════
export const ESTILOS_RECIBO_CAJA: { id: EstiloRecibo; nombre: string; descripcion: string }[] = [
  { id: "clasico", nombre: "Clásico", descripcion: "El diseño original: tabla con bordes marcados y encabezado en tres columnas." },
  { id: "moderno", nombre: "Moderno", descripcion: "Franja de color con el acento de la plataforma y tarjetas redondeadas." },
  { id: "minimalista", nombre: "Minimalista", descripcion: "Líneas finas, mucho espacio en blanco y tipografía ligera." },
  { id: "corporativo", nombre: "Corporativo", descripcion: "Marco de doble línea y estructura tipo factura formal." },
  { id: "elegante", nombre: "Elegante", descripcion: "Fondo marfil, tipografía espaciada y sello circular." },
];

interface DatosRecibo {
  numero: string; fecha: string; nombre: string; unidad: string;
  valor: number; concepto: string; metodo: string; comprobante: string;
  saldoAnterior: number; email?: string; fechaTransaccion?: string;
}
interface EstiloProps { datos: DatosRecibo; config: ConfigGlobal }

function useDerivados(datos: DatosRecibo) {
  const saldoAnterior = Number(datos.saldoAnterior) || 0;
  const abonoRealizado = Number(datos.valor) || 0;
  const nuevoSaldoRaw = saldoAnterior - abonoRealizado;
  const esSaldoAFavor = nuevoSaldoRaw < 0;
  const cargos = datos.concepto.includes("||") ? datos.concepto.split("||") : [datos.concepto];
  return { saldoAnterior, abonoRealizado, nuevoSaldoRaw, esSaldoAFavor, cargos };
}

const ANCHO = 896;

// ────────────────────────────────────────────────────────────────────────
// MODERNO
// ────────────────────────────────────────────────────────────────────────
const ReciboModerno = ({ datos, config }: EstiloProps) => {
  const { saldoAnterior, abonoRealizado, nuevoSaldoRaw, esSaldoAFavor, cargos } = useDerivados(datos);
  const acento = config.colorAcento || "#10b981";
  return (
    <div style={{ width: ANCHO, background: "#fff", fontFamily: "Arial, sans-serif", color: "#1e293b", boxSizing: "border-box", borderRadius: 20, overflow: "hidden", boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
      <div style={{ background: acento, padding: "28px 40px", display: "flex", alignItems: "center", gap: 16, color: "#fff" }}>
        <div style={{ width: 64, height: 64, borderRadius: 16, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, padding: 6, boxSizing: "border-box" }}>
          <img src={config.logoUrl} alt="Logo" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 900, fontSize: 15, textTransform: "uppercase", letterSpacing: 0.3 }}>{config.nombreConjunto}</div>
          <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.9 }}>NIT. {config.nit} · {config.direccion}</div>
        </div>
        <div style={{ background: "rgba(255,255,255,0.18)", borderRadius: 14, padding: "10px 20px", textAlign: "center" }}>
          <div style={{ fontSize: 8, fontWeight: 900, textTransform: "uppercase", letterSpacing: 1.5, opacity: 0.85 }}>Recibo de Caja</div>
          <div style={{ fontSize: 22, fontWeight: 900 }}>Nº {datos.numero}</div>
        </div>
      </div>

      <div style={{ padding: "28px 40px 36px" }}>
        <div style={{ display: "flex", gap: 14, marginBottom: 14 }}>
          <div style={{ flex: 1, background: "#f8fafc", borderRadius: 14, padding: "12px 18px" }}>
            <div style={{ fontSize: 8, fontWeight: 900, color: "#94a3b8", textTransform: "uppercase", letterSpacing: 1 }}>Ciudad y fecha</div>
            <div style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase" }}>Soacha, {datos.fecha}</div>
          </div>
          <div style={{ flex: 1, background: hexToRgba(acento, 0.1), borderRadius: 14, padding: "12px 18px" }}>
            <div style={{ fontSize: 8, fontWeight: 900, color: acento, textTransform: "uppercase", letterSpacing: 1 }}>Valor</div>
            <div style={{ fontSize: 19, fontWeight: 900, color: acento }}>${datos.valor.toLocaleString("es-CO")}</div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 14, marginBottom: 14 }}>
          <div style={{ flex: 2, background: "#f8fafc", borderRadius: 14, padding: "12px 18px" }}>
            <div style={{ fontSize: 8, fontWeight: 900, color: "#94a3b8", textTransform: "uppercase", letterSpacing: 1 }}>Recibido de</div>
            <div style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase" }}>{datos.nombre}</div>
          </div>
          <div style={{ flex: 1, background: "#f8fafc", borderRadius: 14, padding: "12px 18px" }}>
            <div style={{ fontSize: 8, fontWeight: 900, color: "#94a3b8", textTransform: "uppercase", letterSpacing: 1 }}>Unidad</div>
            <div style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase" }}>{datos.unidad}</div>
          </div>
        </div>

        <div style={{ borderRadius: 14, border: "1px solid #f1f5f9", padding: "12px 18px", marginBottom: 14, fontStyle: "italic", fontSize: 10, fontWeight: 700 }}>
          <span style={{ fontStyle: "normal", fontWeight: 900, textTransform: "uppercase", fontSize: 8, color: "#94a3b8", marginRight: 6 }}>La suma de:</span>
          <span style={{ textTransform: "uppercase" }}>{numeroALetras(datos.valor)}</span>
        </div>

        <div style={{ marginBottom: 18 }}>
          <div style={{ fontSize: 8, fontWeight: 900, color: "#94a3b8", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 8 }}>Detalle de conceptos pagados</div>
          {cargos.map((cargo: string, idx: number) => {
            const parts = cargo.split("|");
            return (
              <div key={idx} style={{ display: "flex", justifyContent: "space-between", background: idx % 2 === 0 ? "#f8fafc" : "#fff", borderRadius: 10, padding: "8px 14px", marginBottom: 4, textTransform: "uppercase", fontWeight: 700, fontSize: 10 }}>
                <span style={{ color: "#475569" }}>{parts[0] || "Pago"}</span>
                <span style={{ color: "#0f172a", fontWeight: 900 }}>{parts[1] || ""}</span>
              </div>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, background: datos.metodo === "Efectivo" ? hexToRgba(acento, 0.12) : "#f8fafc", borderRadius: 999, padding: "8px 18px", fontSize: 9, fontWeight: 900, color: datos.metodo === "Efectivo" ? acento : "#94a3b8" }}>
            {datos.metodo === "Efectivo" && <Check size={12} />} EFECTIVO
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, background: datos.metodo !== "Efectivo" ? hexToRgba(acento, 0.12) : "#f8fafc", borderRadius: 999, padding: "8px 18px", fontSize: 9, fontWeight: 900, color: datos.metodo !== "Efectivo" ? acento : "#94a3b8" }}>
            {datos.metodo !== "Efectivo" && <Check size={12} />} TRANSFERENCIA
          </div>
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "flex-end", fontSize: 8, color: "#94a3b8", fontStyle: "italic", fontWeight: 700 }}>
            Ref: {datos.comprobante || "N/A"}{datos.fechaTransaccion && ` • Fecha Trx: ${datos.fechaTransaccion}`}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", background: "#0f172a", borderRadius: 16, padding: "16px 32px", marginBottom: 36 }}>
          <div style={{ textAlign: "center", flex: 1 }}>
            <div style={{ fontSize: 7, fontWeight: 900, color: "#94a3b8", textTransform: "uppercase", letterSpacing: 1 }}>Saldo Anterior</div>
            <div style={{ fontSize: 14, fontWeight: 900, color: "#fff" }}>${Math.abs(saldoAnterior).toLocaleString("es-CO")}</div>
          </div>
          <div style={{ textAlign: "center", flex: 1 }}>
            <div style={{ fontSize: 7, fontWeight: 900, color: "#6ee7b7", textTransform: "uppercase", letterSpacing: 1 }}>Abono</div>
            <div style={{ fontSize: 14, fontWeight: 900, color: "#6ee7b7" }}>${abonoRealizado.toLocaleString("es-CO")}</div>
          </div>
          <div style={{ textAlign: "center", flex: 1 }}>
            <div style={{ fontSize: 7, fontWeight: 900, color: esSaldoAFavor ? "#6ee7b7" : "#fda4af", textTransform: "uppercase", letterSpacing: 1 }}>
              {esSaldoAFavor ? "Saldo a Favor" : "Saldo Pendiente"}
            </div>
            <div style={{ fontSize: 15, fontWeight: 900, color: esSaldoAFavor ? "#6ee7b7" : "#fda4af" }}>${Math.abs(nuevoSaldoRaw).toLocaleString("es-CO")}</div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", gap: 80 }}>
          <div style={{ flex: 1, borderTop: "1px dashed #cbd5e1", paddingTop: 6, fontSize: 8, fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", textAlign: "center" }}>Firma Administración</div>
          <div style={{ flex: 1, borderTop: "1px dashed #cbd5e1", paddingTop: 6, fontSize: 8, fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", textAlign: "center" }}>Firma Contador</div>
        </div>
      </div>
    </div>
  );
};

// ────────────────────────────────────────────────────────────────────────
// MINIMALISTA
// ────────────────────────────────────────────────────────────────────────
const ReciboMinimalista = ({ datos, config }: EstiloProps) => {
  const { saldoAnterior, abonoRealizado, nuevoSaldoRaw, esSaldoAFavor, cargos } = useDerivados(datos);
  const line = { borderBottom: "1px solid #e2e8f0" };
  return (
    <div style={{ width: ANCHO, background: "#fff", fontFamily: "Arial, sans-serif", color: "#334155", padding: "44px 56px", boxSizing: "border-box", fontWeight: 400 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", paddingBottom: 20, ...line }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <img src={config.logoUrl} alt="Logo" style={{ width: 44, height: 44, objectFit: "contain" }} />
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#0f172a" }}>{config.nombreConjunto}</div>
            <div style={{ fontSize: 9, color: "#94a3b8" }}>NIT {config.nit} · {config.direccion}</div>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 8, letterSpacing: 2, color: "#94a3b8", textTransform: "uppercase" }}>Recibo de Caja</div>
          <div style={{ fontSize: 20, fontWeight: 300, color: "#0f172a" }}>Nº {datos.numero}</div>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", padding: "18px 0", ...line }}>
        <div>
          <div style={{ fontSize: 8, letterSpacing: 1.5, color: "#94a3b8", textTransform: "uppercase", marginBottom: 3 }}>Ciudad y fecha</div>
          <div style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase" }}>Soacha, {datos.fecha}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 8, letterSpacing: 1.5, color: "#94a3b8", textTransform: "uppercase", marginBottom: 3 }}>Valor</div>
          <div style={{ fontSize: 20, fontWeight: 300, color: "#059669" }}>${datos.valor.toLocaleString("es-CO")}</div>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", padding: "18px 0", ...line }}>
        <div>
          <div style={{ fontSize: 8, letterSpacing: 1.5, color: "#94a3b8", textTransform: "uppercase", marginBottom: 3 }}>Recibido de</div>
          <div style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase" }}>{datos.nombre}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 8, letterSpacing: 1.5, color: "#94a3b8", textTransform: "uppercase", marginBottom: 3 }}>Unidad</div>
          <div style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase" }}>{datos.unidad}</div>
        </div>
      </div>

      <div style={{ padding: "16px 0", fontSize: 10, fontStyle: "italic", ...line }}>
        <span style={{ fontStyle: "normal", fontSize: 8, letterSpacing: 1.5, color: "#94a3b8", textTransform: "uppercase", marginRight: 8 }}>La suma de</span>
        <span style={{ textTransform: "uppercase" }}>{numeroALetras(datos.valor)}</span>
      </div>

      <div style={{ padding: "16px 0", ...line }}>
        <div style={{ fontSize: 8, letterSpacing: 1.5, color: "#94a3b8", textTransform: "uppercase", marginBottom: 10 }}>Detalle de conceptos pagados</div>
        {cargos.map((cargo: string, idx: number) => {
          const parts = cargo.split("|");
          return (
            <div key={idx} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", fontSize: 10.5, textTransform: "uppercase" }}>
              <span style={{ color: "#64748b" }}>{parts[0] || "Pago"}</span>
              <span style={{ color: "#0f172a", fontWeight: 700 }}>{parts[1] || ""}</span>
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 0", fontSize: 9, fontWeight: 700, color: "#64748b", ...line }}>
        <span>{datos.metodo === "Efectivo" ? "● EFECTIVO" : "○ EFECTIVO"} &nbsp;&nbsp; {datos.metodo !== "Efectivo" ? "● TRANSFERENCIA" : "○ TRANSFERENCIA"}</span>
        <span style={{ fontStyle: "italic", color: "#94a3b8", fontWeight: 400 }}>Ref: {datos.comprobante || "N/A"}{datos.fechaTransaccion && ` · ${datos.fechaTransaccion}`}</span>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", padding: "24px 0 36px" }}>
        <div>
          <div style={{ fontSize: 8, letterSpacing: 1.5, color: "#94a3b8", textTransform: "uppercase" }}>Saldo anterior</div>
          <div style={{ fontSize: 13, fontWeight: 300 }}>${Math.abs(saldoAnterior).toLocaleString("es-CO")}</div>
        </div>
        <div>
          <div style={{ fontSize: 8, letterSpacing: 1.5, color: "#94a3b8", textTransform: "uppercase" }}>Abono</div>
          <div style={{ fontSize: 13, fontWeight: 300, color: "#059669" }}>${abonoRealizado.toLocaleString("es-CO")}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 8, letterSpacing: 1.5, color: "#94a3b8", textTransform: "uppercase" }}>{esSaldoAFavor ? "Saldo a favor" : "Saldo pendiente"}</div>
          <div style={{ fontSize: 15, fontWeight: 300, color: esSaldoAFavor ? "#059669" : "#e11d48" }}>${Math.abs(nuevoSaldoRaw).toLocaleString("es-CO")}</div>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", gap: 100 }}>
        <div style={{ flex: 1, borderTop: "1px solid #cbd5e1", paddingTop: 6, fontSize: 8, letterSpacing: 1.5, color: "#94a3b8", textTransform: "uppercase", textAlign: "center" }}>Firma Administración</div>
        <div style={{ flex: 1, borderTop: "1px solid #cbd5e1", paddingTop: 6, fontSize: 8, letterSpacing: 1.5, color: "#94a3b8", textTransform: "uppercase", textAlign: "center" }}>Firma Contador</div>
      </div>
    </div>
  );
};

// ────────────────────────────────────────────────────────────────────────
// CORPORATIVO
// ────────────────────────────────────────────────────────────────────────
const ReciboCorporativo = ({ datos, config }: EstiloProps) => {
  const { saldoAnterior, abonoRealizado, nuevoSaldoRaw, esSaldoAFavor, cargos } = useDerivados(datos);
  const cell = { border: "1px solid #0f172a", padding: "8px 12px" };
  return (
    <div style={{ width: ANCHO, background: "#fff", fontFamily: "Georgia, 'Times New Roman', serif", color: "#1e293b", boxSizing: "border-box", padding: 12 }}>
      <div style={{ border: "3px double #0f172a", padding: "26px 40px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <img src={config.logoUrl} alt="Logo" style={{ width: 90, height: "auto" }} />
          <div style={{ fontSize: 7, fontWeight: 700, letterSpacing: 2, border: "1px solid #0f172a", padding: "3px 10px" }}>ORIGINAL</div>
        </div>
        <div style={{ textAlign: "center", borderBottom: "2px solid #0f172a", paddingBottom: 14, marginBottom: 4 }}>
          <div style={{ fontSize: 15, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>{config.nombreConjunto}</div>
          <div style={{ fontSize: 10, fontWeight: 700 }}>NIT. {config.nit}</div>
          <div style={{ fontSize: 9.5, color: "#475569" }}>{config.direccion}{config.telefono ? ` · Tel: ${config.telefono}` : ""}</div>
        </div>
        <div style={{ textAlign: "center", padding: "14px 0 18px" }}>
          <div style={{ display: "inline-block", border: "1px solid #0f172a", padding: "8px 30px" }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase" }}>Recibo de Caja Nº {datos.numero}</div>
          </div>
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11, marginBottom: 4 }}>
          <tbody>
            <tr>
              <td style={{ ...cell, width: "60%" }}><b style={{ fontSize: 8, textTransform: "uppercase" }}>Ciudad y fecha:</b> Soacha, {datos.fecha}</td>
              <td style={{ ...cell, textAlign: "right" }}><b style={{ fontSize: 8, textTransform: "uppercase" }}>Valor:</b> <span style={{ fontSize: 15, fontWeight: 700 }}>${datos.valor.toLocaleString("es-CO")}</span></td>
            </tr>
            <tr>
              <td style={cell}><b style={{ fontSize: 8, textTransform: "uppercase" }}>Recibido de:</b> {datos.nombre}</td>
              <td style={cell}><b style={{ fontSize: 8, textTransform: "uppercase" }}>Unidad:</b> {datos.unidad}</td>
            </tr>
            <tr>
              <td style={{ ...cell }} colSpan={2}><b style={{ fontSize: 8, textTransform: "uppercase" }}>La suma de:</b> <i style={{ textTransform: "uppercase" }}>{numeroALetras(datos.valor)}</i></td>
            </tr>
            <tr>
              <td style={{ ...cell, verticalAlign: "top" }} colSpan={2}>
                <b style={{ fontSize: 8, textTransform: "uppercase", display: "block", marginBottom: 6 }}>Por concepto de:</b>
                {cargos.map((cargo: string, idx: number) => {
                  const parts = cargo.split("|");
                  return (
                    <div key={idx} style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, padding: "3px 0", borderBottom: idx < cargos.length - 1 ? "1px dotted #cbd5e1" : "none" }}>
                      <span>{parts[0] || "Pago"}</span><span style={{ fontWeight: 700 }}>{parts[1] || ""}</span>
                    </div>
                  );
                })}
              </td>
            </tr>
            <tr>
              <td style={cell} colSpan={2}>
                <b style={{ fontSize: 8, textTransform: "uppercase", marginRight: 20 }}>Forma de pago:</b>
                [{datos.metodo === "Efectivo" ? "X" : " "}] Efectivo &nbsp;&nbsp; [{datos.metodo !== "Efectivo" ? "X" : " "}] Transferencia
                <span style={{ float: "right", fontSize: 9, color: "#64748b" }}>Ref: {datos.comprobante || "N/A"}</span>
              </td>
            </tr>
          </tbody>
        </table>

        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10, marginBottom: 36 }}>
          <tbody>
            <tr>
              <td style={{ ...cell, textAlign: "center" }}><b style={{ fontSize: 8, textTransform: "uppercase", display: "block" }}>Saldo Anterior</b>${Math.abs(saldoAnterior).toLocaleString("es-CO")}</td>
              <td style={{ ...cell, textAlign: "center" }}><b style={{ fontSize: 8, textTransform: "uppercase", display: "block" }}>Abono</b>${abonoRealizado.toLocaleString("es-CO")}</td>
              <td style={{ ...cell, textAlign: "center" }}><b style={{ fontSize: 8, textTransform: "uppercase", display: "block" }}>{esSaldoAFavor ? "Saldo a Favor" : "Saldo Pendiente"}</b>${Math.abs(nuevoSaldoRaw).toLocaleString("es-CO")}</td>
            </tr>
          </tbody>
        </table>

        <div style={{ display: "flex", justifyContent: "space-between", gap: 80 }}>
          <div style={{ flex: 1, borderTop: "1px solid #0f172a", paddingTop: 6, fontSize: 9, textTransform: "uppercase", textAlign: "center" }}>Firma Administración</div>
          <div style={{ flex: 1, borderTop: "1px solid #0f172a", paddingTop: 6, fontSize: 9, textTransform: "uppercase", textAlign: "center" }}>Firma Contador</div>
        </div>
      </div>
    </div>
  );
};

// ────────────────────────────────────────────────────────────────────────
// ELEGANTE
// ────────────────────────────────────────────────────────────────────────
const ReciboElegante = ({ datos, config }: EstiloProps) => {
  const { saldoAnterior, abonoRealizado, nuevoSaldoRaw, esSaldoAFavor, cargos } = useDerivados(datos);
  const dorado = "#b8934a";
  return (
    <div style={{ width: ANCHO, background: "#fffdf7", fontFamily: "Georgia, serif", color: "#3f3a33", boxSizing: "border-box", padding: "40px 52px", position: "relative" }}>
      <div style={{ position: "absolute", top: 14, left: 14, width: 26, height: 26, borderTop: `2px solid ${dorado}`, borderLeft: `2px solid ${dorado}` }} />
      <div style={{ position: "absolute", top: 14, right: 14, width: 26, height: 26, borderTop: `2px solid ${dorado}`, borderRight: `2px solid ${dorado}` }} />
      <div style={{ position: "absolute", bottom: 14, left: 14, width: 26, height: 26, borderBottom: `2px solid ${dorado}`, borderLeft: `2px solid ${dorado}` }} />
      <div style={{ position: "absolute", bottom: 14, right: 14, width: 26, height: 26, borderBottom: `2px solid ${dorado}`, borderRight: `2px solid ${dorado}` }} />

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 26px 0" }}>
        <img src={config.logoUrl} alt="Logo" style={{ width: 60, height: "auto" }} />
        <div style={{ flex: 1, textAlign: "center" }}>
          <div style={{ fontSize: 15, letterSpacing: 3, textTransform: "uppercase" }}>{config.nombreConjunto}</div>
          <div style={{ fontSize: 9.5, color: "#8a7f6e", letterSpacing: 1 }}>NIT. {config.nit} · {config.direccion}</div>
        </div>
        <div style={{ width: 70, height: 70, borderRadius: "50%", border: `1.5px solid ${dorado}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <div style={{ fontSize: 6.5, letterSpacing: 1.5, color: dorado, textTransform: "uppercase" }}>Recibo</div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>Nº {datos.numero}</div>
        </div>
      </div>

      <div style={{ height: 1, background: `linear-gradient(90deg, transparent, ${dorado}, transparent)`, margin: "22px 26px" }} />

      <div style={{ padding: "0 26px", textAlign: "center", marginBottom: 22 }}>
        <div style={{ fontSize: 8.5, letterSpacing: 2.5, color: "#8a7f6e", textTransform: "uppercase", marginBottom: 6 }}>Recibimos de</div>
        <div style={{ fontSize: 15, textTransform: "uppercase", marginBottom: 4 }}>{datos.nombre}</div>
        <div style={{ fontSize: 10, color: "#8a7f6e" }}>Unidad {datos.unidad} · Soacha, {datos.fecha}</div>
      </div>

      <div style={{ textAlign: "center", marginBottom: 22 }}>
        <div style={{ fontSize: 8.5, letterSpacing: 2.5, color: "#8a7f6e", textTransform: "uppercase", marginBottom: 4 }}>La suma de</div>
        <div style={{ fontSize: 11, fontStyle: "italic", textTransform: "uppercase" }}>{numeroALetras(datos.valor)}</div>
        <div style={{ fontSize: 28, color: dorado, marginTop: 6 }}>${datos.valor.toLocaleString("es-CO")}</div>
      </div>

      <div style={{ padding: "0 26px", marginBottom: 22 }}>
        <div style={{ fontSize: 8.5, letterSpacing: 2.5, color: "#8a7f6e", textTransform: "uppercase", textAlign: "center", marginBottom: 10 }}>Detalle</div>
        {cargos.map((cargo: string, idx: number) => {
          const parts = cargo.split("|");
          return (
            <div key={idx} style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, padding: "6px 0", borderBottom: `1px dotted ${hexToRgba(dorado, 0.4)}`, textTransform: "uppercase" }}>
              <span>{parts[0] || "Pago"}</span><span style={{ fontWeight: 700 }}>{parts[1] || ""}</span>
            </div>
          );
        })}
      </div>

      <div style={{ textAlign: "center", fontSize: 9, color: "#8a7f6e", marginBottom: 22, letterSpacing: 1 }}>
        {datos.metodo === "Efectivo" ? "PAGADO EN EFECTIVO" : "PAGADO POR TRANSFERENCIA"} · Ref: {datos.comprobante || "N/A"}
      </div>

      <div style={{ display: "flex", justifyContent: "center", gap: 48, marginBottom: 28 }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 7.5, letterSpacing: 1.5, color: "#8a7f6e", textTransform: "uppercase" }}>Saldo Anterior</div>
          <div style={{ fontSize: 13 }}>${Math.abs(saldoAnterior).toLocaleString("es-CO")}</div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 7.5, letterSpacing: 1.5, color: "#8a7f6e", textTransform: "uppercase" }}>{esSaldoAFavor ? "Saldo a Favor" : "Saldo Pendiente"}</div>
          <div style={{ fontSize: 15, color: dorado }}>${Math.abs(nuevoSaldoRaw).toLocaleString("es-CO")}</div>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "center", gap: 100, padding: "0 26px" }}>
        <div style={{ flex: 1, maxWidth: 220, borderTop: `1px solid ${dorado}`, paddingTop: 6, fontSize: 8, letterSpacing: 1.5, color: "#8a7f6e", textTransform: "uppercase", textAlign: "center" }}>Firma Administración</div>
        <div style={{ flex: 1, maxWidth: 220, borderTop: `1px solid ${dorado}`, paddingTop: 6, fontSize: 8, letterSpacing: 1.5, color: "#8a7f6e", textTransform: "uppercase", textAlign: "center" }}>Firma Contador</div>
      </div>
    </div>
  );
};

// ────────────────────────────────────────────────────────────────────────
// SWITCHER — usado por ReciboCaja.tsx para renderizar el estilo elegido
// (solo se invoca cuando el estilo NO es "clasico"; el diseño clásico
// permanece implementado directamente en ReciboCaja.tsx sin cambios).
// ────────────────────────────────────────────────────────────────────────
export function ReciboEstiloAlterno({ estilo, datos, config }: { estilo: EstiloRecibo } & EstiloProps) {
  switch (estilo) {
    case "moderno": return <ReciboModerno datos={datos} config={config} />;
    case "minimalista": return <ReciboMinimalista datos={datos} config={config} />;
    case "corporativo": return <ReciboCorporativo datos={datos} config={config} />;
    case "elegante": return <ReciboElegante datos={datos} config={config} />;
    default: return null;
  }
}

// ════════════════════════════════════════════════════════════════════════
// MINIATURAS — ilustraciones ligeras (no usan datos reales) para el
// selector de Configuración › Apariencia.
// ════════════════════════════════════════════════════════════════════════
function MiniaturaRecibo({ estilo, acento }: { estilo: EstiloRecibo; acento: string }) {
  const base = { width: "100%", height: 92, borderRadius: 10, overflow: "hidden", background: "#fff", border: "1px solid #e2e8f0", position: "relative" as const, boxSizing: "border-box" as const };
  if (estilo === "moderno") {
    return (
      <div style={base}>
        <div style={{ height: 26, background: acento }} />
        <div style={{ padding: "8px 10px" }}>
          <div style={{ height: 6, width: "70%", background: "#e2e8f0", borderRadius: 3, marginBottom: 5 }} />
          <div style={{ height: 6, width: "50%", background: "#e2e8f0", borderRadius: 3, marginBottom: 8 }} />
          <div style={{ display: "flex", gap: 4 }}>
            <div style={{ flex: 1, height: 16, background: hexToRgba(acento, 0.12), borderRadius: 5 }} />
            <div style={{ flex: 1, height: 16, background: "#f1f5f9", borderRadius: 5 }} />
          </div>
        </div>
      </div>
    );
  }
  if (estilo === "minimalista") {
    return (
      <div style={{ ...base, padding: "12px 12px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #e2e8f0", paddingBottom: 8, marginBottom: 8 }}>
          <div style={{ height: 6, width: "40%", background: "#cbd5e1", borderRadius: 3 }} />
          <div style={{ height: 6, width: "20%", background: "#cbd5e1", borderRadius: 3 }} />
        </div>
        <div style={{ height: 5, width: "80%", background: "#f1f5f9", borderRadius: 3, marginBottom: 6 }} />
        <div style={{ height: 5, width: "60%", background: "#f1f5f9", borderRadius: 3, marginBottom: 6 }} />
        <div style={{ height: 5, width: "70%", background: "#f1f5f9", borderRadius: 3 }} />
      </div>
    );
  }
  if (estilo === "corporativo") {
    return (
      <div style={{ ...base, padding: 6 }}>
        <div style={{ border: "2px double #0f172a", height: "100%", padding: 8 }}>
          <div style={{ height: 5, width: "50%", background: "#0f172a", borderRadius: 2, margin: "0 auto 6px" }} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 3 }}>
            <div style={{ height: 12, border: "1px solid #cbd5e1" }} />
            <div style={{ height: 12, border: "1px solid #cbd5e1" }} />
            <div style={{ height: 12, border: "1px solid #cbd5e1", gridColumn: "span 2" }} />
          </div>
        </div>
      </div>
    );
  }
  if (estilo === "elegante") {
    return (
      <div style={{ ...base, background: "#fffdf7", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }}>
        <div style={{ width: 22, height: 22, borderRadius: "50%", border: "1.5px solid #b8934a" }} />
        <div style={{ height: 5, width: "50%", background: "#b8934a", opacity: 0.5, borderRadius: 3 }} />
        <div style={{ height: 5, width: "35%", background: "#e2d9c4", borderRadius: 3 }} />
      </div>
    );
  }
  // clasico
  return (
    <div style={{ ...base, padding: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "2px solid #0f172a", paddingBottom: 6, marginBottom: 6 }}>
        <div style={{ height: 6, width: "45%", background: "#0f172a", borderRadius: 2 }} />
        <div style={{ width: 20, height: 14, border: "1px solid #0f172a" }} />
      </div>
      <div style={{ border: "1px solid #0f172a" }}>
        <div style={{ height: 10, borderBottom: "1px solid #0f172a" }} />
        <div style={{ height: 10, borderBottom: "1px solid #0f172a" }} />
        <div style={{ height: 14 }} />
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════
// SELECTOR — componente listo para usar en Configuración › Apariencia
// ════════════════════════════════════════════════════════════════════════
export function SelectorEstiloReciboCaja({
  valor, onSeleccionar, colorAcento, disabled,
}: { valor: EstiloRecibo; onSeleccionar: (id: EstiloRecibo) => void; colorAcento: string; disabled?: boolean }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {ESTILOS_RECIBO_CAJA.map(e => {
        const activo = valor === e.id;
        return (
          <button
            key={e.id}
            type="button"
            disabled={disabled}
            onClick={() => onSeleccionar(e.id)}
            title={e.descripcion}
            className="text-left rounded-xl p-2 border transition-all disabled:opacity-40 active:scale-95"
            style={{ borderColor: activo ? colorAcento : "#e2e8f0", background: activo ? hexToRgba(colorAcento, 0.06) : "#fff" }}
          >
            <MiniaturaRecibo estilo={e.id} acento={colorAcento} />
            <div className="flex items-center gap-1.5 mt-2">
              {activo && <Check size={12} style={{ color: colorAcento }} className="flex-shrink-0" />}
              <span className="text-[10px] font-black uppercase tracking-wide truncate" style={{ color: activo ? colorAcento : "#475569" }}>{e.nombre}</span>
            </div>
            <p className="text-[9px] text-slate-400 mt-0.5 leading-snug line-clamp-2">{e.descripcion}</p>
          </button>
        );
      })}
    </div>
  );
}
