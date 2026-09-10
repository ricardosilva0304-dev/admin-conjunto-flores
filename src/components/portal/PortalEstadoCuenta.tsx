"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { calcularValorDeudaHoy, esVisibleEnConsulta, formatPeriodo, hoyCol, periodoOrdenDeuda, limpiarNombreInteresDuplicado, hexToRgba } from "@/lib/utils";
import ReciboCaja from "../ReciboCaja";
import HistorialPagosAnual from "../HistorialPagosAnual";
import {
  AlertTriangle, Loader2, Receipt, BadgeCheck,
  Clock, Calendar, Banknote, CreditCard, History, ChevronRight,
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
  fecha_transaccion?: string;
}

export default function PortalEstadoCuenta() {
  const { residente, colorAcento } = usePortal();
  const [deudas, setDeudas] = useState<Deuda[]>([]);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [loading, setLoading] = useState(true);

  const [pagoSeleccionado, setPagoSeleccionado] = useState<Pago | null>(null);
  const [mostrarHistorialAnual, setMostrarHistorialAnual] = useState(false);

  useEffect(() => { if (residente) cargarDatos(); }, [residente]);

  async function cargarDatos() {
    if (!residente) return;
    setLoading(true);
    const [dRes, pRes] = await Promise.all([
      supabase.from("deudas_residentes").select("*, causaciones_globales(mes_causado, tipo_cobro)").eq("residente_id", residente.id).gt("saldo_pendiente", 0),
      supabase.from("pagos").select("id, numero_recibo, fecha_pago, monto_total, metodo_pago, concepto_texto, comprobante, saldo_anterior, fecha_transaccion").eq("residente_id", residente.id).order("id", { ascending: false }).limit(30),
    ]);
    if (dRes.data) {
      const ordenadas = [...dRes.data]
        .filter(esVisibleEnConsulta)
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
  const acento = colorAcento;

  if (!residente) return null;
  const unidad = `T${residente.torre.slice(-1)}-${residente.apartamento}`;

  if (loading) return (
    <div className="flex items-center justify-center py-32">
      <Loader2 className="animate-spin" size={30} style={{ color: acento }} />
    </div>
  );

  return (
    <div className="space-y-3">

      {/* ── ESTADO DE CUENTA — tarjeta "hero" minimalista ── */}
      <div className="bg-[var(--portal-card)] rounded-xl border border-[var(--portal-border-strong)] p-5">
        <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--portal-text-faint)" }}>Estado de cuenta</p>
        <div className="flex items-center justify-between gap-4 mt-2">
          <p className="text-[26px] leading-none font-bold tabular-nums truncate" style={{ color: esPazYSalvo ? "var(--portal-text)" : "#ef4444" }}>
            {esPazYSalvo ? "Estás al día" : `$${totalDeuda.toLocaleString("es-CO")}`}
          </p>
          <div className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12) }}>
            {esPazYSalvo
              ? <BadgeCheck size={20} style={{ color: acento }} />
              : <AlertTriangle size={19} style={{ color: acento }} />}
          </div>
        </div>
        <p className="text-sm mt-1.5" style={{ color: "var(--portal-text-faint)" }}>
          {esPazYSalvo
            ? (dia <= 10 ? "Sin obligaciones pendientes · período de descuento activo" : "No tienes obligaciones pendientes")
            : "Total pendiente por pagar"}
        </p>
      </div>

      {/* ── INFO PAGO — minimalista, tipo detalle de transferencia ── */}
      {!esPazYSalvo && (
        <div className="bg-[var(--portal-card)] rounded-xl border border-[var(--portal-border-strong)] overflow-hidden">
          <div className="px-4 py-3.5 flex items-center gap-3 border-b border-[var(--portal-border)]">
            <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12) }}>
              <Banknote size={16} style={{ color: acento }} />
            </div>
            <p className="text-sm font-bold" style={{ color: "var(--portal-text)" }}>¿Cómo pagar?</p>
          </div>

          <div className="px-4 py-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium" style={{ color: "var(--portal-text-faint)" }}>Banco</span>
              <span className="text-sm font-semibold text-right" style={{ color: "var(--portal-text)" }}>Banco Caja Social</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium" style={{ color: "var(--portal-text-faint)" }}>Cuenta de ahorros</span>
              <span className="text-sm font-semibold tabular-nums" style={{ color: "var(--portal-text)" }}>24511819298</span>
            </div>
            <div className="h-px my-1" style={{ backgroundColor: "var(--portal-border)" }} />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium" style={{ color: "var(--portal-text-faint)" }}>Convenio</span>
              <span className="text-sm font-semibold tabular-nums" style={{ color: "var(--portal-text)" }}>15939402</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium" style={{ color: "var(--portal-text-faint)" }}>Referencia</span>
              <span className="text-sm font-semibold text-right" style={{ color: "var(--portal-text)" }}>Torre + apartamento</span>
            </div>
          </div>

          {dia <= 10 && (
            <div className="flex items-center gap-2 px-4 py-2.5 border-t" style={{ borderColor: "var(--portal-border)", backgroundColor: hexToRgba(acento, 0.07) }}>
              <CreditCard size={13} className="flex-shrink-0" style={{ color: acento }} />
              <p className="text-xs font-semibold" style={{ color: acento }}>En período de descuento (días 1–10) ✓</p>
            </div>
          )}
        </div>
      )}

      {/* ── OBLIGACIONES PENDIENTES ── */}
      {deudas.length > 0 && (
        <div className="bg-[var(--portal-card)] rounded-xl border border-[var(--portal-border-strong)] overflow-hidden">
          <div className="px-4 py-3.5 border-b border-[var(--portal-border)] flex items-center gap-2.5">
            <h3 className="text-sm font-bold flex-1" style={{ color: "var(--portal-text)" }}>Obligaciones pendientes</h3>
            <span className="text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center" style={{ backgroundColor: hexToRgba(acento, 0.14), color: acento }}>{deudas.length}</span>
          </div>
          <div className="divide-y divide-[var(--portal-border)]">
            {deudas.map((d) => {
              const valorHoy = calcularValorDeudaHoy(d);
              return (
                <div key={d.id} className="px-4 py-3.5 space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12) }}>
                      <Receipt size={15} style={{ color: acento }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold leading-snug break-words" style={{ color: "var(--portal-text)" }}>{d.concepto_nombre}</p>
                      <p className="text-xs mt-0.5 flex items-center gap-1.5" style={{ color: "var(--portal-text-faint)" }}>
                        <Calendar size={11} className="flex-shrink-0" />{formatPeriodo(d)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 pl-12">
                    <span className="text-xs font-medium" style={{ color: "var(--portal-text-faint)" }}>Valor a pagar</span>
                    <span className="text-[15px] font-bold tabular-nums" style={{ color: "#ef4444" }}>${valorHoy.toLocaleString("es-CO")}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="px-4 py-3 border-t border-[var(--portal-border)] flex justify-between items-center">
            <span className="text-xs font-semibold" style={{ color: "var(--portal-text-faint)" }}>Total a pagar</span>
            <span className="text-[15px] font-bold tabular-nums" style={{ color: "#ef4444" }}>${totalDeuda.toLocaleString("es-CO")}</span>
          </div>
        </div>
      )}

      {/* ── HISTORIAL DE PAGOS — siempre visible, sin tener que abrir nada ── */}
      <div className="bg-[var(--portal-card)] rounded-xl border border-[var(--portal-border-strong)] overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[var(--portal-border)] flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold" style={{ color: "var(--portal-text)" }}>Historial de pagos</p>
            <p className="text-xs mt-0.5" style={{ color: "var(--portal-text-faint)" }}>Toca un pago para ver e imprimir el recibo</p>
          </div>
          <span className="text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.14), color: acento }}>{pagos.length}</span>
        </div>

        {pagos.length === 0 ? (
          <div className="py-10 text-center">
            <Clock size={26} className="mx-auto mb-2" style={{ color: "var(--portal-text-dim)" }} />
            <p className="text-xs font-semibold" style={{ color: "var(--portal-text-faint)" }}>Sin pagos registrados</p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--portal-border)]">
            {pagos.map((p) => {
              const fecha = new Date(p.fecha_pago + "T12:00:00").toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
              return (
                <button key={p.id} onClick={() => setPagoSeleccionado(p)}
                  className="w-full px-4 py-3.5 space-y-2 text-left hover:bg-[var(--portal-card-soft)] active:bg-[var(--portal-surface)] transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12) }}>
                      <Receipt size={15} style={{ color: acento }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold" style={{ color: "var(--portal-text)" }}>Recibo #{p.numero_recibo}</p>
                      <p className="text-xs font-medium mt-0.5" style={{ color: "var(--portal-text-faint)" }}>{fecha} · {p.metodo_pago}</p>
                    </div>
                    <ChevronRight size={16} className="flex-shrink-0" style={{ color: "var(--portal-text-dim)" }} />
                  </div>
                  <div className="flex items-center justify-between gap-3 pl-12">
                    <span className="text-xs font-medium" style={{ color: "var(--portal-text-faint)" }}>Valor pagado</span>
                    <span className="text-[15px] font-bold tabular-nums" style={{ color: acento }}>${Number(p.monto_total).toLocaleString("es-CO")}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Botón claramente identificado: informe anual imprimible ── */}
      <button onClick={() => setMostrarHistorialAnual(true)}
        className="w-full flex items-center gap-3 bg-[var(--portal-card)] hover:bg-[var(--portal-card-soft)] border border-[var(--portal-border-strong)] rounded-xl px-4 py-3.5 transition-all active:scale-[0.99]">
        <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12) }}>
          <History size={15} style={{ color: acento }} />
        </div>
        <div className="flex-1 min-w-0 text-left">
          <p className="text-sm font-bold" style={{ color: "var(--portal-text)" }}>Resumen anual de pagos</p>
          <p className="text-xs mt-0.5" style={{ color: "var(--portal-text-faint)" }}>Ver todo el año en un solo documento e imprimirlo</p>
        </div>
        <ChevronRight size={16} className="flex-shrink-0" style={{ color: "var(--portal-text-dim)" }} />
      </button>

      {/* ── Recibo de un pago — el mismo componente/diseño que usa la administración ── */}
      {pagoSeleccionado && (
        <ReciboCaja
          datos={{
            numero: String(pagoSeleccionado.numero_recibo),
            fecha: pagoSeleccionado.fecha_pago,
            nombre: residente.nombre,
            unidad,
            valor: Number(pagoSeleccionado.monto_total),
            concepto: pagoSeleccionado.concepto_texto || "",
            metodo: pagoSeleccionado.metodo_pago,
            comprobante: pagoSeleccionado.comprobante || "",
            saldoAnterior: Number(pagoSeleccionado.saldo_anterior) || 0,
            email: residente.email || "",
            fechaTransaccion: pagoSeleccionado.fecha_transaccion,
          }}
          onClose={() => setPagoSeleccionado(null)}
        />
      )}

      {mostrarHistorialAnual && residente && (
        <HistorialPagosAnual
          residente={residente}
          onClose={() => setMostrarHistorialAnual(false)}
        />
      )}

    </div>
  );
}