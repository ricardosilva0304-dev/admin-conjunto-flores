"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { hexToRgba } from "@/lib/utils";
import { textoSobre } from "./PortalUI";
import { Bell, X, Megaphone, Receipt, MessageSquarePlus, CalendarCheck, Landmark, AlarmClock, Info, CheckCheck } from "lucide-react";

interface Notif { id: number; tipo: string; titulo: string; mensaje: string | null; seccion: string | null; leida: boolean; created_at: string }

const ICONOS: Record<string, React.ReactNode> = {
  comunicado: <Megaphone size={19} />, pago: <Receipt size={19} />, pqrs: <MessageSquarePlus size={19} />,
  reserva: <CalendarCheck size={19} />, asamblea: <Landmark size={19} />, recordatorio: <AlarmClock size={19} />, sistema: <Info size={19} />,
};

function hace(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "ahora";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 604800) return `hace ${Math.floor(s / 86400)} d`;
  return new Date(iso).toLocaleDateString("es-CO", { day: "2-digit", month: "short" });
}

/**
 * Campana de notificaciones del portal: avisos de pagos, PQRS, comunicados, reservas y asamblea.
 *  · variante "rail"  → botón del menú lateral (PC); el panel se abre junto al menú.
 *  · variante "barra" → ícono de la barra superior del celular; el panel sube desde abajo.
 */
export default function PortalNotificaciones({ onNavigate, variante = "barra" }: { onNavigate: (tab: string) => void; variante?: "rail" | "barra" }) {
  const { token, colorAcento } = usePortal();
  const acento = colorAcento;
  const [abierto, setAbierto] = useState(false);
  const [items, setItems] = useState<Notif[]>([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const cargar = useCallback(async () => {
    if (!token) return;
    const { data } = await supabase.rpc("portal_notificaciones_listar", { p_token: token });
    if (data && !data.error) { setItems(data.items ?? []); setNoLeidas(data.no_leidas ?? 0); }
  }, [token]);

  useEffect(() => {
    cargar();
    timer.current = setInterval(() => { if (document.visibilityState === "visible") cargar(); }, 45000);
    const vis = () => { if (document.visibilityState === "visible") cargar(); };
    document.addEventListener("visibilitychange", vis);
    return () => { if (timer.current) clearInterval(timer.current); document.removeEventListener("visibilitychange", vis); };
  }, [cargar]);

  async function marcar(id?: number) {
    if (!token) return;
    setItems(p => p.map(n => (id == null || n.id === id ? { ...n, leida: true } : n)));
    setNoLeidas(p => (id == null ? 0 : Math.max(0, p - 1)));
    await supabase.rpc("portal_notificaciones_marcar", { p_token: token, p_id: id ?? null });
  }

  function abrirNotif(n: Notif) {
    if (!n.leida) marcar(n.id);
    if (n.seccion) onNavigate(n.seccion);
    setAbierto(false);
  }

  return (
    <>
      {variante === "rail" ? (
        <button onClick={() => { setAbierto(v => !v); if (!abierto) cargar(); }}
          aria-label={`Notificaciones${noLeidas ? `, ${noLeidas} sin leer` : ""}`} aria-expanded={abierto} title="Notificaciones"
          className="rail__notif">
          <span className="rail__icon">
            <Bell size={22} strokeWidth={1.8} />
            {noLeidas > 0 && <span className="rail__badge">{noLeidas > 9 ? "9+" : noLeidas}</span>}
          </span>
          <span className="rail__label">Alertas</span>
        </button>
      ) : (
        <button onClick={() => { setAbierto(v => !v); if (!abierto) cargar(); }} aria-label={`Notificaciones${noLeidas ? `, ${noLeidas} sin leer` : ""}`}
          className="relative shrink-0 w-10 h-10 flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all">
          <Bell size={21} />
          {noLeidas > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[1.15rem] h-[1.15rem] px-1 rounded-full text-[0.65rem] font-extrabold flex items-center justify-center ring-2 ring-black"
              style={{ backgroundColor: acento, color: textoSobre(acento) }}>{noLeidas > 9 ? "9+" : noLeidas}</span>
          )}
        </button>
      )}

      {abierto && (
        <>
          <div className="fixed inset-0 z-[90] bg-black/40 md:bg-transparent" onClick={() => setAbierto(false)} />
          <section role="dialog" aria-label="Notificaciones"
            className="fixed z-[100] inset-x-0 bottom-0 max-h-[78dvh] md:inset-x-auto md:left-[108px] md:bottom-3 md:w-[26rem] md:max-h-[min(34rem,calc(100dvh-1.5rem))] flex flex-col rounded-t-3xl md:rounded-2xl border border-[var(--portal-border-strong)] bg-[var(--portal-popover)] text-[var(--portal-text)] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)]">
            <header className="shrink-0 px-5 py-4 flex items-center gap-3 border-b border-[var(--portal-border)]">
              <h2 className="flex-1 text-lg font-extrabold">Notificaciones</h2>
              {noLeidas > 0 && (
                <button onClick={() => marcar()} className="h-10 px-3 rounded-xl text-sm font-bold flex items-center gap-1.5 hover:bg-[var(--portal-surface-hover)]" style={{ color: acento }}>
                  <CheckCheck size={17} /> Marcar leídas
                </button>
              )}
              <button onClick={() => setAbierto(false)} aria-label="Cerrar" className="w-10 h-10 rounded-xl flex items-center justify-center text-[var(--portal-text-muted)] hover:bg-[var(--portal-surface-hover)]"><X size={19} /></button>
            </header>
            <div className="overflow-y-auto overscroll-contain divide-y divide-[var(--portal-border)]">
              {items.length === 0 ? (
                <div className="py-10 px-6 text-center">
                  <div className="w-14 h-12 rounded-2xl bg-[var(--portal-surface)] flex items-center justify-center mx-auto mb-4 text-[var(--portal-text-dim)]"><Bell size={28} /></div>
                  <p className="font-extrabold text-[var(--portal-text-muted)]">Todo al día</p>
                  <p className="text-sm text-[var(--portal-text-faint)] mt-1">Aquí verás avisos de pagos, reservas, comunicados y la asamblea.</p>
                </div>
              ) : items.map(n => (
                <button key={n.id} onClick={() => abrirNotif(n)} className="w-full text-left px-5 py-4 flex gap-3.5 hover:bg-[var(--portal-surface)] transition-colors active:bg-[var(--portal-surface-hover)]">
                  <span className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: hexToRgba(acento, n.leida ? 0.08 : 0.18), color: n.leida ? "var(--portal-text-faint)" : acento }}>{ICONOS[n.tipo] ?? ICONOS.sistema}</span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[0.95rem] leading-snug ${n.leida ? "font-semibold text-[var(--portal-text-secondary)]" : "font-extrabold text-[var(--portal-text)]"}`}>{n.titulo}</span>
                    {n.mensaje && <span className="block text-sm text-[var(--portal-text-muted)] mt-0.5 leading-snug line-clamp-2">{n.mensaje}</span>}
                    <span className="block text-xs text-[var(--portal-text-faint)] mt-1">{hace(n.created_at)}</span>
                  </span>
                  {!n.leida && <span className="w-2.5 h-2.5 rounded-full mt-2 shrink-0" style={{ backgroundColor: acento }} />}
                </button>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}