"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal, hashPin, TamanoTexto } from "./PortalContext";
import { CarIcon, MotoIcon, BikeIcon } from "../vehicleIcons";
import {
  User, Mail, Phone, Lock, Bell, Type, Save, Loader2,
  CheckCircle2, AlertCircle, Eye, EyeOff, Minus, Plus,
  LogOut, ShieldCheck, Megaphone, Receipt, MessageSquarePlus,
  Info,
} from "lucide-react";

// ── Tarjeta contenedora reutilizable ────────────────────────────────────────
function Seccion({
  icon, iconBg, iconColor, titulo, subtitulo, children,
}: {
  icon: React.ReactNode; iconBg: string; iconColor: string;
  titulo: string; subtitulo?: string; children: React.ReactNode;
}) {
  return (
    <div className="bg-[#111823] rounded-3xl border border-white/10 overflow-hidden">
      <div className="px-5 py-4 border-b border-white/5 flex items-center gap-3.5">
        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 ${iconBg} ${iconColor}`}>
          {icon}
        </div>
        <div className="min-w-0">
          <h3 className="text-base font-black text-white leading-tight">{titulo}</h3>
          {subtitulo && <p className="text-sm text-slate-500 mt-0.5">{subtitulo}</p>}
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
      <label className="text-sm font-black text-slate-400 uppercase tracking-wide flex items-center gap-2">
        {icon} {label}
      </label>
      {children}
    </div>
  );
}

function Banner({ tipo, mensaje }: { tipo: "exito" | "error"; mensaje: string }) {
  const esExito = tipo === "exito";
  return (
    <div className={`flex items-start gap-3 rounded-2xl px-4 py-3.5 border ${esExito ? "bg-emerald-500/10 border-emerald-500/30" : "bg-rose-500/10 border-rose-500/30"}`}>
      {esExito
        ? <CheckCircle2 size={19} className="text-emerald-400 flex-shrink-0 mt-0.5" />
        : <AlertCircle size={19} className="text-rose-400 flex-shrink-0 mt-0.5" />}
      <p className={`text-sm font-semibold leading-snug ${esExito ? "text-emerald-300" : "text-rose-300"}`}>{mensaje}</p>
    </div>
  );
}

// Switch grande y de alto contraste, fácil de operar para cualquier persona.
function Switch({ activo, onChange, disabled }: { activo: boolean; onChange: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onChange}
      disabled={disabled}
      aria-pressed={activo}
      className={`relative w-14 h-8 rounded-full transition-colors flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed
        ${activo ? "bg-emerald-500" : "bg-slate-700"}`}
    >
      <span className={`absolute top-1 left-1 w-6 h-6 bg-white rounded-full shadow-md transition-transform ${activo ? "translate-x-6" : "translate-x-0"}`} />
    </button>
  );
}

const inputCls = "w-full bg-[#0a0e14] border-2 border-slate-700 text-white font-semibold text-base p-3.5 rounded-2xl outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15 transition-all placeholder:text-slate-600";

export default function PortalConfiguracion() {
  const { residente, setResidente, logout, tamanoTexto, setTamanoTexto } = usePortal();

  // ── Perfil ──────────────────────────────────────────────────────────────
  const [email, setEmail] = useState(residente?.email || "");
  const [celular, setCelular] = useState(residente?.celular || "");
  const [guardandoPerfil, setGuardandoPerfil] = useState(false);
  const [msgPerfil, setMsgPerfil] = useState<{ tipo: "exito" | "error"; texto: string } | null>(null);

  async function guardarPerfil(e: React.FormEvent) {
    e.preventDefault();
    if (!residente) return;
    setGuardandoPerfil(true);
    setMsgPerfil(null);
    const { error } = await supabase.from("residentes")
      .update({ email: email.trim(), celular: celular.trim() })
      .eq("id", residente.id);
    setGuardandoPerfil(false);
    if (error) {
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
    if (!residente) return;
    if (nuevoPin.length < 4) { setMsgPin({ tipo: "error", texto: "El PIN debe tener al menos 4 caracteres." }); return; }
    if (nuevoPin !== confirmarPin) { setMsgPin({ tipo: "error", texto: "Los dos PIN que escribiste no coinciden." }); return; }
    setGuardandoPin(true);
    try {
      const pinHash = await hashPin(nuevoPin.toUpperCase());
      const { error } = await supabase.from("sesiones_portal")
        .update({ pin_hash: pinHash })
        .eq("residente_id", residente.id);
      if (error) throw error;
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
    if (!residente) return;
    setGuardandoVehiculos(true);
    setMsgVehiculos(null);
    const { error } = await supabase.from("residentes")
      .update({ carros, motos, bicis })
      .eq("id", residente.id);
    setGuardandoVehiculos(false);
    if (error) {
      setMsgVehiculos({ tipo: "error", texto: "No se pudo guardar. Inténtalo de nuevo." });
    } else {
      setResidente({ ...residente, carros, motos, bicis });
      setMsgVehiculos({ tipo: "exito", texto: "Vehículos actualizados." });
      setTimeout(() => setMsgVehiculos(null), 4000);
    }
  }

  function Stepper({ label, icon, valor, onDec, onInc }: { label: string; icon: React.ReactNode; valor: number; onDec: () => void; onInc: () => void }) {
    return (
      <div className="flex items-center gap-3 bg-[#0a0e14] border border-slate-800 rounded-2xl px-4 py-3.5">
        <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center flex-shrink-0 text-slate-300">
          {icon}
        </div>
        <span className="flex-1 text-base font-bold text-slate-200">{label}</span>
        <div className="flex items-center gap-3">
          <button type="button" onClick={onDec} disabled={valor <= 0}
            className="w-10 h-10 rounded-xl bg-slate-800 text-slate-300 flex items-center justify-center hover:bg-slate-700 active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed">
            <Minus size={18} />
          </button>
          <span className="w-6 text-center text-lg font-black text-white tabular-nums">{valor}</span>
          <button type="button" onClick={onInc}
            className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center hover:bg-emerald-500/25 active:scale-95 transition-all">
            <Plus size={18} />
          </button>
        </div>
      </div>
    );
  }

  // ── Notificaciones ──────────────────────────────────────────────────────
  // Estas preferencias viven en columnas opcionales de "residentes"
  // (notif_comunicados, notif_pagos, notif_pqrs). Si la base de datos aún no
  // tiene esas columnas (instalación no migrada), se muestran activadas por
  // defecto y se avisa que la función requiere configuración adicional.
  const [notifComunicados, setNotifComunicados] = useState(true);
  const [notifPagos, setNotifPagos] = useState(true);
  const [notifPqrs, setNotifPqrs] = useState(true);
  const [notifDisponibles, setNotifDisponibles] = useState(true);
  const [cargandoNotif, setCargandoNotif] = useState(true);
  const [guardandoNotif, setGuardandoNotif] = useState(false);
  const [msgNotif, setMsgNotif] = useState<{ tipo: "exito" | "error"; texto: string } | null>(null);

  useEffect(() => {
    async function cargar() {
      if (!residente) return;
      const { data, error } = await supabase.from("residentes")
        .select("notif_comunicados, notif_pagos, notif_pqrs")
        .eq("id", residente.id).maybeSingle();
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
    if (!residente) return;
    setGuardandoNotif(true);
    setMsgNotif(null);
    const { error } = await supabase.from("residentes")
      .update({ notif_comunicados: notifComunicados, notif_pagos: notifPagos, notif_pqrs: notifPqrs })
      .eq("id", residente.id);
    setGuardandoNotif(false);
    if (error) {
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
      <div className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-3xl p-5 text-white shadow-lg shadow-emerald-900/30 flex items-center gap-4">
        <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center flex-shrink-0 backdrop-blur-sm">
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
              placeholder="tucorreo@ejemplo.com" className={inputCls} />
          </Campo>
          <Campo label="Celular" icon={<Phone size={14} />}>
            <input type="tel" value={celular} onChange={e => setCelular(e.target.value)}
              placeholder="300 000 0000" className={inputCls} />
          </Campo>
          {msgPerfil && <Banner tipo={msgPerfil.tipo} mensaje={msgPerfil.texto} />}
          <button type="submit" disabled={guardandoPerfil}
            className="w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-white font-black py-4 rounded-2xl text-sm uppercase tracking-widest transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50">
            {guardandoPerfil ? <><Loader2 size={17} className="animate-spin" /> Guardando...</> : <><Save size={16} /> Guardar cambios</>}
          </button>
        </form>
        <p className="text-sm text-slate-500 flex items-start gap-2 pt-1">
          <Info size={15} className="flex-shrink-0 mt-0.5" />
          Tu nombre y unidad los administra directamente la administración. Si necesitas corregirlos, contáctalos.
        </p>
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
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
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
            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-black py-4 rounded-2xl text-sm uppercase tracking-widest transition-all shadow-lg shadow-blue-500/20 disabled:opacity-40">
            {guardandoPin ? <><Loader2 size={17} className="animate-spin" /> Actualizando...</> : <><ShieldCheck size={16} /> Cambiar PIN</>}
          </button>
        </form>
      </Seccion>

      {/* ── NOTIFICACIONES ── */}
      <Seccion icon={<Bell size={20} />} iconBg="bg-amber-500/10" iconColor="text-amber-400"
        titulo="Notificaciones" subtitulo="Elige qué avisos quieres recibir">
        {cargandoNotif ? (
          <div className="flex justify-center py-6"><Loader2 className="animate-spin text-slate-500" size={22} /></div>
        ) : (
          <>
            {!notifDisponibles && (
              <div className="flex items-start gap-3 bg-slate-500/10 border border-slate-500/20 rounded-2xl px-4 py-3.5 mb-1">
                <Info size={18} className="text-slate-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-slate-400 leading-snug">
                  Esta función aún no está habilitada por la administración. Tus notificaciones están activas por defecto.
                </p>
              </div>
            )}
            <div className="space-y-3">
              <div className="flex items-center gap-3.5 bg-[#0a0e14] border border-slate-800 rounded-2xl px-4 py-3.5">
                <Megaphone size={19} className="text-amber-400 flex-shrink-0" />
                <span className="flex-1 text-base font-bold text-slate-200">Comunicados y avisos</span>
                <Switch activo={notifComunicados} onChange={() => setNotifComunicados(v => !v)} disabled={!notifDisponibles} />
              </div>
              <div className="flex items-center gap-3.5 bg-[#0a0e14] border border-slate-800 rounded-2xl px-4 py-3.5">
                <Receipt size={19} className="text-emerald-400 flex-shrink-0" />
                <span className="flex-1 text-base font-bold text-slate-200">Recordatorios de pago</span>
                <Switch activo={notifPagos} onChange={() => setNotifPagos(v => !v)} disabled={!notifDisponibles} />
              </div>
              <div className="flex items-center gap-3.5 bg-[#0a0e14] border border-slate-800 rounded-2xl px-4 py-3.5">
                <MessageSquarePlus size={19} className="text-violet-400 flex-shrink-0" />
                <span className="flex-1 text-base font-bold text-slate-200">Respuestas a mis PQRS</span>
                <Switch activo={notifPqrs} onChange={() => setNotifPqrs(v => !v)} disabled={!notifDisponibles} />
              </div>
            </div>
            {msgNotif && <Banner tipo={msgNotif.tipo} mensaje={msgNotif.texto} />}
            <button type="button" onClick={guardarNotificaciones} disabled={guardandoNotif || !notifDisponibles}
              className="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-white font-black py-4 rounded-2xl text-sm uppercase tracking-widest transition-all shadow-lg shadow-amber-500/20 disabled:opacity-40">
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
          className="w-full flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 active:scale-[0.98] text-white font-black py-4 rounded-2xl text-sm uppercase tracking-widest transition-all shadow-lg shadow-violet-500/20 disabled:opacity-50">
          {guardandoVehiculos ? <><Loader2 size={17} className="animate-spin" /> Guardando...</> : <><Save size={16} /> Guardar vehículos</>}
        </button>
      </Seccion>

      {/* ── ACCESIBILIDAD ── */}
      <Seccion icon={<Type size={20} />} iconBg="bg-cyan-500/10" iconColor="text-cyan-400"
        titulo="Tamaño de letra" subtitulo="Ajusta el tamaño del texto en todo el portal">
        <div className="grid grid-cols-3 gap-2.5">
          {OPCIONES_TEXTO.map(op => (
            <button key={op.id} type="button" onClick={() => setTamanoTexto(op.id)}
              className={`flex flex-col items-center justify-center gap-2 py-4 rounded-2xl border-2 transition-all
                ${tamanoTexto === op.id ? "bg-cyan-500/15 border-cyan-500 text-cyan-300" : "bg-[#0a0e14] border-slate-800 text-slate-400 hover:border-slate-700"}`}>
              <span className={`font-black ${op.muestra}`}>Aa</span>
              <span className="text-xs font-bold uppercase tracking-wide">{op.label}</span>
            </button>
          ))}
        </div>
        <p className="text-sm text-slate-500">Se aplica de inmediato y se recuerda en este dispositivo.</p>
      </Seccion>

      {/* ── CERRAR SESIÓN ── */}
      <button
        onClick={() => { if (confirm("¿Cerrar sesión del portal?")) logout(); }}
        className="w-full flex items-center justify-center gap-2.5 bg-[#111823] hover:bg-rose-500/10 border border-white/10 hover:border-rose-500/30 text-slate-400 hover:text-rose-400 font-black py-4 rounded-2xl text-sm uppercase tracking-widest transition-all"
      >
        <LogOut size={17} /> Cerrar sesión
      </button>
    </div>
  );
}
