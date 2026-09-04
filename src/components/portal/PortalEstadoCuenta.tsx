"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { calcularValorDeudaHoy, formatPeriodo, hoyCol, periodoOrdenDeuda, limpiarNombreInteresDuplicado, hexToRgba } from "@/lib/utils";
import ReciboCaja from "../ReciboCaja";
import HistorialPagosAnual from "../HistorialPagosAnual";
import {
  AlertTriangle, Loader2, Receipt, BadgeCheck,
  Clock, Calendar, Banknote, CreditCard, TrendingDown, History, ChevronRight,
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
    <div className="space-y-3.5">

      {/* ── ESTADO DE CUENTA — tarjeta compacta, sin gradientes grandes ── */}
      <div className="bg-[var(--portal-card)] rounded-lg border border-[var(--portal-border-strong)] overflow-hidden">
        <div className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: esPazYSalvo ? "var(--portal-success-bg)" : "rgba(244,63,94,0.12)" }}>
            {esPazYSalvo
              ? <BadgeCheck size={19} style={{ color: "var(--portal-success-text)" }} />
              : <AlertTriangle size={18} className="text-rose-500" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--portal-text-faint)" }}>Estado de cuenta</p>
            <p className="text-base font-bold mt-0.5" style={{ color: esPazYSalvo ? "var(--portal-success-text)" : "#f43f5e" }}>
              {esPazYSalvo ? "Estás al día" : "Tienes saldo pendiente"}
            </p>
          </div>
        </div>

        {esPazYSalvo ? (
          <p className="px-4 pb-4 -mt-1.5 text-sm" style={{ color: "var(--portal-text-faint)" }}>
            {dia <= 10 ? "Tu unidad está al día. Estás en el período de descuento (días 1–10)." : "Tu unidad está al día con todas las obligaciones."}
          </p>
        ) : (
          <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--portal-border)]" style={{ backgroundColor: "rgba(244,63,94,0.06)" }}>
            <span className="text-[11px] font-bold uppercase tracking-wide text-rose-500/80">Total a pagar</span>
            <span className="text-xl font-bold text-rose-500 tabular-nums">${totalDeuda.toLocaleString("es-CO")}</span>
          </div>
        )}
      </div>

      {/* ── INFO PAGO — en el color de acento del residente ── */}
      {!esPazYSalvo && (
        <div className="rounded-lg border p-3.5 space-y-3"
          style={{ backgroundColor: hexToRgba(acento, 0.06), borderColor: hexToRgba(acento, 0.22) }}>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: hexToRgba(acento, 0.16) }}>
              <Banknote size={14} style={{ color: acento }} />
            </div>
            <p className="text-sm font-bold" style={{ color: "var(--portal-text-secondary)" }}>¿Cómo pagar?</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
            <div className="rounded-lg p-3 border" style={{ backgroundColor: "var(--portal-card)", borderColor: hexToRgba(acento, 0.16) }}>
              <p className="font-bold text-[11px] uppercase tracking-wide mb-1" style={{ color: acento }}>Banco</p>
              <p className="font-semibold text-[var(--portal-text-secondary)]">Banco Caja Social</p>
              <p className="font-semibold text-[var(--portal-text-secondary)]">Cta. Ahorros <span className="font-bold">24511819298</span></p>
            </div>
            <div className="rounded-lg p-3 border" style={{ backgroundColor: "var(--portal-card)", borderColor: hexToRgba(acento, 0.16) }}>
              <p className="font-bold text-[11px] uppercase tracking-wide mb-1" style={{ color: acento }}>Referencia</p>
              <p className="font-semibold text-[var(--portal-text-secondary)]">Convenio <span className="font-bold">15939402</span></p>
              <p className="font-semibold text-[var(--portal-text-secondary)]">Ref: Tu torre + apartamento</p>
            </div>
          </div>
          {dia <= 10 && (
            <div className="flex items-center gap-2 rounded-lg px-3 py-2.5" style={{ backgroundColor: hexToRgba(acento, 0.14) }}>
              <CreditCard size={14} className="flex-shrink-0" style={{ color: acento }} />
              <p className="text-xs font-bold" style={{ color: acento }}>Estás en período de descuento (días 1–10) ✓</p>
            </div>
          )}
        </div>
      )}

      {/* ── OBLIGACIONES PENDIENTES ── */}
      {deudas.length > 0 && (
        <div className="bg-[var(--portal-card)] rounded-lg border border-[var(--portal-border-strong)] overflow-hidden">
          <div className="px-4 py-3.5 border-b border-[var(--portal-border)] flex items-center gap-2.5">
            <TrendingDown size={15} style={{ color: acento }} />
            <h3 className="text-sm font-bold text-[var(--portal-text)] flex-1">Obligaciones pendientes</h3>
            <span className="text-xs font-bold px-2 py-0.5 rounded-lg" style={{ backgroundColor: hexToRgba(acento, 0.14), color: acento }}>{deudas.length}</span>
          </div>
          <div className="divide-y divide-[var(--portal-border)]">
            {deudas.map((d) => {
              const valorHoy = calcularValorDeudaHoy(d);
              return (
                <div key={d.id} className="px-4 py-3.5 space-y-2.5">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12) }}>
                      <Receipt size={16} style={{ color: acento }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[var(--portal-text-secondary)] leading-snug break-words">{d.concepto_nombre}</p>
                      <p className="text-xs text-[var(--portal-text-faint)] mt-0.5 flex items-center gap-1.5">
                        <Calendar size={11} className="flex-shrink-0" />{formatPeriodo(d)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 bg-rose-500/10">
                    <span className="text-[11px] font-bold text-rose-500/80 uppercase tracking-wide">Valor a pagar</span>
                    <span className="text-base font-bold text-rose-500 tabular-nums">${valorHoy.toLocaleString("es-CO")}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="px-4 py-3 bg-[var(--portal-card-soft)] border-t border-[var(--portal-border)] flex justify-between items-center">
            <span className="text-xs font-bold text-[var(--portal-text-muted)] uppercase tracking-wide">Total a pagar</span>
            <span className="text-base font-bold text-rose-500 tabular-nums">${totalDeuda.toLocaleString("es-CO")}</span>
          </div>
        </div>
      )}

      {/* ── HISTORIAL DE PAGOS — siempre visible, sin tener que abrir nada ── */}
      <div className="bg-[var(--portal-card)] rounded-lg border border-[var(--portal-border-strong)] overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[var(--portal-border)] flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12) }}>
            <Receipt size={16} style={{ color: acento }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-[var(--portal-text)]">Historial de pagos</p>
            <p className="text-xs text-[var(--portal-text-faint)] mt-0.5">Toca un pago para ver e imprimir el recibo</p>
          </div>
          <span className="text-xs font-bold px-2 py-0.5 rounded-lg flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.14), color: acento }}>{pagos.length}</span>
        </div>

        {pagos.length === 0 ? (
          <div className="py-10 text-center">
            <Clock size={26} className="mx-auto mb-2 text-[var(--portal-text-dim)]" />
            <p className="text-xs font-bold text-[var(--portal-text-faint)] uppercase tracking-wide">Sin pagos registrados</p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--portal-border)]">
            {pagos.map((p) => {
              const fecha = new Date(p.fecha_pago + "T12:00:00").toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
              return (
                <button key={p.id} onClick={() => setPagoSeleccionado(p)}
                  className="w-full px-4 py-3.5 space-y-2.5 text-left hover:bg-[var(--portal-card-soft)] active:bg-[var(--portal-surface)] transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12) }}>
                      <Receipt size={16} style={{ color: acento }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[var(--portal-text-secondary)]">Recibo #{p.numero_recibo}</p>
                      <p className="text-xs text-[var(--portal-text-faint)] font-medium mt-0.5">{fecha} · {p.metodo_pago}</p>
                    </div>
                    <ChevronRight size={17} className="text-[var(--portal-text-dim)] flex-shrink-0" />
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg px-3 py-2" style={{ backgroundColor: hexToRgba(acento, 0.1) }}>
                    <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: acento }}>Valor pagado</span>
                    <span className="text-base font-bold tabular-nums" style={{ color: acento }}>${Number(p.monto_total).toLocaleString("es-CO")}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Botón claramente identificado: informe anual imprimible ── */}
      <button onClick={() => setMostrarHistorialAnual(true)}
        className="w-full flex items-center gap-3 bg-[var(--portal-card)] hover:bg-[var(--portal-card-soft)] border border-[var(--portal-border-strong)] rounded-lg px-4 py-3.5 transition-all active:scale-[0.99]">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12) }}>
          <History size={16} style={{ color: acento }} />
        </div>
        <div className="flex-1 min-w-0 text-left">
          <p className="text-sm font-bold text-[var(--portal-text)]">Resumen anual de pagos</p>
          <p className="text-xs text-[var(--portal-text-faint)] mt-0.5">Ver todo el año en un solo documento e imprimirlo</p>
        </div>
        <ChevronRight size={17} className="text-[var(--portal-text-dim)] flex-shrink-0" />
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