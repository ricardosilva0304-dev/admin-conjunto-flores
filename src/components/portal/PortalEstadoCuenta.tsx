"use client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { calcularValorDeudaHoy, formatPeriodo, hoyCol, numeroALetras } from "@/lib/utils";
import jsPDF from "jspdf";
import {
  CheckCircle2, AlertTriangle, Loader2, FileDown,
  Receipt, ChevronDown, ChevronUp, TrendingDown,
  BadgeCheck, Clock, Calendar, X,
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

// ── Recibo idéntico al de ReciboCaja.tsx (estilos inline para html2canvas) ──
function ReciboParaPDF({ datos }: { datos: any }) {
  const saldoAnterior = Number(datos.saldoAnterior) || 0;
  const abonoRealizado = Number(datos.valor) || 0;
  const nuevoSaldoRaw = saldoAnterior - abonoRealizado;
  const esSaldoAFavor = nuevoSaldoRaw < 0;
  const cargos = datos.concepto?.includes("||")
    ? datos.concepto.split("||")
    : [datos.concepto || ""];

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
      {/* HEADER */}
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
          <div style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", marginBottom: "4px", letterSpacing: "1px" }}>Recibo de Caja</div>
          <div style={{ fontSize: "22px", fontWeight: 900, color: "#0f172a" }}>Nº {datos.numero}</div>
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
        <div style={{ ...s.cell, borderBottom: "1px solid #0f172a", fontStyle: "italic", fontWeight: 700, background: "#fafafa" }}>
          <span style={{ ...s.label, fontStyle: "normal" }}>La suma de:</span>
          <span style={{ textTransform: "uppercase", fontSize: "10px" }}>{numeroALetras(datos.valor)}</span>
        </div>

        {/* Conceptos */}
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

      {/* MÉTODO DE PAGO */}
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
        <div style={{ flex: 1, textAlign: "right", fontSize: "8px", color: "#94a3b8", fontStyle: "italic", fontWeight: 700 }}>
          Ref: {datos.comprobante || "N/A"}
        </div>
      </div>

      {/* SALDOS */}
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
        <div style={{ flex: 1, borderTop: "1px solid #0f172a", paddingTop: "4px", fontSize: "8px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", textAlign: "center", fontStyle: "italic" }}>
          Firma Administración
        </div>
        <div style={{ flex: 1, borderTop: "1px solid #0f172a", paddingTop: "4px", fontSize: "8px", fontWeight: 900, textTransform: "uppercase", color: "#94a3b8", textAlign: "center", fontStyle: "italic" }}>
          Firma Contador
        </div>
      </div>
    </div>
  );
}

// ── Modal de previsualización del recibo ────────────────────────────────────
function ReciboModal({ pago, residente, onClose }: { pago: Pago; residente: any; onClose: () => void }) {
  const printRef = useRef<HTMLDivElement>(null);
  const [guardando, setGuardando] = useState(false);

  const unidad = `T${residente.torre.slice(-1)}-${residente.apartamento}`;
  const fecha = new Date(pago.fecha_pago + "T12:00:00")
    .toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" })
    .toUpperCase();

  const datos = {
    numero: pago.numero_recibo,
    fecha,
    nombre: residente.nombre,
    unidad,
    valor: Number(pago.monto_total),
    concepto: pago.concepto_texto || "",
    metodo: pago.metodo_pago,
    comprobante: pago.comprobante || "",
    saldoAnterior: Number(pago.saldo_anterior) || 0,
    fechaTransaccion: undefined,
  };

  async function handleGuardarPDF() {
    const content = printRef.current;
    if (!content) return;
    setGuardando(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const orig = content.style.width;
      content.style.width = "900px";
      const canvas = await html2canvas(content, {
        scale: 2.5, useCORS: true, backgroundColor: "#ffffff",
        logging: false, allowTaint: false, windowWidth: 900,
      });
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
    } catch (err) {
      console.error("Error PDF:", err);
    } finally {
      setGuardando(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-md z-[800] flex flex-col items-center overflow-y-auto p-3 sm:p-6">
      {/* Barra acciones */}
      <div className="w-full max-w-4xl bg-white p-3 rounded-2xl mb-4 flex justify-between items-center shadow-2xl sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <button
            onClick={handleGuardarPDF}
            disabled={guardando}
            className="flex items-center gap-2 bg-slate-900 hover:bg-black text-white px-5 py-2.5 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50"
          >
            {guardando
              ? <Loader2 size={14} className="animate-spin" />
              : <FileDown size={14} />
            }
            {guardando ? "Generando..." : "Descargar PDF"}
          </button>
        </div>
        <button
          onClick={onClose}
          className="p-2.5 bg-slate-100 text-slate-400 hover:text-rose-500 rounded-xl transition-all"
        >
          <X size={20} />
        </button>
      </div>

      {/* Recibo */}
      <div
        ref={printRef}
        className="w-full max-w-4xl bg-white shadow-2xl mb-10 overflow-hidden"
        style={{ borderRadius: 0 }}
      >
        <ReciboParaPDF datos={datos} />
      </div>
    </div>,
    document.body
  );
}

// ── Componente principal ────────────────────────────────────────────────────
export default function PortalEstadoCuenta() {
  const { residente } = usePortal();
  const [deudas, setDeudas] = useState<Deuda[]>([]);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [loading, setLoading] = useState(true);
  const [historialAbierto, setHistorialAbierto] = useState(false);
  const [reciboAbierto, setReciboAbierto] = useState<Pago | null>(null);

  useEffect(() => { if (residente) cargarDatos(); }, [residente]);

  async function cargarDatos() {
    if (!residente) return;
    setLoading(true);
    const [dRes, pRes] = await Promise.all([
      supabase
        .from("deudas_residentes")
        .select("*, causaciones_globales(mes_causado, tipo_cobro)")
        .eq("residente_id", residente.id)
        .gt("saldo_pendiente", 0),
      supabase
        .from("pagos")
        .select("id, numero_recibo, fecha_pago, monto_total, metodo_pago, concepto_texto, comprobante, saldo_anterior")
        .eq("residente_id", residente.id)
        .order("id", { ascending: false })
        .limit(20),
    ]);
    if (dRes.data) setDeudas(dRes.data);
    if (pRes.data) setPagos(pRes.data);
    setLoading(false);
  }

  const totalDeuda = deudas.reduce((acc, d) => acc + calcularValorDeudaHoy(d), 0);
  const esPazYSalvo = totalDeuda <= 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="animate-spin text-emerald-500" size={28} />
      </div>
    );
  }

  const hoy = hoyCol();
  const dia = hoy.getDate();

  return (
    <div className="space-y-5">

      {/* ── ESTADO GENERAL ─────────────────────────────────────── */}
      <div className={`rounded-2xl p-5 sm:p-6 border flex flex-col sm:flex-row sm:items-center gap-4 ${esPazYSalvo ? "bg-emerald-50 border-emerald-200" : "bg-rose-50 border-rose-200"
        }`}>
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${esPazYSalvo ? "bg-emerald-100" : "bg-rose-100"
          }`}>
          {esPazYSalvo
            ? <CheckCircle2 className="text-emerald-600" size={24} />
            : <AlertTriangle className="text-rose-600" size={24} />
          }
        </div>
        <div className="flex-1">
          <h2 className={`font-black text-base uppercase tracking-tight ${esPazYSalvo ? "text-emerald-800" : "text-rose-800"
            }`}>
            {esPazYSalvo ? "Paz y salvo ✓" : "Tienes saldo pendiente"}
          </h2>
          <p className={`text-xs mt-0.5 font-medium ${esPazYSalvo ? "text-emerald-600" : "text-rose-600"
            }`}>
            {esPazYSalvo
              ? "Tu unidad está al día con todas las obligaciones."
              : `Saldo total con mora: $${totalDeuda.toLocaleString("es-CO")}`
            }
          </p>
        </div>
        {!esPazYSalvo && (
          <div className="flex-shrink-0">
            <div className="bg-white border border-rose-200 rounded-xl px-4 py-3 text-center">
              <p className="text-[9px] font-black text-rose-400 uppercase tracking-widest">Total a pagar</p>
              <p className="text-xl font-black text-rose-700 tabular-nums">
                ${totalDeuda.toLocaleString("es-CO")}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Info banco */}
      {!esPazYSalvo && (
        <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 text-xs text-blue-700 leading-relaxed">
          <p className="font-black uppercase tracking-wide text-blue-800 mb-1">¿Cómo pagar?</p>
          <p>
            Banco Caja Social · Cuenta de Ahorros <strong>24511819298</strong> ·{" "}
            Convenio <strong>15939402</strong>
          </p>
          <p className="mt-1">
            Referencia: Torre y apartamento (ej: <strong>5101</strong>).
            Paga antes del día 10 del mes para obtener descuento.
          </p>
        </div>
      )}

      {/* ── DEUDAS PENDIENTES ─────────────────────────────────── */}
      {deudas.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
            <TrendingDown size={16} className="text-rose-500" />
            <h3 className="text-xs font-black text-slate-800 uppercase tracking-wide">
              Obligaciones pendientes
            </h3>
            <span className="ml-auto text-[10px] font-black text-rose-500 bg-rose-50 border border-rose-100 px-2.5 py-0.5 rounded-full">
              {deudas.length}
            </span>
          </div>

          <div className="divide-y divide-slate-50">
            {deudas.map((d) => {
              const valorHoy = calcularValorDeudaHoy(d);
              const descuento = dia <= 10 && valorHoy < Number(d.monto_original);
              return (
                <div key={d.id} className="px-5 py-4 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-black text-slate-800 uppercase truncate">
                      {d.concepto_nombre}
                    </p>
                    <p className="text-[10px] font-bold text-slate-400 mt-0.5 uppercase flex items-center gap-1">
                      <Calendar size={9} />
                      {formatPeriodo(d)}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-black text-rose-600 tabular-nums">
                      ${valorHoy.toLocaleString("es-CO")}
                    </p>
                    {descuento && (
                      <p className="text-[9px] text-emerald-500 font-bold mt-0.5">
                        Con descuento ✓
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="px-5 py-3 bg-rose-50/50 border-t border-rose-100 flex justify-between items-center">
            <span className="text-[10px] font-black text-rose-500 uppercase tracking-wide">Total</span>
            <span className="text-base font-black text-rose-700 tabular-nums">
              ${totalDeuda.toLocaleString("es-CO")}
            </span>
          </div>
        </div>
      )}

      {/* Paz y salvo */}
      {esPazYSalvo && (
        <div className="bg-white rounded-2xl border border-slate-100 p-6 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center">
            <BadgeCheck className="text-emerald-500" size={24} />
          </div>
          <div>
            <p className="font-black text-slate-800 text-sm uppercase">Sin obligaciones pendientes</p>
            <p className="text-xs text-slate-400 mt-0.5">
              {dia <= 10
                ? "Aún estás en el período de descuento (días 1-10)."
                : "Si tienes un cobro del mes en curso, aparecerá aquí cuando sea causado."
              }
            </p>
          </div>
        </div>
      )}

      {/* ── HISTORIAL DE PAGOS ───────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
        <button
          onClick={() => setHistorialAbierto(!historialAbierto)}
          className="w-full px-5 py-4 flex items-center gap-2 hover:bg-slate-50 transition-colors"
        >
          <Receipt size={16} className="text-slate-400" />
          <h3 className="text-xs font-black text-slate-800 uppercase tracking-wide flex-1 text-left">
            Historial de pagos
          </h3>
          <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2.5 py-0.5 rounded-full mr-2">
            {pagos.length}
          </span>
          {historialAbierto
            ? <ChevronUp size={15} className="text-slate-400" />
            : <ChevronDown size={15} className="text-slate-400" />
          }
        </button>

        {historialAbierto && (
          <div className="border-t border-slate-100">
            {pagos.length === 0 ? (
              <div className="py-10 text-center text-slate-300">
                <Clock size={28} className="mx-auto mb-2" />
                <p className="text-xs font-bold uppercase tracking-wider">Sin pagos registrados</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {pagos.map((p) => {
                  const fecha = new Date(p.fecha_pago + "T12:00:00")
                    .toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
                  return (
                    <div key={p.id} className="px-5 py-3.5 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center flex-shrink-0">
                        <Receipt size={14} className="text-emerald-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-black text-slate-800 tabular-nums">
                          Recibo #{p.numero_recibo}
                        </p>
                        <p className="text-[10px] text-slate-400 font-bold mt-0.5 uppercase">
                          {fecha} · {p.metodo_pago}
                        </p>
                      </div>
                      <p className="text-sm font-black text-emerald-600 tabular-nums flex-shrink-0">
                        ${Number(p.monto_total).toLocaleString("es-CO")}
                      </p>
                      <button
                        onClick={() => setReciboAbierto(p)}
                        className="ml-2 flex-shrink-0 p-2 rounded-xl bg-slate-50 hover:bg-emerald-50 hover:text-emerald-600 text-slate-400 transition-all active:scale-95 border border-slate-100"
                        title="Ver y descargar recibo"
                      >
                        <FileDown size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── MODAL RECIBO ──────────────────────────────────────── */}
      {reciboAbierto && residente && (
        <ReciboModal
          pago={reciboAbierto}
          residente={residente}
          onClose={() => setReciboAbierto(null)}
        />
      )}
    </div>
  );
}