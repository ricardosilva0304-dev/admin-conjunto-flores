"use client";
import React, { useRef, useState, useEffect } from "react";
import { ZoomIn, ZoomOut, Maximize2, Receipt } from "lucide-react";
import { numeroALetras } from "@/lib/utils";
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

// ── Versión con estilos INLINE para captura PDF (sin Tailwind) ──────────────
const ReciboParaPDF = ({ datos, config }: { datos: any; config: ConfigGlobal }) => {

  const saldoAnterior = Number(datos.saldoAnterior) || 0;
  const abonoRealizado = Number(datos.valor) || 0;
  const nuevoSaldoRaw = saldoAnterior - abonoRealizado;
  const esSaldoAFavor = nuevoSaldoRaw < 0;
  const cargos = datos.concepto.includes("||") ? datos.concepto.split("||") : [datos.concepto];

  const s = {
    wrap: { width: "900px", background: "#fff", fontFamily: "Arial, sans-serif", fontSize: "11px", color: "#1e293b", padding: "48px", boxSizing: "border-box" as const, lineHeight: "1.3" },
    header: { display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "2px solid #111114", paddingBottom: "16px", marginBottom: "24px", gap: "12px" },
    logo: { width: "180px", flexShrink: 0 as const },
    infoCenter: { flex: 1, textAlign: "center" as const, padding: "0 16px" },
    badge: { width: "130px", flexShrink: 0 as const, border: "2px solid #111114", padding: "8px", textAlign: "center" as const, borderRadius: "2px", background: "#f8fafc" },
    table: { border: "1px solid #111114", borderRadius: "2px", marginBottom: "4px" },
    row: { display: "flex", borderBottom: "1px solid #111114" },
    cell: { padding: "8px 10px", flex: 1, borderRight: "1px solid #111114" },
    cellRight: { padding: "8px 10px", width: "180px", flexShrink: 0 as const },
    label: { fontSize: "8px", fontWeight: 900, color: "#111114", textTransform: "uppercase" as const, marginRight: "4px" },
    bold: { fontWeight: 700, textTransform: "uppercase" as const },
    green: { color: "#059669", fontWeight: 900 },
    red: { color: "#dc2626" },
    rose: { color: "#e11d48", fontWeight: 900 },
    gray: { color: "#64748b" },
  };

  return (
    <div style={s.wrap}>
      {/* HEADER */}
      <div style={s.header}>
        <div style={s.logo}>
          <img src={config.logoUrl} alt="Logo" style={{ width: "100%", height: "auto" }} />
        </div>
        <div style={s.infoCenter}>
          <div style={{ fontWeight: 900, fontSize: "12px", textTransform: "uppercase", marginBottom: "2px" }}>{config.nombreConjunto}</div>
          <div style={{ fontWeight: 900, fontSize: "11px", textTransform: "uppercase", marginBottom: "6px" }}>NIT. {config.nit}</div>
          <div style={{ ...s.gray, fontSize: "10px", fontWeight: 700 }}>{config.direccion}</div>
          {config.telefono && <div style={{ ...s.gray, fontSize: "10px", fontWeight: 700 }}>Celular: {config.telefono}</div>}
          {config.textoPieRecibo.split("\n").filter(Boolean).map((linea, i) => (
            <div key={i} style={{ ...s.gray, fontSize: "10px", fontWeight: 700 }}>{linea}</div>
          ))}
          {config.email && <div style={{ ...s.gray, fontSize: "10px", fontWeight: 700 }}>E-MAIL: {config.email}</div>}
        </div>
        <div style={s.badge}>
          <div style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", marginBottom: "4px", letterSpacing: "1px" }}>Recibo de Caja</div>
          <div style={{ fontSize: "22px", fontWeight: 900, color: "#111114" }}>Nº {datos.numero}</div>
        </div>
      </div>

      {/* TABLA PRINCIPAL */}
      <div style={s.table}>
        {/* Fecha + Valor */}
        <div style={s.row}>
          <div style={{ ...s.cell, background: "#f8fafc", display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={s.label}>Ciudad y Fecha:</span>
            <span style={{ fontWeight: 700, textTransform: "uppercase", fontSize: "12px" }}>SOACHA, {datos.fecha}</span>
          </div>
          <div style={{ ...s.cellRight, background: "#f1f5f9", display: "flex", alignItems: "center", justifyContent: "space-between", borderRight: "none" }}>
            <span style={s.label}>VALOR:</span>
            <span style={{ ...s.green, fontSize: "18px" }}>${datos.valor.toLocaleString("es-CO")}</span>
          </div>
        </div>

        {/* Nombre + Unidad */}
        <div style={s.row}>
          <div style={s.cell}>
            <span style={s.label}>Recibido de:</span>
            <span style={s.bold}>{datos.nombre}</span>
          </div>
          <div style={{ ...s.cellRight, borderRight: "none" }}>
            <span style={s.label}>Unidad:</span>
            <span style={s.bold}>{datos.unidad}</span>
          </div>
        </div>

        {/* La suma de */}
        <div style={{ ...s.cell, borderBottom: "1px solid #111114", fontStyle: "italic", fontWeight: 700, background: "#fafafa" }}>
          <span style={{ ...s.label, fontStyle: "normal" }}>La suma de:</span>
          <span style={{ textTransform: "uppercase", fontSize: "10px" }}>{numeroALetras(datos.valor)}</span>
        </div>

        {/* Conceptos */}
        <div style={{ background: "#fff" }}>
          <div style={{ padding: "6px 10px", borderBottom: "1px solid #f1f5f9", fontSize: "8px", fontWeight: 900, color: "#111114", textTransform: "uppercase", letterSpacing: "1px", background: "#f8fafc" }}>
            Detalle de conceptos pagados
          </div>
          <div style={{ padding: "10px 20px" }}>
            {cargos.map((cargo: string, idx: number) => {
              const parts = cargo.split("|");
              return (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px dotted #e2e8f0", paddingBottom: "4px", marginBottom: "6px", textTransform: "uppercase", fontWeight: 700 }}>
                  <span style={{ color: "#334155", flex: 1 }}>{parts[0] || "Pago"}</span>
                  <span style={{ color: "#111114", fontWeight: 900 }}>{parts[1] || ""}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* MÉTODO DE PAGO */}
      <div style={{ border: "1px solid #111114", padding: "8px 24px", marginBottom: "16px", background: "#f8fafc", display: "flex", alignItems: "center", gap: "40px", fontSize: "9px", fontWeight: 900 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div style={{ width: "12px", height: "12px", border: "1px solid #111114", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {datos.metodo === "Efectivo" ? "X" : ""}
          </div>
          <span>EFECTIVO</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div style={{ width: "12px", height: "12px", border: "1px solid #111114", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {datos.metodo !== "Efectivo" ? "X" : ""}
          </div>
          <span>TRANSFERENCIA</span>
        </div>
        <div style={{ flex: 1, textAlign: "right", fontSize: "8px", color: "#94a3b8", fontStyle: "italic", fontWeight: 700 }}>
          Ref: {datos.comprobante || "N/A"}
          {datos.fechaTransaccion && <span style={{ color: "#475569", marginLeft: "8px" }}> • Fecha Trx: {datos.fechaTransaccion}</span>}
        </div>
      </div>

      {/* SALDOS */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 40px", borderTop: "1px solid #e2e8f0", borderBottom: "1px solid #e2e8f0", background: "#fafafa", marginBottom: "40px" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "7px", fontWeight: 900, color: "#111114", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "4px" }}>Saldo Anterior</div>
          <div style={{ fontWeight: 900, fontSize: "13px", color: "#111114" }}>${Math.abs(saldoAnterior).toLocaleString("es-CO")}</div>
        </div>
        <div style={{ color: "#cbd5e1", fontSize: "16px" }}>−</div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "7px", fontWeight: 900, color: "#059669", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "4px" }}>Abono Realizado</div>
          <div style={{ fontWeight: 900, fontSize: "13px", color: "#059669" }}>${abonoRealizado.toLocaleString("es-CO")}</div>
        </div>
        <div style={{ color: "#cbd5e1", fontSize: "16px" }}>=</div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "7px", fontWeight: 900, color: esSaldoAFavor ? "#059669" : "#e11d48", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "4px" }}>
            {esSaldoAFavor ? "Saldo a Favor" : "Saldo Pendiente"}
          </div>
          <div style={{ fontWeight: 900, fontSize: "15px", color: esSaldoAFavor ? "#059669" : "#e11d48", fontStyle: "italic" }}>
            ${Math.abs(nuevoSaldoRaw).toLocaleString("es-CO")}
          </div>
        </div>
      </div>

      {/* FIRMAS */}
      <div style={{ display: "flex", justifyContent: "space-between", gap: "80px", padding: "0 16px" }}>
        <div style={{ flex: 1, borderTop: "1px solid #111114", paddingTop: "4px", fontSize: "8px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", textAlign: "center", fontStyle: "italic" }}>
          Firma Administración
        </div>
        <div style={{ flex: 1, borderTop: "1px solid #111114", paddingTop: "4px", fontSize: "8px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", textAlign: "center", fontStyle: "italic" }}>
          Firma Contador
        </div>
      </div>
    </div>
  );
};

// ── Versión con estilos INLINE agrandados, exclusiva para IMPRESIÓN ─────────
// Mismo ancho de "lienzo" (900px) que la versión de PDF, para que el navegador
// aplique el mismo factor de reducción al ajustar a la hoja; pero con textos,
// íconos y espaciados más grandes, así el resultado final impreso ocupa más
// alto de la hoja y se lee más grande, sin desfigurar el diseño (todo escala
// de forma proporcional, manteniendo las mismas columnas y alineaciones).
const ReciboParaImprimir = ({ datos, config }: { datos: any; config: ConfigGlobal }) => {

  const saldoAnterior = Number(datos.saldoAnterior) || 0;
  const abonoRealizado = Number(datos.valor) || 0;
  const nuevoSaldoRaw = saldoAnterior - abonoRealizado;
  const esSaldoAFavor = nuevoSaldoRaw < 0;
  const cargos = datos.concepto.includes("||") ? datos.concepto.split("||") : [datos.concepto];

  const s = {
    wrap: { width: "900px", background: "#fff", fontFamily: "Arial, sans-serif", fontSize: "15px", color: "#1e293b", padding: "56px", boxSizing: "border-box" as const, lineHeight: "1.35" },
    header: { display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "3px solid #111114", paddingBottom: "22px", marginBottom: "32px", gap: "16px" },
    logo: { width: "220px", flexShrink: 0 as const },
    infoCenter: { flex: 1, textAlign: "center" as const, padding: "0 20px" },
    badge: { width: "170px", flexShrink: 0 as const, border: "3px solid #111114", padding: "12px", textAlign: "center" as const, borderRadius: "3px", background: "#f8fafc" },
    table: { border: "2px solid #111114", borderRadius: "3px", marginBottom: "6px" },
    row: { display: "flex", borderBottom: "2px solid #111114" },
    cell: { padding: "12px 16px", flex: 1, borderRight: "2px solid #111114" },
    cellRight: { padding: "12px 16px", width: "230px", flexShrink: 0 as const },
    label: { fontSize: "11px", fontWeight: 900, color: "#111114", textTransform: "uppercase" as const, marginRight: "6px" },
    bold: { fontWeight: 700, textTransform: "uppercase" as const },
    green: { color: "#059669", fontWeight: 900 },
    red: { color: "#dc2626" },
    rose: { color: "#e11d48", fontWeight: 900 },
    gray: { color: "#64748b" },
  };

  return (
    <div style={s.wrap}>
      {/* HEADER */}
      <div style={s.header}>
        <div style={s.logo}>
          <img src={config.logoUrl} alt="Logo" style={{ width: "100%", height: "auto" }} />
        </div>
        <div style={s.infoCenter}>
          <div style={{ fontWeight: 900, fontSize: "17px", textTransform: "uppercase", marginBottom: "4px" }}>{config.nombreConjunto}</div>
          <div style={{ fontWeight: 900, fontSize: "15px", textTransform: "uppercase", marginBottom: "8px" }}>NIT. {config.nit}</div>
          <div style={{ ...s.gray, fontSize: "13px", fontWeight: 700 }}>{config.direccion}</div>
          {config.telefono && <div style={{ ...s.gray, fontSize: "13px", fontWeight: 700 }}>Celular: {config.telefono}</div>}
          {config.textoPieRecibo.split("\n").filter(Boolean).map((linea, i) => (
            <div key={i} style={{ ...s.gray, fontSize: "13px", fontWeight: 700 }}>{linea}</div>
          ))}
          {config.email && <div style={{ ...s.gray, fontSize: "13px", fontWeight: 700 }}>E-MAIL: {config.email}</div>}
        </div>
        <div style={s.badge}>
          <div style={{ fontSize: "11px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", marginBottom: "6px", letterSpacing: "1px" }}>Recibo de Caja</div>
          <div style={{ fontSize: "30px", fontWeight: 900, color: "#111114" }}>Nº {datos.numero}</div>
        </div>
      </div>

      {/* TABLA PRINCIPAL */}
      <div style={s.table}>
        {/* Fecha + Valor */}
        <div style={s.row}>
          <div style={{ ...s.cell, background: "#f8fafc", display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={s.label}>Ciudad y Fecha:</span>
            <span style={{ fontWeight: 700, textTransform: "uppercase", fontSize: "16px" }}>SOACHA, {datos.fecha}</span>
          </div>
          <div style={{ ...s.cellRight, background: "#f1f5f9", display: "flex", alignItems: "center", justifyContent: "space-between", borderRight: "none" }}>
            <span style={s.label}>VALOR:</span>
            <span style={{ ...s.green, fontSize: "24px" }}>${datos.valor.toLocaleString("es-CO")}</span>
          </div>
        </div>

        {/* Nombre + Unidad */}
        <div style={s.row}>
          <div style={s.cell}>
            <span style={s.label}>Recibido de:</span>
            <span style={s.bold}>{datos.nombre}</span>
          </div>
          <div style={{ ...s.cellRight, borderRight: "none" }}>
            <span style={s.label}>Unidad:</span>
            <span style={s.bold}>{datos.unidad}</span>
          </div>
        </div>

        {/* La suma de */}
        <div style={{ ...s.cell, borderBottom: "2px solid #111114", fontStyle: "italic", fontWeight: 700, background: "#fafafa" }}>
          <span style={{ ...s.label, fontStyle: "normal" }}>La suma de:</span>
          <span style={{ textTransform: "uppercase", fontSize: "14px" }}>{numeroALetras(datos.valor)}</span>
        </div>

        {/* Conceptos */}
        <div style={{ background: "#fff" }}>
          <div style={{ padding: "8px 16px", borderBottom: "1px solid #f1f5f9", fontSize: "11px", fontWeight: 900, color: "#111114", textTransform: "uppercase", letterSpacing: "1px", background: "#f8fafc" }}>
            Detalle de conceptos pagados
          </div>
          <div style={{ padding: "14px 26px" }}>
            {cargos.map((cargo: string, idx: number) => {
              const parts = cargo.split("|");
              return (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px dotted #e2e8f0", paddingBottom: "6px", marginBottom: "8px", textTransform: "uppercase", fontWeight: 700 }}>
                  <span style={{ color: "#334155", flex: 1 }}>{parts[0] || "Pago"}</span>
                  <span style={{ color: "#111114", fontWeight: 900 }}>{parts[1] || ""}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* MÉTODO DE PAGO */}
      <div style={{ border: "2px solid #111114", padding: "12px 30px", marginBottom: "22px", background: "#f8fafc", display: "flex", alignItems: "center", gap: "50px", fontSize: "13px", fontWeight: 900 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ width: "16px", height: "16px", border: "2px solid #111114", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {datos.metodo === "Efectivo" ? "X" : ""}
          </div>
          <span>EFECTIVO</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ width: "16px", height: "16px", border: "2px solid #111114", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {datos.metodo !== "Efectivo" ? "X" : ""}
          </div>
          <span>TRANSFERENCIA</span>
        </div>
        <div style={{ flex: 1, textAlign: "right", fontSize: "11px", color: "#94a3b8", fontStyle: "italic", fontWeight: 700 }}>
          Ref: {datos.comprobante || "N/A"}
          {datos.fechaTransaccion && <span style={{ color: "#475569", marginLeft: "10px" }}> • Fecha Trx: {datos.fechaTransaccion}</span>}
        </div>
      </div>

      {/* SALDOS */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "22px 50px", borderTop: "2px solid #e2e8f0", borderBottom: "2px solid #e2e8f0", background: "#fafafa", marginBottom: "50px" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "10px", fontWeight: 900, color: "#111114", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "6px" }}>Saldo Anterior</div>
          <div style={{ fontWeight: 900, fontSize: "18px", color: "#111114" }}>${Math.abs(saldoAnterior).toLocaleString("es-CO")}</div>
        </div>
        <div style={{ color: "#cbd5e1", fontSize: "20px" }}>−</div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "10px", fontWeight: 900, color: "#059669", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "6px" }}>Abono Realizado</div>
          <div style={{ fontWeight: 900, fontSize: "18px", color: "#059669" }}>${abonoRealizado.toLocaleString("es-CO")}</div>
        </div>
        <div style={{ color: "#cbd5e1", fontSize: "20px" }}>=</div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "10px", fontWeight: 900, color: esSaldoAFavor ? "#059669" : "#e11d48", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "6px" }}>
            {esSaldoAFavor ? "Saldo a Favor" : "Saldo Pendiente"}
          </div>
          <div style={{ fontWeight: 900, fontSize: "20px", color: esSaldoAFavor ? "#059669" : "#e11d48", fontStyle: "italic" }}>
            ${Math.abs(nuevoSaldoRaw).toLocaleString("es-CO")}
          </div>
        </div>
      </div>

      {/* FIRMAS */}
      <div style={{ display: "flex", justifyContent: "space-between", gap: "100px", padding: "0 20px" }}>
        <div style={{ flex: 1, borderTop: "2px solid #111114", paddingTop: "6px", fontSize: "11px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", textAlign: "center", fontStyle: "italic" }}>
          Firma Administración
        </div>
        <div style={{ flex: 1, borderTop: "2px solid #111114", paddingTop: "6px", fontSize: "11px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", textAlign: "center", fontStyle: "italic" }}>
          Firma Contador
        </div>
      </div>
    </div>
  );
};

// ── Versión con tamaños fijos para mostrar en pantalla (sin breakpoints responsivos) ──
const ReciboContenido = ({ datos, config }: { datos: any; config: ConfigGlobal }) => {

  const saldoAnterior = Number(datos.saldoAnterior) || 0;
  const abonoRealizado = Number(datos.valor) || 0;
  const nuevoSaldoRaw = saldoAnterior - abonoRealizado;
  const esSaldoAFavor = nuevoSaldoRaw < 0;
  const cargos = datos.concepto.includes("||") ? datos.concepto.split("||") : [datos.concepto];

  return (
    <div className="w-[896px] max-w-none shrink-0 bg-white p-12 border border-slate-300 text-slate-800 font-sans text-[11.5px] leading-tight flex flex-col relative box-border overflow-visible shadow-sm print:shadow-none">
      {/* HEADER */}
      <div className="flex justify-between items-center mb-6 border-b-2 border-slate-900 pb-4">
        <div className="w-[180px] flex-shrink-0">
          <img src={config.logoUrl} alt="Logo" className="w-full h-auto object-contain" />
        </div>
        <div className="flex-1 text-center px-4">
          <h2 className="font-black text-[11px] uppercase leading-none mb-1">{config.nombreConjunto}</h2>
          <h2 className="font-black text-[10px] uppercase leading-none mb-1">NIT. {config.nit}</h2>
          <p className="font-bold text-[10px] text-slate-500">{config.direccion}</p>
          {config.telefono && <p className="font-bold text-[10px] text-slate-500">Celular: {config.telefono}</p>}
          {config.textoPieRecibo.split("\n").filter(Boolean).map((linea, i) => (
            <p key={i} className="font-bold text-[10px] text-slate-500">{linea}</p>
          ))}
          {config.email && <p className="font-bold text-[10px] text-slate-500">E-MAIL: {config.email}</p>}
        </div>
        <div className="w-[140px] flex-shrink-0 border-2 border-slate-900 p-2 text-center rounded-lg bg-slate-50 shadow-inner">
          <p className="font-black text-[8px] uppercase text-slate-400 mb-0.5 tracking-widest">Recibo de Caja</p>
          <p className="text-2xl font-black text-slate-900 tabular-nums leading-none tracking-tighter">Nº {datos.numero}</p>
        </div>
      </div>

      {/* TABLA PRINCIPAL */}
      <div className="border border-slate-900 rounded-lg mb-1">
        <div className="flex border-b border-slate-900">
          <div className="flex-1 p-2.5 border-r border-slate-900 bg-slate-50/30 uppercase">
            <span className="font-black text-[8px] text-slate-900 mr-2 uppercase">Ciudad y Fecha:</span>
            <span className="font-bold text-[12.5px]">SOACHA, {datos.fecha}</span>
          </div>
          <div className="w-[180px] p-2.5 bg-slate-100 flex items-center justify-between">
            <span className="font-bold text-[8px] text-slate-900">VALOR:</span>
            <span className="font-black text-emerald-600 text-[18px] tabular-nums">${datos.valor.toLocaleString("es-CO")}</span>
          </div>
        </div>
        <div className="flex border-b border-slate-900 uppercase font-bold">
          <div className="flex-1 p-2.5 border-r border-slate-900 text-[11px]">
            <span className="text-[8px] font-black text-slate-900 mr-1 uppercase">Recibido de:</span>{datos.nombre}
          </div>
          <div className="w-[180px] p-2.5 text-[11px]">
            <span className="text-[8px] font-black text-slate-900 mr-1 uppercase">Unidad:</span>{datos.unidad}
          </div>
        </div>
        <div className="p-2.5 border-b border-slate-900 italic font-bold bg-slate-50/10">
          <span className="not-italic uppercase font-black mr-1 text-[8px] text-slate-900">La suma de:</span>
          <span className="uppercase text-[10px]">{numeroALetras(datos.valor)}</span>
        </div>
        <div className="bg-white flex flex-col font-bold">
          <div className="p-1.5 border-b border-slate-50 text-[7px] font-black text-slate-900 tracking-widest bg-slate-50/50 uppercase">Detalle de conceptos pagados</div>
          <div className="px-5 py-3 space-y-1.5 uppercase">
            {cargos.map((cargo: string, idx: number) => {
              const parts = cargo.split("|");
              return (
                <div key={idx} className="flex justify-between items-start gap-2 text-[10px] border-b border-dotted border-slate-100 pb-1">
                  <span className="text-slate-700 flex-1 leading-snug">{parts[0] || "Pago"}</span>
                  <span className="text-slate-900 font-black tabular-nums flex-shrink-0">{parts[1] || ""}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* MÉTODO DE PAGO */}
      <div className="border border-slate-900 px-6 py-2 mb-4 bg-slate-50/50 flex items-center gap-10 text-[9px] font-black">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 border border-slate-900 flex items-center justify-center flex-shrink-0">{datos.metodo === "Efectivo" ? "X" : ""}</div>
          <span>EFECTIVO</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 border border-slate-900 flex items-center justify-center flex-shrink-0">{datos.metodo !== "Efectivo" ? "X" : ""}</div>
          <span>TRANSFERENCIA</span>
        </div>
        <div className="flex-1 text-[8px] text-slate-400 text-right italic font-bold">
          Ref: {datos.comprobante || "N/A"}
          {datos.fechaTransaccion && <span className="text-slate-600 ml-2"> • Fecha Trx: {datos.fechaTransaccion}</span>}
        </div>
      </div>

      {/* SALDOS */}
      <div className="flex justify-between items-center px-10 py-4 border-y border-slate-200 bg-slate-50/20 gap-2 mb-8">
        <div className="text-center">
          <p className="text-[7px] font-black text-slate-900 uppercase tracking-widest mb-1">Saldo Anterior</p>
          <p className="font-black text-xs text-slate-900 tabular-nums">${Math.abs(saldoAnterior).toLocaleString("es-CO")}</p>
        </div>
        <div className="text-slate-300 text-xs">−</div>
        <div className="text-center">
          <p className="text-[7px] font-black text-emerald-500 uppercase tracking-widest mb-1">Abono Realizado</p>
          <p className="font-black text-xs text-emerald-600 tabular-nums">${abonoRealizado.toLocaleString("es-CO")}</p>
        </div>
        <div className="text-slate-300 text-xs">=</div>
        <div className="text-center">
          <p className={`text-[7px] font-black uppercase tracking-widest mb-1 ${esSaldoAFavor ? "text-emerald-500" : "text-rose-500"}`}>
            {esSaldoAFavor ? "Saldo a Favor" : "Saldo Pendiente"}
          </p>
          <p className={`font-black text-sm tabular-nums italic ${esSaldoAFavor ? "text-emerald-600" : "text-rose-600"}`}>
            ${Math.abs(nuevoSaldoRaw).toLocaleString("es-CO")}
          </p>
        </div>
      </div>

      {/* FIRMAS */}
      <div className="flex justify-between items-end mt-auto gap-20 px-4 pb-2">
        <div className="flex-1 border-t border-slate-900 pt-1 text-[8px] font-black uppercase text-slate-400 text-center italic">Firma Administración</div>
        <div className="flex-1 border-t border-slate-900 pt-1 text-[8px] font-black uppercase text-slate-400 text-center italic">Firma Contador</div>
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

  const baseStyles = `
    @page { margin: 12mm; }
    body { background: white !important; margin: 0; padding: 0; font-family: Arial, sans-serif; }
    .print-wrap { width: 100%; height: auto; display: flex; justify-content: center; }
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; box-sizing: border-box; }
  `;

  // Genera el recibo agrandado (ReciboParaImprimir) en un contenedor invisible
  // y lo manda a un iframe propio para imprimir. Al usar estilos 100% inline
  // (igual que la versión de PDF) no hace falta copiar el CSS de todo el
  // sitio al iframe, lo que hacía más lento el proceso antes de que se
  // abriera el cuadro de diálogo de impresión.
  const handlePrint = async () => {
    const off = document.createElement("div");
    off.style.cssText = "position:fixed;left:-9999px;top:0;";
    document.body.appendChild(off);

    const { createRoot } = await import("react-dom/client");
    const { flushSync } = await import("react-dom");
    const root = createRoot(off);
    flushSync(() => { root.render(<ReciboParaImprimir datos={datos} config={config} />); });
    const html = off.innerHTML;
    root.unmount();
    document.body.removeChild(off);

    const iframe = document.createElement("iframe");
    iframe.style.cssText = "position:fixed;bottom:0;right:0;width:0;height:0;border:0;";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) { document.body.removeChild(iframe); return; }

    let limpiado = false;
    const limpiar = () => {
      if (limpiado) return;
      limpiado = true;
      iframe.remove();
    };

    doc.open();
    doc.write(`<html><head><title>RC-${datos.numero}</title>
      <style>${baseStyles}</style>
    </head><body><div class="print-wrap">${html}</div></body></html>`);
    doc.close();

    iframe.onload = () => {
      const win = iframe.contentWindow;
      if (!win) { limpiar(); return; }
      // "afterprint" se dispara justo al cerrar el cuadro de diálogo del
      // sistema, ya sea que el usuario imprima o cancele; así el recibo se
      // libera para poder cerrarlo apenas eso ocurra, sin espera adicional.
      win.onafterprint = limpiar;
      win.focus();
      win.print();
      // Respaldo por si el navegador no dispara "afterprint" (algunos casos
      // en Safari/Firefox); no interfiere si ya se limpió antes.
      setTimeout(limpiar, 60000);
    };
  };

  const handleGuardarPDF = async () => {
    const nombreArchivo = `RC-${datos.numero}_${datos.unidad.replace(/\s/g, "")}`;
    try {
      // Renderizar ReciboParaPDF (estilos inline fijos 900px) en div oculto,
      // igual que hace PortalEstadoCuenta, para que el PDF sea siempre consistente
      const container = document.createElement("div");
      container.style.cssText = "position:fixed;left:-9999px;top:0;width:900px;background:#fff;";
      document.body.appendChild(container);

      const { createRoot } = await import("react-dom/client");
      const { flushSync } = await import("react-dom");
      const root = createRoot(container);
      flushSync(() => { root.render(<ReciboParaPDF datos={datos} config={config} />); });

      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(container, {
        scale: 2.5, useCORS: true, backgroundColor: "#ffffff",
        logging: false, allowTaint: false, windowWidth: 900,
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
                <ReciboContenido datos={datos} config={config} />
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