"use client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { calcularValorDeudaHoy, formatPeriodo, hoyCol, numeroALetras, periodoOrdenDeuda, limpiarNombreInteresDuplicado } from "@/lib/utils";
import jsPDF from "jspdf";
import HistorialPagosAnual from "../HistorialPagosAnual";
import { useConfigGlobal, ConfigGlobal } from "@/lib/useConfigGlobal";
import {
  CheckCircle2, AlertTriangle, Loader2, FileDown,
  Receipt, ChevronDown, ChevronUp, BadgeCheck,
  Clock, Calendar, X, Banknote, CreditCard, TrendingDown, History,
} from "lucide-react";

interface Deuda {
  id: number;
  concepto_nombre: string;
  monto_original: number;
  saldo_pendiente: number;
  precio_m1: number;
  precio_m2: number;
  causaciones_globales?: { mes_causado: string; tipo_cobro: string };
}
interface Pago {
  id: number;
  numero_recibo: number;
  fecha_pago: string;
  monto_total: number;
  metodo_pago: string;
  concepto_texto: string;
  comprobante?: string;
  saldo_anterior?: number;
}

// ── Recibo PDF (el diseño impreso se mantiene claro/imprimible, igual que antes) ──
function ReciboParaPDF({ datos, config }: { datos: any; config: ConfigGlobal }) {
  const saldoAnterior = Number(datos.saldoAnterior) || 0;
  const abonoRealizado = Number(datos.valor) || 0;
  const nuevoSaldoRaw = saldoAnterior - abonoRealizado;
  const esSaldoAFavor = nuevoSaldoRaw < 0;
  const cargos = datos.concepto?.includes("||") ? datos.concepto.split("||") : [datos.concepto || ""];
  const s = {
    wrap: { width: "900px", background: "#fff", fontFamily: "Arial,sans-serif", fontSize: "11px", color: "#1e293b", padding: "48px", boxSizing: "border-box" as const, lineHeight: "1.3" },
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
    gray: { color: "#64748b" },
  };
  return (
    <div style={s.wrap}>
      <div style={s.header}>
        <div style={s.logo}><img src={config.logoUrl} alt="Logo" style={{ width: "100%", height: "auto" }} /></div>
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
          <div style={s.cell}><span style={s.label}>Recibido de:</span><span style={s.bold}>{datos.nombre}</span></div>
          <div style={{ ...s.cellRight, borderRight: "none" }}><span style={s.label}>Unidad:</span><span style={s.bold}>{datos.unidad}</span></div>
        </div>
        <div style={{ ...s.cell, borderBottom: "1px solid #0f172a", fontStyle: "italic", fontWeight: 700, background: "#fafafa" }}>
          <span style={{ ...s.label, fontStyle: "normal" }}>La suma de:</span>
          <span style={{ textTransform: "uppercase", fontSize: "10px" }}>{numeroALetras(datos.valor)}</span>
        </div>
        <div style={{ background: "#fff" }}>
          <div style={{ padding: "6px 10px", borderBottom: "1px solid #f1f5f9", fontSize: "8px", fontWeight: 900, color: "#0f172a", textTransform: "uppercase", letterSpacing: "1px", background: "#f8fafc" }}>Detalle de conceptos pagados</div>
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
          <div style={{ width: "12px", height: "12px", border: "1px solid #0f172a", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{datos.metodo === "Efectivo" ? "X" : ""}</div>
          <span>EFECTIVO</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div style={{ width: "12px", height: "12px", border: "1px solid #0f172a", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{datos.metodo !== "Efectivo" ? "X" : ""}</div>
          <span>TRANSFERENCIA</span>
        </div>
        <div style={{ flex: 1, textAlign: "right", fontSize: "8px", color: "#94a3b8", fontStyle: "italic", fontWeight: 700 }}>Ref: {datos.comprobante || "N/A"}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 40px", borderTop: "1px solid #e2e8f0", borderBottom: "1px solid #e2e8f0", background: "#fafafa", marginBottom: "40px" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "7px", fontWeight: 900, color: "#0f172a", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "4px" }}>Saldo Anterior</div>
          <div style={{ fontWeight: 900, fontSize: "13px", color: "#0f172a" }}>${Math.abs(saldoAnterior).toLocaleString("es-CO")}</div>
        </div>
        <div style={{ color: "#cbd5e1", fontSize: "16px" }}>−</div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "7px", fontWeight: 900, color: "#059669", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "4px" }}>Abono Realizado</div>
          <div style={{ fontWeight: 900, fontSize: "13px", color: "#059669" }}>${abonoRealizado.toLocaleString("es-CO")}</div>
        </div>
        <div style={{ color: "#cbd5e1", fontSize: "16px" }}>=</div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "7px", fontWeight: 900, color: esSaldoAFavor ? "#059669" : "#e11d48", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "4px" }}>{esSaldoAFavor ? "Saldo a Favor" : "Saldo Pendiente"}</div>
          <div style={{ fontWeight: 900, fontSize: "15px", color: esSaldoAFavor ? "#059669" : "#e11d48", fontStyle: "italic" }}>${Math.abs(nuevoSaldoRaw).toLocaleString("es-CO")}</div>
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "80px", padding: "0 16px" }}>
        <div style={{ flex: 1, borderTop: "1px solid #0f172a", paddingTop: "4px", fontSize: "8px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", textAlign: "center", fontStyle: "italic" }}>Firma Administración</div>
        <div style={{ flex: 1, borderTop: "1px solid #0f172a", paddingTop: "4px", fontSize: "8px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", textAlign: "center", fontStyle: "italic" }}>Firma Contador</div>
      </div>
    </div>
  );
}

function ReciboModal({ pago, residente, onClose }: { pago: Pago; residente: any; onClose: () => void }) {
  const { config } = useConfigGlobal();
  const printRef = useRef<HTMLDivElement>(null);
  const [guardando, setGuardando] = useState(false);
  const unidad = `T${residente.torre.slice(-1)}-${residente.apartamento}`;
  const fecha = new Date(pago.fecha_pago + "T12:00:00").toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" }).toUpperCase();
  const datos = { numero: pago.numero_recibo, fecha, nombre: residente.nombre, unidad, valor: Number(pago.monto_total), concepto: pago.concepto_texto || "", metodo: pago.metodo_pago, comprobante: pago.comprobante || "", saldoAnterior: Number(pago.saldo_anterior) || 0, fechaTransaccion: undefined };

  async function handleGuardarPDF() {
    const content = printRef.current;
    if (!content) return;
    setGuardando(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const orig = content.style.width;
      content.style.width = "900px";
      const canvas = await html2canvas(content, { scale: 2.5, useCORS: true, backgroundColor: "#ffffff", logging: false, allowTaint: false, windowWidth: 900 });
      content.style.width = orig;
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const usableW = pageW - margin * 2;
      const imgH = (canvas.height * usableW) / canvas.width;
      const yOffset = imgH < (pageH - margin * 2) ? (pageH - imgH) / 2 : margin;
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", margin, yOffset, usableW, imgH);
      pdf.save(`RC-${pago.numero_recibo}_${unidad}.pdf`);
    } catch (err) { console.error("Error PDF:", err); } finally { setGuardando(false); }
  }

  return createPortal(
    <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-[800] flex flex-col items-center overflow-y-auto p-3 sm:p-6">
      <div className="w-full max-w-4xl bg-[#111823] border border-white/10 p-3 rounded-2xl mb-4 flex justify-between items-center shadow-2xl sticky top-0 z-10">
        <button onClick={handleGuardarPDF} disabled={guardando}
          className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-white px-5 py-3 rounded-xl font-black text-sm uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50">
          {guardando ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}
          {guardando ? "Generando..." : "Descargar PDF"}
        </button>
        <button onClick={onClose} className="p-3 bg-white/5 text-slate-400 hover:text-rose-400 rounded-xl transition-all"><X size={20} /></button>
      </div>
      <div ref={printRef} className="w-full max-w-4xl bg-white shadow-2xl mb-10 overflow-hidden" style={{ borderRadius: 0 }}>
        <ReciboParaPDF datos={datos} config={config} />
      </div>
    </div>,
    document.body
  );
}

export default function PortalEstadoCuenta() {
  const { residente } = usePortal();
  const { config } = useConfigGlobal();
  const [deudas, setDeudas] = useState<Deuda[]>([]);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [loading, setLoading] = useState(true);
  const [descargando, setDescargando] = useState<number | null>(null);

  const [historialAbierto, setHistorialAbierto] = useState(false);
  const [mostrarHistorialAnual, setMostrarHistorialAnual] = useState(false);

  async function descargarPDF(p: Pago) {
    if (!residente) return;
    setDescargando(p.id);
    const unidad = `T${residente.torre.slice(-1)}-${residente.apartamento}`;
    const fecha = new Date(p.fecha_pago + "T12:00:00")
      .toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" })
      .toUpperCase();
    const datos = {
      numero: p.numero_recibo, fecha, nombre: residente.nombre, unidad,
      valor: Number(p.monto_total), concepto: p.concepto_texto || "",
      metodo: p.metodo_pago, comprobante: p.comprobante || "",
      saldoAnterior: Number(p.saldo_anterior) || 0,
    };

    try {
      const container = document.createElement("div");
      container.style.cssText = "position:fixed;left:-9999px;top:0;width:900px;background:#fff;";
      document.body.appendChild(container);

      const { createRoot } = await import("react-dom/client");
      const root = createRoot(container);
      const { flushSync } = await import("react-dom");
      flushSync(() => {
        root.render(<ReciboParaPDF datos={datos} config={config} />);
      });

      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(container, {
        scale: 2.5, useCORS: true, backgroundColor: "#ffffff",
        logging: false, allowTaint: false, windowWidth: 900,
      });

      root.unmount();
      document.body.removeChild(container);

      const jsPDF = (await import("jspdf")).default;
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const usableW = pageW - margin * 2;
      const imgH = (canvas.height * usableW) / canvas.width;
      const yOffset = imgH < (pageH - margin * 2) ? (pageH - imgH) / 2 : margin;
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", margin, yOffset, usableW, imgH);
      pdf.save(`RC-${p.numero_recibo}_${unidad}.pdf`);
    } catch (err) {
      console.error("Error PDF:", err);
    } finally {
      setDescargando(null);
    }
  }

  useEffect(() => { if (residente) cargarDatos(); }, [residente]);

  async function cargarDatos() {
    if (!residente) return;
    setLoading(true);
    const [dRes, pRes] = await Promise.all([
      supabase.from("deudas_residentes").select("*, causaciones_globales(mes_causado, tipo_cobro)").eq("residente_id", residente.id).gt("saldo_pendiente", 0),
      supabase.from("pagos").select("id, numero_recibo, fecha_pago, monto_total, metodo_pago, concepto_texto, comprobante, saldo_anterior").eq("residente_id", residente.id).order("id", { ascending: false }).limit(20),
    ]);
    if (dRes.data) {
      const ordenadas = [...dRes.data]
        .map(d => d.es_interes ? { ...d, concepto_nombre: limpiarNombreInteresDuplicado(d.concepto_nombre) } : d)
        .sort((a, b) => periodoOrdenDeuda(b).localeCompare(periodoOrdenDeuda(a)));
      setDeudas(ordenadas);
    }
    if (pRes.data) setPagos(pRes.data);
    setLoading(false);
  }

  const totalDeuda = deudas.reduce((acc, d) => acc + calcularValorDeudaHoy(d), 0);
  const esPazYSalvo = totalDeuda <= 0;
  const hoy = hoyCol();
  const dia = hoy.getDate();

  if (loading) return (
    <div className="flex items-center justify-center py-32">
      <Loader2 className="animate-spin text-emerald-500" size={30} />
    </div>
  );

  return (
    <div className="space-y-4">

      {/* ── BANNER ESTADO ── */}
      {esPazYSalvo ? (
        <div className="rounded-3xl overflow-hidden bg-gradient-to-br from-emerald-500 to-teal-600 p-5 text-white shadow-lg shadow-emerald-900/30">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center flex-shrink-0 backdrop-blur-sm">
              <BadgeCheck size={30} className="text-white" />
            </div>
            <div>
              <p className="text-white/70 text-sm font-bold uppercase tracking-widest">Estado de cuenta</p>
              <h2 className="text-2xl font-black leading-tight">¡Paz y salvo! ✓</h2>
              <p className="text-white/80 text-base mt-0.5">Tu unidad está al día con todas las obligaciones.</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl overflow-hidden bg-gradient-to-br from-rose-500 to-rose-700 p-5 text-white shadow-lg shadow-rose-900/30">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center flex-shrink-0 backdrop-blur-sm">
              <AlertTriangle size={28} className="text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white/70 text-sm font-bold uppercase tracking-widest">Saldo pendiente</p>
              <h2 className="text-2xl font-black leading-tight">Tienes deudas activas</h2>
              <p className="text-white/80 text-base mt-0.5">Revisa las obligaciones abajo para ponerte al día.</p>
            </div>
            <div className="flex-shrink-0 bg-white/20 backdrop-blur-sm rounded-2xl px-4 py-3 text-center">
              <p className="text-white/70 text-xs font-bold uppercase tracking-wider">Total</p>
              <p className="text-2xl font-black tabular-nums">${totalDeuda.toLocaleString("es-CO")}</p>
            </div>
          </div>
        </div>
      )}

      {/* ── INFO PAGO ── */}
      {!esPazYSalvo && (
        <div className="bg-blue-500/10 border border-blue-500/25 rounded-3xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Banknote size={18} className="text-blue-400 flex-shrink-0" />
            <p className="text-base font-black text-blue-200">¿Cómo pagar?</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-blue-200">
            <div className="bg-[#0a0e14] rounded-2xl p-3.5 border border-blue-500/20">
              <p className="font-black text-blue-400 text-xs uppercase tracking-widest mb-1">Banco</p>
              <p className="font-bold">Banco Caja Social</p>
              <p className="font-bold">Cta. Ahorros <span className="font-black">24511819298</span></p>
            </div>
            <div className="bg-[#0a0e14] rounded-2xl p-3.5 border border-blue-500/20">
              <p className="font-black text-blue-400 text-xs uppercase tracking-widest mb-1">Referencia</p>
              <p className="font-bold">Convenio <span className="font-black">15939402</span></p>
              <p className="font-bold">Ref: Tu torre + apartamento</p>
            </div>
          </div>
          {dia <= 10 && (
            <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/25 rounded-2xl px-3.5 py-2.5">
              <CreditCard size={15} className="text-emerald-400" />
              <p className="text-sm font-bold text-emerald-300">Estás en período de descuento (días 1–10) ✓</p>
            </div>
          )}
        </div>
      )}

      {/* ── OBLIGACIONES PENDIENTES ── */}
      {deudas.length > 0 && (
        <div className="bg-[#111823] rounded-3xl border border-white/10 overflow-hidden">
          <div className="px-4 py-4 border-b border-white/5 flex items-center gap-2.5">
            <TrendingDown size={17} className="text-rose-400" />
            <h3 className="text-base font-black text-white flex-1">Obligaciones pendientes</h3>
            <span className="bg-rose-500/15 text-rose-400 text-xs font-black px-2.5 py-1 rounded-full">{deudas.length}</span>
          </div>
          <div className="divide-y divide-white/5">
            {deudas.map((d) => {
              const valorHoy = calcularValorDeudaHoy(d);
              const descuento = dia <= 10 && valorHoy < Number(d.monto_original);
              return (
                <div key={d.id} className="px-4 py-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-500/10 flex items-center justify-center flex-shrink-0">
                    <Receipt size={17} className="text-rose-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-base font-bold text-slate-100 leading-tight truncate">{d.concepto_nombre}</p>
                    <p className="text-sm text-slate-500 mt-1 flex items-center gap-1.5">
                      <Calendar size={12} />{formatPeriodo(d)}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-base font-black text-rose-400 tabular-nums">${valorHoy.toLocaleString("es-CO")}</p>
                    {descuento && <p className="text-xs text-emerald-400 font-bold mt-0.5">Con descuento ✓</p>}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="px-4 py-4 bg-white/[0.03] border-t border-white/5 flex justify-between items-center">
            <span className="text-sm font-black text-slate-400 uppercase tracking-wide">Total a pagar</span>
            <span className="text-lg font-black text-rose-400 tabular-nums">${totalDeuda.toLocaleString("es-CO")}</span>
          </div>
        </div>
      )}

      {/* Paz y salvo sin deudas */}
      {esPazYSalvo && (
        <div className="bg-[#111823] rounded-3xl border border-white/10 p-6 text-center">
          <CheckCircle2 size={36} className="text-emerald-400 mx-auto mb-2.5" />
          <p className="font-black text-slate-100 text-base">Sin obligaciones pendientes</p>
          <p className="text-sm text-slate-500 mt-1.5">
            {dia <= 10 ? "Estás en el período de descuento (días 1–10)." : "Los cobros del mes aparecerán aquí cuando sean causados."}
          </p>
        </div>
      )}

      {/* ── HISTORIAL DE PAGOS ── */}
      <div className="bg-[#111823] rounded-3xl border border-white/10 overflow-hidden">
        <div className="w-full px-4 py-4 flex items-center gap-3">
          <button onClick={() => setHistorialAbierto(!historialAbierto)}
            className="flex-1 min-w-0 flex items-center gap-3 text-left hover:opacity-80 transition-opacity">
            <div className="w-10 h-10 rounded-2xl bg-white/5 flex items-center justify-center flex-shrink-0">
              <Receipt size={17} className="text-slate-400" />
            </div>
            <span className="text-base font-black text-white flex-1 truncate">Historial de pagos</span>
            <span className="text-sm font-bold text-slate-400 bg-white/5 px-2.5 py-1 rounded-full flex-shrink-0">{pagos.length}</span>
          </button>
          <button onClick={() => setMostrarHistorialAnual(true)}
            title="Ver historial anual e imprimir"
            className="p-3 rounded-2xl bg-white/5 hover:bg-emerald-500/15 hover:text-emerald-400 text-slate-400 transition-all active:scale-95 border border-white/5 flex-shrink-0">
            <History size={18} />
          </button>
          <button onClick={() => setHistorialAbierto(!historialAbierto)}
            className="p-2 text-slate-400 flex-shrink-0">
            {historialAbierto ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        </div>

        {historialAbierto && (
          <div className="border-t border-white/5">
            {pagos.length === 0 ? (
              <div className="py-12 text-center">
                <Clock size={30} className="mx-auto mb-2 text-slate-700" />
                <p className="text-sm font-bold text-slate-500 uppercase tracking-wider">Sin pagos registrados</p>
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {pagos.map((p) => {
                  const fecha = new Date(p.fecha_pago + "T12:00:00").toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
                  return (
                    <div key={p.id} className="px-4 py-4 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                        <Receipt size={17} className="text-emerald-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-base font-black text-slate-100">Recibo #{p.numero_recibo}</p>
                        <p className="text-sm text-slate-500 font-medium mt-0.5">{fecha} · {p.metodo_pago}</p>
                      </div>
                      <p className="text-base font-black text-emerald-400 tabular-nums flex-shrink-0">${Number(p.monto_total).toLocaleString("es-CO")}</p>
                      <button onClick={() => descargarPDF(p)}
                        disabled={descargando === p.id}
                        className="ml-1 flex-shrink-0 p-3 rounded-2xl bg-white/5 hover:bg-emerald-500/15 hover:text-emerald-400 text-slate-400 transition-all active:scale-95 border border-white/5 disabled:opacity-50"
                        title="Descargar recibo PDF">
                        {descargando === p.id
                          ? <Loader2 size={16} className="animate-spin" />
                          : <FileDown size={16} />
                        }
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {mostrarHistorialAnual && residente && (
        <HistorialPagosAnual
          residente={residente}
          onClose={() => setMostrarHistorialAnual(false)}
        />
      )}

    </div>
  );
}
