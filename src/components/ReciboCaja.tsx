"use client";
import React, { useRef } from "react";
import { X } from "lucide-react";
import { numeroALetras } from "@/lib/utils";
import jsPDF from "jspdf";

interface ReciboProps {
  datos: {
    numero: string; fecha: string; nombre: string; unidad: string;
    valor: number; concepto: string; metodo: string; comprobante: string;
    saldoAnterior: number; email: string;
    fechaTransaccion?: string;
  };
  onClose: () => void;
}

// ── Versión con estilos INLINE para captura PDF ─────────────────────────────
const ReciboParaPDF = ({ datos }: { datos: any }) => {
  const saldoAnterior = Number(datos.saldoAnterior) || 0;
  const abonoRealizado = Number(datos.valor) || 0;
  const nuevoSaldoRaw = saldoAnterior - abonoRealizado;
  const esSaldoAFavor = nuevoSaldoRaw < 0;
  const cargos = datos.concepto.includes("||") ? datos.concepto.split("||") : [datos.concepto];

  const s = {
    wrap: { width: "900px", background: "#fff", fontFamily: "Arial, sans-serif", fontSize: "11px", color: "#1e293b", padding: "48px", boxSizing: "border-box" as const, lineHeight: "1.3" },
    header: { display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "2px solid #0f172a", paddingBottom: "16px", marginBottom: "24px", gap: "12px" },
    logo: { width: "180px", flexShrink: 0 as const },
    infoCenter: { flex: 1, textAlign: "center" as const, padding: "0 16px" },
    badge: { width: "130px", flexShrink: 0 as const, border: "2px solid #0f172a", padding: "8px", textAlign: "center" as const, borderRadius: "2px", background: "#f8fafc" },
    table: { border: "1px solid #0f172a", borderRadius: "2px", marginBottom: "4px" },
    row: { display: "flex", borderBottom: "1px solid #0f172a" },
    cell: { padding: "8px 10px", flex: 1, borderRight: "1px solid #0f172a" },
    cellRight: { padding: "8px 10px", width: "180px", flexShrink: 0 as const },
    label: { fontSize: "8px", fontWeight: 900, color: "#0f172a", textTransform: "uppercase" as const, marginRight: "4px" },
    bold: { fontWeight: 700, textTransform: "uppercase" as const },
    green: { color: "#059669", fontWeight: 900 },
    red: { color: "#dc2626" },
    rose: { color: "#e11d48", fontWeight: 900 },
    gray: { color: "#475569" },
  };

  return (
    <div style={s.wrap}>
      <div style={s.header}>
        <div style={s.logo}>
          <img src="/logo.png" alt="Logo" style={{ width: "100%", height: "auto" }} />
        </div>
        <div style={s.infoCenter}>
          <div style={{ fontWeight: 900, fontSize: "12px", textTransform: "uppercase", marginBottom: "2px" }}>Agrupación Res. El Parque de las Flores</div>
          <div style={{ fontWeight: 900, fontSize: "11px", textTransform: "uppercase", marginBottom: "6px" }}>NIT. 832.011.421-3</div>
          <div style={{ ...s.gray, fontSize: "10px", fontWeight: 700 }}>Diagonal 9 # 4B-90 • Soacha, Cundinamarca</div>
          <div style={{ ...s.gray, fontSize: "10px", fontWeight: 700 }}>Celular: 315 340 0657</div>
          <div style={{ ...s.gray, fontSize: "10px", fontWeight: 700 }}>Banco Caja Social</div>
          <div style={{ ...s.gray, fontSize: "10px", fontWeight: 700 }}>Cuenta de Ahorros 24511819298</div>
          <div style={{ ...s.red, fontSize: "10px", fontWeight: 700 }}>Convenio 15939402 • Ref.: Torre y Apat.</div>
          <div style={{ ...s.gray, fontSize: "10px", fontWeight: 700 }}>E-MAIL: cr.parquedelasflores@gmail.com</div>
        </div>
        <div style={s.badge}>
          <div style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", color: "#475569", marginBottom: "4px", letterSpacing: "1px" }}>Recibo de Caja</div>
          <div style={{ fontSize: "22px", fontWeight: 900, color: "#0f172a" }}>Nº {datos.numero}</div>
        </div>
      </div>

      <div style={s.table}>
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
        <div style={{ ...s.cell, borderBottom: "1px solid #0f172a", fontStyle: "italic", fontWeight: 700, background: "#fafafa" }}>
          <span style={{ ...s.label, fontStyle: "normal" }}>La suma de:</span>
          <span style={{ textTransform: "uppercase", fontSize: "10px" }}>{numeroALetras(datos.valor)}</span>
        </div>
        <div style={{ background: "#fff" }}>
          <div style={{ padding: "6px 10px", borderBottom: "1px solid #f1f5f9", fontSize: "8px", fontWeight: 900, color: "#0f172a", textTransform: "uppercase", letterSpacing: "1px", background: "#f8fafc" }}>
            Detalle de conceptos pagados
          </div>
          <div style={{ padding: "10px 20px" }}>
            {cargos.map((cargo: string, idx: number) => {
              const parts = cargo.split("|");
              return (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px dotted #e2e8f0", paddingBottom: "4px", marginBottom: "6px", textTransform: "uppercase", fontWeight: 700 }}>
                  <span style={{ color: "#334155", flex: 1 }}>{parts[0] || "Pago"}</span>
                  <span style={{ color: "#0f172a", fontWeight: 900 }}>{parts[1] || ""}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div style={{ border: "1px solid #0f172a", padding: "8px 24px", marginBottom: "16px", background: "#f8fafc", display: "flex", alignItems: "center", gap: "40px", fontSize: "9px", fontWeight: 900 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div style={{ width: "12px", height: "12px", border: "1px solid #0f172a", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {datos.metodo === "Efectivo" ? "X" : ""}
          </div>
          <span>EFECTIVO</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div style={{ width: "12px", height: "12px", border: "1px solid #0f172a", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {datos.metodo !== "Efectivo" ? "X" : ""}
          </div>
          <span>TRANSFERENCIA</span>
        </div>
        <div style={{ flex: 1, textAlign: "right", fontSize: "8px", color: "#475569", fontStyle: "italic", fontWeight: 700 }}>
          Ref: {datos.comprobante || "N/A"}
          {datos.fechaTransaccion && <span style={{ color: "#475569", marginLeft: "8px" }}> • Fecha Trx: {datos.fechaTransaccion}</span>}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 40px", borderTop: "1px solid #cbd5e1", borderBottom: "1px solid #cbd5e1", background: "#fafafa", marginBottom: "40px" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "7px", fontWeight: 900, color: "#334155", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "4px" }}>Saldo Anterior</div>
          <div style={{ fontWeight: 900, fontSize: "13px", color: "#0f172a" }}>${Math.abs(saldoAnterior).toLocaleString("es-CO")}</div>
        </div>
        <div style={{ color: "#94a3b8", fontSize: "16px" }}>−</div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "7px", fontWeight: 900, color: "#059669", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "4px" }}>Abono Realizado</div>
          <div style={{ fontWeight: 900, fontSize: "13px", color: "#059669" }}>${abonoRealizado.toLocaleString("es-CO")}</div>
        </div>
        <div style={{ color: "#94a3b8", fontSize: "16px" }}>=</div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "7px", fontWeight: 900, color: esSaldoAFavor ? "#059669" : "#e11d48", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "4px" }}>
            {esSaldoAFavor ? "Saldo a Favor" : "Saldo Pendiente"}
          </div>
          <div style={{ fontWeight: 900, fontSize: "15px", color: esSaldoAFavor ? "#059669" : "#e11d48", fontStyle: "italic" }}>
            ${Math.abs(nuevoSaldoRaw).toLocaleString("es-CO")}
          </div>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", gap: "80px", padding: "0 16px" }}>
        <div style={{ flex: 1, borderTop: "1px solid #0f172a", paddingTop: "4px", fontSize: "8px", fontWeight: 900, textTransform: "uppercase", color: "#64748b", textAlign: "center", fontStyle: "italic" }}>
          Firma Administración
        </div>
        <div style={{ flex: 1, borderTop: "1px solid #0f172a", paddingTop: "4px", fontSize: "8px", fontWeight: 900, textTransform: "uppercase", color: "#64748b", textAlign: "center", fontStyle: "italic" }}>
          Firma Contador
        </div>
      </div>
    </div>
  );
};

// ── Versión Tailwind para pantalla ───────────────────────────────────────────
const ReciboContenido = ({ datos }: { datos: any }) => {
  const saldoAnterior = Number(datos.saldoAnterior) || 0;
  const abonoRealizado = Number(datos.valor) || 0;
  const nuevoSaldoRaw = saldoAnterior - abonoRealizado;
  const esSaldoAFavor = nuevoSaldoRaw < 0;
  const cargos = datos.concepto.includes("||") ? datos.concepto.split("||") : [datos.concepto];

  return (
    <div className="w-full bg-white text-slate-700 font-sans leading-tight flex flex-col relative box-border p-5 text-[10px] sm:p-8 sm:text-[11px] md:p-12">

      {/* ── CABECERA ─────────────────────────────────────────────── */}
      <div className="flex justify-between items-center mb-5 sm:mb-7 border-b-2 border-slate-800 pb-4 gap-3">
        {/* Logo */}
        <div className="w-[88px] sm:w-[150px] md:w-[180px] flex-shrink-0">
          <img src="/logo.png" alt="Logo" className="w-full h-auto object-contain" />
        </div>

        {/* Info central */}
        <div className="flex-1 text-center px-2 sm:px-4 space-y-0.5">
          <h2 className="font-black text-[9px] sm:text-[11px] text-slate-900 uppercase leading-snug">Agrupación Res. El Parque de las Flores</h2>
          <h3 className="font-black text-[9px] sm:text-[10px] text-slate-800 uppercase">NIT. 832.011.421-3</h3>
          <p className="text-[7.5px] sm:text-[9.5px] text-slate-500 font-semibold">Diagonal 9 # 4B-90 • Soacha, Cundinamarca</p>
          <p className="text-[7.5px] sm:text-[9.5px] text-slate-500 font-semibold">Celular: 315 340 0657</p>
          <p className="text-[7.5px] sm:text-[9.5px] text-slate-500 font-semibold">Banco Caja Social</p>
          <p className="text-[7.5px] sm:text-[9.5px] text-slate-500 font-semibold">Cuenta de Ahorros 24511819298</p>
          <p className="text-[7.5px] sm:text-[9.5px] text-red-600 font-bold">Convenio 15939402 • Ref.: Torre y Apat.</p>
          <p className="text-[7.5px] sm:text-[9.5px] text-slate-500 font-semibold">E-MAIL: cr.parquedelasflores@gmail.com</p>
        </div>

        {/* Badge número */}
        <div className="w-[80px] sm:w-[118px] md:w-[134px] flex-shrink-0 border-2 border-slate-800 p-2 sm:p-2.5 text-center bg-slate-50">
          <p className="font-black text-[7px] sm:text-[8px] uppercase text-slate-500 mb-1 tracking-[0.15em]">Recibo de Caja</p>
          <p className="text-base sm:text-xl md:text-2xl font-black text-slate-900 tabular-nums leading-none">Nº {datos.numero}</p>
        </div>
      </div>

      {/* ── TABLA PRINCIPAL ──────────────────────────────────────── */}
      <div className="border border-slate-700 mb-1">

        {/* Fila: Fecha + Valor */}
        <div className="flex border-b border-slate-700">
          <div className="flex-1 px-3 py-2 sm:px-4 sm:py-2.5 border-r border-slate-700 bg-slate-50 flex flex-wrap items-center gap-1.5">
            <span className="font-black text-[7px] sm:text-[8px] text-slate-700 uppercase tracking-wide">Ciudad y Fecha:</span>
            <span className="font-bold text-slate-800 uppercase text-[10px] sm:text-[12px]">SOACHA, {datos.fecha}</span>
          </div>
          <div className="w-[130px] sm:w-[175px] px-3 py-2 sm:px-4 sm:py-2.5 bg-slate-100 flex items-center justify-between gap-1">
            <span className="font-black text-[7px] sm:text-[8px] text-slate-600 uppercase tracking-wide">Valor:</span>
            <span className="font-black text-emerald-600 text-sm sm:text-lg tabular-nums">${datos.valor.toLocaleString("es-CO")}</span>
          </div>
        </div>

        {/* Fila: Nombre + Unidad */}
        <div className="flex border-b border-slate-700 font-bold uppercase">
          <div className="flex-1 px-3 py-2 sm:px-4 sm:py-2.5 border-r border-slate-700 text-[9px] sm:text-[11px]">
            <span className="text-[7px] sm:text-[8px] font-black text-slate-700 mr-1.5 uppercase tracking-wide">Recibido de:</span>
            <span className="text-slate-800">{datos.nombre}</span>
          </div>
          <div className="w-[130px] sm:w-[175px] px-3 py-2 sm:px-4 sm:py-2.5 text-[9px] sm:text-[11px]">
            <span className="text-[7px] sm:text-[8px] font-black text-slate-700 mr-1.5 uppercase tracking-wide">Unidad:</span>
            <span className="text-slate-800">{datos.unidad}</span>
          </div>
        </div>

        {/* Fila: La suma de */}
        <div className="px-3 py-2 sm:px-4 sm:py-2.5 border-b border-slate-700 italic font-semibold bg-slate-50/60 text-[9px] sm:text-[10.5px]">
          <span className="not-italic font-black text-slate-700 mr-1.5 text-[7px] sm:text-[8px] uppercase tracking-wide">La suma de:</span>
          <span className="text-slate-700 uppercase">{numeroALetras(datos.valor)}</span>
        </div>

        {/* Conceptos */}
        <div className="bg-white">
          <div className="px-3 py-1.5 border-b border-slate-100 bg-slate-50 text-[7px] sm:text-[7.5px] font-black text-slate-700 uppercase tracking-[0.12em]">
            Detalle de conceptos pagados
          </div>
          <div className="px-4 sm:px-6 py-2.5 sm:py-3 space-y-1.5">
            {cargos.map((cargo: string, idx: number) => {
              const parts = cargo.split("|");
              return (
                <div key={idx} className="flex justify-between items-start gap-3 border-b border-dotted border-slate-200 pb-1.5 last:border-0 last:pb-0">
                  <span className="text-slate-600 font-semibold flex-1 leading-snug uppercase text-[8.5px] sm:text-[10px]">{parts[0] || "Pago"}</span>
                  <span className="text-slate-800 font-black tabular-nums flex-shrink-0 text-[8.5px] sm:text-[10px]">{parts[1] || ""}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── MÉTODO DE PAGO ───────────────────────────────────────── */}
      <div className="border border-slate-700 px-4 sm:px-6 py-2 sm:py-2.5 mb-4 sm:mb-5 bg-slate-50 flex flex-wrap items-center gap-4 sm:gap-10 text-[8px] sm:text-[9px] font-black text-slate-700">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="w-3 h-3 border border-slate-700 flex items-center justify-center flex-shrink-0 text-slate-800">
            {datos.metodo === "Efectivo" ? "X" : ""}
          </div>
          <span className="uppercase tracking-wide">Efectivo</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="w-3 h-3 border border-slate-700 flex items-center justify-center flex-shrink-0 text-slate-800">
            {datos.metodo !== "Efectivo" ? "X" : ""}
          </div>
          <span className="uppercase tracking-wide">Transferencia</span>
        </div>
        <div className="flex-1 text-[7px] sm:text-[8px] text-slate-500 text-right italic font-semibold min-w-0">
          Ref: {datos.comprobante || "N/A"}
          {datos.fechaTransaccion && (
            <span className="text-slate-500 ml-1.5"> • Fecha Trx: {datos.fechaTransaccion}</span>
          )}
        </div>
      </div>

      {/* ── SALDOS ───────────────────────────────────────────────── */}
      <div className="flex justify-between items-center px-4 sm:px-10 py-3.5 sm:py-4 border-y border-slate-200 bg-slate-50/60 gap-2 mb-7 sm:mb-10">
        <div className="text-center">
          <p className="text-[6.5px] sm:text-[7px] font-black text-slate-600 uppercase tracking-widest mb-1">Saldo Anterior</p>
          <p className="font-black text-[11px] sm:text-[13px] text-slate-800 tabular-nums">${Math.abs(saldoAnterior).toLocaleString("es-CO")}</p>
        </div>
        <div className="text-slate-400 text-sm">−</div>
        <div className="text-center">
          <p className="text-[6.5px] sm:text-[7px] font-black text-emerald-600 uppercase tracking-widest mb-1">Abono Realizado</p>
          <p className="font-black text-[11px] sm:text-[13px] text-emerald-600 tabular-nums">${abonoRealizado.toLocaleString("es-CO")}</p>
        </div>
        <div className="text-slate-400 text-sm">=</div>
        <div className="text-center">
          <p className={`text-[6.5px] sm:text-[7px] font-black uppercase tracking-widest mb-1 ${esSaldoAFavor ? "text-emerald-600" : "text-rose-600"}`}>
            {esSaldoAFavor ? "Saldo a Favor" : "Saldo Pendiente"}
          </p>
          <p className={`font-black text-[12px] sm:text-[15px] tabular-nums italic ${esSaldoAFavor ? "text-emerald-600" : "text-rose-600"}`}>
            ${Math.abs(nuevoSaldoRaw).toLocaleString("es-CO")}
          </p>
        </div>
      </div>

      {/* ── FIRMAS ───────────────────────────────────────────────── */}
      <div className="flex justify-between items-end gap-8 sm:gap-24 px-3 sm:px-6 pb-1">
        <div className="flex-1 border-t border-slate-700 pt-1.5 text-[7px] sm:text-[8px] font-black uppercase text-slate-500 text-center italic tracking-wide">
          Firma Administración
        </div>
        <div className="flex-1 border-t border-slate-700 pt-1.5 text-[7px] sm:text-[8px] font-black uppercase text-slate-500 text-center italic tracking-wide">
          Firma Contador
        </div>
      </div>
    </div>
  );
};

export default function ReciboCaja({ datos, onClose }: ReciboProps) {
  const printRef = useRef<HTMLDivElement>(null);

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
    const iframe = document.createElement("iframe");
    iframe.style.cssText = "position:fixed;bottom:0;right:0;width:0;height:0;border:0;";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) return;
    doc.write(`<html><head><title>RC-${datos.numero}</title>${getStyles()}
      <style>${baseStyles}</style>
    </head><body><div class="print-wrap">${content.innerHTML}</div>
    <script>window.onload=()=>{window.print();setTimeout(()=>window.frameElement?.remove(),500);};<\/script>
    </body></html>`);
    doc.close();
  };

  const handleGuardarPDF = async () => {
    const content = printRef.current;
    if (!content) return;
    const html2canvas = (await import("html2canvas")).default;
    const nombreArchivo = `RC-${datos.numero}_${datos.unidad.replace(/\s/g, "")}`;
    try {
      const originalWidth = content.style.width;
      const originalMaxWidth = content.style.maxWidth;
      content.style.width = "900px";
      content.style.maxWidth = "900px";
      const canvas = await html2canvas(content, {
        scale: 2.5, useCORS: true, backgroundColor: "#ffffff",
        logging: false, allowTaint: false, windowWidth: 900,
      });
      content.style.width = originalWidth;
      content.style.maxWidth = originalMaxWidth;
      const dataUrl = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const usableW = pageW - margin * 2;
      const imgH = (canvas.height * usableW) / canvas.width;
      const yOffset = imgH < (pageH - margin * 2) ? (pageH - imgH) / 2 : margin;
      pdf.addImage(dataUrl, "PNG", margin, yOffset, usableW, imgH);
      pdf.save(`${nombreArchivo}.pdf`);
    } catch (err) {
      console.error("Error generando PDF:", err);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-md z-[500] flex flex-col items-center overflow-y-auto no-scrollbar p-3 sm:p-6 md:p-8">

      {/* BARRA ACCIONES */}
      <div className="no-print w-full max-w-4xl bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl mb-4 sm:mb-6 flex justify-between items-center shadow-2xl border border-white/20 sticky top-0 z-10">
        <div className="flex items-center gap-2 sm:gap-3">
          <button onClick={handlePrint} className="flex items-center gap-2 bg-slate-900 hover:bg-black text-white px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl font-black text-[10px] sm:text-[11px] uppercase tracking-widest transition-all active:scale-95">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" /></svg>
            Imprimir
          </button>
          <button onClick={handleGuardarPDF} className="flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl font-black text-[10px] sm:text-[11px] uppercase tracking-widest transition-all active:scale-95">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="12" y1="18" x2="12" y2="12" /><line x1="9" y1="15" x2="15" y2="15" /></svg>
            Guardar PDF
          </button>
        </div>
        <button onClick={onClose} className="p-2.5 sm:p-3 bg-slate-100 text-slate-400 hover:text-rose-500 rounded-xl transition-all">
          <X size={20} />
        </button>
      </div>

      {/* RECIBO */}
      <div ref={printRef} className="w-full max-w-4xl bg-white shadow-2xl animate-in zoom-in-95 duration-500 mb-10" style={{ borderRadius: 0 }}>
        <ReciboContenido datos={datos} />
      </div>
    </div>
  );
}