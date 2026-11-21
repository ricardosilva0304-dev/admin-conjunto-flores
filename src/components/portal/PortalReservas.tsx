"use client";
import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { Hero, EtiquetaHero, Tarjeta, EncabezadoTarjeta, Contador, Pastilla, Aviso, usePortalUI, tonosDe, estiloBotonPrimario } from "./PortalUI";
import { hexToRgba } from "@/lib/utils";
import {
  CalendarCheck, ChevronLeft, ChevronRight, Loader2, Sun, Moon, X, CheckCircle2, Users, Flame,
  Clock, Info, Trash2, AlertCircle, Wallet, ShieldAlert,
} from "lucide-react";
import { format, addMonths, subMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, isSameMonth, addDays, differenceInCalendarDays } from "date-fns";
import { es } from "date-fns/locale";
import { CargandoInline } from "@/components/ui/PantallaCarga";

const ZONAS: { id: string; label: string }[] = [
  { id: "Salón Comunal", label: "Salón Comunal" },
  { id: "BBQ", label: "Zona BBQ" },
];
const JORNADAS = [
  { id: "Día", label: "Mañana", icon: <Sun size={20} /> },
  { id: "Noche", label: "Tarde/Noche", icon: <Moon size={20} /> },
];

interface Regla {
  zona: string; activa: boolean; costo: number; deposito: number; anticipacion_min_dias: number; anticipacion_max_dias: number;
  max_reservas_mes: number; bloquear_por_mora: boolean; requiere_aprobacion: boolean; cancelacion_min_dias: number; instrucciones: string | null;
}
interface Ocupada { zona: string; fecha: string; jornada: string; estado: string; mia: boolean }
interface Mia { id: number; zona: string; fecha: string; jornada: string; costo: number; deposito: number; estado: string; puede_cancelar: boolean; cancelar_hasta: string }
interface Info { hoy: string; unidad: string; en_mora: boolean; reglas: Regla[]; ocupadas: Ocupada[]; mias: Mia[] }

const pesos = (n: number) => "$" + Number(n || 0).toLocaleString("es-CO");
const parseDia = (s: string) => new Date(s + "T12:00:00");

export default function PortalReservas() {
  const { token, colorAcento } = usePortal();
  const acento = colorAcento;
  const { txt, tono } = usePortalUI();
  const [info, setInfo] = useState<Info | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [guardando, setGuardando] = useState(false);
  const [zona, setZona] = useState("Salón Comunal");
  const [jornada, setJornada] = useState("Día");
  const [fecha, setFecha] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [cancelando, setCancelando] = useState<number | null>(null);

  const cargar = useCallback(async () => {
    if (!token) return;
    const { data } = await supabase.rpc("portal_reservas_info", { p_token: token });
    if (data && !data.error) {
      setInfo(data as Info);
      setCurrentMonth(m => (loading ? parseDia(data.hoy) : m));
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  useEffect(() => { cargar(); }, [cargar]);

  const hoy = info?.hoy ?? format(new Date(), "yyyy-MM-dd");
  const regla = info?.reglas.find(r => r.zona === zona);
  const minFecha = regla ? format(addDays(parseDia(hoy), regla.anticipacion_min_dias), "yyyy-MM-dd") : hoy;
  const maxFecha = regla ? format(addDays(parseDia(hoy), regla.anticipacion_max_dias), "yyyy-MM-dd") : hoy;
  const jornadaFinal = zona === "Salón Comunal" ? jornada : "Día Completo";

  const ocupadasZona = useMemo(() => (info?.ocupadas ?? []).filter(o => o.zona === zona), [info, zona]);
  const estaOcupado = (f: string, j: string) =>
    ocupadasZona.some(o => o.fecha === f && (o.jornada === j || o.jornada === "Día Completo" || j === "Día Completo"));

  const bloqueadaPorMora = !!(regla?.bloquear_por_mora && info?.en_mora);
  const zonaInactiva = regla ? !regla.activa : false;

  async function reservar() {
    if (!token || !fecha) return;
    if (estaOcupado(fecha, jornadaFinal)) { setMsg({ ok: false, texto: "Esa fecha y jornada ya están reservadas. Elige otro día." }); return; }
    setGuardando(true); setMsg(null);
    const { data, error } = await supabase.rpc("portal_crear_reserva", { p_token: token, p_zona: zona, p_fecha: fecha, p_jornada: jornadaFinal });
    setGuardando(false);
    if (!error && data?.ok) {
      setMsg({ ok: true, texto: data.estado === "Pendiente" ? "¡Solicitud enviada! La administración la revisará y te avisaremos." : "¡Reserva confirmada! La administración la tiene registrada." });
      setFecha(""); cargar();
    } else setMsg({ ok: false, texto: data?.mensaje || "No se pudo guardar la reserva. Inténtalo de nuevo." });
  }

  async function cancelar(r: Mia) {
    if (!token) return;
    if (!confirm(`¿Cancelar tu reserva de ${r.zona} del ${parseDia(r.fecha).toLocaleDateString("es-CO", { day: "2-digit", month: "long" })}?`)) return;
    setCancelando(r.id); setMsg(null);
    const { data } = await supabase.rpc("portal_cancelar_reserva", { p_token: token, p_id: r.id });
    setCancelando(null);
    if (data?.ok) { setMsg({ ok: true, texto: "Reserva cancelada." }); cargar(); }
    else setMsg({ ok: false, texto: data?.mensaje || "No se pudo cancelar." });
  }

  function celdas() {
    const ini = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 0 });
    const fin = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 0 });
    const filas = [];
    let day = ini;
    while (day <= fin) {
      const semana = [];
      for (let i = 0; i < 7; i++) {
        const d = day;
        const ds = format(d, "yyyy-MM-dd");
        const delMes = isSameMonth(d, currentMonth);
        const fuera = ds < minFecha || ds > maxFecha || zonaInactiva || bloqueadaPorMora;
        const sel = ds === fecha;
        const enDia = ocupadasZona.filter(o => o.fecha === ds);
        const mia = enDia.some(o => o.mia);
        const ocupado = enDia.length > 0 && !mia;
        let estilo: React.CSSProperties | undefined;
        if (sel) estilo = { backgroundColor: acento, color: txt, boxShadow: `0 8px 16px -6px ${hexToRgba(acento, 0.55)}`, transform: "scale(1.06)" };
        else if (mia) estilo = { backgroundColor: tono.info.bg, color: tono.info.fg, boxShadow: `inset 0 0 0 2px ${tono.info.borde}` };
        else if (ocupado) estilo = { backgroundColor: tono.error.bg, color: tono.error.fg };
        else if (ds === hoy) estilo = { boxShadow: `inset 0 0 0 2px ${hexToRgba(acento, 0.6)}` };
        const deshab = !delMes || fuera;
        semana.push(
          <button key={ds} type="button" disabled={deshab} aria-pressed={sel}
            aria-label={format(d, "d 'de' MMMM", { locale: es })}
            onClick={() => setFecha(sel ? "" : ds)}
            className={`relative aspect-square flex flex-col items-center justify-center rounded-2xl transition-all text-base select-none
              ${!delMes ? "opacity-20 pointer-events-none" : ""}
              ${delMes && fuera ? "opacity-30 cursor-not-allowed" : ""}
              ${!deshab && !sel && !mia && !ocupado ? "text-[var(--portal-text-secondary)] hover:bg-[var(--portal-surface-hover)] active:scale-95" : ""}`}
            style={estilo}>
            <span className="font-extrabold" style={ds === hoy && !sel && !mia && !ocupado ? { color: acento } : undefined}>{format(d, "d")}</span>
            {enDia.length > 0 && !sel && (
              <span className="flex gap-0.5 mt-0.5">
                {enDia.slice(0, 2).map((o, k) => (
                  <span key={k} className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: o.mia ? tono.info.dot : tono.error.dot }} />
                ))}
              </span>
            )}
          </button>
        );
        day = addDays(day, 1);
      }
      filas.push(<div key={filas.length} className="grid grid-cols-7 gap-1.5 sm:gap-2">{semana}</div>);
    }
    return filas;
  }

  const mias = info?.mias ?? [];
  const proxima = mias[0];
  const toneHero = tonosDe("oscuro");
  const etiquetaZona = (id: string) => ZONAS.find(z => z.id === id)?.label || id;
  const costoTotal = (regla?.costo ?? 0) + (regla?.deposito ?? 0);

  if (loading) return <div className="flex items-center justify-center py-24"><CargandoInline acento={acento} tamano={48} mensaje="Cargando reservas" colorTexto="var(--portal-text-muted)" /></div>;

  return (
    <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:gap-4 md:items-start">
      <Hero acento={acento} className="md:col-span-2">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <EtiquetaHero>{proxima ? "Tu próxima reserva" : "Reservas"}</EtiquetaHero>
            {proxima ? (
              <>
                <p className="mt-3 text-2xl sm:text-3xl font-extrabold text-white leading-tight">{etiquetaZona(proxima.zona)}</p>
                <p className="mt-1.5 text-base text-slate-300 capitalize">
                  {parseDia(proxima.fecha).toLocaleDateString("es-CO", { weekday: "long", day: "2-digit", month: "long" })} · {proxima.jornada}
                </p>
              </>
            ) : (
              <>
                <p className="mt-3 text-2xl sm:text-3xl font-extrabold text-white leading-tight">Reserva un espacio</p>
                <p className="mt-1.5 text-base text-slate-300 leading-snug">Salón comunal o zona BBQ, en pocos pasos.</p>
              </>
            )}
          </div>
          <span className="w-12 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: txt }}><CalendarCheck size={26} /></span>
        </div>
        {mias.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Pastilla tono={toneHero.exito} icono={<CheckCircle2 size={12} />}>{mias.length} {mias.length === 1 ? "reserva próxima" : "reservas próximas"}</Pastilla>
            {mias.some(m => m.estado === "Pendiente") && <Pastilla tono={toneHero.alerta} icono={<Clock size={12} />}>En revisión</Pastilla>}
          </div>
        )}
      </Hero>

      <div className="contents md:flex md:flex-col md:gap-4 md:min-w-0">
        <Tarjeta>
          <EncabezadoTarjeta acento={acento} icono={<CalendarCheck size={21} />} titulo="Nueva reserva" subtitulo="Elige el espacio, la jornada y el día" />
          <div className="p-4 sm:p-5 space-y-3.5">
            <div className="space-y-2.5">
              <p className="text-xs font-extrabold text-[var(--portal-text-muted)] uppercase tracking-wider">1 · Espacio</p>
              <div className="grid grid-cols-2 gap-2.5">
                {ZONAS.map(z => {
                  const activo = zona === z.id;
                  return (
                    <button key={z.id} type="button" onClick={() => { setZona(z.id); setFecha(""); setMsg(null); }} aria-pressed={activo}
                      className="min-h-[4.25rem] px-2 py-3 rounded-2xl text-base font-bold transition-all border-2 flex flex-col items-center justify-center gap-1.5 active:scale-[0.98]"
                      style={activo ? { backgroundColor: acento, color: txt, borderColor: acento } : { backgroundColor: "var(--portal-input-bg)", color: "var(--portal-text-muted)", borderColor: "var(--portal-input-border)" }}>
                      {z.id === "BBQ" ? <Flame size={20} /> : <Users size={20} />}{z.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {zona === "Salón Comunal" && (
              <div className="space-y-2.5">
                <p className="text-xs font-extrabold text-[var(--portal-text-muted)] uppercase tracking-wider">2 · Jornada</p>
                <div className="grid grid-cols-2 gap-2.5">
                  {JORNADAS.map(j => {
                    const activo = jornada === j.id;
                    return (
                      <button key={j.id} type="button" onClick={() => setJornada(j.id)} aria-pressed={activo}
                        className="min-h-[4.25rem] px-2 py-3 rounded-2xl text-base font-bold transition-all border-2 flex flex-col items-center justify-center gap-1.5 active:scale-[0.98]"
                        style={activo ? { backgroundColor: acento, color: txt, borderColor: acento } : { backgroundColor: "var(--portal-input-bg)", color: "var(--portal-text-muted)", borderColor: "var(--portal-input-border)" }}>
                        {j.icon}<span>{j.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Reglas del espacio */}
            {regla && (
              <div className="rounded-2xl p-4 border space-y-2" style={{ backgroundColor: "var(--portal-info-bg)", borderColor: "var(--portal-info-border)" }}>
                <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider" style={{ color: "var(--portal-info-label)" }}><Info size={14} /> Condiciones de {etiquetaZona(zona)}</p>
                <ul className="text-sm text-[var(--portal-info-text)] space-y-1 leading-snug">
                  {costoTotal > 0
                    ? <li className="flex gap-2"><Wallet size={15} className="mt-0.5 shrink-0" /><span>Valor: <b>{pesos(regla.costo)}</b>{regla.deposito > 0 && <> + depósito reembolsable <b>{pesos(regla.deposito)}</b></>}. Se paga en la administración.</span></li>
                    : <li>Sin costo.</li>}
                  <li>Reserva con {regla.anticipacion_min_dias > 0 ? `mínimo ${regla.anticipacion_min_dias} día(s) de anticipación y ` : ""}hasta {regla.anticipacion_max_dias} días antes.</li>
                  {regla.max_reservas_mes > 0 && <li>Máximo {regla.max_reservas_mes} reserva(s) por mes.</li>}
                  <li>Cancelación gratuita hasta {regla.cancelacion_min_dias} día(s) antes.</li>
                  {regla.requiere_aprobacion && <li>La administración debe aprobar tu solicitud.</li>}
                  {regla.instrucciones && <li className="whitespace-pre-line pt-1 border-t border-[var(--portal-info-border)]">{regla.instrucciones}</li>}
                </ul>
              </div>
            )}

            {bloqueadaPorMora && <Aviso tono={tono.alerta} icono={<ShieldAlert size={20} />}>Tienes pagos vencidos. Ponte al día para poder reservar este espacio.</Aviso>}
            {zonaInactiva && <Aviso tono={tono.alerta} icono={<AlertCircle size={20} />}>Este espacio no está disponible para reservas por ahora.</Aviso>}

            <div className="space-y-2.5">
              <p className="text-xs font-extrabold text-[var(--portal-text-muted)] uppercase tracking-wider">{zona === "Salón Comunal" ? "3" : "2"} · Día</p>
              {fecha ? (
                <div className="flex items-center gap-3 rounded-2xl px-4 py-3.5 border-2" style={{ backgroundColor: hexToRgba(acento, 0.1), borderColor: hexToRgba(acento, 0.4) }}>
                  <span className="shrink-0" style={{ color: acento }}><CheckCircle2 size={22} /></span>
                  <p className="text-base font-extrabold flex-1 capitalize text-[var(--portal-text)]">
                    {parseDia(fecha).toLocaleDateString("es-CO", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}
                  </p>
                  <button type="button" onClick={() => setFecha("")} aria-label="Quitar fecha" className="w-10 h-10 rounded-xl flex items-center justify-center text-[var(--portal-text-muted)] hover:bg-[var(--portal-surface-hover)]"><X size={18} /></button>
                </div>
              ) : (
                <div className="bg-[var(--portal-surface)] border-2 border-dashed border-[var(--portal-input-border)] rounded-2xl py-4 px-3 text-center">
                  <p className="text-base text-[var(--portal-text-faint)]">Toca un día en el calendario</p>
                </div>
              )}
            </div>

            {msg && <Aviso tono={msg.ok ? tono.exito : tono.error} icono={msg.ok ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}>{msg.texto}</Aviso>}

            <button type="button" onClick={reservar} disabled={!fecha || guardando || bloqueadaPorMora || zonaInactiva}
              className="w-full h-12 rounded-2xl text-sm font-extrabold uppercase tracking-widest transition-all active:scale-[0.98] hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2.5"
              style={estiloBotonPrimario(acento, txt)}>
              {guardando ? <><Loader2 className="animate-spin" size={19} /> Reservando...</> : <><CalendarCheck size={19} /> {regla?.requiere_aprobacion ? "Solicitar reserva" : "Confirmar reserva"}</>}
            </button>
          </div>
        </Tarjeta>
      </div>

      <div className="contents md:flex md:flex-col md:gap-4 md:min-w-0">
        <Tarjeta>
          <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--portal-border)] flex items-center justify-between gap-3">
            <h3 className="text-lg font-extrabold text-[var(--portal-text)] capitalize">{format(currentMonth, "MMMM yyyy", { locale: es })}</h3>
            <div className="flex items-center gap-1.5">
              <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} aria-label="Mes anterior" className="w-11 h-11 rounded-2xl flex items-center justify-center bg-[var(--portal-surface)] hover:bg-[var(--portal-surface-hover)] text-[var(--portal-text-secondary)] active:scale-95"><ChevronLeft size={22} /></button>
              <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} aria-label="Mes siguiente" className="w-11 h-11 rounded-2xl flex items-center justify-center bg-[var(--portal-surface)] hover:bg-[var(--portal-surface-hover)] text-[var(--portal-text-secondary)] active:scale-95"><ChevronRight size={22} /></button>
            </div>
          </div>
          <div className="p-3 sm:p-4">
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2">
              {["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"].map(d => <div key={d} className="text-center text-xs font-extrabold text-[var(--portal-text-faint)] uppercase py-1">{d}</div>)}
            </div>
            <div className="space-y-1.5 sm:space-y-2">{celdas()}</div>
          </div>
          <div className="px-4 sm:px-5 py-3.5 border-t border-[var(--portal-border)] flex flex-wrap gap-x-5 gap-y-2.5">
            {[
              { c: acento, b: undefined, t: "Seleccionado" },
              { c: tono.info.bg, b: `inset 0 0 0 2px ${tono.info.borde}`, t: "Mi reserva" },
              { c: tono.error.bg, b: `inset 0 0 0 1px ${tono.error.borde}`, t: "Ocupado" },
            ].map(l => (
              <div key={l.t} className="flex items-center gap-2"><span className="w-5 h-5 rounded-lg" style={{ backgroundColor: l.c, boxShadow: l.b }} /><span className="text-sm font-medium text-[var(--portal-text-muted)]">{l.t}</span></div>
            ))}
          </div>
        </Tarjeta>

        {mias.length > 0 && (
          <Tarjeta>
            <EncabezadoTarjeta acento={acento} icono={<CalendarCheck size={21} />} titulo="Mis próximas reservas" derecha={<Contador acento={acento}>{mias.length}</Contador>} />
            <div className="divide-y divide-[var(--portal-border)]">
              {mias.map(r => {
                const f = parseDia(r.fecha);
                const dias = differenceInCalendarDays(f, parseDia(hoy));
                return (
                  <div key={r.id} className="px-4 sm:px-5 py-4 flex items-center gap-3.5">
                    <div className="w-12 h-11 rounded-2xl flex flex-col items-center justify-center shrink-0 leading-none" style={{ backgroundColor: hexToRgba(acento, 0.14), color: acento }}>
                      <span className="text-xl font-extrabold">{f.toLocaleDateString("es-CO", { day: "2-digit" })}</span>
                      <span className="text-[0.7rem] font-extrabold mt-1">{f.toLocaleDateString("es-CO", { month: "short" }).replace(".", "").toUpperCase()}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-extrabold text-[var(--portal-text)] truncate">{etiquetaZona(r.zona)}</p>
                      <p className="text-sm text-[var(--portal-text-faint)] capitalize">{f.toLocaleDateString("es-CO", { weekday: "long" })} · {r.jornada}{dias >= 0 && ` · ${dias === 0 ? "hoy" : dias === 1 ? "mañana" : `en ${dias} días`}`}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <Pastilla tono={r.estado === "Pendiente" ? tono.alerta : tono.exito}>{r.estado === "Pendiente" ? "En revisión" : "Confirmada"}</Pastilla>
                        {r.costo + r.deposito > 0 && <Pastilla tono={tono.info}>{pesos(r.costo + r.deposito)}</Pastilla>}
                      </div>
                    </div>
                    {r.puede_cancelar ? (
                      <button onClick={() => cancelar(r)} disabled={cancelando === r.id} aria-label="Cancelar reserva"
                        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-colors active:scale-95 disabled:opacity-50"
                        style={{ backgroundColor: tono.error.bg, color: tono.error.fg }}>
                        {cancelando === r.id ? <Loader2 className="animate-spin" size={19} /> : <Trash2 size={19} />}
                      </button>
                    ) : <span className="text-xs text-[var(--portal-text-faint)] text-right w-20 leading-tight">Ya no se puede cancelar</span>}
                  </div>
                );
              })}
            </div>
          </Tarjeta>
        )}
      </div>
    </div>
  );
}