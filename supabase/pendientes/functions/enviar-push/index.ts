// Edge Function "enviar-push": envía una notificación push (Web Push / VAPID) a los dispositivos de un residente.
// Secretos requeridos: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...), PUSH_WEBHOOK_SECRET.
// Despliegue: supabase functions deploy enviar-push --no-verify-jwt
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const SECCIONES: Record<string, string> = { cuenta: "cuenta", reservas: "reservas", pqrs: "pqrs", comunicados: "comunicados", asamblea: "asamblea" };

Deno.serve(async (req) => {
  if (req.headers.get("x-push-secret") !== Deno.env.get("PUSH_WEBHOOK_SECRET")) return new Response("forbidden", { status: 403 });
  const pub = Deno.env.get("VAPID_PUBLIC_KEY"), priv = Deno.env.get("VAPID_PRIVATE_KEY");
  if (!pub || !priv) return new Response("push no configurado", { status: 501 });
  webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") ?? "mailto:admin@example.com", pub, priv);

  const { record } = await req.json();
  if (!record?.residente_id) return new Response("sin registro", { status: 400 });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: subs } = await sb.from("portal_push_suscripciones").select("id,endpoint,p256dh,auth").eq("residente_id", record.residente_id);
  const payload = JSON.stringify({ title: record.titulo, body: record.mensaje ?? "", url: "/portal", tag: `n-${record.id}`, seccion: SECCIONES[record.seccion] ?? null });

  let enviados = 0;
  await Promise.all((subs ?? []).map(async (s) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload); enviados++; }
    catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await sb.from("portal_push_suscripciones").delete().eq("id", s.id); }
  }));
  return new Response(JSON.stringify({ enviados }), { headers: { "Content-Type": "application/json" } });
});
