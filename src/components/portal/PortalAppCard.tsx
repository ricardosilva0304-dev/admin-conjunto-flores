"use client";
import { useEffect, useState } from "react";
import { usePortal } from "./PortalContext";
import { Tarjeta, EncabezadoTarjeta, Aviso, usePortalUI, estiloBotonPrimario } from "./PortalUI";
import { useInstalacion } from "./PortalPwa";
import { pushDisponible, estadoPush, activarPush, desactivarPush, type EstadoPush } from "@/lib/pushPortal";
import { Smartphone, Download, Share, BellRing, BellOff, CheckCircle2, Loader2, PlusSquare } from "lucide-react";

/** "Instalar app" + avisos push en el celular (las notificaciones dentro del portal funcionan siempre). */
export default function PortalAppCard() {
  const { token, colorAcento } = usePortal();
  const { txt, tono } = usePortalUI();
  const inst = useInstalacion();
  const [push, setPush] = useState<EstadoPush>("no_soportado");
  const [trab, setTrab] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { estadoPush().then(setPush); }, []);

  const hayPush = pushDisponible();
  if (!inst.instalada && !inst.puedeInstalar && !inst.esIos && !hayPush) return null;

  async function alternarPush() {
    if (!token) return;
    setTrab(true); setMsg("");
    if (push === "activo") { await desactivarPush(token); }
    else { const r = await activarPush(token); if (!r.ok) setMsg(r.mensaje || "No se pudo activar."); }
    setPush(await estadoPush()); setTrab(false);
  }

  return (
    <Tarjeta>
      <EncabezadoTarjeta acento={colorAcento} icono={<Smartphone size={21} />} titulo="App en tu celular" subtitulo="Ábrela como una app y recibe avisos al instante" />
      <div className="p-4 sm:p-5 space-y-3">
        {inst.instalada && <Aviso tono={tono.exito} icono={<CheckCircle2 size={20} />}>Ya estás usando la app instalada.</Aviso>}
        {inst.puedeInstalar && (
          <button onClick={inst.instalar} className="w-full h-14 rounded-2xl text-sm font-extrabold uppercase tracking-widest flex items-center justify-center gap-2.5 active:scale-[0.98]" style={estiloBotonPrimario(colorAcento, txt)}>
            <Download size={18} /> Instalar la app
          </button>
        )}
        {inst.esIos && (
          <div className="rounded-2xl p-4 bg-[var(--portal-surface)] text-sm text-[var(--portal-text-secondary)] leading-relaxed space-y-1.5">
            <p className="font-extrabold text-[var(--portal-text)]">Para instalarla en iPhone:</p>
            <p className="flex items-center gap-2">1. Toca <Share size={16} className="inline shrink-0" /> <b>Compartir</b> en Safari.</p>
            <p className="flex items-center gap-2">2. Elige <PlusSquare size={16} className="inline shrink-0" /> <b>Agregar a inicio</b>.</p>
          </div>
        )}
        {hayPush && push !== "no_soportado" && (
          push === "bloqueado" ? (
            <Aviso tono={tono.alerta} icono={<BellOff size={20} />}>Bloqueaste las notificaciones de este sitio. Actívalas desde los ajustes del navegador para recibir avisos.</Aviso>
          ) : (
            <button onClick={alternarPush} disabled={trab}
              className="w-full h-14 rounded-2xl text-sm font-extrabold uppercase tracking-wider flex items-center justify-center gap-2.5 active:scale-[0.98] border-2 disabled:opacity-60"
              style={push === "activo" ? { borderColor: "var(--portal-input-border)", color: "var(--portal-text-muted)", backgroundColor: "var(--portal-input-bg)" } : estiloBotonPrimario(colorAcento, txt)}>
              {trab ? <Loader2 size={18} className="animate-spin" /> : push === "activo" ? <BellOff size={18} /> : <BellRing size={18} />}
              {push === "activo" ? "Desactivar avisos en este celular" : "Activar avisos en este celular"}
            </button>
          )
        )}
        {push === "activo" && <p className="text-sm text-[var(--portal-text-muted)]">Recibirás pagos, respuestas de PQRS, comunicados y avisos de la asamblea aunque el portal esté cerrado.</p>}
        {msg && <Aviso tono={tono.error} icono={<BellOff size={20} />}>{msg}</Aviso>}
      </div>
    </Tarjeta>
  );
}
