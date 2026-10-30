"use client";
import { useState, useEffect, useCallback, type ComponentType, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabase";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { hexToRgba } from "@/lib/utils";
import { CargandoInline } from "@/components/ui/PantallaCarga";
import { Receipt, Clock, CheckCircle2, XCircle, Paperclip, ArrowRightCircle, Hash, Calendar, Banknote, Eye, X, FileText, Inbox } from "lucide-react";

interface Reporte {
  id: number; residente_id: number; unidad: string; monto: number; fecha_pago: string; metodo: string; referencia: string | null; nota: string | null;
  comprobante_path: string | null; comprobante_nombre: string | null; estado: "PENDIENTE" | "APROBADO" | "RECHAZADO"; motivo_rechazo: string | null;
  revisado_en: string | null; created_at: string; residentes: { nombre: string } | null;
}
type Filtro = "PENDIENTE" | "APROBADO" | "RECHAZADO" | "TODOS";
const pesos = (n: number) => "$" + Number(n || 0).toLocaleString("es-CO");

function KpiOscuro({ icono: Icono, color, label, valor }: { icono: ComponentType<{ size?: number }>; color: string; label: string; valor: ReactNode }) {
  return (
    <div className="rounded-2xl bg-white/[0.05] border border-white/[0.07] p-3 sm:p-4 min-w-0 flex items-center gap-3">
      <span className="hidden sm:flex w-11 h-11 rounded-full items-center justify-center shrink-0 ring-1" style={{ backgroundColor: hexToRgba(color, 0.18), color, ["--tw-ring-color" as any]: hexToRgba(color, 0.35) }}><Icono size={18} /></span>
      <div className="min-w-0"><p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight truncate">{label}</p>
        <p className="text-white font-extrabold text-2xl tabular-nums leading-tight mt-0.5 truncate">{valor}</p></div>
    </div>
  );
}

/** Pagos que los residentes reportan desde el portal ("Ya pagué"). El admin los valida y los registra en Ingresos. */
export default function GestionPagos({ slot, onNavigate }: { slot: HTMLDivElement | null; onNavigate?: (tab: string) => void }) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const [lista, setLista] = useState<Reporte[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState<Filtro>("PENDIENTE");
  const [ver, setVer] = useState<{ url: string; nombre: string; pdf: boolean } | null>(null);

  const cargar = useCallback(async () => {
    const { data } = await supabase.from("pagos_reportados").select("*, residentes(nombre)").order("created_at", { ascending: false }).limit(300);
    setLista((data as unknown as Reporte[]) ?? []); setCargando(false);
  }, []);
  useEffect(() => { cargar(); const t = setInterval(cargar, 30000); return () => clearInterval(t); }, [cargar]);

  const pend = lista.filter(r => r.estado === "PENDIENTE");
  const visibles = lista.filter(r => filtro === "TODOS" || r.estado === filtro);

  async function verComprobante(r: Reporte) {
    if (!r.comprobante_path) return;
    const { data, error } = await supabase.storage.from("comprobantes-pagos").createSignedUrl(r.comprobante_path, 600);
    if (error || !data) return alert("No se pudo abrir el comprobante.");
    setVer({ url: data.signedUrl, nombre: r.comprobante_nombre || "Comprobante", pdf: r.comprobante_path.toLowerCase().endsWith(".pdf") });
  }
  function registrar(r: Reporte) {
    sessionStorage.setItem("ingresos_prefill", JSON.stringify({ reporteId: r.id, residenteId: r.residente_id, monto: r.monto, metodo: r.metodo, referencia: r.referencia, fecha: r.fecha_pago }));
    onNavigate?.("ingresos");
  }
  async function rechazar(r: Reporte) {
    const motivo = prompt(`Motivo del rechazo (el residente lo verá):\nEj.: "No encontramos la transferencia en el banco"`, "");
    if (motivo === null) return;
    const { error } = await supabase.from("pagos_reportados").update({ estado: "RECHAZADO", motivo_rechazo: motivo.trim() || null, revisado_en: new Date().toISOString() }).eq("id", r.id);
    if (error) alert("No se pudo actualizar: " + error.message); cargar();
  }
  async function yaRegistrado(r: Reporte) {
    if (!confirm("¿Marcar como aprobado? Úsalo solo si ya registraste este pago en Ingresos.")) return;
    await supabase.from("pagos_reportados").update({ estado: "APROBADO", revisado_en: new Date().toISOString() }).eq("id", r.id); cargar();
  }

  if (cargando) return <div className="flex justify-center py-20"><CargandoInline acento={acento} mensaje="Cargando pagos reportados" /></div>;
  const tabs: [Filtro, string, number][] = [["PENDIENTE", "Por revisar", pend.length], ["APROBADO", "Aprobados", lista.filter(r => r.estado === "APROBADO").length], ["RECHAZADO", "Rechazados", lista.filter(r => r.estado === "RECHAZADO").length], ["TODOS", "Todos", lista.length]];

  return (
    <div className="space-y-4 sm:space-y-5">
      {slot && createPortal(<>
        <KpiOscuro icono={Clock} color="#fbbf24" label="Por revisar" valor={pend.length} />
        <KpiOscuro icono={Banknote} color={acento} label="Valor pendiente" valor={pesos(pend.reduce((a, r) => a + Number(r.monto), 0))} />
        <KpiOscuro icono={CheckCircle2} color="#34d399" label="Aprobados" valor={lista.filter(r => r.estado === "APROBADO").length} />
      </>, slot)}

      <div className="flex gap-1.5 flex-wrap">
        {tabs.map(([id, label, n]) => (
          <button key={id} onClick={() => setFiltro(id)} className="h-10 px-4 rounded-xl text-xs font-extrabold uppercase tracking-wide border transition-all"
            style={filtro === id ? { backgroundColor: acento, borderColor: acento, color: "#fff" } : { borderColor: "#e2e8f0", color: "#64748b", backgroundColor: "#fff" }}>{label} <span className="opacity-70">{n}</span></button>
        ))}
      </div>

      {visibles.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 py-16 text-center"><Inbox size={30} className="mx-auto text-slate-300 mb-3" /><p className="text-sm font-extrabold text-slate-500">{filtro === "PENDIENTE" ? "No hay pagos por revisar" : "Sin registros"}</p></div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {visibles.map(r => (
            <div key={r.id} className={`bg-white rounded-2xl border shadow-sm p-4 sm:p-5 space-y-3 ${r.estado === "PENDIENTE" ? "border-amber-200" : "border-slate-200"}`}>
              <div className="flex items-start gap-3">
                <span className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.14), color: acento }}><Receipt size={20} /></span>
                <div className="min-w-0 flex-1"><p className="text-base font-extrabold text-slate-800 leading-tight">{r.unidad} <span className="font-semibold text-slate-500">· {r.residentes?.nombre ?? ""}</span></p>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">Reportado {new Date(r.created_at).toLocaleString("es-CO", { day: "2-digit", month: "short", hour: "numeric", minute: "2-digit" })}</p></div>
                <span className="text-xl font-extrabold text-slate-800 tabular-nums">{pesos(r.monto)}</span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600 font-semibold">
                <span className="flex items-center gap-1.5"><Calendar size={14} className="text-slate-400" />{new Date(r.fecha_pago + "T12:00:00").toLocaleDateString("es-CO", { day: "2-digit", month: "long" })}</span>
                <span className="flex items-center gap-1.5"><Banknote size={14} className="text-slate-400" />{r.metodo}</span>
                {r.referencia && <span className="flex items-center gap-1.5"><Hash size={14} className="text-slate-400" />{r.referencia}</span>}
              </div>
              {r.nota && <p className="text-sm text-slate-500 bg-slate-50 rounded-lg px-3 py-2 leading-snug">{r.nota}</p>}
              {r.estado === "RECHAZADO" && r.motivo_rechazo && <p className="text-sm text-rose-700 bg-rose-50 rounded-lg px-3 py-2 font-semibold">Rechazado: {r.motivo_rechazo}</p>}
              <div className="flex flex-wrap gap-2 pt-1">
                {r.comprobante_path && <button onClick={() => verComprobante(r)} className="h-10 px-3.5 rounded-xl text-sm font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center gap-2"><Paperclip size={15} /> Ver comprobante</button>}
                {r.estado === "PENDIENTE" && <>
                  <button onClick={() => registrar(r)} className="h-10 px-4 rounded-xl text-sm font-extrabold text-white flex items-center gap-2 hover:brightness-105 active:scale-[0.97]" style={{ backgroundColor: acento }}><ArrowRightCircle size={16} /> Registrar en Ingresos</button>
                  <button onClick={() => rechazar(r)} className="h-10 px-3.5 rounded-xl text-sm font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 flex items-center gap-2"><XCircle size={15} /> Rechazar</button>
                  <button onClick={() => yaRegistrado(r)} className="h-10 px-3 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100">Ya lo registré</button></>}
                {r.estado === "APROBADO" && <span className="h-10 px-3 rounded-xl text-sm font-bold bg-emerald-50 text-emerald-700 flex items-center gap-2"><CheckCircle2 size={15} /> Registrado</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {ver && (
        <div className="fixed inset-0 z-[300] bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setVer(null)}>
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[92dvh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="px-4 py-3 border-b flex items-center gap-3"><FileText size={18} className="text-slate-400" /><p className="flex-1 text-sm font-bold truncate">{ver.nombre}</p>
              <a href={ver.url} target="_blank" rel="noopener noreferrer" className="text-xs font-bold underline text-slate-600"><Eye size={13} className="inline mr-1" />Abrir aparte</a>
              <button onClick={() => setVer(null)} aria-label="Cerrar" className="w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center"><X size={18} /></button></div>
            <div className="flex-1 overflow-auto bg-slate-100 flex items-center justify-center">
              {ver.pdf ? <iframe src={ver.url} className="w-full h-[75dvh]" title="Comprobante" /> : /* eslint-disable-next-line @next/next/no-img-element */ <img src={ver.url} alt="Comprobante de pago" className="max-w-full max-h-[80dvh] object-contain" />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
