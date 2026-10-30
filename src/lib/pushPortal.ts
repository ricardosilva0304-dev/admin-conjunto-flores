import { supabase } from "@/lib/supabase";

/** Llave pública VAPID (la genera la administración técnica; ver docs/NOTIFICACIONES_PUSH.md). */
export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

export function pushDisponible(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !!VAPID_PUBLIC_KEY;
}

function base64AUint8(b64: string): Uint8Array {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

export type EstadoPush = "activo" | "inactivo" | "bloqueado" | "no_soportado";

export async function estadoPush(): Promise<EstadoPush> {
  if (!pushDisponible()) return "no_soportado";
  if (Notification.permission === "denied") return "bloqueado";
  try {
    const reg = await navigator.serviceWorker.getRegistration("/portal");
    const sub = await reg?.pushManager.getSubscription();
    return sub && Notification.permission === "granted" ? "activo" : "inactivo";
  } catch { return "inactivo"; }
}

export async function activarPush(token: string): Promise<{ ok: boolean; mensaje?: string }> {
  if (!pushDisponible()) return { ok: false, mensaje: "Tu navegador no admite notificaciones." };
  const permiso = await Notification.requestPermission();
  if (permiso !== "granted") return { ok: false, mensaje: "No diste permiso para mostrar notificaciones." };
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64AUint8(VAPID_PUBLIC_KEY) as unknown as BufferSource });
    const j = sub.toJSON();
    const { data } = await supabase.rpc("portal_push_guardar", {
      p_token: token, p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth, p_ua: navigator.userAgent,
    });
    return data ? { ok: true } : { ok: false, mensaje: "No se pudo registrar este dispositivo." };
  } catch (e: any) { return { ok: false, mensaje: e?.message || "No se pudo activar." }; }
}

export async function desactivarPush(token: string): Promise<void> {
  try {
    const reg = await navigator.serviceWorker.getRegistration("/portal");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) { await supabase.rpc("portal_push_quitar", { p_token: token, p_endpoint: sub.endpoint }); await sub.unsubscribe(); }
  } catch { /* nada */ }
}
