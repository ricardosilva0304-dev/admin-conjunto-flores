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

// ── Versión con tamaños fijos para mostrar en pantalla ──────────────────────
const ReciboContenido = ({ datos }: { datos: any }) => {
  const saldoAnterior = Number(datos.saldoAnterior) || 0;
  const abonoRealizado = Number(datos.valor) || 0;
  const nuevoSaldoRaw = saldoAnterior - abonoRealizado;
  const esSaldoAFavor = nuevoSaldoRaw < 0;
  const cargos = datos.concepto.includes("||") ? datos.concepto.split("||") : [datos.concepto];

  return (
    <div className="w-full bg-white p-12 border border-slate-300 text-slate-800 font-sans text-[11.5px] leading-tight flex flex-col relative box-border overflow-visible shadow-sm print:shadow-none">
      {/* HEADER */}
      <div className="flex justify-between items-center mb-6 border-b-2 border-slate-900 pb-4">
        <div className="w-[180px] flex-shrink-0">
          <img src="/logo.png" alt="Logo" className="w-full h-auto object-contain" />
        </div>
        <div className="flex-1 text-center px-4">
          <h2 className="font-black text-[11px] uppercase leading-none mb-1">Agrupación Res. El Parque de las Flores</h2>
          <h2 className="font-black text-[10px] uppercase leading-none mb-1">NIT. 832.011.421-3</h2>
          <p className="font-bold text-[10px] text-slate-500">Diagonal 9 # 4B-90 • Soacha, Cundinamarca</p>
          <p className="font-bold text-[10px] text-slate-500">Celular: 315 340 0657</p>
          <p className="font-bold text-[10px] text-slate-500">Banco Caja Social</p>
          <p className="font-bold text-[10px] text-slate-500">Cuenta de Ahorros 24511819298</p>
          <p className="font-bold text-[10px] text-red-600">Convenio 15939402 • Ref.: Torre y Apat.</p>
          <p className="font-bold text-[10px] text-slate-500">E-MAIL: cr.parquedelasflores@gmail.com</p>
        </div>
        <div className="w-[140px] flex-shrink-0 border-2 border-slate-900 p-2 text-center rounded-sm bg-slate-50 shadow-inner">
          <p className="font-black text-[8px] uppercase text-slate-400 mb-0.5 tracking-widest">Recibo de Caja</p>
          <p className="text-2xl font-black text-slate-900 tabular-nums leading-none tracking-tighter">Nº {datos.numero}</p>
        </div>
      </div>

      {/* TABLA PRINCIPAL */}
      <div className="border border-slate-900 rounded-sm mb-1">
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
    const nombreArchivo = `RC-${datos.numero}_${datos.unidad.replace(/\s/g, "")}`;
    const content = printRef.current;
    if (!content) return;

    try {
      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(content, {
        scale: 2.5,
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false,
        allowTaint: false,
      });

      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const usableW = pageW - margin * 2;
      const imgH = (canvas.height * usableW) / canvas.width;
      const yOffset = imgH < (pageH - margin * 2) ? (pageH - imgH) / 2 : margin;
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", margin, yOffset, usableW, imgH);
      pdf.save(`${nombreArchivo}.pdf`);
    } catch (err) {
      console.error("Error generando PDF:", err);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-md z-[500] flex flex-col items-center overflow-y-auto no-scrollbar p-3 sm:p-6 md:p-8">

      {/* BARRA DE ACCIONES */}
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

      {/* RECIBO VISIBLE EN PANTALLA */}
      <div ref={printRef} className="w-full max-w-4xl px-2 md:px-0 animate-in zoom-in-95 duration-500 pb-20">
        <ReciboContenido datos={datos} />
      </div>

    </div>
  );
}