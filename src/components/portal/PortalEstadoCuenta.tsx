"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { Hero, EtiquetaHero, Tarjeta, EncabezadoTarjeta, Contador, Pastilla, Vacio, usePortalUI, tonosDe } from "./PortalUI";
import { calcularValorDeudaHoy, esVisibleEnConsulta, formatPeriodo, hoyCol, periodoOrdenDeuda, limpiarNombreInteresDuplicado, hexToRgba } from "@/lib/utils";
import ReciboCaja from "../ReciboCaja";
import HistorialPagosAnual from "../HistorialPagosAnual";
import PortalReportarPago from "./PortalReportarPago";
import PortalPazYSalvo from "./PortalPazYSalvo";
import {
  AlertTriangle, Receipt, BadgeCheck,
  Clock, Calendar, Banknote, CreditCard, History, ChevronRight,
  FileText, Home, Copy, Check, Wallet, CalendarClock, Landmark, Hash,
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
  // Último día con descuento según la tarifa vigente (31 = valor único, sin descuento)
  const [corte, setCorte] = useState(10);
  useEffect(() => { supabase.rpc("corte_descuento_vigente").then(({ data }) => { if (data) setCorte(Number(data)); }); }, []);
  const hayDescuento = corte < 31;
  const enDescuento = hayDescuento && dia <= corte;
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

  // Fila de dato de pago: la etiqueta va ARRIBA y el valor debajo, con el botón
  // de copiar a la derecha en una columna de ancho fijo. Así nunca se desborda
  // (ni en pantallas angostas ni con letra grande) y los números largos se leen completos.
  const FilaPago = ({ icono, etiqueta, valor, nota, clave }: {
    icono: React.ReactNode; etiqueta: string; valor: string; nota?: string; clave?: string;
  }) => {
    const esCopiado = clave !== undefined && copiado === clave;
    return (
      <div className="flex items-center gap-3.5 px-4 sm:px-5 py-3.5">
        <span
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[var(--portal-surface)] text-[var(--portal-text-muted)]"
          aria-hidden="true"
        >
          {icono}
        </span>
        <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="min-w-0 flex-1 basis-[8rem]">
            <p className="text-sm font-medium text-[var(--portal-text-faint)] leading-tight">{etiqueta}</p>
            <p className="mt-0.5 text-lg font-extrabold text-[var(--portal-text)] tabular-nums leading-snug break-words">{valor}</p>
            {nota && <p className="mt-0.5 text-sm text-[var(--portal-text-faint)] leading-snug">{nota}</p>}
          </div>
          {clave && (
            <button
              type="button"
              onClick={() => copiar(valor, clave)}
              aria-label={`Copiar ${etiqueta.toLowerCase()}`}
              className="h-11 w-[5.75rem] shrink-0 rounded-xl text-sm font-extrabold flex items-center justify-center gap-1.5 border transition-all active:scale-95"
              style={esCopiado
                ? { backgroundColor: tono.exito.bg, color: tono.exito.fg, borderColor: tono.exito.borde }
                : { backgroundColor: "var(--portal-surface)", color: "var(--portal-text-muted)", borderColor: "var(--portal-border-strong)" }}
            >
              {esCopiado ? <><Check size={15} strokeWidth={3} /> Listo</> : <><Copy size={15} /> Copiar</>}
            </button>
          )}
        </div>
      </div>
    );
  };

  // ── Datos del resumen ──
  const nombreMes = (txt: string) => { const t = txt.toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
  const masAntigua = deudas.length > 0 ? nombreMes(formatPeriodo(deudas[deudas.length - 1])) : null;
  const ultimoPago = pagos.length > 0 ? pagos[0] : null;
  const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const fechaCorta = (f: string) => {
    const [y, m, d] = f.slice(0, 10).split("-");
    return `${parseInt(d, 10)} ${MESES_CORTOS[parseInt(m, 10) - 1] ?? ""} ${y}`;
  };
  const anioActual = String(hoy.getFullYear());
  const pagosDelAnio = pagos.filter((p) => p.fecha_pago?.slice(0, 4) === anioActual);
  const pagadoEnElAnio = pagosDelAnio.reduce((acc, p) => acc + (Number(p.monto_total) || 0), 0);
  const diasDescuentoRestantes = enDescuento ? corte + 1 - dia : 0;

  return (
    <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:gap-4 md:items-start">

      {/* ── RESUMEN DE CUENTA — hero oscuro (ancho completo en PC) ──
          PC: monto a la izquierda y panel de datos a la derecha.
          Celular: todo apilado, el panel se vuelve una lista de filas. */}
      <Hero acento={acento} className="md:col-span-2 md:p-4">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-6 lg:items-stretch">

          {/* Izquierda: estado + monto */}
          <div className="min-w-0 flex flex-col">
            <div className="flex items-center gap-3">
              <span
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: acento, color: txt, boxShadow: `0 8px 20px -10px ${hexToRgba(acento, 0.7)}` }}
              >
                {esPazYSalvo ? <BadgeCheck size={22} /> : <AlertTriangle size={21} />}
              </span>
              <div className="min-w-0 flex-1">
                <EtiquetaHero>Estado de cuenta</EtiquetaHero>
                <p className="mt-0.5 text-sm font-semibold text-slate-300 leading-tight truncate">{residente.nombre}</p>
              </div>
            </div>

            <p
              className="mt-3 lg:mt-auto text-4xl sm:text-5xl font-extrabold tabular-nums leading-none tracking-tight break-words"
              style={{ color: esPazYSalvo ? "#ffffff" : "#fb7185" }}
            >
              {esPazYSalvo ? "Estás al día" : `$${totalDeuda.toLocaleString("es-CO")}`}
            </p>
            <p className="mt-1.5 text-sm sm:text-base text-slate-300 leading-snug">
              {esPazYSalvo
                ? (enDescuento ? "Sin obligaciones pendientes · período de descuento activo" : "No tienes obligaciones pendientes")
                : "Total pendiente por pagar"}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {esPazYSalvo
                ? <Pastilla tono={toneHero.exito}>Paz y salvo</Pastilla>
                : <Pastilla tono={toneHero.error}>{deudas.length} {deudas.length === 1 ? "obligación" : "obligaciones"}</Pastilla>}
            </div>
          </div>

          {/* Derecha: datos clave + descuento */}
          <div className="min-w-0 rounded-2xl border border-white/10 bg-white/[0.05] backdrop-blur-sm overflow-hidden flex flex-col">
            <ul className="divide-y divide-white/10">
              {masAntigua && (
                <li className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2">
                  <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-white/10 text-slate-300"><CalendarClock size={16} /></span>
                  <span className="flex-1 min-w-[5rem] text-sm font-medium text-slate-400 leading-tight">Más antigua</span>
                  <span className="ml-auto text-[0.95rem] font-extrabold text-white text-right leading-tight">{masAntigua}</span>
                </li>
              )}
              <li className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2">
                <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-white/10 text-slate-300"><History size={16} /></span>
                <span className="flex-1 min-w-[5rem] text-sm font-medium text-slate-400 leading-tight">Último pago</span>
                {ultimoPago ? (
                  <span className="ml-auto text-right leading-tight">
                    <span className="block text-[0.95rem] font-extrabold text-white tabular-nums">${Number(ultimoPago.monto_total).toLocaleString("es-CO")}</span>
                    <span className="block text-xs text-slate-400">{fechaCorta(ultimoPago.fecha_pago)}</span>
                  </span>
                ) : <span className="ml-auto text-[0.95rem] font-bold text-slate-400">Sin pagos</span>}
              </li>
              <li className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2">
                <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-white/10 text-slate-300"><Wallet size={16} /></span>
                <span className="flex-1 min-w-[5rem] text-sm font-medium text-slate-400 leading-tight">Pagado en {anioActual}</span>
                <span className="ml-auto text-right leading-tight">
                  <span className="block text-[0.95rem] font-extrabold text-white tabular-nums">${pagadoEnElAnio.toLocaleString("es-CO")}</span>
                  <span className="block text-xs text-slate-400">{pagosDelAnio.length} {pagosDelAnio.length === 1 ? "recibo" : "recibos"}</span>
                </span>
              </li>
            </ul>

            {hayDescuento && (
            <div
              className="mt-auto px-3 py-2.5 border-t border-white/10"
              style={enDescuento ? { backgroundColor: hexToRgba(acento, 0.12) } : undefined}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="flex items-center gap-2 text-sm font-bold text-white">
                  <CreditCard size={15} className="shrink-0" style={{ color: enDescuento ? acento : "#94a3b8" }} />
                  <span>Descuento</span>
                </span>
                <span className="shrink-0 whitespace-nowrap text-sm font-extrabold text-right" style={{ color: enDescuento ? acento : "#94a3b8" }}>
                  {enDescuento ? (diasDescuentoRestantes === 1 ? "Último día" : `Quedan ${diasDescuentoRestantes} días`) : `Días 1 a ${corte}`}
                </span>
              </div>
              <div className="mt-2 grid grid-flow-col auto-cols-fr gap-px" role="img"
                aria-label={enDescuento ? `Descuento activo, ${diasDescuentoRestantes} días restantes` : `Descuento disponible los días 1 a ${corte} de cada mes`}>
                {Array.from({ length: corte }, (_, i) => {
                  const diaBarra = i + 1;
                  const vigente = enDescuento && diaBarra >= dia;
                  return (
                    <span key={diaBarra} className="h-1.5 rounded-full"
                      style={{ backgroundColor: vigente ? acento : "rgba(255,255,255,0.12)" }} />
                  );
                })}
              </div>
            </div>
            )}
          </div>
        </div>
      </Hero>

      {/* Columna izquierda en PC (en móvil se ve como una sola lista, en el mismo orden) */}
      <div className="contents md:flex md:flex-col md:gap-4 md:min-w-0">

        {/* ── CÓMO PAGAR ── */}
        {!esPazYSalvo && (
          <Tarjeta>
            <EncabezadoTarjeta acento={acento} icono={<Banknote size={21} />} titulo="¿Cómo pagar?" subtitulo="Transferencia o pago en el banco" />
            <div className="divide-y divide-[var(--portal-border)]">
              <FilaPago icono={<Landmark size={18} />} etiqueta="Banco" valor="Banco Caja Social" />
              <FilaPago icono={<Wallet size={18} />} etiqueta="Cuenta de ahorros" valor="24511819298" clave="cuenta" />
              <FilaPago icono={<Hash size={18} />} etiqueta="Convenio" valor="15939402" clave="convenio" />
              <FilaPago icono={<Home size={18} />} etiqueta="Referencia" valor="Torre + apartamento" nota={`Tu unidad: ${unidad}`} />
            </div>

            {enDescuento && (
              <div className="flex items-center gap-2.5 px-4 sm:px-5 py-3.5 border-t border-[var(--portal-border)]" style={{ backgroundColor: hexToRgba(acento, 0.08) }}>
                <span className="shrink-0" style={{ color: acento }}><CreditCard size={17} /></span>
                <p className="text-sm font-bold text-[var(--portal-text)]">Estás en período de descuento (días 1–{corte}) ✓</p>
              </div>
            )}
          </Tarjeta>
        )}

        {/* ── REPORTAR PAGO ── */}
        <PortalReportarPago sugerido={totalDeuda} />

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
                    <span className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12), color: acento }}>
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
      <div className="contents md:flex md:flex-col md:gap-4 md:min-w-0">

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
                    <span className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: tono.exito.bg, color: tono.exito.fg }}>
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

        {/* ── Paz y salvo oficial ── */}
        <PortalPazYSalvo />

        {/* ── Informe anual imprimible ── */}
        <button onClick={() => setMostrarHistorialAnual(true)}
          className="w-full flex items-center gap-3.5 bg-[var(--portal-card)] hover:bg-[var(--portal-card-soft)] border border-[var(--portal-border-strong)] rounded-2xl px-4 sm:px-5 py-4 transition-all active:scale-[0.99] text-left">
          <span className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: txt }}>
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
          acento={acento}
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
          acento={acento}
          residente={residente}
          onClose={() => setMostrarHistorialAnual(false)}
        />
      )}

    </div>
  );
}