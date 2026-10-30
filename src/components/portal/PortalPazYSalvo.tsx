"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { usePortalUI } from "./PortalUI";
import PazYSalvo from "../PazYSalvo";
import { BadgeCheck, ChevronRight, Loader2, AlertCircle } from "lucide-react";

type Datos = { numero: number; propietario: string; cedula: string; torre: string; apartamento: string; periodo: string; cuota: string; fecha_expedicion: string };

/** Botón "Descargar paz y salvo": el servidor verifica que la unidad esté al día y expide el documento oficial. */
export default function PortalPazYSalvo() {
  const { token, colorAcento } = usePortal();
  const { txt, tono } = usePortalUI();
  const [cargando, setCargando] = useState(false);
  const [doc, setDoc] = useState<Datos | null>(null);
  const [aviso, setAviso] = useState("");

  async function pedir() {
    if (!token) return;
    setCargando(true); setAviso("");
    const { data } = await supabase.rpc("portal_paz_y_salvo", { p_token: token });
    setCargando(false);
    if (data?.ok) setDoc(data.doc as Datos);
    else if (data?.al_dia === false) setAviso(`Tu unidad tiene ${data.pendientes} obligación(es) vencida(s) por $${Number(data.saldo).toLocaleString("es-CO")}. El paz y salvo se genera cuando estés al día.`);
    else setAviso("No pudimos generar el documento. Inténtalo de nuevo.");
  }

  return (
    <>
      <button onClick={pedir} disabled={cargando}
        className="w-full flex items-center gap-3.5 bg-[var(--portal-card)] hover:bg-[var(--portal-card-soft)] border border-[var(--portal-border-strong)] rounded-3xl px-4 sm:px-5 py-4 transition-all active:scale-[0.99] text-left disabled:opacity-70">
        <span className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: colorAcento, color: txt }}>
          {cargando ? <Loader2 size={20} className="animate-spin" /> : <BadgeCheck size={21} />}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-base font-extrabold text-[var(--portal-text)]">Paz y salvo</p>
          <p className="text-sm text-[var(--portal-text-faint)] mt-0.5 leading-snug">Certificado oficial para descargar o imprimir</p>
        </div>
        <ChevronRight size={18} className="shrink-0 text-[var(--portal-text-dim)]" />
      </button>
      {aviso && (
        <div role="status" className="flex items-start gap-3 rounded-2xl px-4 py-3.5 border" style={{ backgroundColor: tono.alerta.bg, borderColor: tono.alerta.borde, color: tono.alerta.fg }}>
          <AlertCircle size={20} className="shrink-0 mt-0.5" /><p className="text-sm font-semibold leading-snug">{aviso}</p>
        </div>
      )}
      {doc && <PazYSalvo datos={doc} onClose={() => setDoc(null)} />}
    </>
  );
}
