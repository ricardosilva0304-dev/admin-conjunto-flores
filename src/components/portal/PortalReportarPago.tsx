"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { Tarjeta, EncabezadoTarjeta, Pastilla, Aviso, usePortalUI, CLASE_CAMPO, estiloFoco, EtiquetaCampo, estiloBotonPrimario } from "./PortalUI";
import { fechaColStr, hexToRgba } from "@/lib/utils";
import { Send, X, Loader2, Camera, Paperclip, CheckCircle2, AlertCircle, Hash, Banknote, Calendar, FileText, Clock, Trash2 } from "lucide-react";

interface Reporte { id: number; monto: number; fecha_pago: string; metodo: string; referencia: string | null; estado: string; motivo_rechazo: string | null; created_at: string }
const METODOS = ["Transferencia", "Consignación", "Efectivo"] as const;
const pesos = (n: number) => "$" + Number(n || 0).toLocaleString("es-CO");

/** Reduce fotos grandes del celular (máx. 1600 px, JPEG) para que suban rápido. Los PDF se dejan igual. */
async function prepararArchivo(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bmp = await createImageBitmap(file);
    const escala = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * escala); canvas.height = Math.round(bmp.height * escala);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise(r => canvas.toBlob(r, "image/jpeg", 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch { return file; }
}

export default function PortalReportarPago({ sugerido = 0 }: { sugerido?: number }) {
  const { token, colorAcento } = usePortal();
  const acento = colorAcento;
  const { txt, tono } = usePortalUI();
  const [abierto, setAbierto] = useState(false);
  const [reportes, setReportes] = useState<Reporte[]>([]);
  const [monto, setMonto] = useState("");
  const [fecha, setFecha] = useState(fechaColStr());
  const [metodo, setMetodo] = useState<(typeof METODOS)[number]>("Transferencia");
  const [referencia, setReferencia] = useState("");
  const [nota, setNota] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [exito, setExito] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const cargar = useCallback(async () => {
    if (!token) return;
    const { data } = await supabase.rpc("portal_mis_pagos_reportados", { p_token: token });
    if (Array.isArray(data)) setReportes(data);
  }, [token]);
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function abrir() {
    setMonto(sugerido > 0 ? String(Math.round(sugerido)) : ""); setFecha(fechaColStr()); setReferencia(""); setNota("");
    setArchivo(null); setPreview(null); setError(""); setExito(false); setAbierto(true);
  }

  function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    if (f.size > 15 * 1024 * 1024) { setError("El archivo es muy pesado (máximo 15 MB)."); return; }
    setError(""); setArchivo(f);
    setPreview(f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
  }

  async function enviar() {
    setError("");
    const valor = Number(monto.replace(/\D/g, ""));
    if (!valor || valor < 1000) { setError("Escribe el valor que pagaste."); return; }
    if (!archivo && !referencia.trim()) { setError("Adjunta el comprobante o escribe el número de referencia."); return; }
    if (!token) return;
    setEnviando(true);
    try {
      let path: string | null = null; let nombre: string | null = null;
      if (archivo) {
        const listo = await prepararArchivo(archivo);
        const ext = (listo.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
        path = `reportes/${crypto.randomUUID()}.${ext}`; nombre = archivo.name;
        const { error: eUp } = await supabase.storage.from("comprobantes-pagos").upload(path, listo, { upsert: false, contentType: listo.type });
        if (eUp) { setError("No se pudo subir el comprobante. Revisa tu conexión e inténtalo de nuevo."); setEnviando(false); return; }
      }
      const { data, error: eRpc } = await supabase.rpc("portal_reportar_pago", {
        p_token: token, p_monto: valor, p_fecha: fecha, p_metodo: metodo, p_referencia: referencia, p_nota: nota,
        p_comprobante_path: path, p_comprobante_nombre: nombre,
      });
      if (eRpc || !data?.ok) { setError(data?.mensaje || "No se pudo enviar el reporte. Inténtalo de nuevo."); setEnviando(false); return; }
      setExito(true); cargar();
    } catch { setError("Error de conexión. Inténtalo de nuevo."); }
    setEnviando(false);
  }

  const pendientes = reportes.filter(r => r.estado === "PENDIENTE").length;
  const tonoDe = (e: string) => (e === "APROBADO" ? tono.exito : e === "RECHAZADO" ? tono.error : tono.alerta);

  return (
    <>
      <Tarjeta>
        <EncabezadoTarjeta acento={acento} icono={<Send size={21} />} titulo="¿Ya pagaste?" subtitulo="Avísanos y adjunta tu comprobante"
          derecha={pendientes > 0 ? <Pastilla tono={tono.alerta} icono={<Clock size={12} />}>{pendientes} en revisión</Pastilla> : undefined} />
        <div className="p-4 sm:p-5">
          <button onClick={abrir} className="w-full h-12 rounded-2xl text-sm font-extrabold uppercase tracking-widest transition-all active:scale-[0.98] hover:brightness-105 flex items-center justify-center gap-2.5"
            style={estiloBotonPrimario(acento, txt)}><Send size={18} /> Reportar mi pago</button>
        </div>
        {reportes.length > 0 && (
          <div className="border-t border-[var(--portal-border)] divide-y divide-[var(--portal-border)]">
            {reportes.slice(0, 4).map(r => (
              <div key={r.id} className="px-4 sm:px-5 py-3.5 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-base font-extrabold tabular-nums text-[var(--portal-text)]">{pesos(r.monto)}</p>
                  <p className="text-sm text-[var(--portal-text-faint)]">{new Date(r.fecha_pago + "T12:00:00").toLocaleDateString("es-CO", { day: "2-digit", month: "short" })} · {r.metodo}{r.referencia ? ` · ${r.referencia}` : ""}</p>
                  {r.estado === "RECHAZADO" && r.motivo_rechazo && <p className="text-sm mt-1 font-semibold" style={{ color: tono.error.fg }}>{r.motivo_rechazo}</p>}
                </div>
                <Pastilla tono={tonoDe(r.estado)}>{r.estado === "PENDIENTE" ? "En revisión" : r.estado === "APROBADO" ? "Aprobado" : "Rechazado"}</Pastilla>
              </div>
            ))}
          </div>
        )}
      </Tarjeta>

      {abierto && (
        <div className="fixed inset-0 z-[120] flex items-end md:items-center justify-center bg-[var(--portal-overlay)] backdrop-blur-sm p-0 md:p-6" onClick={() => !enviando && setAbierto(false)}>
          <div role="dialog" aria-label="Reportar pago" onClick={e => e.stopPropagation()}
            className="w-full md:max-w-lg max-h-[94dvh] overflow-y-auto rounded-t-3xl md:rounded-2xl bg-[var(--portal-card)] border border-[var(--portal-border-strong)] shadow-2xl">
            <div className="sticky top-0 z-10 bg-[var(--portal-card)] px-5 py-4 flex items-center gap-3 border-b border-[var(--portal-border)]">
              <h2 className="flex-1 text-lg font-extrabold text-[var(--portal-text)]">Reportar mi pago</h2>
              <button onClick={() => setAbierto(false)} disabled={enviando} aria-label="Cerrar" className="w-10 h-10 rounded-xl flex items-center justify-center text-[var(--portal-text-muted)] hover:bg-[var(--portal-surface-hover)]"><X size={20} /></button>
            </div>

            {exito ? (
              <div className="p-5 text-center space-y-4">
                <div className="w-20 h-20 rounded-full mx-auto flex items-center justify-center" style={{ backgroundColor: tono.exito.bg, color: tono.exito.fg }}><CheckCircle2 size={44} /></div>
                <h3 className="text-xl font-extrabold text-[var(--portal-text)]">¡Recibimos tu reporte!</h3>
                <p className="text-base text-[var(--portal-text-muted)] leading-snug">La administración validará tu pago y te avisaremos aquí en cuanto esté registrado.</p>
                <button onClick={() => setAbierto(false)} className="w-full h-12 rounded-2xl text-sm font-extrabold uppercase tracking-widest" style={estiloBotonPrimario(acento, txt)}>Listo</button>
              </div>
            ) : (
              <div className="p-4 space-y-3.5">
                <div className="space-y-2">
                  <EtiquetaCampo icono={<Banknote size={14} />}>Valor pagado</EtiquetaCampo>
                  <input inputMode="numeric" value={monto ? Number(monto.replace(/\D/g, "")).toLocaleString("es-CO") : ""} onChange={e => setMonto(e.target.value.replace(/\D/g, ""))}
                    placeholder="$ 0" className={`${CLASE_CAMPO} h-12 text-xl font-extrabold tabular-nums`} style={estiloFoco(acento)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <EtiquetaCampo icono={<Calendar size={14} />}>Fecha del pago</EtiquetaCampo>
                    <input type="date" value={fecha} max={fechaColStr()} onChange={e => setFecha(e.target.value)} className={`${CLASE_CAMPO} h-12`} style={estiloFoco(acento)} />
                  </div>
                  <div className="space-y-2">
                    <EtiquetaCampo icono={<Hash size={14} />}>Referencia</EtiquetaCampo>
                    <input value={referencia} onChange={e => setReferencia(e.target.value.toUpperCase())} maxLength={40} placeholder="N° de aprobación" className={`${CLASE_CAMPO} h-12`} style={estiloFoco(acento)} />
                  </div>
                </div>
                <div className="space-y-2">
                  <EtiquetaCampo>¿Cómo pagaste?</EtiquetaCampo>
                  <div className="grid grid-cols-3 gap-2">
                    {METODOS.map(m => {
                      const activo = metodo === m;
                      return <button key={m} type="button" onClick={() => setMetodo(m)} aria-pressed={activo}
                        className="h-11 rounded-2xl text-sm font-bold border-2 transition-all active:scale-[0.97]"
                        style={activo ? { backgroundColor: acento, color: txt, borderColor: acento } : { backgroundColor: "var(--portal-input-bg)", color: "var(--portal-text-muted)", borderColor: "var(--portal-input-border)" }}>{m}</button>;
                    })}
                  </div>
                </div>
                <div className="space-y-2">
                  <EtiquetaCampo icono={<Paperclip size={14} />}>Comprobante (foto o PDF)</EtiquetaCampo>
                  <input ref={inputRef} type="file" accept="image/*,application/pdf" onChange={elegir} className="hidden" />
                  {archivo ? (
                    <div className="flex items-center gap-3 rounded-2xl p-3 border-2" style={{ borderColor: hexToRgba(acento, 0.4), backgroundColor: hexToRgba(acento, 0.08) }}>
                      {preview ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={preview} alt="Comprobante" className="w-14 h-12 rounded-xl object-cover" />
                        : <span className="w-14 h-12 rounded-xl flex items-center justify-center bg-[var(--portal-surface)]"><FileText size={26} /></span>}
                      <p className="flex-1 min-w-0 text-sm font-bold truncate text-[var(--portal-text)]">{archivo.name}</p>
                      <button onClick={() => { setArchivo(null); setPreview(null); }} aria-label="Quitar" className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ color: tono.error.fg }}><Trash2 size={18} /></button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => inputRef.current?.click()}
                      className="w-full min-h-[4.5rem] rounded-2xl border-2 border-dashed border-[var(--portal-input-border)] flex items-center justify-center gap-3 text-[var(--portal-text-muted)] font-bold hover:bg-[var(--portal-surface)] active:scale-[0.99]">
                      <Camera size={22} /> Tomar foto o elegir archivo
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  <EtiquetaCampo>Nota (opcional)</EtiquetaCampo>
                  <textarea value={nota} onChange={e => setNota(e.target.value)} maxLength={300} rows={2} placeholder="Ej.: pago de octubre y noviembre"
                    className={`${CLASE_CAMPO} py-3 resize-none`} style={estiloFoco(acento)} />
                </div>
                {error && <Aviso tono={tono.error} icono={<AlertCircle size={20} />}>{error}</Aviso>}
                <button onClick={enviar} disabled={enviando}
                  className="w-full h-12 rounded-2xl text-sm font-extrabold uppercase tracking-widest transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2.5"
                  style={estiloBotonPrimario(acento, txt)}>
                  {enviando ? <><Loader2 className="animate-spin" size={19} /> Enviando...</> : <><Send size={18} /> Enviar reporte</>}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}