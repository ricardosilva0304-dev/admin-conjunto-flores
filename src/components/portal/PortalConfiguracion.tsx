"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal, hashPin, TamanoTexto, TemaPortal, COLOR_ACENTO_PORTAL_DEFAULT } from "./PortalContext";
import { hexToRgba } from "@/lib/utils";
import { Hero, EtiquetaHero, Tarjeta, EncabezadoTarjeta, Aviso, EtiquetaCampo, CLASE_CAMPO, estiloBotonPrimario, usePortalUI } from "./PortalUI";
import { CarIcon, MotoIcon, BikeIcon } from "../vehicleIcons";
import {
  User, Mail, Phone, Lock, Bell, Type, Save, Loader2,
  CheckCircle2, AlertCircle, Eye, EyeOff, Minus, Plus,
  LogOut, ShieldCheck, Megaphone, Receipt, MessageSquarePlus,
  Info, Palette, Moon, Sun, Check, Home,
} from "lucide-react";
import { CargandoInline } from "@/components/ui/PantallaCarga";
import PortalAppCard from "./PortalAppCard";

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
  icon, titulo, subtitulo, children,
}: {
  icon: React.ReactNode; titulo: string; subtitulo?: string; children: React.ReactNode;
}) {
  const { acento } = usePortalUI();
  return (
    // En PC las secciones van en dos columnas (ver el contenedor más abajo): no se parten entre columnas.
    <Tarjeta className="md:mb-5 md:break-inside-avoid">
      <EncabezadoTarjeta acento={acento} icono={icon} titulo={titulo} subtitulo={subtitulo} />
      <div className="p-4 sm:p-5 space-y-4">{children}</div>
    </Tarjeta>
  );
}

function Campo({
  label, icon, children,
}: { label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="space-y-2.5">
      <EtiquetaCampo icono={icon}>{label}</EtiquetaCampo>
      {children}
    </div>
  );
}

function Banner({ tipo, mensaje }: { tipo: "exito" | "error"; mensaje: string }) {
  const { tono } = usePortalUI();
  const esExito = tipo === "exito";
  return (
    <Aviso
      tono={esExito ? tono.exito : tono.error}
      icono={esExito ? <CheckCircle2 size={21} /> : <AlertCircle size={21} />}
    >
      {mensaje}
    </Aviso>
  );
}

// Switch grande y de alto contraste, fácil de operar para cualquier persona.
function Switch({ activo, onChange, disabled, acento, etiqueta }: { activo: boolean; onChange: () => void; disabled?: boolean; acento: string; etiqueta: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      onClick={onChange}
      disabled={disabled}
      className="relative w-14 h-8 rounded-full transition-colors flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
      style={{ backgroundColor: activo ? acento : "var(--portal-input-border)" }}
    >
      <span className={`absolute top-1 left-1 w-6 h-6 bg-white rounded-full shadow-md transition-transform ${activo ? "translate-x-6" : "translate-x-0"}`} />
    </button>
  );
}

// Fila con contador +/− (antes estaba definida dentro del componente)
function Stepper({ label, icon, valor, onDec, onInc, acento }: {
  label: string; icon: React.ReactNode; valor: number; onDec: () => void; onInc: () => void; acento: string;
}) {
  return (
    <div className="flex items-center gap-3 bg-[var(--portal-input-bg)] border-2 border-[var(--portal-input-border)] rounded-2xl px-4 py-3">
      <span className="w-10 h-10 rounded-xl bg-[var(--portal-surface)] flex items-center justify-center flex-shrink-0 text-[var(--portal-text-secondary)]">
        {icon}
      </span>
      <span className="flex-1 text-base font-bold text-[var(--portal-text-secondary)]">{label}</span>
      <div className="flex items-center gap-2.5">
        <button type="button" onClick={onDec} disabled={valor <= 0} aria-label={`Quitar ${label}`}
          className="w-11 h-11 rounded-2xl bg-[var(--portal-surface)] text-[var(--portal-text-secondary)] flex items-center justify-center hover:bg-[var(--portal-surface-hover)] active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed">
          <Minus size={20} />
        </button>
        <span className="w-7 text-center text-xl font-extrabold text-[var(--portal-text)] tabular-nums">{valor}</span>
        <button type="button" onClick={onInc} aria-label={`Agregar ${label}`}
          className="w-11 h-11 rounded-2xl flex items-center justify-center active:scale-95 transition-all"
          style={{ backgroundColor: hexToRgba(acento, 0.16), color: acento }}>
          <Plus size={20} />
        </button>
      </div>
    </div>
  );
}


export default function PortalConfiguracion() {
  const { residente, token, setResidente, logout, tamanoTexto, setTamanoTexto, tema, setTema, colorAcento, setColorAcento } = usePortal();
  const acento = colorAcento;
  const { txt, tono } = usePortalUI();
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
    { id: "pequeno", label: "Pequeño", muestra: "text-sm" },
    { id: "normal", label: "Normal", muestra: "text-base" },
    { id: "grande", label: "Grande", muestra: "text-lg" },
    { id: "xl", label: "Muy grande", muestra: "text-xl" },
  ];

  if (!residente) return null;
  const unidad = `T${residente.torre.slice(-1)}-${residente.apartamento}`;
  const iniciales = residente.nombre.split(" ").slice(0, 2).map(n => n[0]).join("").toUpperCase();
  const inputCls = `${CLASE_CAMPO} h-12`;

  // Botón principal de cada formulario (acento del residente)
  const clsBoton = "w-full h-12 flex items-center justify-center gap-2.5 rounded-2xl text-sm font-extrabold uppercase tracking-widest transition-all active:scale-[0.98] hover:brightness-105 disabled:opacity-40";

  return (
    // Móvil: una sola columna. PC: dos columnas (multicolumna) con el hero y el cierre de sesión a todo el ancho.
    <div className="flex flex-col gap-4 md:block md:columns-2 md:gap-4">

      {/* ── Identidad: hero oscuro ── */}
      <Hero acento={acento} className="md:column-span-all md:mb-5">
        <div className="flex items-center gap-4">
          <span className="w-14 h-12 rounded-2xl flex items-center justify-center shrink-0 text-2xl font-extrabold"
            style={{ backgroundColor: acento, color: txt }}>
            {iniciales}
          </span>
          <div className="min-w-0">
            <EtiquetaHero>Mi perfil</EtiquetaHero>
            <h2 className="mt-1.5 text-2xl font-extrabold text-white leading-tight break-words">{residente.nombre}</h2>
            <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide px-2.5 py-1 rounded-lg bg-white/10 text-white border border-white/10">
              <Home size={12} /> Unidad {unidad}
            </span>
          </div>
        </div>
      </Hero>

      {/* ── PERFIL / CONTACTO ── */}
      <Seccion icon={<User size={21} />} titulo="Datos de contacto" subtitulo="Para que la administración pueda comunicarse contigo">
        <form onSubmit={guardarPerfil} className="space-y-4">
          <Campo label="Correo electrónico" icon={<Mail size={15} />}>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)}
              placeholder="tucorreo@ejemplo.com" className={inputCls} style={focusStyle} />
          </Campo>
          <Campo label="Celular" icon={<Phone size={15} />}>
            <input type="tel" inputMode="tel" value={celular} onChange={e => setCelular(e.target.value)}
              placeholder="300 000 0000" className={inputCls} style={focusStyle} />
          </Campo>
          {msgPerfil && <Banner tipo={msgPerfil.tipo} mensaje={msgPerfil.texto} />}
          <button type="submit" disabled={guardandoPerfil} className={clsBoton} style={estiloBotonPrimario(acento, txt)}>
            {guardandoPerfil ? <><Loader2 size={19} className="animate-spin" /> Guardando...</> : <><Save size={18} /> Guardar cambios</>}
          </button>
        </form>
        <p className="text-sm text-[var(--portal-text-faint)] flex items-start gap-2.5 pt-1 leading-snug">
          <Info size={17} className="flex-shrink-0 mt-0.5" />
          Tu nombre y unidad los administra directamente la administración. Si necesitas corregirlos, contáctalos.
        </p>
      </Seccion>

      {/* ── APARIENCIA: tema y color (solo para este perfil) ── */}
      <Seccion icon={<Palette size={21} />} titulo="Apariencia" subtitulo="Elige cómo se ve el portal; solo cambia en tu perfil">

        {/* Tema claro / oscuro */}
        <div className="space-y-2.5">
          <EtiquetaCampo>Tema</EtiquetaCampo>
          <div className="grid grid-cols-2 gap-3">
            {([
              { id: "oscuro" as TemaPortal, label: "Oscuro", icon: <Moon size={24} />, bg: "#0a0e14", fg: "#fff" },
              { id: "claro" as TemaPortal, label: "Claro", icon: <Sun size={24} />, bg: "#f3f5f8", fg: "#0f172a" },
            ]).map(op => {
              const activo = tema === op.id;
              return (
                <button key={op.id} type="button" onClick={() => setTema(op.id)} aria-pressed={activo}
                  className="flex flex-col items-center gap-2.5 py-5 rounded-2xl border-2 transition-all active:scale-[0.98]"
                  style={{
                    backgroundColor: op.bg, color: op.fg,
                    borderColor: activo ? acento : "transparent",
                    boxShadow: activo ? `0 0 0 3px ${hexToRgba(acento, 0.25)}` : "0 0 0 1px rgba(0,0,0,0.08)",
                  }}>
                  {op.icon}
                  <span className="text-base font-extrabold flex items-center gap-1.5">
                    {op.label}
                    {activo && <Check size={17} style={{ color: acento }} strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Color de acento */}
        <div className="space-y-2.5 pt-1">
          <EtiquetaCampo>Color de acento</EtiquetaCampo>
          <p className="text-sm text-[var(--portal-text-faint)] leading-snug">Se usa en los botones principales y para resaltar la sección activa.</p>
          <div className="grid grid-cols-6 sm:grid-cols-8 gap-2">
            {COLORES_SUGERIDOS.map(c => {
              const activo = acento.toLowerCase() === c.toLowerCase();
              return (
                <button key={c} type="button" onClick={() => setColorAcento(c)} title={c} aria-label={`Color ${c}`} aria-pressed={activo}
                  className="relative aspect-square rounded-2xl transition-all active:scale-90"
                  style={{ backgroundColor: c, boxShadow: activo ? `0 0 0 2px var(--portal-card), 0 0 0 4px ${c}` : "0 0 0 1px rgba(0,0,0,0.08)" }}>
                  {activo && (
                    <Check size={17} className="absolute inset-0 m-auto drop-shadow" strokeWidth={3}
                      style={{ color: esColorClaro(c) ? "#111114" : "#ffffff" }} />
                  )}
                </button>
              );
            })}
          </div>

          {/* Color personalizado */}
          <div className="flex items-center gap-2.5 pt-2 flex-wrap">
            <p className="text-xs font-extrabold text-[var(--portal-text-faint)] uppercase tracking-wider mr-1">Otro color</p>
            <div className="relative w-11 h-11 flex-shrink-0">
              <input type="color" value={acento} onChange={e => setColorAcento(e.target.value)} aria-label="Elegir otro color"
                className="absolute inset-0 w-11 h-11 rounded-2xl cursor-pointer border-2 border-dashed border-[var(--portal-input-border)] bg-[var(--portal-input-bg)]" />
            </div>
            <input type="text" value={acento}
              onChange={(e) => /^#[0-9A-Fa-f]{6}$/.test(e.target.value) && setColorAcento(e.target.value)}
              aria-label="Código del color"
              className="w-32 h-11 bg-[var(--portal-input-bg)] border-2 border-[var(--portal-input-border)] text-[var(--portal-text)] px-3 rounded-2xl font-bold text-base uppercase tabular-nums outline-none focus:border-[var(--portal-accent)]" />
            {acento !== COLOR_ACENTO_PORTAL_DEFAULT && (
              <button type="button" onClick={() => setColorAcento(COLOR_ACENTO_PORTAL_DEFAULT)}
                className="h-11 px-2 text-sm font-bold text-[var(--portal-text-muted)] hover:text-[var(--portal-text)] underline underline-offset-2">
                Restablecer
              </button>
            )}
          </div>
        </div>
      </Seccion>

      {/* ── SEGURIDAD ── */}
      <Seccion icon={<ShieldCheck size={21} />} titulo="Seguridad" subtitulo="Cambia tu PIN de acceso al portal">
        <form onSubmit={cambiarPin} className="space-y-4">
          <Campo label="Nuevo PIN" icon={<Lock size={15} />}>
            <div className="relative">
              <input type={verPin ? "text" : "password"} maxLength={8} value={nuevoPin}
                onChange={e => setNuevoPin(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())}
                placeholder="Mínimo 4 caracteres" className={`${inputCls} pr-16 tracking-[0.3em]`} style={focusStyle} />
              <button type="button" onClick={() => setVerPin(v => !v)} tabIndex={-1}
                aria-label={verPin ? "Ocultar PIN" : "Mostrar PIN"}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl flex items-center justify-center text-[var(--portal-text-faint)] hover:text-[var(--portal-text-secondary)] hover:bg-[var(--portal-surface)]">
                {verPin ? <EyeOff size={21} /> : <Eye size={21} />}
              </button>
            </div>
          </Campo>
          <Campo label="Confirmar PIN" icon={<Lock size={15} />}>
            <input type={verPin ? "text" : "password"} maxLength={8} value={confirmarPin}
              onChange={e => setConfirmarPin(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())}
              placeholder="Escríbelo de nuevo" className={`${inputCls} tracking-[0.3em]`} style={focusStyle} />
          </Campo>
          {msgPin && <Banner tipo={msgPin.tipo} mensaje={msgPin.texto} />}
          <button type="submit" disabled={guardandoPin || !nuevoPin || !confirmarPin} className={clsBoton} style={estiloBotonPrimario(acento, txt)}>
            {guardandoPin ? <><Loader2 size={19} className="animate-spin" /> Actualizando...</> : <><ShieldCheck size={18} /> Cambiar PIN</>}
          </button>
        </form>
      </Seccion>

      {/* ── APP EN EL CELULAR ── */}
      <PortalAppCard />

      {/* ── NOTIFICACIONES ── */}
      <Seccion icon={<Bell size={21} />} titulo="Notificaciones" subtitulo="Elige qué avisos quieres recibir">
        {cargandoNotif ? (
          <div className="flex justify-center py-6"><CargandoInline acento={acento} tamano={40} colorTexto="var(--portal-text-faint)" /></div>
        ) : (
          <>
            {!notifDisponibles && (
              <div className="flex items-start gap-3 bg-[var(--portal-surface)] border border-[var(--portal-border-strong)] rounded-2xl px-4 py-3.5">
                <Info size={19} className="text-[var(--portal-text-muted)] flex-shrink-0 mt-0.5" />
                <p className="text-sm text-[var(--portal-text-muted)] leading-snug">
                  Esta función aún no está habilitada por la administración. Tus notificaciones están activas por defecto.
                </p>
              </div>
            )}
            <div className="space-y-3">
              {[
                { icono: <Megaphone size={20} />, t: tono.alerta, texto: "Comunicados y avisos", valor: notifComunicados, set: () => setNotifComunicados(v => !v) },
                { icono: <Receipt size={20} />, t: tono.exito, texto: "Recordatorios de pago", valor: notifPagos, set: () => setNotifPagos(v => !v) },
                { icono: <MessageSquarePlus size={20} />, t: tono.violeta, texto: "Respuestas a mis PQRS", valor: notifPqrs, set: () => setNotifPqrs(v => !v) },
              ].map(n => (
                <div key={n.texto} className="flex items-center gap-3.5 bg-[var(--portal-input-bg)] border-2 border-[var(--portal-input-border)] rounded-2xl px-4 py-3.5">
                  <span className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: n.t.bg, color: n.t.fg }}>{n.icono}</span>
                  <span className="flex-1 text-base font-bold text-[var(--portal-text-secondary)] leading-snug">{n.texto}</span>
                  <Switch activo={n.valor} onChange={n.set} disabled={!notifDisponibles} acento={acento} etiqueta={n.texto} />
                </div>
              ))}
            </div>
            {msgNotif && <Banner tipo={msgNotif.tipo} mensaje={msgNotif.texto} />}
            <button type="button" onClick={guardarNotificaciones} disabled={guardandoNotif || !notifDisponibles}
              className={clsBoton} style={estiloBotonPrimario(acento, txt)}>
              {guardandoNotif ? <><Loader2 size={19} className="animate-spin" /> Guardando...</> : <><Save size={18} /> Guardar preferencias</>}
            </button>
          </>
        )}
      </Seccion>

      {/* ── VEHÍCULOS ── */}
      <Seccion icon={<CarIcon size={21} />} titulo="Mis vehículos" subtitulo="Cantidad registrada por unidad">
        <div className="space-y-3">
          <Stepper acento={acento} label="Carros" icon={<CarIcon size={20} />} valor={carros} onDec={() => setCarros(v => Math.max(0, v - 1))} onInc={() => setCarros(v => v + 1)} />
          <Stepper acento={acento} label="Motos" icon={<MotoIcon size={20} />} valor={motos} onDec={() => setMotos(v => Math.max(0, v - 1))} onInc={() => setMotos(v => v + 1)} />
          <Stepper acento={acento} label="Bicicletas" icon={<BikeIcon size={20} />} valor={bicis} onDec={() => setBicis(v => Math.max(0, v - 1))} onInc={() => setBicis(v => v + 1)} />
        </div>
        {msgVehiculos && <Banner tipo={msgVehiculos.tipo} mensaje={msgVehiculos.texto} />}
        <button type="button" onClick={guardarVehiculos} disabled={guardandoVehiculos} className={clsBoton} style={estiloBotonPrimario(acento, txt)}>
          {guardandoVehiculos ? <><Loader2 size={19} className="animate-spin" /> Guardando...</> : <><Save size={18} /> Guardar vehículos</>}
        </button>
      </Seccion>

      {/* ── ACCESIBILIDAD ── */}
      <Seccion icon={<Type size={21} />} titulo="Tamaño de letra" subtitulo="Ajusta el tamaño del texto en todo el portal">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {OPCIONES_TEXTO.map(op => {
            const activo = tamanoTexto === op.id;
            return (
              <button key={op.id} type="button" onClick={() => setTamanoTexto(op.id)} aria-pressed={activo}
                className="flex flex-col items-center justify-center gap-2 py-4 rounded-2xl border-2 transition-all active:scale-[0.98]"
                style={activo
                  ? { backgroundColor: hexToRgba(acento, 0.15), borderColor: acento, color: "var(--portal-text)" }
                  : { backgroundColor: "var(--portal-input-bg)", borderColor: "var(--portal-input-border)", color: "var(--portal-text-muted)" }}>
                <span className={`font-extrabold ${op.muestra}`} style={activo ? { color: acento } : undefined}>Aa</span>
                <span className="text-xs font-extrabold uppercase tracking-wide">{op.label}</span>
              </button>
            );
          })}
        </div>
        <p className="text-sm text-[var(--portal-text-faint)]">Se aplica de inmediato y se recuerda en este dispositivo.</p>
      </Seccion>

      {/* ── CERRAR SESIÓN ── */}
      <button
        onClick={() => { if (confirm("¿Cerrar sesión del portal?")) logout(); }}
        className="md:column-span-all md:mb-5 w-full h-12 flex items-center justify-center gap-2.5 bg-[var(--portal-card)] hover:bg-rose-500/10 border border-[var(--portal-border-strong)] hover:border-rose-500/30 text-[var(--portal-text-muted)] hover:text-rose-500 font-extrabold rounded-2xl text-sm uppercase tracking-widest transition-all active:scale-[0.98]"
      >
        <LogOut size={19} /> Cerrar sesión
      </button>
    </div>
  );
}