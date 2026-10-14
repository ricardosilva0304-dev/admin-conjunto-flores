"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal, hashPin, TamanoTexto, TemaPortal, COLOR_ACENTO_PORTAL_DEFAULT } from "./PortalContext";
import { hexToRgba } from "@/lib/utils";
import { CarIcon, MotoIcon, BikeIcon } from "../vehicleIcons";
import {
  User, Mail, Phone, Lock, Bell, Type, Save, Loader2,
  CheckCircle2, AlertCircle, Eye, EyeOff, Minus, Plus,
  LogOut, ShieldCheck, Megaphone, Receipt, MessageSquarePlus,
  Info, Palette, Moon, Sun, Check,
} from "lucide-react";

// Misma paleta ampliada que usa la administración en Configuración › Apariencia,
// así el residente tiene las mismas opciones de color para su propio perfil.
const COLORES_SUGERIDOS = [
  "#ef4444", "#dc2626", "#f97316", "#ea580c", "#f59e0b", "#d97706",
  "#eab308", "#ca8a04", "#84cc16", "#65a30d", "#22c55e", "#16a34a",
  "#10b981", "#059669", "#14b8a6", "#0d9488", "#06b6d4", "#0891b2",
  "#0ea5e9", "#0284c7", "#3b82f6", "#2563eb", "#6366f1", "#4f46e5",
  "#8b5cf6", "#7c3aed", "#a855f7", "#9333ea", "#d946ef", "#c026d3",
  "#ec4899", "#db2777", "#f43f5e", "#e11d48",
];

function esColorClaro(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminancia = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminancia > 0.68;
}

// ── Tarjeta contenedora reutilizable ────────────────────────────────────────
function Seccion({
  icon, iconBg, iconColor, titulo, subtitulo, children,
}: {
  icon: React.ReactNode; iconBg: string; iconColor: string;
  titulo: string; subtitulo?: string; children: React.ReactNode;
}) {
  return (
    <div className="bg-[var(--portal-card)] rounded-lg border border-[var(--portal-border-strong)] overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--portal-border)] flex items-center gap-3.5">
        <div className={`w-11 h-11 rounded-lg flex items-center justify-center flex-shrink-0 ${iconBg} ${iconColor}`}>
          {icon}
        </div>
        <div className="min-w-0">
          <h3 className="text-base font-black text-[var(--portal-text)] leading-tight">{titulo}</h3>
          {subtitulo && <p className="text-sm text-[var(--portal-text-faint)] mt-0.5">{subtitulo}</p>}
        </div>
      </div>
      <div className="p-5 space-y-4">{children}</div>
    </div>
  );
}

function Campo({
  label, icon, children,
}: { label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-black text-[var(--portal-text-muted)] uppercase tracking-wide flex items-center gap-2">
        {icon} {label}
      </label>
      {children}
    </div>
  );
}

function Banner({ tipo, mensaje }: { tipo: "exito" | "error"; mensaje: string }) {
  const esExito = tipo === "exito";
  return (
    <div className={`flex items-start gap-3 rounded-lg px-4 py-3.5 border ${esExito ? "bg-emerald-500/10 border-emerald-500/30" : "bg-rose-500/10 border-rose-500/30"}`}>
      {esExito
        ? <CheckCircle2 size={19} className="text-emerald-400 flex-shrink-0 mt-0.5" />
        : <AlertCircle size={19} className="text-rose-400 flex-shrink-0 mt-0.5" />}
      <p className={`text-sm font-semibold leading-snug ${esExito ? "text-emerald-300" : "text-rose-300"}`}>{mensaje}</p>
    </div>
  );
}

// Switch grande y de alto contraste, fácil de operar para cualquier persona.
function Switch({ activo, onChange, disabled, acento }: { activo: boolean; onChange: () => void; disabled?: boolean; acento: string }) {
  return (
    <button
      type="button"
      onClick={onChange}
      disabled={disabled}
      aria-pressed={activo}
      className="relative w-14 h-8 rounded-full transition-colors flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
      style={{ backgroundColor: activo ? acento : "var(--portal-input-border)" }}
    >
      <span className={`absolute top-1 left-1 w-6 h-6 bg-white rounded-full shadow-md transition-transform ${activo ? "translate-x-6" : "translate-x-0"}`} />
    </button>
  );
}

const inputClsBase = "w-full bg-[var(--portal-input-bg)] border-2 text-[var(--portal-text)] font-semibold text-base p-3.5 rounded-lg outline-none transition-all";

export default function PortalConfiguracion() {
  const { residente, token, setResidente, logout, tamanoTexto, setTamanoTexto, tema, setTema, colorAcento, setColorAcento } = usePortal();
  const acento = colorAcento;
  const inputCls = `${inputClsBase} border-[var(--portal-input-border)] placeholder:text-[var(--portal-text-dim)]`;
  const focusStyle: React.CSSProperties = { ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) };

  // ── Perfil ──────────────────────────────────────────────────────────────
  const [email, setEmail] = useState(residente?.email || "");
  const [celular, setCelular] = useState(residente?.celular || "");
  const [guardandoPerfil, setGuardandoPerfil] = useState(false);
  const [msgPerfil, setMsgPerfil] = useState<{ tipo: "exito" | "error"; texto: string } | null>(null);

  async function guardarPerfil(e: React.FormEvent) {
    e.preventDefault();
    if (!residente || !token) return;
    setGuardandoPerfil(true);
    setMsgPerfil(null);
    const { data: ok, error } = await supabase.rpc("portal_actualizar_perfil", {
      p_token: token, p_email: email.trim(), p_celular: celular.trim(),
    });
    setGuardandoPerfil(false);
    if (error || !ok) {
      setMsgPerfil({ tipo: "error", texto: "No se pudo guardar. Inténtalo de nuevo." });
    } else {
      setResidente({ ...residente, email: email.trim(), celular: celular.trim() });
      setMsgPerfil({ tipo: "exito", texto: "Datos de contacto actualizados." });
      setTimeout(() => setMsgPerfil(null), 4000);
    }
  }

  // ── Seguridad: cambiar PIN ─────────────────────────────────────────────
  const [nuevoPin, setNuevoPin] = useState("");
  const [confirmarPin, setConfirmarPin] = useState("");
  const [verPin, setVerPin] = useState(false);
  const [guardandoPin, setGuardandoPin] = useState(false);
  const [msgPin, setMsgPin] = useState<{ tipo: "exito" | "error"; texto: string } | null>(null);

  async function cambiarPin(e: React.FormEvent) {
    e.preventDefault();
    setMsgPin(null);
    if (!residente || !token) return;
    if (nuevoPin.length < 4) { setMsgPin({ tipo: "error", texto: "El PIN debe tener al menos 4 caracteres." }); return; }
    if (nuevoPin !== confirmarPin) { setMsgPin({ tipo: "error", texto: "Los dos PIN que escribiste no coinciden." }); return; }
    setGuardandoPin(true);
    try {
      const pinHash = await hashPin(nuevoPin.toUpperCase());
      const { data: ok, error } = await supabase.rpc("portal_cambiar_pin", {
        p_token: token, p_pin_hash_nuevo: pinHash,
      });
      if (error || !ok) throw error || new Error("no_ok");
      setMsgPin({ tipo: "exito", texto: "Tu PIN se actualizó correctamente. Úsalo la próxima vez que ingreses." });
      setNuevoPin(""); setConfirmarPin("");
      setTimeout(() => setMsgPin(null), 5000);
    } catch {
      setMsgPin({ tipo: "error", texto: "No se pudo actualizar el PIN. Inténtalo de nuevo." });
    } finally {
      setGuardandoPin(false);
    }
  }

  // ── Vehículos ───────────────────────────────────────────────────────────
  const [carros, setCarros] = useState(residente?.carros || 0);
  const [motos, setMotos] = useState(residente?.motos || 0);
  const [bicis, setBicis] = useState(residente?.bicis || 0);
  const [guardandoVehiculos, setGuardandoVehiculos] = useState(false);
  const [msgVehiculos, setMsgVehiculos] = useState<{ tipo: "exito" | "error"; texto: string } | null>(null);

  async function guardarVehiculos() {
    if (!residente || !token) return;
    setGuardandoVehiculos(true);
    setMsgVehiculos(null);
    const { data: ok, error } = await supabase.rpc("portal_actualizar_vehiculos", {
      p_token: token, p_carros: carros, p_motos: motos, p_bicis: bicis,
    });
    setGuardandoVehiculos(false);
    if (error || !ok) {
      setMsgVehiculos({ tipo: "error", texto: "No se pudo guardar. Inténtalo de nuevo." });
    } else {
      setResidente({ ...residente, carros, motos, bicis });
      setMsgVehiculos({ tipo: "exito", texto: "Vehículos actualizados." });
      setTimeout(() => setMsgVehiculos(null), 4000);
    }
  }

  function Stepper({ label, icon, valor, onDec, onInc }: { label: string; icon: React.ReactNode; valor: number; onDec: () => void; onInc: () => void }) {
    return (
      <div className="flex items-center gap-3 bg-[var(--portal-input-bg)] border border-[var(--portal-input-border)] rounded-lg px-4 py-3.5">
        <div className="w-9 h-9 rounded-lg bg-[var(--portal-surface)] flex items-center justify-center flex-shrink-0 text-[var(--portal-text-secondary)]">
          {icon}
        </div>
        <span className="flex-1 text-base font-bold text-[var(--portal-text-secondary)]">{label}</span>
        <div className="flex items-center gap-3">
          <button type="button" onClick={onDec} disabled={valor <= 0}
            className="w-10 h-10 rounded-lg bg-[var(--portal-surface)] text-[var(--portal-text-secondary)] flex items-center justify-center hover:bg-[var(--portal-surface-hover)] active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed">
            <Minus size={18} />
          </button>
          <span className="w-6 text-center text-lg font-black text-[var(--portal-text)] tabular-nums">{valor}</span>
          <button type="button" onClick={onInc}
            className="w-10 h-10 rounded-lg flex items-center justify-center active:scale-95 transition-all"
            style={{ backgroundColor: hexToRgba(acento, 0.15), color: acento }}>
            <Plus size={18} />
          </button>
        </div>
      </div>
    );
  }

  // ── Notificaciones ──────────────────────────────────────────────────────
  const [notifComunicados, setNotifComunicados] = useState(true);
  const [notifPagos, setNotifPagos] = useState(true);
  const [notifPqrs, setNotifPqrs] = useState(true);
  const [notifDisponibles, setNotifDisponibles] = useState(true);
  const [cargandoNotif, setCargandoNotif] = useState(true);
  const [guardandoNotif, setGuardandoNotif] = useState(false);
  const [msgNotif, setMsgNotif] = useState<{ tipo: "exito" | "error"; texto: string } | null>(null);

  useEffect(() => {
    async function cargar() {
      if (!residente || !token) return;
      const { data, error } = await supabase.rpc("portal_obtener_notificaciones", { p_token: token });
      if (error || !data) {
        setNotifDisponibles(false);
      } else {
        setNotifComunicados(data.notif_comunicados ?? true);
        setNotifPagos(data.notif_pagos ?? true);
        setNotifPqrs(data.notif_pqrs ?? true);
      }
      setCargandoNotif(false);
    }
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function guardarNotificaciones() {
    if (!residente || !token) return;
    setGuardandoNotif(true);
    setMsgNotif(null);
    const { data: ok, error } = await supabase.rpc("portal_actualizar_notificaciones", {
      p_token: token, p_comunicados: notifComunicados, p_pagos: notifPagos, p_pqrs: notifPqrs,
    });
    setGuardandoNotif(false);
    if (error || !ok) {
      setMsgNotif({ tipo: "error", texto: "No se pudo guardar tu preferencia." });
    } else {
      setMsgNotif({ tipo: "exito", texto: "Preferencias de notificación guardadas." });
      setTimeout(() => setMsgNotif(null), 4000);
    }
  }

  // ── Accesibilidad ───────────────────────────────────────────────────────
  const OPCIONES_TEXTO: { id: TamanoTexto; label: string; muestra: string }[] = [
    { id: "normal", label: "Normal", muestra: "text-base" },
    { id: "grande", label: "Grande", muestra: "text-lg" },
    { id: "xl", label: "Muy grande", muestra: "text-xl" },
  ];

  if (!residente) return null;
  const unidad = `T${residente.torre.slice(-1)}-${residente.apartamento}`;
  const iniciales = residente.nombre.split(" ").slice(0, 2).map(n => n[0]).join("").toUpperCase();

  return (
    <div className="space-y-4">

      {/* ── Tarjeta identidad ── */}
      <div className="rounded-lg p-5 text-white shadow-lg flex items-center gap-4"
        style={{ background: `linear-gradient(135deg, ${acento}, ${hexToRgba(acento, 0.65)})`, boxShadow: `0 12px 24px -10px ${hexToRgba(acento, 0.5)}` }}>
        <div className="w-16 h-16 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0 backdrop-blur-sm">
          <span className="font-black text-xl">{iniciales}</span>
        </div>
        <div className="min-w-0">
          <p className="text-white/70 text-sm font-bold uppercase tracking-widest">Mi perfil</p>
          <h2 className="text-xl font-black leading-tight truncate">{residente.nombre}</h2>
          <p className="text-white/80 text-sm mt-0.5">Unidad {unidad}</p>
        </div>
      </div>

      {/* ── PERFIL / CONTACTO ── */}
      <Seccion icon={<User size={20} />} iconBg="bg-emerald-500/10" iconColor="text-emerald-400"
        titulo="Datos de contacto" subtitulo="Para que la administración pueda comunicarse contigo">
        <form onSubmit={guardarPerfil} className="space-y-4">
          <Campo label="Correo electrónico" icon={<Mail size={14} />}>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)}
              placeholder="tucorreo@ejemplo.com" className={inputCls} style={focusStyle} />
          </Campo>
          <Campo label="Celular" icon={<Phone size={14} />}>
            <input type="tel" value={celular} onChange={e => setCelular(e.target.value)}
              placeholder="300 000 0000" className={inputCls} style={focusStyle} />
          </Campo>
          {msgPerfil && <Banner tipo={msgPerfil.tipo} mensaje={msgPerfil.texto} />}
          <button type="submit" disabled={guardandoPerfil}
            className="w-full flex items-center justify-center gap-2 text-white font-black py-4 rounded-lg text-sm uppercase tracking-widest transition-all active:scale-[0.98] disabled:opacity-50"
            style={{ backgroundColor: acento }}>
            {guardandoPerfil ? <><Loader2 size={17} className="animate-spin" /> Guardando...</> : <><Save size={16} /> Guardar cambios</>}
          </button>
        </form>
        <p className="text-sm text-[var(--portal-text-faint)] flex items-start gap-2 pt-1">
          <Info size={15} className="flex-shrink-0 mt-0.5" />
          Tu nombre y unidad los administra directamente la administración. Si necesitas corregirlos, contáctalos.
        </p>
      </Seccion>

      {/* ── APARIENCIA: tema y color (solo para este perfil) ── */}
      <Seccion icon={<Palette size={20} />} iconBg="bg-fuchsia-500/10" iconColor="text-fuchsia-400"
        titulo="Apariencia" subtitulo="Elige cómo se ve el portal para ti; solo cambia en tu perfil">

        {/* Tema claro / oscuro */}
        <div className="space-y-2.5">
          <p className="text-sm font-black text-[var(--portal-text-muted)] uppercase tracking-widest">Tema</p>
          <div className="grid grid-cols-2 gap-3">
            {([
              { id: "oscuro" as TemaPortal, label: "Oscuro", icon: <Moon size={22} />, bg: "#0a0e14", fg: "#fff" },
              { id: "claro" as TemaPortal, label: "Claro", icon: <Sun size={22} />, bg: "#f3f5f8", fg: "#0f172a" },
            ]).map(op => {
              const activo = tema === op.id;
              return (
                <button key={op.id} type="button" onClick={() => setTema(op.id)}
                  className="flex flex-col items-center gap-2.5 py-5 rounded-lg border-2 transition-all"
                  style={{
                    backgroundColor: op.bg, color: op.fg,
                    borderColor: activo ? acento : "transparent",
                    boxShadow: activo ? `0 0 0 3px ${hexToRgba(acento, 0.25)}` : "0 0 0 1px rgba(0,0,0,0.08)",
                  }}>
                  {op.icon}
                  <span className="text-sm font-black">{op.label}</span>
                  {activo && <Check size={16} style={{ color: acento }} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Color de acento */}
        <div className="space-y-2.5 pt-1">
          <p className="text-sm font-black text-[var(--portal-text-muted)] uppercase tracking-widest">Color de acento</p>
          <p className="text-sm text-[var(--portal-text-faint)] -mt-1">Se usa en los botones principales y para resaltar la sección activa.</p>
          <div className="grid grid-cols-6 sm:grid-cols-8 gap-2">
            {COLORES_SUGERIDOS.map(c => {
              const activo = acento.toLowerCase() === c.toLowerCase();
              return (
                <button key={c} type="button" onClick={() => setColorAcento(c)} title={c}
                  className="relative aspect-square rounded-lg transition-all active:scale-90"
                  style={{ backgroundColor: c, boxShadow: activo ? `0 0 0 2px var(--portal-card), 0 0 0 4px ${c}` : "0 0 0 1px rgba(0,0,0,0.08)" }}>
                  {activo && (
                    <Check size={15} className="absolute inset-0 m-auto drop-shadow" strokeWidth={3}
                      style={{ color: esColorClaro(c) ? "#111114" : "#ffffff" }} />
                  )}
                </button>
              );
            })}
          </div>

          {/* Color personalizado */}
          <div className="flex items-center gap-2.5 pt-2">
            <p className="text-sm font-black text-[var(--portal-text-faint)] uppercase tracking-widest mr-1">Otro color</p>
            <div className="relative w-11 h-11 flex-shrink-0">
              <input type="color" value={acento} onChange={e => setColorAcento(e.target.value)}
                className="absolute inset-0 w-11 h-11 rounded-lg cursor-pointer border-2 border-dashed border-[var(--portal-input-border)] bg-[var(--portal-input-bg)]" />
            </div>
            <input type="text" value={acento}
              onChange={(e) => /^#[0-9A-Fa-f]{6}$/.test(e.target.value) && setColorAcento(e.target.value)}
              className="w-28 bg-[var(--portal-input-bg)] border-2 border-[var(--portal-input-border)] text-[var(--portal-text)] px-3 py-2.5 rounded-lg font-bold text-sm uppercase tabular-nums outline-none" />
            {acento !== COLOR_ACENTO_PORTAL_DEFAULT && (
              <button type="button" onClick={() => setColorAcento(COLOR_ACENTO_PORTAL_DEFAULT)}
                className="text-sm font-bold text-[var(--portal-text-faint)] hover:text-[var(--portal-text)] underline underline-offset-2">
                Restablecer
              </button>
            )}
          </div>
        </div>
      </Seccion>

      {/* ── SEGURIDAD ── */}
      <Seccion icon={<ShieldCheck size={20} />} iconBg="bg-blue-500/10" iconColor="text-blue-400"
        titulo="Seguridad" subtitulo="Cambia tu PIN de acceso al portal">
        <form onSubmit={cambiarPin} className="space-y-4">
          <Campo label="Nuevo PIN" icon={<Lock size={14} />}>
            <div className="relative">
              <input type={verPin ? "text" : "password"} maxLength={8} value={nuevoPin}
                onChange={e => setNuevoPin(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())}
                placeholder="Mínimo 4 caracteres" className={`${inputCls} pr-14 tracking-[0.3em]`} />
              <button type="button" onClick={() => setVerPin(v => !v)} tabIndex={-1}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--portal-text-faint)] hover:text-[var(--portal-text-secondary)]">
                {verPin ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </Campo>
          <Campo label="Confirmar PIN" icon={<Lock size={14} />}>
            <input type={verPin ? "text" : "password"} maxLength={8} value={confirmarPin}
              onChange={e => setConfirmarPin(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())}
              placeholder="Escríbelo de nuevo" className={`${inputCls} tracking-[0.3em]`} />
          </Campo>
          {msgPin && <Banner tipo={msgPin.tipo} mensaje={msgPin.texto} />}
          <button type="submit" disabled={guardandoPin || !nuevoPin || !confirmarPin}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-black py-4 rounded-lg text-sm uppercase tracking-widest transition-all shadow-lg shadow-blue-500/20 disabled:opacity-40">
            {guardandoPin ? <><Loader2 size={17} className="animate-spin" /> Actualizando...</> : <><ShieldCheck size={16} /> Cambiar PIN</>}
          </button>
        </form>
      </Seccion>

      {/* ── NOTIFICACIONES ── */}
      <Seccion icon={<Bell size={20} />} iconBg="bg-amber-500/10" iconColor="text-amber-400"
        titulo="Notificaciones" subtitulo="Elige qué avisos quieres recibir">
        {cargandoNotif ? (
          <div className="flex justify-center py-6"><Loader2 className="animate-spin text-[var(--portal-text-faint)]" size={22} /></div>
        ) : (
          <>
            {!notifDisponibles && (
              <div className="flex items-start gap-3 bg-[var(--portal-surface)] border border-[var(--portal-border-strong)] rounded-lg px-4 py-3.5 mb-1">
                <Info size={18} className="text-[var(--portal-text-muted)] flex-shrink-0 mt-0.5" />
                <p className="text-sm text-[var(--portal-text-muted)] leading-snug">
                  Esta función aún no está habilitada por la administración. Tus notificaciones están activas por defecto.
                </p>
              </div>
            )}
            <div className="space-y-3">
              <div className="flex items-center gap-3.5 bg-[var(--portal-input-bg)] border border-[var(--portal-input-border)] rounded-lg px-4 py-3.5">
                <Megaphone size={19} className="text-amber-400 flex-shrink-0" />
                <span className="flex-1 text-base font-bold text-[var(--portal-text-secondary)]">Comunicados y avisos</span>
                <Switch activo={notifComunicados} onChange={() => setNotifComunicados(v => !v)} disabled={!notifDisponibles} acento={acento} />
              </div>
              <div className="flex items-center gap-3.5 bg-[var(--portal-input-bg)] border border-[var(--portal-input-border)] rounded-lg px-4 py-3.5">
                <Receipt size={19} className="text-emerald-400 flex-shrink-0" />
                <span className="flex-1 text-base font-bold text-[var(--portal-text-secondary)]">Recordatorios de pago</span>
                <Switch activo={notifPagos} onChange={() => setNotifPagos(v => !v)} disabled={!notifDisponibles} acento={acento} />
              </div>
              <div className="flex items-center gap-3.5 bg-[var(--portal-input-bg)] border border-[var(--portal-input-border)] rounded-lg px-4 py-3.5">
                <MessageSquarePlus size={19} className="text-violet-400 flex-shrink-0" />
                <span className="flex-1 text-base font-bold text-[var(--portal-text-secondary)]">Respuestas a mis PQRS</span>
                <Switch activo={notifPqrs} onChange={() => setNotifPqrs(v => !v)} disabled={!notifDisponibles} acento={acento} />
              </div>
            </div>
            {msgNotif && <Banner tipo={msgNotif.tipo} mensaje={msgNotif.texto} />}
            <button type="button" onClick={guardarNotificaciones} disabled={guardandoNotif || !notifDisponibles}
              className="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-white font-black py-4 rounded-lg text-sm uppercase tracking-widest transition-all shadow-lg shadow-amber-500/20 disabled:opacity-40">
              {guardandoNotif ? <><Loader2 size={17} className="animate-spin" /> Guardando...</> : <><Save size={16} /> Guardar preferencias</>}
            </button>
          </>
        )}
      </Seccion>

      {/* ── VEHÍCULOS ── */}
      <Seccion icon={<CarIcon size={20} />} iconBg="bg-violet-500/10" iconColor="text-violet-400"
        titulo="Mis vehículos" subtitulo="Cantidad registrada por unidad">
        <div className="space-y-3">
          <Stepper label="Carros" icon={<CarIcon size={17} />} valor={carros} onDec={() => setCarros(v => Math.max(0, v - 1))} onInc={() => setCarros(v => v + 1)} />
          <Stepper label="Motos" icon={<MotoIcon size={17} />} valor={motos} onDec={() => setMotos(v => Math.max(0, v - 1))} onInc={() => setMotos(v => v + 1)} />
          <Stepper label="Bicicletas" icon={<BikeIcon size={17} />} valor={bicis} onDec={() => setBicis(v => Math.max(0, v - 1))} onInc={() => setBicis(v => v + 1)} />
        </div>
        {msgVehiculos && <Banner tipo={msgVehiculos.tipo} mensaje={msgVehiculos.texto} />}
        <button type="button" onClick={guardarVehiculos} disabled={guardandoVehiculos}
          className="w-full flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 active:scale-[0.98] text-white font-black py-4 rounded-lg text-sm uppercase tracking-widest transition-all shadow-lg shadow-violet-500/20 disabled:opacity-50">
          {guardandoVehiculos ? <><Loader2 size={17} className="animate-spin" /> Guardando...</> : <><Save size={16} /> Guardar vehículos</>}
        </button>
      </Seccion>

      {/* ── ACCESIBILIDAD ── */}
      <Seccion icon={<Type size={20} />} iconBg="bg-cyan-500/10" iconColor="text-cyan-400"
        titulo="Tamaño de letra" subtitulo="Ajusta el tamaño del texto en todo el portal">
        <div className="grid grid-cols-3 gap-2.5">
          {OPCIONES_TEXTO.map(op => {
            const activo = tamanoTexto === op.id;
            return (
              <button key={op.id} type="button" onClick={() => setTamanoTexto(op.id)}
                className="flex flex-col items-center justify-center gap-2 py-4 rounded-lg border-2 transition-all"
                style={activo
                  ? { backgroundColor: hexToRgba(acento, 0.15), borderColor: acento, color: acento }
                  : { backgroundColor: "var(--portal-input-bg)", borderColor: "var(--portal-input-border)", color: "var(--portal-text-muted)" }}>
                <span className={`font-black ${op.muestra}`}>Aa</span>
                <span className="text-xs font-bold uppercase tracking-wide">{op.label}</span>
              </button>
            );
          })}
        </div>
        <p className="text-sm text-[var(--portal-text-faint)]">Se aplica de inmediato y se recuerda en este dispositivo.</p>
      </Seccion>

      {/* ── CERRAR SESIÓN ── */}
      <button
        onClick={() => { if (confirm("¿Cerrar sesión del portal?")) logout(); }}
        className="w-full flex items-center justify-center gap-2.5 bg-[var(--portal-card)] hover:bg-rose-500/10 border border-[var(--portal-border-strong)] hover:border-rose-500/30 text-[var(--portal-text-muted)] hover:text-rose-400 font-black py-4 rounded-lg text-sm uppercase tracking-widest transition-all"
      >
        <LogOut size={17} /> Cerrar sesión
      </button>
    </div>
  );
}
