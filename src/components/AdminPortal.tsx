"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { hashPin } from "./portal/PortalContext";
import {
  KeyRound, MessageSquare, Megaphone, Loader2, CheckCircle2,
  PlusCircle, X, Send, Trash2, Pin, Eye, EyeOff,
  ChevronDown, ChevronUp, Clock, Search, Users,
  ShieldCheck, ShieldOff, ExternalLink, ImagePlus, AlertCircle,
  Bell, ToggleLeft, ToggleRight, RefreshCw,
} from "lucide-react";

type AdminTab = "pines" | "pqrs" | "comunicados";

const ESTADO_CONFIG: Record<string, { label: string; bg: string; text: string; border: string; dot: string }> = {
  "Abierto": { label: "Abierto", bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", dot: "bg-amber-400" },
  "En proceso": { label: "En proceso", bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200", dot: "bg-blue-500" },
  "Cerrado": { label: "Cerrado", bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", dot: "bg-emerald-500" },
};

// ── GESTIÓN DE PINES ───────────────────────────────────────────────────────
function GestionPines() {
  const [residentes, setResidentes] = useState<any[]>([]);
  const [sesiones, setSesiones] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [showPin, setShowPin] = useState<Record<number, boolean>>({});
  const [nuevoPin, setNuevoPin] = useState<Record<number, string>>({});
  const [guardando, setGuardando] = useState<number | null>(null);
  const [exito, setExito] = useState<number | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    const [rRes, sRes] = await Promise.all([
      supabase.from("residentes").select("id,nombre,torre,apartamento")
        .neq("torre", "Torre 1") // Excluir Torre 1
        .order("torre").order("apartamento"),
      supabase.from("sesiones_portal").select("*"),
    ]);
    if (rRes.data) setResidentes(rRes.data);
    if (sRes.data) setSesiones(sRes.data);
    setLoading(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const getSesion = (resId: number) => sesiones.find(s => s.residente_id === resId);

  async function guardarPin(resId: number) {
    const pin = nuevoPin[resId]?.trim();
    if (!pin || pin.length < 4) { alert("El PIN debe tener al menos 4 caracteres."); return; }
    // Alfanumérico: letras y números
    if (!/^[a-zA-Z0-9]+$/.test(pin)) { alert("El PIN solo puede contener letras y números."); return; }
    setGuardando(resId);
    const pinHash = await hashPin(pin.toUpperCase());
    const sesionExistente = getSesion(resId);
    if (sesionExistente) {
      await supabase.from("sesiones_portal").update({ pin_hash: pinHash, activo: true }).eq("id", sesionExistente.id);
    } else {
      await supabase.from("sesiones_portal").insert([{ residente_id: resId, pin_hash: pinHash, activo: true }]);
    }
    setGuardando(null);
    setNuevoPin(prev => ({ ...prev, [resId]: "" }));
    setExito(resId);
    setTimeout(() => setExito(null), 3000);
    cargar();
  }

  async function toggleActivo(resId: number) {
    const ses = getSesion(resId);
    if (!ses) return;
    await supabase.from("sesiones_portal").update({ activo: !ses.activo }).eq("id", ses.id);
    cargar();
  }

  const filtrados = residentes.filter(r => {
    if (!busqueda.trim()) return true;
    const raw = busqueda.trim().toLowerCase();
    const norm = raw.replace(/[-\sT]/gi, "");
    const unidadCompacta = `${r.torre.slice(-1)}${r.apartamento}`.toLowerCase();
    return (
      r.nombre.toLowerCase().includes(raw) ||
      r.apartamento.toLowerCase().includes(norm) ||
      r.torre.toLowerCase().includes(raw) ||
      unidadCompacta.includes(norm)
    );
  });

  // Agrupar por torre
  const porTorre: Record<string, any[]> = {};
  filtrados.forEach(r => {
    const t = r.torre;
    if (!porTorre[t]) porTorre[t] = [];
    porTorre[t].push(r);
  });

  const totalActivos = sesiones.filter(s => s.activo && residentes.some(r => r.id === s.residente_id)).length;
  const totalSinAcceso = residentes.filter(r => !getSesion(r.id)).length;

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="animate-spin text-emerald-400" size={26} />
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-100 p-4 text-center shadow-sm">
          <p className="text-2xl font-black text-slate-900">{residentes.length}</p>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1 flex items-center justify-center gap-1">
            <Users size={9} /> Unidades
          </p>
        </div>
        <div className="bg-emerald-50 rounded-2xl border border-emerald-100 p-4 text-center shadow-sm">
          <p className="text-2xl font-black text-emerald-700">{totalActivos}</p>
          <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mt-1 flex items-center justify-center gap-1">
            <ShieldCheck size={9} /> Con acceso
          </p>
        </div>
        <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 text-center shadow-sm">
          <p className="text-2xl font-black text-slate-400">{totalSinAcceso}</p>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1 flex items-center justify-center gap-1">
            <ShieldOff size={9} /> Sin PIN
          </p>
        </div>
      </div>

      {/* Nota Torre 1 */}
      <div className="flex items-start gap-2.5 bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
        <AlertCircle size={14} className="text-blue-500 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-blue-700 font-medium">La Torre 1 está excluida — sus unidades no requieren acceso al portal. Los PINs aceptan letras y números (mínimo 4 caracteres).</p>
      </div>

      {/* Buscador */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
        <input
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre, apartamento, torre..."
          className="w-full bg-white border border-slate-200 text-slate-800 font-medium text-sm p-3 pl-10 pr-10 rounded-xl outline-none focus:border-emerald-400 focus:ring-4 focus:ring-emerald-500/10 transition-all shadow-sm"
        />
        {busqueda && (
          <button onClick={() => setBusqueda("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
            <X size={14} />
          </button>
        )}
      </div>

      {busqueda && (
        <p className="text-xs text-slate-400 font-medium px-1">
          {filtrados.length} resultado{filtrados.length !== 1 ? "s" : ""} para "{busqueda}"
        </p>
      )}

      {/* Listado agrupado por torre */}
      {Object.entries(porTorre).map(([torre, residRes]) => (
        <div key={torre} className="space-y-2">
          <div className="flex items-center gap-2 px-1">
            <div className="w-6 h-6 bg-slate-900 text-white rounded-lg flex items-center justify-center text-[10px] font-black flex-shrink-0">
              {torre.slice(-1)}
            </div>
            <p className="text-xs font-black text-slate-600 uppercase tracking-widest">{torre}</p>
            <div className="flex-1 h-px bg-slate-100" />
            <span className="text-[10px] text-slate-400 font-medium">
              {residRes.filter(r => getSesion(r.id)?.activo).length}/{residRes.length} activos
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {residRes.map(r => {
              const ses = getSesion(r.id);
              const tieneAcceso = !!ses;
              const activo = ses?.activo ?? false;
              const mostrarPin = showPin[r.id];
              const unidad = `T${r.torre.slice(-1)}-${r.apartamento}`;
              const esExito = exito === r.id;

              return (
                <div key={r.id}
                  className={`bg-white rounded-2xl border p-4 transition-all shadow-sm
                    ${esExito ? "border-emerald-300 shadow-emerald-100" : ""}
                    ${tieneAcceso && activo && !esExito ? "border-slate-100" : ""}
                    ${tieneAcceso && !activo && !esExito ? "border-slate-200 opacity-60" : ""}
                    ${!tieneAcceso && !esExito ? "border-dashed border-slate-200" : ""}
                  `}
                >
                  {/* Header */}
                  <div className="flex items-center gap-2.5 mb-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-[10px] flex-shrink-0 leading-tight text-center
                      ${tieneAcceso && activo ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/30" : "bg-slate-100 text-slate-500"}`}>
                      {unidad}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-black text-slate-900 truncate leading-tight">
                        {r.nombre.split(" ").slice(0, 2).join(" ")}
                      </p>
                      <p className="text-[10px] text-slate-400 font-medium">{r.torre} · Apto {r.apartamento}</p>
                    </div>
                    {tieneAcceso && (
                      <button onClick={() => toggleActivo(r.id)} title={activo ? "Desactivar" : "Activar"}
                        className="flex-shrink-0 transition-colors">
                        {activo
                          ? <ToggleRight size={22} className="text-emerald-500 hover:text-rose-400 transition-colors" />
                          : <ToggleLeft size={22} className="text-slate-300 hover:text-emerald-500 transition-colors" />
                        }
                      </button>
                    )}
                  </div>

                  {/* Estado badge */}
                  <div className="mb-3">
                    {esExito ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                        <CheckCircle2 size={10} /> PIN actualizado
                      </span>
                    ) : tieneAcceso ? (
                      <span className={`inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-1 rounded-full border
                        ${activo ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-50 text-slate-500 border-slate-200"}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${activo ? "bg-emerald-500" : "bg-slate-300"}`} />
                        {activo ? "Acceso activo" : "Desactivado"}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black text-slate-400 bg-slate-50 border border-dashed border-slate-300 px-2.5 py-1 rounded-full">
                        Sin PIN asignado
                      </span>
                    )}
                  </div>

                  {/* Input PIN alfanumérico */}
                  <div className="flex gap-1.5 mb-1.5">
                    <button type="button"
                      onClick={() => {
                        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
                        const pin = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
                        setNuevoPin(prev => ({ ...prev, [r.id]: pin }));
                        setShowPin(prev => ({ ...prev, [r.id]: true }));
                      }}
                      className="w-full py-2 rounded-xl border border-dashed border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5 active:scale-[0.98]">
                      <RefreshCw size={11} /> Generar PIN aleatorio
                    </button>
                  </div>
                  <div className="flex gap-1.5">
                    <div className="relative flex-1 min-w-0">
                      <input
                        type={mostrarPin ? "text" : "password"}
                        maxLength={8}
                        placeholder={tieneAcceso ? "Cambiar PIN..." : "Asignar PIN"}
                        value={nuevoPin[r.id] || ""}
                        onChange={e => setNuevoPin(prev => ({ ...prev, [r.id]: e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase() }))}
                        onKeyDown={e => { if (e.key === "Enter" && nuevoPin[r.id]) guardarPin(r.id); }}
                        className="w-full bg-slate-50 border border-slate-200 p-2.5 pr-8 rounded-xl text-sm font-black tracking-widest outline-none focus:border-emerald-400 focus:bg-white focus:ring-2 focus:ring-emerald-500/10 transition-all"
                      />
                      <button type="button"
                        onClick={() => setShowPin(prev => ({ ...prev, [r.id]: !prev[r.id] }))}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5">
                        {mostrarPin ? <EyeOff size={12} /> : <Eye size={12} />}
                      </button>
                    </div>
                    <button
                      onClick={() => guardarPin(r.id)}
                      disabled={!nuevoPin[r.id] || guardando === r.id}
                      className="px-3 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black disabled:opacity-30 hover:bg-slate-700 active:scale-95 transition-all flex items-center gap-1 flex-shrink-0">
                      {guardando === r.id
                        ? <Loader2 size={12} className="animate-spin" />
                        : esExito
                          ? <CheckCircle2 size={12} className="text-emerald-400" />
                          : <KeyRound size={12} />
                      }
                      <span>{tieneAcceso ? "OK" : "Activar"}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── GESTIÓN DE PQRS ────────────────────────────────────────────────────────
function PQRSItem({ p, onRefresh }: { p: any; onRefresh: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [respuesta, setRespuesta] = useState("");
  const [guardando, setGuardando] = useState(false);
  const imgs = useMultiImagenes("pqrs/respuestas");
  const conf = ESTADO_CONFIG[p.estado] || ESTADO_CONFIG["Abierto"];
  const res = p.residentes;
  const unidad = res ? `T${res.torre?.slice(-1)}-${res.apartamento}` : "—";
  const fecha = new Date(p.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });

  async function guardarRespuesta(estadoNuevo: string) {
    const texto = respuesta.trim();
    if (!texto && estadoNuevo !== "En proceso") { alert("Escribe una respuesta antes de marcar como resuelto."); return; }
    setGuardando(true);
    const respuesta_imagenes_urls = await imgs.subirTodas();
    await supabase.from("pqrs").update({
      estado: estadoNuevo,
      respuesta: texto || null,
      respuesta_imagenes_urls: respuesta_imagenes_urls.length > 0 ? respuesta_imagenes_urls : null,
      respondido_en: texto ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq("id", p.id);
    setGuardando(false);
    setRespuesta("");
    imgs.reset();
    setAbierto(false);
    onRefresh();
  }

  return (
    <div className={`bg-white rounded-2xl border overflow-hidden shadow-sm transition-shadow ${abierto ? "shadow-md" : ""} ${conf.border}`}>
      <button onClick={() => setAbierto(!abierto)}
        className="w-full px-4 py-4 flex items-center gap-3 hover:bg-slate-50 transition-colors text-left">
        <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${conf.dot}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-[10px] font-black bg-slate-100 text-slate-500 px-2 py-0.5 rounded-lg uppercase">{p.tipo}</span>
            <span className="text-[10px] font-medium text-slate-400">{unidad} · {fecha}</span>
            {p.imagenes_urls?.length > 0 && (
              <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                <ImagePlus size={9} /> {p.imagenes_urls.length}
              </span>
            )}
          </div>
          <p className="text-sm font-bold text-slate-800 truncate">{p.asunto}</p>
          {res && <p className="text-[10px] text-slate-400 mt-0.5">{res.nombre}</p>}
        </div>
        <span className={`flex-shrink-0 text-[10px] font-black px-2.5 py-1 rounded-full border ${conf.bg} ${conf.text} ${conf.border}`}>
          {p.estado}
        </span>
        {abierto ? <ChevronUp size={14} className="text-slate-300 flex-shrink-0" /> : <ChevronDown size={14} className="text-slate-300 flex-shrink-0" />}
      </button>

      {abierto && (
        <div className="border-t border-slate-100 px-4 py-4 space-y-3 bg-slate-50/50">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-xl border border-slate-100 p-3">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Residente</p>
              <p className="text-xs font-bold text-slate-800">{res?.nombre}</p>
              <p className="text-[10px] text-slate-500 font-medium">{unidad}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-100 p-3">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Fecha</p>
              <p className="text-xs font-bold text-slate-800">{fecha}</p>
              <p className="text-[10px] text-slate-500 font-medium">{p.tipo}</p>
            </div>
          </div>

          {/* Solicitud del residente */}
          <div className="bg-white rounded-xl border border-slate-100 p-3.5">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Solicitud</p>
            <p className="text-sm text-slate-700 leading-relaxed">{p.descripcion}</p>
            <GaleriaImagenes urls={p.imagenes_urls} />
          </div>

          {/* Respuesta ya registrada */}
          {p.respuesta && (
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3.5">
              <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-1.5">Respuesta registrada</p>
              <p className="text-sm text-emerald-800 leading-relaxed">{p.respuesta}</p>
              <GaleriaImagenes urls={p.respuesta_imagenes_urls} />
            </div>
          )}

          {/* Formulario respuesta */}
          {p.estado !== "Cerrado" && (
            <div className="space-y-3">
              <textarea rows={3} value={respuesta}
                onChange={e => setRespuesta(e.target.value)}
                placeholder="Escribe la respuesta para el residente..."
                className="w-full bg-white border border-slate-200 text-slate-800 text-sm p-3 rounded-xl outline-none focus:border-slate-400 focus:ring-4 focus:ring-slate-500/10 transition-all resize-none" />
              <ImagenesUpload hook={imgs} label="Adjuntar imágenes a la respuesta (opcional)" />
              <div className="flex gap-2">
                <button onClick={() => guardarRespuesta("En proceso")} disabled={guardando}
                  className="px-4 py-2.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-xl text-xs font-black uppercase tracking-wide hover:bg-blue-100 transition-all flex items-center gap-1.5">
                  <Clock size={12} /> En proceso
                </button>
                <button onClick={() => guardarRespuesta("Cerrado")} disabled={guardando}
                  className="flex-1 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-wide hover:bg-slate-800 transition-all flex items-center justify-center gap-1.5 active:scale-[0.98]">
                  {guardando ? <Loader2 size={13} className="animate-spin" /> : <><Send size={12} /> Responder y cerrar</>}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function GestionPQRS() {
  const [pqrsList, setPqrsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtroEstado, setFiltroEstado] = useState("Todos");

  const cargar = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("pqrs").select("*, residentes(nombre, torre, apartamento)")
      .order("created_at", { ascending: false });
    if (data) setPqrsList(data);
    setLoading(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const estadoFiltros = ["Todos", "Abierto", "En proceso", "Cerrado"];
  const filtrados = pqrsList.filter(p => filtroEstado === "Todos" ? true : p.estado === filtroEstado);
  const contadores = pqrsList.reduce<Record<string, number>>((acc, p) => {
    acc[p.estado] = (acc[p.estado] || 0) + 1;
    return acc;
  }, {});

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-blue-400" size={26} /></div>;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3">
        {["Abierto", "En proceso", "Cerrado"].map(e => {
          const conf = ESTADO_CONFIG[e];
          return (
            <div key={e} className={`rounded-2xl border p-4 text-center shadow-sm ${conf.bg} ${conf.border}`}>
              <p className={`text-2xl font-black tabular-nums ${conf.text}`}>{contadores[e] || 0}</p>
              <p className={`text-[10px] font-black uppercase tracking-widest mt-1 ${conf.text} opacity-70`}>{e}</p>
            </div>
          );
        })}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {estadoFiltros.map(f => (
          <button key={f} onClick={() => setFiltroEstado(f)}
            className={`flex-shrink-0 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wide transition-all border
              ${filtroEstado === f ? "bg-slate-900 text-white border-slate-900 shadow-sm" : "bg-white text-slate-500 border-slate-200 hover:border-slate-300"}`}>
            {f}{f !== "Todos" && contadores[f] ? <span className="ml-1.5 opacity-60">({contadores[f]})</span> : null}
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {filtrados.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-100 py-14 text-center shadow-sm">
            <MessageSquare size={26} className="mx-auto mb-2 text-slate-200" />
            <p className="text-sm font-black text-slate-300 uppercase tracking-wide">Sin solicitudes</p>
          </div>
        ) : filtrados.map(p => <PQRSItem key={p.id} p={p} onRefresh={cargar} />)}
      </div>
    </div>
  );
}

// ── HOOK: subida de múltiples imágenes ────────────────────────────────────
function useMultiImagenes(carpeta: string) {
  const [archivos, setArchivos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function agregarImagenes(e: React.ChangeEvent<HTMLInputElement>) {
    const nuevos = Array.from(e.target.files || []);
    const validos = nuevos.filter(f => {
      if (f.size > 5 * 1024 * 1024) { alert(`"${f.name}" supera 5 MB.`); return false; }
      return true;
    });
    setArchivos(prev => [...prev, ...validos]);
    validos.forEach(f => {
      const r = new FileReader();
      r.onload = ev => setPreviews(prev => [...prev, ev.target?.result as string]);
      r.readAsDataURL(f);
    });
    if (inputRef.current) inputRef.current.value = "";
  }

  function quitar(idx: number) {
    setArchivos(prev => prev.filter((_, i) => i !== idx));
    setPreviews(prev => prev.filter((_, i) => i !== idx));
  }

  function reset() { setArchivos([]); setPreviews([]); }

  async function subirTodas(): Promise<string[]> {
    if (archivos.length === 0) return [];
    setSubiendo(true);
    const urls: string[] = [];
    for (const f of archivos) {
      const ext = f.name.split(".").pop();
      const path = `${carpeta}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage.from("portal-assets").upload(path, f, { upsert: true });
      if (!error) {
        const { data } = supabase.storage.from("portal-assets").getPublicUrl(path);
        urls.push(data.publicUrl);
      }
    }
    setSubiendo(false);
    return urls;
  }

  return { archivos, previews, subiendo, inputRef, agregarImagenes, quitar, reset, subirTodas };
}

// ── WIDGET: previewGrid de imágenes ───────────────────────────────────────
function ImagenesUpload({ hook, label = "Imágenes (opcional)" }: { hook: ReturnType<typeof useMultiImagenes>; label?: string }) {
  return (
    <div className="space-y-2">
      <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest">{label}</label>
      {hook.previews.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {hook.previews.map((src, i) => (
            <div key={i} className="relative rounded-xl overflow-hidden border border-slate-200 aspect-square">
              <img src={src} className="w-full h-full object-cover" alt={`img-${i}`} />
              <button type="button" onClick={() => hook.quitar(i)}
                className="absolute top-1 right-1 w-6 h-6 bg-black/60 hover:bg-black/80 text-white rounded-full flex items-center justify-center transition-all">
                <X size={11} />
              </button>
            </div>
          ))}
          {hook.previews.length < 6 && (
            <button type="button" onClick={() => hook.inputRef.current?.click()}
              className="aspect-square rounded-xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center gap-1 hover:border-emerald-400 hover:bg-emerald-50/30 transition-all group">
              <ImagePlus size={18} className="text-slate-300 group-hover:text-emerald-500" />
              <span className="text-[9px] font-bold text-slate-300 group-hover:text-emerald-500">Agregar</span>
            </button>
          )}
        </div>
      )}
      {hook.previews.length === 0 && (
        <button type="button" onClick={() => hook.inputRef.current?.click()}
          className="w-full border-2 border-dashed border-slate-200 rounded-xl py-5 flex flex-col items-center gap-2 hover:border-emerald-400 hover:bg-emerald-50/30 transition-all group">
          <ImagePlus size={20} className="text-slate-300 group-hover:text-emerald-500 transition-colors" />
          <span className="text-xs font-bold text-slate-400 group-hover:text-emerald-600">Clic para agregar imágenes</span>
          <span className="text-[10px] text-slate-300">PNG, JPG, WEBP · máx. 5 MB por imagen</span>
        </button>
      )}
      <input ref={hook.inputRef} type="file" accept="image/*" multiple onChange={hook.agregarImagenes} className="hidden" />
    </div>
  );
}

// ── WIDGET: galería de imágenes guardadas ─────────────────────────────────
function GaleriaImagenes({ urls }: { urls: string[] | null | undefined }) {
  if (!urls || urls.length === 0) return null;
  return (
    <div className={`grid gap-2 mt-2 ${urls.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
      {urls.map((url, i) => (
        <a key={i} href={url} target="_blank" rel="noopener noreferrer">
          <img src={url} alt={`img-${i}`} className="w-full rounded-xl object-contain border border-slate-100 bg-white hover:opacity-90 transition-opacity" />
        </a>
      ))}
    </div>
  );
}

// ── GESTIÓN DE COMUNICADOS (múltiples imágenes) ───────────────────────────
function GestionComunicados() {
  const [comunicados, setComunicados] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [form, setForm] = useState({ titulo: "", cuerpo: "", importante: false });
  const imgs = useMultiImagenes("comunicados");

  const cargar = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("comunicados").select("*").order("created_at", { ascending: false });
    if (data) setComunicados(data);
    setLoading(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!form.titulo.trim() || !form.cuerpo.trim()) return;
    setGuardando(true);
    const imagenes_urls = await imgs.subirTodas();
    await supabase.from("comunicados").insert([{
      titulo: form.titulo.trim(),
      cuerpo: form.cuerpo.trim(),
      importante: form.importante,
      activo: true,
      imagenes_urls,
    }]);
    setGuardando(false);
    setShowForm(false);
    setForm({ titulo: "", cuerpo: "", importante: false });
    imgs.reset();
    cargar();
  }

  async function toggleActivo(id: number, activo: boolean) {
    await supabase.from("comunicados").update({ activo: !activo }).eq("id", id);
    cargar();
  }

  async function eliminar(id: number) {
    if (!confirm("¿Eliminar este comunicado?")) return;
    await supabase.from("comunicados").delete().eq("id", id);
    cargar();
  }

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-amber-400" size={26} /></div>;

  return (
    <div className="space-y-4">
      <button onClick={() => { setShowForm(!showForm); if (showForm) { imgs.reset(); setForm({ titulo: "", cuerpo: "", importante: false }); } }}
        className={`w-full flex items-center justify-center gap-2 font-black py-3.5 rounded-2xl text-sm uppercase tracking-widest transition-all active:scale-[0.98] shadow-sm
          ${showForm ? "bg-slate-100 text-slate-600 hover:bg-slate-200" : "bg-slate-900 text-white hover:bg-slate-800 shadow-slate-900/20"}`}>
        {showForm ? <><X size={15} /> Cancelar</> : <><PlusCircle size={15} /> Nuevo comunicado</>}
      </button>

      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
          <div className="px-4 py-3.5 bg-slate-50 border-b border-slate-100 flex items-center gap-2">
            <Megaphone size={15} className="text-slate-500" />
            <p className="text-sm font-black text-slate-800">Nuevo comunicado</p>
          </div>
          <form onSubmit={guardar} className="p-4 space-y-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Título</label>
              <input value={form.titulo} onChange={e => setForm({ ...form, titulo: e.target.value })}
                placeholder="Título del comunicado"
                className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-sm font-bold outline-none focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 transition-all" required />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Contenido</label>
              <textarea value={form.cuerpo} onChange={e => setForm({ ...form, cuerpo: e.target.value })} rows={5}
                placeholder="Escribe el contenido del comunicado..."
                className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-sm font-medium outline-none focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 transition-all resize-none" required />
            </div>
            <ImagenesUpload hook={imgs} label="Imágenes (opcional · máx. 6)" />
            <div className="flex items-center justify-between bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
              <div className="flex items-center gap-2">
                <Bell size={14} className="text-amber-500" />
                <div>
                  <p className="text-xs font-black text-slate-800">Marcar como importante</p>
                  <p className="text-[10px] text-slate-400">Aparecerá destacado en el portal</p>
                </div>
              </div>
              <button type="button" onClick={() => setForm({ ...form, importante: !form.importante })}>
                {form.importante ? <ToggleRight size={28} className="text-amber-500" /> : <ToggleLeft size={28} className="text-slate-300 hover:text-amber-400 transition-colors" />}
              </button>
            </div>
            <button type="submit" disabled={guardando}
              className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-black py-3.5 rounded-xl text-sm uppercase tracking-widest transition-all shadow-md shadow-emerald-500/20 disabled:opacity-40 flex items-center justify-center gap-2 active:scale-[0.98]">
              {guardando ? <><Loader2 size={15} className="animate-spin" /> {imgs.subiendo ? "Subiendo imágenes..." : "Publicando..."}</> : <><Send size={14} /> Publicar comunicado</>}
            </button>
          </form>
        </div>
      )}

      <div className="space-y-3">
        {comunicados.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-100 py-14 text-center shadow-sm">
            <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-3">
              <Megaphone size={22} className="text-slate-300" />
            </div>
            <p className="text-sm font-black text-slate-300 uppercase tracking-wide">Sin comunicados publicados</p>
          </div>
        ) : comunicados.map(c => (
          <div key={c.id}
            className={`bg-white rounded-2xl border overflow-hidden shadow-sm transition-all
              ${c.importante ? "border-amber-200" : "border-slate-100"}
              ${!c.activo ? "opacity-50" : ""}`}>
            <div className="p-4">
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    {c.importante && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg uppercase">
                        <Pin size={8} /> Importante
                      </span>
                    )}
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-lg uppercase ${c.activo ? "text-emerald-700 bg-emerald-50" : "text-slate-400 bg-slate-50"}`}>
                      {c.activo ? "Visible" : "Oculto"}
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium">
                      {new Date(c.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" })}
                    </span>
                    {c.imagenes_urls?.length > 0 && (
                      <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                        <ImagePlus size={9} /> {c.imagenes_urls.length} foto{c.imagenes_urls.length !== 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-black text-slate-900 leading-snug">{c.titulo}</p>
                  <p className="text-xs text-slate-500 leading-relaxed mt-1 line-clamp-2">{c.cuerpo}</p>
                  <GaleriaImagenes urls={c.imagenes_urls} />
                </div>
                <div className="flex flex-col gap-1.5 flex-shrink-0">
                  <button onClick={() => toggleActivo(c.id, c.activo)} title={c.activo ? "Ocultar" : "Mostrar"}
                    className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-all">
                    {c.activo ? <Eye size={14} /> : <EyeOff size={14} />}
                  </button>
                  <button onClick={() => eliminar(c.id)} title="Eliminar"
                    className="p-2 rounded-xl bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-500 transition-all">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}


// ── COMPONENTE PRINCIPAL ───────────────────────────────────────────────────
export default function AdminPortal() {
  const [tab, setTab] = useState<AdminTab>("pines");

  const TABS: { id: AdminTab; label: string; icon: React.ReactNode; color: string; activeBg: string }[] = [
    { id: "pines", label: "Acceso / PINs", icon: <KeyRound size={15} />, color: "text-emerald-600", activeBg: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    { id: "pqrs", label: "PQRS", icon: <MessageSquare size={15} />, color: "text-blue-600", activeBg: "bg-blue-50 text-blue-700 border-blue-200" },
    { id: "comunicados", label: "Comunicados", icon: <Megaphone size={15} />, color: "text-amber-600", activeBg: "bg-amber-50 text-amber-700 border-amber-200" },
  ];

  const activeTab = TABS.find(t => t.id === tab)!;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl flex items-center justify-center shadow-sm">
          <KeyRound size={18} className="text-white" />
        </div>
        <div>
          <h2 className="text-lg font-black text-slate-900 tracking-tight">Portal de Residentes</h2>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Administración del portal público</p>
        </div>
        <a href="/portal" target="_blank" rel="noopener noreferrer"
          className="ml-auto flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-black uppercase tracking-wide rounded-xl hover:bg-emerald-100 transition-all">
          <ExternalLink size={12} /> Ver portal
        </a>
      </div>

      {/* Tabs rediseñadas */}
      <div className="grid grid-cols-3 gap-2">
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center justify-center gap-2 py-3 px-3 rounded-2xl text-xs font-black uppercase tracking-wide transition-all border shadow-sm
              ${tab === t.id ? t.activeBg + " border-opacity-100 shadow-md" : "bg-white text-slate-500 border-slate-100 hover:border-slate-200 hover:text-slate-700"}`}>
            {t.icon}
            <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>

      {/* Divider con nombre de sección */}
      <div className="flex items-center gap-3">
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-black uppercase tracking-widest ${activeTab.activeBg}`}>
          {activeTab.icon}
          {activeTab.label}
        </div>
        <div className="flex-1 h-px bg-slate-100" />
      </div>

      {/* Content */}
      {tab === "pines" && <GestionPines />}
      {tab === "pqrs" && <GestionPQRS />}
      {tab === "comunicados" && <GestionComunicados />}
    </div>
  );
}
