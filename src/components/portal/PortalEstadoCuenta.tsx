"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { calcularValorDeudaHoy, formatPeriodo, hoyCol, numeroALetras } from "@/lib/utils";
import jsPDF from "jspdf";
import {
  CheckCircle2, AlertTriangle, Loader2, FileDown,
  Receipt, ChevronDown, ChevronUp, TrendingDown,
  BadgeCheck, Clock, Calendar,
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
  referencia?: string;
}

export default function PortalEstadoCuenta() {
  const { residente } = usePortal();
  const [deudas, setDeudas] = useState<Deuda[]>([]);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [loading, setLoading] = useState(true);
  const [historialAbierto, setHistorialAbierto] = useState(false);
  const [generandoPDF, setGenerandoPDF] = useState<number | null>(null);

  useEffect(() => {
    if (residente) cargarDatos();
  }, [residente]);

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
        .select("id, numero_recibo, fecha_pago, monto_total, metodo_pago, concepto_texto, referencia")
        .eq("residente_id", residente.id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);
    if (dRes.data) setDeudas(dRes.data);
    if (pRes.data) setPagos(pRes.data);
    setLoading(false);
  }

  // Calcular saldo total con mora
  const totalDeuda = deudas.reduce((acc, d) => acc + calcularValorDeudaHoy(d), 0);
  const esPazYSalvo = totalDeuda <= 0;

  // Generar PDF de recibo de caja
  async function descargarRecibo(pago: Pago) {
    if (!residente) return;
    setGenerandoPDF(pago.id);
    try {
      const doc = new jsPDF({ unit: "pt", format: "letter" });
      const unidad = `T${residente.torre.slice(-1)}-${residente.apartamento}`;
      const fecha = new Date(pago.fecha_pago + "T12:00:00")
        .toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" })
        .toUpperCase();

      // Fondo header
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 612, 90, "F");

      // Título
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.setFont("helvetica", "bold");
      doc.text("RECIBO DE CAJA", 40, 38);

      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(148, 163, 184);
      doc.text("Agrupación Res. El Parque de las Flores", 40, 54);
      doc.text("NIT. 832.011.421-3  ·  Soacha, Cundinamarca", 40, 66);
      doc.text("Banco Caja Social · Cta. Ahorros 24511819298 · Convenio 15939402", 40, 78);

      // Número de recibo
      doc.setTextColor(16, 185, 129);
      doc.setFontSize(28);
      doc.setFont("helvetica", "bold");
      doc.text(`#${pago.numero_recibo}`, 570, 48, { align: "right" });

      // Separador
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.5);
      doc.line(40, 105, 572, 105);

      // Datos del pago
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(100, 116, 139);
      let y = 128;
      const col1 = 40, col2 = 300;

      const campo = (label: string, valor: string, x: number, yPos: number) => {
        doc.setFont("helvetica", "bold");
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(7.5);
        doc.text(label.toUpperCase(), x, yPos);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(15, 23, 42);
        doc.setFontSize(10);
        doc.text(valor, x, yPos + 14);
      };

      campo("Recibido de", residente.nombre.toUpperCase(), col1, y);
      campo("Unidad", unidad, col2, y);
      y += 40;
      campo("Fecha", fecha, col1, y);
      campo("Método de pago", pago.metodo_pago.toUpperCase(), col2, y);
      if (pago.referencia) {
        y += 40;
        campo("Referencia / Comprobante", pago.referencia, col1, y);
      }
      y += 50;

      // Monto
      doc.setFillColor(240, 253, 244);
      doc.setDrawColor(167, 243, 208);
      doc.roundedRect(40, y, 532, 56, 8, 8, "FD");
      doc.setFont("helvetica", "bold");
      doc.setTextColor(6, 78, 59);
      doc.setFontSize(9);
      doc.text("VALOR TOTAL PAGADO", 60, y + 18);
      doc.setFontSize(24);
      doc.setTextColor(5, 150, 105);
      doc.text(`$${Number(pago.monto_total).toLocaleString("es-CO")}`, 60, y + 44);
      doc.setFontSize(8);
      doc.setTextColor(16, 185, 129);
      doc.text(numeroALetras(Number(pago.monto_total)), 572, y + 44, { align: "right" });
      y += 76;

      // Conceptos
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(100, 116, 139);
      doc.text("DETALLE DE CONCEPTOS", col1, y + 16);
      y += 26;

      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      doc.line(40, y, 572, y);
      y += 10;

      const lineas = (pago.concepto_texto || "").split("||").filter(Boolean);
      lineas.forEach((linea) => {
        const parts = linea.split("|");
        const concepto = parts[0]?.trim() || "";
        const monto = parts[1]?.trim() || "";
        doc.setFont("helvetica", "normal");
        doc.setTextColor(30, 41, 59);
        doc.setFontSize(9);
        doc.text(concepto, 48, y + 10);
        doc.setFont("helvetica", "bold");
        doc.text(monto, 570, y + 10, { align: "right" });
        y += 20;
        doc.setDrawColor(241, 245, 249);
        doc.line(40, y, 572, y);
        y += 4;
      });

      // Pie
      y += 30;
      doc.setFillColor(248, 250, 252);
      doc.rect(40, y, 532, 40, "F");
      doc.setFont("helvetica", "normal");
      doc.setTextColor(148, 163, 184);
      doc.setFontSize(7.5);
      doc.text(
        "Este documento es un comprobante de pago generado electrónicamente por el Portal de Residentes.",
        306, y + 14, { align: "center" }
      );
      doc.text(
        "Para validación comunícate con la administración: cr.parquedelasflores@gmail.com · 315 340 0657",
        306, y + 26, { align: "center" }
      );

      doc.save(`Recibo_${pago.numero_recibo}_${unidad}.pdf`);
    } finally {
      setGenerandoPDF(null);
    }
  }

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
      <div className={`rounded-2xl p-5 sm:p-6 border flex flex-col sm:flex-row sm:items-center gap-4 ${
        esPazYSalvo
          ? "bg-emerald-50 border-emerald-200"
          : "bg-rose-50 border-rose-200"
      }`}>
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${
          esPazYSalvo ? "bg-emerald-100" : "bg-rose-100"
        }`}>
          {esPazYSalvo
            ? <CheckCircle2 className="text-emerald-600" size={24} />
            : <AlertTriangle className="text-rose-600" size={24} />
          }
        </div>
        <div className="flex-1">
          <h2 className={`font-black text-base uppercase tracking-tight ${
            esPazYSalvo ? "text-emerald-800" : "text-rose-800"
          }`}>
            {esPazYSalvo ? "Paz y salvo ✓" : "Tienes saldo pendiente"}
          </h2>
          <p className={`text-xs mt-0.5 font-medium ${
            esPazYSalvo ? "text-emerald-600" : "text-rose-600"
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

      {/* Tarjeta si está al día */}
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
                : "Si tienes un cobro del mes en curso, aparecerá aquí cuando sea causado."}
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
                        onClick={() => descargarRecibo(p)}
                        disabled={generandoPDF === p.id}
                        className="ml-2 flex-shrink-0 p-2 rounded-xl bg-slate-50 hover:bg-emerald-50 hover:text-emerald-600 text-slate-400 transition-all active:scale-95 border border-slate-100"
                        title="Descargar recibo PDF"
                      >
                        {generandoPDF === p.id
                          ? <Loader2 size={14} className="animate-spin" />
                          : <FileDown size={14} />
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
    </div>
  );
}
