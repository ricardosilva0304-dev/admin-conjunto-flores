"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { calcularValorDeudaHoy, formatPeriodo, hoyCol, periodoOrdenDeuda, limpiarNombreInteresDuplicado, hexToRgba } from "@/lib/utils";
import ReciboCaja from "../ReciboCaja";
import HistorialPagosAnual from "../HistorialPagosAnual";
import {
  CheckCircle2, AlertTriangle, Loader2, Receipt, BadgeCheck,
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
    <div className="space-y-4">

      {/* ── BANNER ESTADO ── */}
      {esPazYSalvo ? (
        <div className="rounded-lg overflow-hidden bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-900/30">
          <div className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0 backdrop-blur-sm">
              <BadgeCheck size={26} className="text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-white/70 text-xs sm:text-sm font-bold uppercase tracking-widest">Estado de cuenta</p>
              <h2 className="text-xl sm:text-2xl font-black leading-tight mt-0.5">¡Paz y salvo! ✓</h2>
              <p className="text-white/80 text-sm sm:text-base mt-1">Tu unidad está al día con todas las obligaciones.</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-lg overflow-hidden bg-gradient-to-br from-rose-500 to-rose-700 text-white shadow-lg shadow-rose-900/30">
          <div className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0 backdrop-blur-sm">
              <AlertTriangle size={24} className="text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-white/70 text-xs sm:text-sm font-bold uppercase tracking-widest">Saldo pendiente</p>
              <h2 className="text-xl sm:text-2xl font-black leading-tight mt-0.5">Tienes deudas activas</h2>
              <p className="text-white/80 text-sm sm:text-base mt-1">Revisa las obligaciones abajo para ponerte al día.</p>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-black/15 border-t border-white/15">
            <span className="text-white/75 text-xs sm:text-sm font-bold uppercase tracking-widest">Total a pagar</span>
            <span className="text-2xl sm:text-3xl font-black tabular-nums">${totalDeuda.toLocaleString("es-CO")}</span>
          </div>
        </div>
      )}

      {/* ── INFO PAGO ── */}
      {!esPazYSalvo && (
        <div className="rounded-lg border p-4 space-y-3.5 shadow-sm"
          style={{ backgroundColor: "var(--portal-info-bg)", borderColor: "var(--portal-info-border)" }}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: "var(--portal-info-border)" }}>
              <Banknote size={16} style={{ color: "var(--portal-info-label)" }} />
            </div>
            <p className="text-base font-black" style={{ color: "var(--portal-info-text)" }}>¿Cómo pagar?</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
            <div className="rounded-lg p-3.5 border shadow-sm"
              style={{ backgroundColor: "var(--portal-info-card-bg)", borderColor: "var(--portal-info-card-border)" }}>
              <p className="font-black text-xs uppercase tracking-widest mb-1.5" style={{ color: "var(--portal-info-label)" }}>Banco</p>
              <p className="font-bold" style={{ color: "var(--portal-info-text)" }}>Banco Caja Social</p>
              <p className="font-bold" style={{ color: "var(--portal-info-text)" }}>Cta. Ahorros <span className="font-black">24511819298</span></p>
            </div>
            <div className="rounded-lg p-3.5 border shadow-sm"
              style={{ backgroundColor: "var(--portal-info-card-bg)", borderColor: "var(--portal-info-card-border)" }}>
              <p className="font-black text-xs uppercase tracking-widest mb-1.5" style={{ color: "var(--portal-info-label)" }}>Referencia</p>
              <p className="font-bold" style={{ color: "var(--portal-info-text)" }}>Convenio <span className="font-black">15939402</span></p>
              <p className="font-bold" style={{ color: "var(--portal-info-text)" }}>Ref: Tu torre + apartamento</p>
            </div>
          </div>
          {dia <= 10 && (
            <div className="flex items-center gap-2.5 rounded-lg px-3.5 py-3 border shadow-sm"
              style={{ backgroundColor: "var(--portal-success-bg)", borderColor: "var(--portal-success-border)" }}>
              <CreditCard size={16} className="flex-shrink-0" style={{ color: "var(--portal-success-text)" }} />
              <p className="text-sm font-bold" style={{ color: "var(--portal-success-text)" }}>Estás en período de descuento (días 1–10) ✓</p>
            </div>
          )}
        </div>
      )}

      {/* ── OBLIGACIONES PENDIENTES ── */}
      {deudas.length > 0 && (
        <div className="bg-[var(--portal-card)] rounded-lg border border-[var(--portal-border-strong)] overflow-hidden">
          <div className="px-4 py-4 border-b border-[var(--portal-border)] flex items-center gap-2.5">
            <TrendingDown size={17} className="text-rose-400" />
            <h3 className="text-base font-black text-[var(--portal-text)] flex-1">Obligaciones pendientes</h3>
            <span className="bg-rose-500/15 text-rose-400 text-xs font-black px-2.5 py-1 rounded-lg">{deudas.length}</span>
          </div>
          <div className="divide-y divide-[var(--portal-border)]">
            {deudas.map((d) => {
              const valorHoy = calcularValorDeudaHoy(d);
              return (
                <div key={d.id} className="px-4 py-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-lg bg-rose-500/10 flex items-center justify-center flex-shrink-0">
                      <Receipt size={18} className="text-rose-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-base font-bold text-[var(--portal-text-secondary)] leading-snug break-words">{d.concepto_nombre}</p>
                      <p className="text-sm text-[var(--portal-text-faint)] mt-1 flex items-center gap-1.5">
                        <Calendar size={13} className="flex-shrink-0" />{formatPeriodo(d)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 bg-rose-500/10">
                    <span className="text-xs font-black text-rose-400/80 uppercase tracking-widest">Valor a pagar</span>
                    <span className="text-lg font-black text-rose-400 tabular-nums">${valorHoy.toLocaleString("es-CO")}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="px-4 py-4 bg-[var(--portal-card-soft)] border-t border-[var(--portal-border)] flex justify-between items-center">
            <span className="text-sm font-black text-[var(--portal-text-muted)] uppercase tracking-wide">Total a pagar</span>
            <span className="text-lg font-black text-rose-400 tabular-nums">${totalDeuda.toLocaleString("es-CO")}</span>
          </div>
        </div>
      )}

      {/* Paz y salvo sin deudas */}
      {esPazYSalvo && (
        <div className="bg-[var(--portal-card)] rounded-lg border border-[var(--portal-border-strong)] p-6 text-center">
          <CheckCircle2 size={36} className="text-emerald-400 mx-auto mb-2.5" />
          <p className="font-black text-[var(--portal-text-secondary)] text-base">Sin obligaciones pendientes</p>
          <p className="text-sm text-[var(--portal-text-faint)] mt-1.5">
            {dia <= 10 ? "Estás en el período de descuento (días 1–10)." : "Los cobros del mes aparecerán aquí cuando sean causados."}
          </p>
        </div>
      )}

      {/* ── HISTORIAL DE PAGOS — siempre visible, sin tener que abrir nada ── */}
      <div className="bg-[var(--portal-card)] rounded-lg border border-[var(--portal-border-strong)] overflow-hidden">
        <div className="px-4 py-4 border-b border-[var(--portal-border)] flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[var(--portal-surface)] flex items-center justify-center flex-shrink-0">
            <Receipt size={17} className="text-[var(--portal-text-muted)]" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-base font-black text-[var(--portal-text)]">Historial de pagos</p>
            <p className="text-sm text-[var(--portal-text-faint)]">Toca un pago para ver e imprimir el recibo</p>
          </div>
          <span className="text-sm font-bold text-[var(--portal-text-muted)] bg-[var(--portal-surface)] px-2.5 py-1 rounded-lg flex-shrink-0">{pagos.length}</span>
        </div>

        {pagos.length === 0 ? (
          <div className="py-12 text-center">
            <Clock size={30} className="mx-auto mb-2 text-[var(--portal-text-dim)]" />
            <p className="text-sm font-bold text-[var(--portal-text-faint)] uppercase tracking-wider">Sin pagos registrados</p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--portal-border)]">
            {pagos.map((p) => {
              const fecha = new Date(p.fecha_pago + "T12:00:00").toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
              return (
                <button key={p.id} onClick={() => setPagoSeleccionado(p)}
                  className="w-full px-4 py-4 space-y-3 text-left hover:bg-[var(--portal-card-soft)] active:bg-[var(--portal-surface)] transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12) }}>
                      <Receipt size={18} style={{ color: acento }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-base font-black text-[var(--portal-text-secondary)]">Recibo #{p.numero_recibo}</p>
                      <p className="text-sm text-[var(--portal-text-faint)] font-medium mt-0.5">{fecha} · {p.metodo_pago}</p>
                    </div>
                    <ChevronRight size={20} className="text-[var(--portal-text-dim)] flex-shrink-0" />
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5" style={{ backgroundColor: hexToRgba(acento, 0.1) }}>
                    <span className="text-xs font-black uppercase tracking-widest" style={{ color: acento }}>Valor pagado</span>
                    <span className="text-lg font-black tabular-nums" style={{ color: acento }}>${Number(p.monto_total).toLocaleString("es-CO")}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Botón claramente identificado: informe anual imprimible ── */}
      <button onClick={() => setMostrarHistorialAnual(true)}
        className="w-full flex items-center gap-3.5 bg-[var(--portal-card)] hover:bg-[var(--portal-card-soft)] border border-[var(--portal-border-strong)] rounded-lg px-4 py-4 transition-all active:scale-[0.99]">
        <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12) }}>
          <History size={18} style={{ color: acento }} />
        </div>
        <div className="flex-1 min-w-0 text-left">
          <p className="text-base font-black text-[var(--portal-text)]">Resumen anual de pagos</p>
          <p className="text-sm text-[var(--portal-text-faint)]">Ver todo el año en un solo documento e imprimirlo</p>
        </div>
        <ChevronRight size={18} className="text-[var(--portal-text-dim)] flex-shrink-0" />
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