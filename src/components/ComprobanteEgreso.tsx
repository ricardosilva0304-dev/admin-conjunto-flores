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

// ── Versión con estilos INLINE para captura PDF (sin Tailwind) ──────────────
const ComprobanteParaPDF = ({ datos, config }: { datos: any; config: ConfigGlobal }) => {
  const cargos =
    datos.concepto && datos.concepto.includes("|")
      ? datos.concepto.includes("||")
        ? datos.concepto.split("||")
        : [datos.concepto]
      : [`${datos.concepto}|${Number(datos.valor).toLocaleString("es-CO")}`];

  const s = {
    wrap: {
      width: "900px",
      background: "#fff",
      fontFamily: "Arial, sans-serif",
      fontSize: "11px",
      color: "#1e293b",
      padding: "48px",
      boxSizing: "border-box" as const,
      lineHeight: "1.3",
      minHeight: "555px",
      display: "flex",
      flexDirection: "column" as const,
    },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      borderBottom: "2px solid #111114",
      paddingBottom: "16px",
      marginBottom: "24px",
      gap: "12px",
    },
    logo: { width: "180px", flexShrink: 0 as const },
    infoCenter: { flex: 1, textAlign: "center" as const, padding: "0 16px" },
    badge: {
      width: "160px",
      flexShrink: 0 as const,
      border: "2px solid #111114",
      padding: "8px",
      textAlign: "center" as const,
      borderRadius: "2px",
      background: "#f8fafc",
    },
    table: { border: "1px solid #111114", borderRadius: "2px", marginBottom: "4px" },
    row: { display: "flex", borderBottom: "1px solid #111114" },
    cell: { padding: "8px 10px", flex: 1, borderRight: "1px solid #111114" },
    cellRight: { padding: "8px 10px", width: "180px", flexShrink: 0 as const },
    label: {
      fontSize: "8px",
      fontWeight: 900,
      color: "#94a3b8",
      textTransform: "uppercase" as const,
      marginRight: "16px",
      letterSpacing: "0.1em",
    },
    bold: { fontWeight: 700, textTransform: "uppercase" as const },
    red: { color: "#e11d48", fontWeight: 900 },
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
          <div style={{ fontWeight: 900, fontSize: "12px", textTransform: "uppercase", marginBottom: "2px" }}>
            {config.nombreConjunto}
          </div>
          <div style={{ fontWeight: 900, fontSize: "11px", textTransform: "uppercase", marginBottom: "6px" }}>
            NIT. {config.nit}
          </div>
          <div style={{ ...s.gray, fontSize: "10px", fontWeight: 700 }}>{config.direccion}</div>
          {config.telefono && <div style={{ ...s.gray, fontSize: "10px", fontWeight: 700 }}>Celular: {config.telefono}</div>}
          {config.textoPieRecibo.split("\n").filter(Boolean).map((linea, i) => (
            <div key={i} style={{ ...s.gray, fontSize: "10px", fontWeight: 700 }}>{linea}</div>
          ))}
          {config.email && <div style={{ ...s.gray, fontSize: "10px", fontWeight: 700 }}>E-MAIL: {config.email}</div>}
        </div>
        <div style={s.badge}>
          <div style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", marginBottom: "4px", letterSpacing: "1px" }}>
            Comprobante Egreso
          </div>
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
          <div style={{ ...s.cellRight, background: "#fff1f2", display: "flex", alignItems: "center", justifyContent: "space-between", borderRight: "none" }}>
            <span style={{ ...s.label, color: "#fda4af" }}>VALOR:</span>
            <span style={{ ...s.red, fontSize: "18px" }}>${Number(datos.valor).toLocaleString("es-CO")}</span>
          </div>
        </div>

        {/* Pagado a */}
        <div style={{ ...s.row }}>
          <div style={{ ...s.cell, borderRight: "none" }}>
            <span style={s.label}>Pagado a:</span>
            <span style={s.bold}>{datos.pagado_a}</span>
          </div>
        </div>

        {/* La suma de */}
        <div style={{ ...s.cell, borderBottom: "1px solid #111114", fontStyle: "italic", fontWeight: 700, background: "#fafafa" }}>
          <span style={{ ...s.label, fontStyle: "normal" }}>La suma de:</span>
          <span style={{ textTransform: "uppercase", fontSize: "10px" }}>{numeroALetras(Number(datos.valor))}</span>
        </div>

        {/* Conceptos */}
        <div style={{ background: "#fff", minHeight: "100px" }}>
          <div style={{ padding: "6px 10px", borderBottom: "1px solid #f1f5f9", fontSize: "8px", fontWeight: 900, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.2em", background: "#f8fafc" }}>
            Por concepto detallado de:
          </div>
          <div style={{ padding: "16px 20px" }}>
            {cargos.map((cargo: string, idx: number) => {
              const [nombre, precio] = cargo.split("|");
              return (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px dotted #e2e8f0", paddingBottom: "4px", marginBottom: "8px", textTransform: "uppercase", fontWeight: 700 }}>
                  <span style={{ color: "#334155", flex: 1 }}>- {nombre}</span>
                  <span style={{ color: "#111114", fontWeight: 900 }}>${precio?.replace("$", "")}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* MÉTODO DE PAGO */}
      <div style={{ border: "1px solid #111114", padding: "8px 24px", marginBottom: "32px", background: "#f8fafc", display: "flex", alignItems: "center", gap: "48px", fontSize: "10px", fontWeight: 900 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div style={{ width: "14px", height: "14px", border: "2px solid #111114", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {datos.metodo === "Efectivo" ? "X" : ""}
          </div>
          <span>EFECTIVO</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div style={{ width: "14px", height: "14px", border: "2px solid #111114", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {datos.metodo !== "Efectivo" ? "X" : ""}
          </div>
          <span>BANCO / TRANSF.</span>
        </div>
        {datos.referencia && (
          <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#64748b" }}>
            <span style={{ fontSize: "8px", fontWeight: 900, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.1em" }}>Ref.:</span>
            <span style={{ fontWeight: 900, color: "#334155" }}>{datos.referencia}</span>
          </div>
        )}
        <div style={{ flex: 1, fontSize: "9px", color: "#94a3b8", textAlign: "right", fontStyle: "italic", fontWeight: 700, textTransform: "uppercase" }}>
          Soporte original debe adjuntarse a este folio
        </div>
      </div>

      {/* FIRMAS */}
      <div style={{ display: "flex", justifyContent: "space-between", gap: "80px", padding: "0 16px", marginTop: "auto" }}>
        <div style={{ flex: 1, borderTop: "1px solid #111114", paddingTop: "4px", fontSize: "8px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", textAlign: "center", fontStyle: "italic" }}>
          Firma Administración
        </div>
        <div style={{ flex: 1, borderTop: "1px solid #111114", paddingTop: "4px", fontSize: "8px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", textAlign: "center", fontStyle: "italic" }}>
          Firma Contador
        </div>
      </div>

      {/* PIE */}
      <div style={{ textAlign: "center", marginTop: "24px" }}>
        <p style={{ fontSize: "8px", fontWeight: 900, fontStyle: "italic", color: "#94a3b8", background: "#f8fafc", padding: "6px 0", borderRadius: "4px", border: "1px solid #f1f5f9", textTransform: "uppercase", letterSpacing: "0.1em" }}>
          {`Certificado oficial de egreso - ${config.nombreConjunto}`}
        </p>
      </div>
    </div>
  );
};

// ── Versión con estilos INLINE agrandados, exclusiva para IMPRESIÓN ─────────
// Mismo ancho de "lienzo" (900px) que la versión de PDF, para que el navegador
// aplique el mismo factor de reducción al ajustar a la hoja; pero con textos,
// íconos y espaciados más grandes, así el resultado final impreso ocupa más
// alto de la hoja y se lee más grande, sin desfigurar el diseño.
const ComprobanteParaImprimir = ({ datos, config }: { datos: any; config: ConfigGlobal }) => {
  const cargos =
    datos.concepto && datos.concepto.includes("|")
      ? datos.concepto.includes("||")
        ? datos.concepto.split("||")
        : [datos.concepto]
      : [`${datos.concepto}|${Number(datos.valor).toLocaleString("es-CO")}`];

  const s = {
    wrap: {
      width: "900px",
      background: "#fff",
      fontFamily: "Arial, sans-serif",
      fontSize: "15px",
      color: "#1e293b",
      padding: "56px",
      boxSizing: "border-box" as const,
      lineHeight: "1.35",
      minHeight: "555px",
      display: "flex",
      flexDirection: "column" as const,
    },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      borderBottom: "3px solid #111114",
      paddingBottom: "22px",
      marginBottom: "32px",
      gap: "16px",
    },
    logo: { width: "220px", flexShrink: 0 as const },
    infoCenter: { flex: 1, textAlign: "center" as const, padding: "0 20px" },
    badge: {
      width: "200px",
      flexShrink: 0 as const,
      border: "3px solid #111114",
      padding: "12px",
      textAlign: "center" as const,
      borderRadius: "3px",
      background: "#f8fafc",
    },
    table: { border: "2px solid #111114", borderRadius: "3px", marginBottom: "6px" },
    row: { display: "flex", borderBottom: "2px solid #111114" },
    cell: { padding: "12px 16px", flex: 1, borderRight: "2px solid #111114" },
    cellRight: { padding: "12px 16px", width: "230px", flexShrink: 0 as const },
    label: {
      fontSize: "11px",
      fontWeight: 900,
      color: "#94a3b8",
      textTransform: "uppercase" as const,
      marginRight: "20px",
      letterSpacing: "0.1em",
    },
    bold: { fontWeight: 700, textTransform: "uppercase" as const },
    red: { color: "#e11d48", fontWeight: 900 },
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
          <div style={{ fontWeight: 900, fontSize: "17px", textTransform: "uppercase", marginBottom: "4px" }}>
            {config.nombreConjunto}
          </div>
          <div style={{ fontWeight: 900, fontSize: "15px", textTransform: "uppercase", marginBottom: "8px" }}>
            NIT. {config.nit}
          </div>
          <div style={{ ...s.gray, fontSize: "13px", fontWeight: 700 }}>{config.direccion}</div>
          {config.telefono && <div style={{ ...s.gray, fontSize: "13px", fontWeight: 700 }}>Celular: {config.telefono}</div>}
          {config.textoPieRecibo.split("\n").filter(Boolean).map((linea, i) => (
            <div key={i} style={{ ...s.gray, fontSize: "13px", fontWeight: 700 }}>{linea}</div>
          ))}
          {config.email && <div style={{ ...s.gray, fontSize: "13px", fontWeight: 700 }}>E-MAIL: {config.email}</div>}
        </div>
        <div style={s.badge}>
          <div style={{ fontSize: "11px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", marginBottom: "6px", letterSpacing: "1px" }}>
            Comprobante Egreso
          </div>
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
          <div style={{ ...s.cellRight, background: "#fff1f2", display: "flex", alignItems: "center", justifyContent: "space-between", borderRight: "none" }}>
            <span style={{ ...s.label, color: "#fda4af" }}>VALOR:</span>
            <span style={{ ...s.red, fontSize: "24px" }}>${Number(datos.valor).toLocaleString("es-CO")}</span>
          </div>
        </div>

        {/* Pagado a */}
        <div style={{ ...s.row }}>
          <div style={{ ...s.cell, borderRight: "none" }}>
            <span style={s.label}>Pagado a:</span>
            <span style={s.bold}>{datos.pagado_a}</span>
          </div>
        </div>

        {/* La suma de */}
        <div style={{ ...s.cell, borderBottom: "2px solid #111114", fontStyle: "italic", fontWeight: 700, background: "#fafafa" }}>
          <span style={{ ...s.label, fontStyle: "normal" }}>La suma de:</span>
          <span style={{ textTransform: "uppercase", fontSize: "14px" }}>{numeroALetras(Number(datos.valor))}</span>
        </div>

        {/* Conceptos */}
        <div style={{ background: "#fff", minHeight: "100px" }}>
          <div style={{ padding: "8px 16px", borderBottom: "1px solid #f1f5f9", fontSize: "11px", fontWeight: 900, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.2em", background: "#f8fafc" }}>
            Por concepto detallado de:
          </div>
          <div style={{ padding: "20px 26px" }}>
            {cargos.map((cargo: string, idx: number) => {
              const [nombre, precio] = cargo.split("|");
              return (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px dotted #e2e8f0", paddingBottom: "6px", marginBottom: "10px", textTransform: "uppercase", fontWeight: 700 }}>
                  <span style={{ color: "#334155", flex: 1 }}>- {nombre}</span>
                  <span style={{ color: "#111114", fontWeight: 900 }}>${precio?.replace("$", "")}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* MÉTODO DE PAGO */}
      <div style={{ border: "2px solid #111114", padding: "12px 30px", marginBottom: "40px", background: "#f8fafc", display: "flex", alignItems: "center", gap: "58px", fontSize: "13px", fontWeight: 900 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ width: "18px", height: "18px", border: "2px solid #111114", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {datos.metodo === "Efectivo" ? "X" : ""}
          </div>
          <span>EFECTIVO</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ width: "18px", height: "18px", border: "2px solid #111114", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {datos.metodo !== "Efectivo" ? "X" : ""}
          </div>
          <span>BANCO / TRANSF.</span>
        </div>
        {datos.referencia && (
          <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "#64748b" }}>
            <span style={{ fontSize: "11px", fontWeight: 900, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.1em" }}>Ref.:</span>
            <span style={{ fontWeight: 900, color: "#334155" }}>{datos.referencia}</span>
          </div>
        )}
        <div style={{ flex: 1, fontSize: "12px", color: "#94a3b8", textAlign: "right", fontStyle: "italic", fontWeight: 700, textTransform: "uppercase" }}>
          Soporte original debe adjuntarse a este folio
        </div>
      </div>

      {/* FIRMAS */}
      <div style={{ display: "flex", justifyContent: "space-between", gap: "100px", padding: "0 20px", marginTop: "auto" }}>
        <div style={{ flex: 1, borderTop: "2px solid #111114", paddingTop: "6px", fontSize: "11px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", textAlign: "center", fontStyle: "italic" }}>
          Firma Administración
        </div>
        <div style={{ flex: 1, borderTop: "2px solid #111114", paddingTop: "6px", fontSize: "11px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", textAlign: "center", fontStyle: "italic" }}>
          Firma Contador
        </div>
      </div>

      {/* PIE */}
      <div style={{ textAlign: "center", marginTop: "32px" }}>
        <p style={{ fontSize: "11px", fontWeight: 900, fontStyle: "italic", color: "#94a3b8", background: "#f8fafc", padding: "9px 0", borderRadius: "5px", border: "1px solid #f1f5f9", textTransform: "uppercase", letterSpacing: "0.1em" }}>
          {`Certificado oficial de egreso - ${config.nombreConjunto}`}
        </p>
      </div>
    </div>
  );
};

// ── Versión con tamaños fijos para mostrar en pantalla (sin breakpoints responsivos) ──
const ComprobanteContenido = ({ datos, config }: { datos: any; config: ConfigGlobal }) => {
  const cargos =
    datos.concepto && datos.concepto.includes("|")
      ? datos.concepto.includes("||")
        ? datos.concepto.split("||")
        : [datos.concepto]
      : [`${datos.concepto}|${Number(datos.valor).toLocaleString("es-CO")}`];

  return (
    <div className="w-[896px] max-w-none shrink-0 bg-white p-12 border border-slate-300 text-slate-800 font-sans text-[11.5px] leading-tight min-h-[555px] flex flex-col relative box-border overflow-visible shadow-sm print:shadow-none">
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
        <div className="w-[160px] flex-shrink-0 border-2 border-slate-900 p-2 text-center rounded-lg bg-slate-50 shadow-inner">
          <p className="font-black text-[9px] uppercase text-slate-400 mb-0.5 tracking-widest">Comprobante Egreso</p>
          <p className="text-2xl font-black text-slate-900 tabular-nums leading-none tracking-tighter">Nº {datos.numero}</p>
        </div>
      </div>

      {/* TABLA PRINCIPAL */}
      <div className="border border-slate-900 rounded-lg mb-0.5">
        <div className="flex border-b border-slate-900">
          <div className="flex-1 p-2.5 border-r border-slate-900 bg-slate-50/30 uppercase">
            <span className="font-black text-[8.5px] text-slate-400 mr-4 tracking-widest uppercase">Ciudad y Fecha:</span>
            <span className="font-bold text-[12.5px]">SOACHA, {datos.fecha}</span>
          </div>
          <div className="w-[180px] p-2.5 bg-rose-50 flex items-center justify-between">
            <span className="font-bold text-[8.5px] text-rose-400">VALOR:</span>
            <span className="font-black text-rose-600 text-lg tabular-nums leading-none">${Number(datos.valor).toLocaleString("es-CO")}</span>
          </div>
        </div>

        <div className="flex border-b border-slate-900 uppercase font-bold text-[11.5px]">
          <div className="flex-1 p-2.5">
            <span className="text-[8.5px] font-black text-slate-300 mr-4 uppercase">Pagado a:</span>
            {datos.pagado_a}
          </div>
        </div>

        <div className="p-2.5 border-b border-slate-900 italic text-[11px] font-bold bg-slate-50/10">
          <span className="not-italic uppercase font-black mr-4 text-[8px] text-slate-300 tracking-widest">La suma de:</span>
          {numeroALetras(Number(datos.valor))}
        </div>

        {/* CONCEPTO DETALLADO */}
        <div className="bg-white flex flex-col font-bold min-h-[100px]">
          <div className="p-1.5 border-b border-slate-50 text-[8px] font-black text-slate-400 tracking-[0.2em] bg-slate-50/50 uppercase">
            Por concepto detallado de:
          </div>
          <div className="flex-1 px-5 py-4 space-y-2 uppercase">
            {cargos.map((cargo: string, idx: number) => {
              const [nombre, precio] = cargo.split("|");
              return (
                <div key={idx} className="flex justify-between items-center text-[11px] border-b border-dotted border-slate-100 pb-1">
                  <span className="text-slate-700">- {nombre}</span>
                  <span className="text-slate-900 font-black tabular-nums">${precio?.replace("$", "")}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* MÉTODO DE PAGO */}
      <div className="border border-slate-900 px-6 py-2 mb-8 bg-slate-50/50 flex items-center gap-12 text-[10px] font-black">
        <div className="flex items-center gap-2">
          <div className="w-3.5 h-3.5 border-2 border-slate-900 flex items-center justify-center font-black">
            {datos.metodo === "Efectivo" ? "X" : ""}
          </div>
          <span>EFECTIVO</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3.5 h-3.5 border-2 border-slate-900 flex items-center justify-center font-black">
            {datos.metodo !== "Efectivo" ? "X" : ""}
          </div>
          <span>BANCO / TRANSF.</span>
        </div>
        {datos.referencia && (
          <div className="flex items-center gap-2 text-slate-500">
            <span className="text-[8px] font-black text-slate-300 uppercase tracking-widest">Ref.:</span>
            <span className="font-black text-slate-700">{datos.referencia}</span>
          </div>
        )}
        <div className="flex-1 text-[9px] text-slate-400 text-right italic font-bold uppercase">
          Soporte original debe adjuntarse a este folio
        </div>
      </div>

      {/* FIRMAS */}
      <div className="flex justify-between items-end mt-auto gap-20 px-4 pb-2">
        <div className="flex-1 border-t border-slate-900 pt-1 text-[8px] font-black uppercase text-slate-400 text-center italic">
          Firma Administración
        </div>
        <div className="flex-1 border-t border-slate-900 pt-1 text-[8px] font-black uppercase text-slate-400 text-center italic">
          Firma Contador
        </div>
      </div>

      {/* PIE */}
      <div className="text-center mt-6">
        <p className="text-[8px] font-black italic text-slate-400 bg-slate-50/50 py-1.5 rounded-lg border border-slate-100 uppercase tracking-widest">
          {`Certificado oficial de egreso - ${config.nombreConjunto}`}
        </p>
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

  const baseStyles = `
    @page { margin: 12mm; }
    body { background: white !important; margin: 0; padding: 0; font-family: Arial, sans-serif; }
    .print-wrap { width: 100%; height: auto; display: flex; justify-content: center; }
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; box-sizing: border-box; }
  `;

  // Genera el comprobante agrandado (ComprobanteParaImprimir) en un contenedor
  // invisible y lo manda a un iframe propio para imprimir. Al usar estilos
  // 100% inline (igual que la versión de PDF) no hace falta copiar el CSS de
  // todo el sitio al iframe, lo que hacía más lento el proceso antes de que
  // se abriera el cuadro de diálogo de impresión.
  const handlePrint = async () => {
    const off = document.createElement("div");
    off.style.cssText = "position:fixed;left:-9999px;top:0;";
    document.body.appendChild(off);

    const { createRoot } = await import("react-dom/client");
    const { flushSync } = await import("react-dom");
    const root = createRoot(off);
    flushSync(() => { root.render(<ComprobanteParaImprimir datos={datos} config={config} />); });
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
    doc.write(`<html><head><title>CE-${datos.numero}</title>
      <style>${baseStyles}</style>
    </head><body><div class="print-wrap">${html}</div></body></html>`);
    doc.close();

    iframe.onload = () => {
      const win = iframe.contentWindow;
      if (!win) { limpiar(); return; }
      // "afterprint" se dispara justo al cerrar el cuadro de diálogo del
      // sistema, ya sea que el usuario imprima o cancele; así el comprobante
      // se libera para poder cerrarlo apenas eso ocurra.
      win.onafterprint = limpiar;
      win.focus();
      win.print();
      // Respaldo por si el navegador no dispara "afterprint" (algunos casos
      // en Safari/Firefox); no interfiere si ya se limpió antes.
      setTimeout(limpiar, 60000);
    };
  };

  const handleGuardarPDF = async () => {
    const nombreArchivo = `CE-${datos.numero}`;
    try {
      const container = document.createElement("div");
      container.style.cssText = "position:fixed;left:-9999px;top:0;width:900px;background:#fff;";
      document.body.appendChild(container);

      const { createRoot } = await import("react-dom/client");
      const { flushSync } = await import("react-dom");
      const root = createRoot(container);
      flushSync(() => { root.render(<ComprobanteParaPDF datos={datos} config={config} />); });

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
                <ComprobanteContenido datos={datos} config={config} />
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