"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { Hero, EtiquetaHero, Tarjeta, EncabezadoTarjeta, Contador, Pastilla, Vacio, usePortalUI, tonosDe } from "./PortalUI";
import { calcularValorDeudaHoy, esVisibleEnConsulta, formatPeriodo, hoyCol, periodoOrdenDeuda, limpiarNombreInteresDuplicado, hexToRgba } from "@/lib/utils";
import ReciboCaja from "../ReciboCaja";
import HistorialPagosAnual from "../HistorialPagosAnual";
import {
  AlertTriangle, Loader2, Receipt, BadgeCheck,
  Clock, Calendar, Banknote, CreditCard, History, ChevronRight,
  FileText, Home, Copy, Check,
} from "lucide-react";
import { CargandoInline } from "@/components/ui/PantallaCarga";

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
  const { residente, token, colorAcento } = usePortal();
  const [deudas, setDeudas] = useState<Deuda[]>([]);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [loading, setLoading] = useState(true);

  const [pagoSeleccionado, setPagoSeleccionado] = useState<Pago | null>(null);
  const [mostrarHistorialAnual, setMostrarHistorialAnual] = useState(false);
  const { txt, tono } = usePortalUI();
  const [copiado, setCopiado] = useState<string | null>(null);

  // Copia un dato de pago al portapapeles (con alternativa para navegadores sin permiso)
  async function copiar(valor: string, clave: string) {
    let ok = false;
    try { await navigator.clipboard.writeText(valor); ok = true; }
    catch {
      try {
        const t = document.createElement("textarea");
        t.value = valor; t.style.position = "fixed"; t.style.opacity = "0";
        document.body.appendChild(t); t.select();
        ok = document.execCommand("copy");
        document.body.removeChild(t);
      } catch { ok = false; }
    }
    if (ok) { setCopiado(clave); setTimeout(() => setCopiado(null), 2000); }
  }

  useEffect(() => { if (residente && token) cargarDatos(); }, [residente, token]);

  async function cargarDatos() {
    if (!residente || !token) return;
    setLoading(true);
    // Una sola función segura en el servidor: valida la sesión y devuelve
    // solo las deudas y pagos de ESTE residente (nunca de otros).
    const { data } = await supabase.rpc("portal_estado_cuenta", { p_token: token });
    if (data?.deudas) {
      const ordenadas = [...data.deudas]
        .filter(esVisibleEnConsulta)
        .map((d: Deuda & { es_interes?: boolean }) => (d as any).es_interes ? { ...d, concepto_nombre: limpiarNombreInteresDuplicado(d.concepto_nombre) } : d)
        .sort((a, b) => periodoOrdenDeuda(b).localeCompare(periodoOrdenDeuda(a)));
      setDeudas(ordenadas);
    }
    if (data?.pagos) setPagos(data.pagos);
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
      <CargandoInline acento={acento} mensaje="Cargando tu estado de cuenta" colorTexto="var(--portal-text-muted)" />
    </div>
  );

  // En el hero (siempre oscuro) se usan los tonos oscuros aunque el tema sea claro
  const toneHero = tonosDe("oscuro");

  // Fila "etiqueta · valor" con botón opcional de copiar
  const FilaDato = ({ etiqueta, valor, copiable, clave }: { etiqueta: string; valor: string; copiable?: boolean; clave?: string }) => (
    <div className="flex items-center justify-between gap-3 min-h-[2.75rem]">
      <span className="text-sm font-medium text-[var(--portal-text-faint)]">{etiqueta}</span>
      <span className="flex items-center gap-2 min-w-0">
        <span className="text-base font-bold text-[var(--portal-text)] tabular-nums text-right break-words">{valor}</span>
        {copiable && clave && (
          <button
            type="button"
            onClick={() => copiar(valor, clave)}
            aria-label={`Copiar ${etiqueta.toLowerCase()}`}
            className="shrink-0 h-10 px-3 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition-all active:scale-95"
            style={copiado === clave
              ? { backgroundColor: tono.exito.bg, color: tono.exito.fg, borderColor: tono.exito.borde }
              : { backgroundColor: "var(--portal-surface)", color: "var(--portal-text-muted)", borderColor: "var(--portal-border-strong)" }}
          >
            {copiado === clave ? <><Check size={14} strokeWidth={3} /> Copiado</> : <><Copy size={14} /> Copiar</>}
          </button>
        )}
      </span>
    </div>
  );

  return (
    <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:gap-5 md:items-start">

      {/* ── ESTADO DE CUENTA — hero oscuro (ancho completo en PC) ── */}
      <Hero acento={acento} className="md:col-span-2">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <EtiquetaHero>Estado de cuenta</EtiquetaHero>
            <p
              className="mt-3 text-3xl sm:text-5xl font-extrabold tabular-nums leading-none break-words"
              style={{ color: esPazYSalvo ? "#ffffff" : "#fb7185" }}
            >
              {esPazYSalvo ? "Estás al día" : `$${totalDeuda.toLocaleString("es-CO")}`}
            </p>
          </div>
          <span
            className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: acento, color: txt }}
          >
            {esPazYSalvo ? <BadgeCheck size={26} /> : <AlertTriangle size={25} />}
          </span>
        </div>

        <p className="mt-3 text-base text-slate-300 leading-snug">
          {esPazYSalvo
            ? (dia <= 10 ? "Sin obligaciones pendientes · período de descuento activo" : "No tienes obligaciones pendientes")
            : "Total pendiente por pagar"}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide px-2.5 py-1 rounded-lg bg-white/10 text-white border border-white/10">
            <Home size={12} /> {unidad}
          </span>
          {esPazYSalvo
            ? <Pastilla tono={toneHero.exito}>Paz y salvo</Pastilla>
            : <Pastilla tono={toneHero.error}>{deudas.length} {deudas.length === 1 ? "obligación" : "obligaciones"}</Pastilla>}
          {dia <= 10 && <Pastilla tono={toneHero.alerta} icono={<CreditCard size={12} />}>Descuento · días 1–10</Pastilla>}
        </div>
      </Hero>

      {/* Columna izquierda en PC (en móvil se ve como una sola lista, en el mismo orden) */}
      <div className="contents md:flex md:flex-col md:gap-5 md:min-w-0">

      {/* ── CÓMO PAGAR ── */}
      {!esPazYSalvo && (
        <Tarjeta>
          <EncabezadoTarjeta acento={acento} icono={<Banknote size={21} />} titulo="¿Cómo pagar?" subtitulo="Transferencia o pago en el banco" />
          <div className="px-4 sm:px-5 py-3 divide-y divide-[var(--portal-border)]">
            <div className="pb-2 space-y-1">
              <FilaDato etiqueta="Banco" valor="Banco Caja Social" />
              <FilaDato etiqueta="Cuenta de ahorros" valor="24511819298" copiable clave="cuenta" />
            </div>
            <div className="pt-2 space-y-1">
              <FilaDato etiqueta="Convenio" valor="15939402" copiable clave="convenio" />
              <FilaDato etiqueta="Referencia" valor="Torre + apartamento" />
            </div>
          </div>

          {dia <= 10 && (
            <div className="flex items-center gap-2.5 px-4 sm:px-5 py-3.5 border-t border-[var(--portal-border)]" style={{ backgroundColor: hexToRgba(acento, 0.08) }}>
              <span className="shrink-0" style={{ color: acento }}><CreditCard size={17} /></span>
              <p className="text-sm font-bold text-[var(--portal-text)]">Estás en período de descuento (días 1–10) ✓</p>
            </div>
          )}
        </Tarjeta>
      )}

      {/* ── OBLIGACIONES PENDIENTES ── */}
      {deudas.length > 0 && (
        <Tarjeta>
          <EncabezadoTarjeta acento={acento} icono={<Receipt size={21} />} titulo="Obligaciones pendientes"
            subtitulo="Lo que debes a hoy" derecha={<Contador acento={acento}>{deudas.length}</Contador>} />
          <div className="divide-y divide-[var(--portal-border)]">
            {deudas.map((d) => {
              const valorHoy = calcularValorDeudaHoy(d);
              return (
                <div key={d.id} className="px-4 sm:px-5 py-4 flex items-center gap-3.5">
                  <span className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12), color: acento }}>
                    <Receipt size={19} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-base font-bold leading-snug break-words text-[var(--portal-text)]">{d.concepto_nombre}</p>
                    <p className="text-sm mt-0.5 flex items-center gap-1.5 text-[var(--portal-text-faint)]">
                      <Calendar size={13} className="shrink-0" />{formatPeriodo(d)}
                    </p>
                  </div>
                  <p className="text-base font-extrabold tabular-nums shrink-0" style={{ color: tono.error.fg }}>
                    ${valorHoy.toLocaleString("es-CO")}
                  </p>
                </div>
              );
            })}
          </div>
          <div className="px-4 sm:px-5 py-4 border-t flex justify-between items-center gap-3"
            style={{ backgroundColor: tono.error.bg, borderColor: tono.error.borde }}>
            <span className="text-sm font-extrabold uppercase tracking-wide" style={{ color: tono.error.fg }}>Total a pagar</span>
            <span className="text-xl font-extrabold tabular-nums" style={{ color: tono.error.fg }}>${totalDeuda.toLocaleString("es-CO")}</span>
          </div>
        </Tarjeta>
      )}

      </div>

      {/* Columna derecha en PC */}
      <div className="contents md:flex md:flex-col md:gap-5 md:min-w-0">

      {/* ── HISTORIAL DE PAGOS ── */}
      <Tarjeta>
        <EncabezadoTarjeta acento={acento} icono={<History size={21} />} titulo="Historial de pagos"
          subtitulo="Toca un pago para ver e imprimir el recibo" derecha={<Contador acento={acento}>{pagos.length}</Contador>} />

        {pagos.length === 0 ? (
          <Vacio icono={<Clock size={28} />} titulo="Sin pagos registrados" />
        ) : (
          <div className="divide-y divide-[var(--portal-border)]">
            {pagos.map((p) => {
              const fecha = new Date(p.fecha_pago + "T12:00:00").toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
              return (
                <button key={p.id} onClick={() => setPagoSeleccionado(p)}
                  className="w-full px-4 sm:px-5 py-4 flex items-center gap-3.5 text-left hover:bg-[var(--portal-card-soft)] active:bg-[var(--portal-surface)] transition-colors">
                  <span className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: tono.exito.bg, color: tono.exito.fg }}>
                    <Receipt size={19} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-base font-bold text-[var(--portal-text)]">Recibo #{p.numero_recibo}</p>
                    <p className="text-sm text-[var(--portal-text-faint)] mt-0.5">{fecha} · {p.metodo_pago}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-base font-extrabold tabular-nums" style={{ color: tono.exito.fg }}>${Number(p.monto_total).toLocaleString("es-CO")}</p>
                    <p className="text-xs font-semibold text-[var(--portal-text-dim)] mt-0.5">Pagado</p>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-[var(--portal-text-dim)]" />
                </button>
              );
            })}
          </div>
        )}
      </Tarjeta>

      {/* ── Informe anual imprimible ── */}
      <button onClick={() => setMostrarHistorialAnual(true)}
        className="w-full flex items-center gap-3.5 bg-[var(--portal-card)] hover:bg-[var(--portal-card-soft)] border border-[var(--portal-border-strong)] rounded-3xl px-4 sm:px-5 py-4 transition-all active:scale-[0.99] text-left">
        <span className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: txt }}>
          <FileText size={20} />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-base font-extrabold text-[var(--portal-text)]">Resumen anual de pagos</p>
          <p className="text-sm text-[var(--portal-text-faint)] mt-0.5 leading-snug">Ver todo el año en un solo documento e imprimirlo</p>
        </div>
        <ChevronRight size={18} className="shrink-0 text-[var(--portal-text-dim)]" />
      </button>

      </div>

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