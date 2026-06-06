"use client";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { hashPin } from "./portal/PortalContext";
import {
  KeyRound, MessageSquare, Megaphone, Loader2, CheckCircle2,
  PlusCircle, X, Send, Trash2, Pin, Eye, EyeOff, RefreshCw,
  ChevronDown, ChevronUp, Clock, AlertCircle, Search,
} from "lucide-react";

type AdminTab = "pines" | "pqrs" | "comunicados";

const ESTADO_CONFIG: Record<string, { label: string; bg: string; text: string; dot: string }> = {
  "Abierto": { label: "Abierto", bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-400" },
  "En proceso": { label: "En proceso", bg: "bg-blue-50", text: "text-blue-700", dot: "bg-blue-400" },
  "Cerrado": { label: "Cerrado", bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-400" },
};

// ── Subcomponente: Gestión de PINs ─────────────────────────────────────────
// ── Subcomponente: Gestión de PINs ─────────────────────────────────────────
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
      supabase.from("residentes").select("id,nombre,torre,apartamento").order("torre").order("apartamento"),
      supabase.from("sesiones_portal").select("*"),
    ]);
    if (rRes.data) setResidentes(rRes.data);
    if (sRes.data) setSesiones(sRes.data);
    setLoading(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const getSesion = (resId: number) => sesiones.find((s) => s.residente_id === resId);

  async function guardarPin(resId: number) {
    const pin = nuevoPin[resId]?.trim();
    if (!pin || pin.length < 4) { alert("El PIN debe tener al menos 4 dígitos."); return; }
    if (!/^\d+$/.test(pin)) { alert("El PIN solo puede contener números."); return; }

    setGuardando(resId);
    const pinHash = await hashPin(pin);
    const sesionExistente = getSesion(resId);

    if (sesionExistente) {
      await supabase.from("sesiones_portal").update({ pin_hash: pinHash, activo: true }).eq("id", sesionExistente.id);
    } else {
      await supabase.from("sesiones_portal").insert([{ residente_id: resId, pin_hash: pinHash, activo: true }]);
    }

    setGuardando(null);
    setNuevoPin((prev) => ({ ...prev, [resId]: "" }));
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

  // Búsqueda inteligente: "5101", "5-101", nombre, torre
  const filtrados = residentes.filter((r) => {
    if (!busqueda.trim()) return true;
    const raw = busqueda.trim().toLowerCase();
    const norm = raw.replace(/[-\sT]/gi, ""); // quitar guiones, espacios y "T"
    const unidadCompacta = `${r.torre.slice(-1)}${r.apartamento}`.toLowerCase();
    return (
      r.nombre.toLowerCase().includes(raw) ||
      r.apartamento.toLowerCase().includes(norm) ||
      r.torre.toLowerCase().includes(raw) ||
      unidadCompacta.includes(norm) ||
      norm === r.torre.slice(-1) + r.apartamento
    );
  });

  const totalActivos = sesiones.filter((s) => s.activo).length;
  const totalSinAcceso = residentes.length - sesiones.length;

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-slate-300" size={24} /></div>;

  return (
    <div className="space-y-4">

      {/* Stats rápidas */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-100 p-3 text-center">
          <p className="text-xl font-black text-slate-900">{residentes.length}</p>
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">Total</p>
        </div>
        <div className="bg-emerald-50 rounded-2xl border border-emerald-100 p-3 text-center">
          <p className="text-xl font-black text-emerald-700">{totalActivos}</p>
          <p className="text-[9px] font-black text-emerald-500 uppercase tracking-widest mt-0.5">Con acceso</p>
        </div>
        <div className="bg-slate-50 rounded-2xl border border-slate-200 p-3 text-center">
          <p className="text-xl font-black text-slate-500">{totalSinAcceso}</p>
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">Sin activar</p>
        </div>
      </div>

      {/* Buscador */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
        <input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Nombre, apartamento (5101 ó 5-101), torre..."
          className="w-full bg-white border border-slate-200 text-slate-800 font-medium text-sm p-3 pl-10 pr-10 rounded-2xl outline-none focus:border-slate-400 transition-all"
        />
        {busqueda && (
          <button
            onClick={() => setBusqueda("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {busqueda && (
        <p className="text-[10px] text-slate-400 font-bold px-1">
          {filtrados.length} resultado{filtrados.length !== 1 ? "s" : ""} para &quot;{busqueda}&quot;
        </p>
      )}

      {/* Grid 3 columnas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtrados.map((r) => {
          const ses = getSesion(r.id);
          const tieneAcceso = !!ses;
          const activo = ses?.activo ?? false;
          const mostrarPin = showPin[r.id];
          const unidad = `T${r.torre.slice(-1)}-${r.apartamento}`;

          return (
            <div
              key={r.id}
              className={`bg-white rounded-2xl border p-4 transition-all ${exito === r.id
                  ? "border-emerald-300 shadow-sm shadow-emerald-100"
                  : tieneAcceso && activo
                    ? "border-slate-100"
                    : tieneAcceso
                      ? "border-slate-200 opacity-70"
                      : "border-dashed border-slate-200"
                }`}
            >
              {/* Cabecera: unidad + estado */}
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-[10px] flex-shrink-0 ${tieneAcceso && activo ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-500"
                    }`}>
                    {unidad}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-black text-slate-800 uppercase truncate leading-tight">
                      {r.nombre.split(" ").slice(0, 2).join(" ")}
                    </p>
                    <p className="text-[9px] text-slate-400 font-bold">{r.torre}</p>
                  </div>
                </div>

                {tieneAcceso ? (
                  <button
                    onClick={() => toggleActivo(r.id)}
                    title={activo ? "Clic para desactivar" : "Clic para activar"}
                    className={`ml-2 text-[8px] font-black px-2 py-1 rounded-full border transition-all flex-shrink-0 whitespace-nowrap ${activo
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200"
                        : "bg-slate-50 text-slate-500 border-slate-200 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200"
                      }`}
                  >
                    {activo ? "● Activo" : "○ Inactivo"}
                  </button>
                ) : (
                  <span className="ml-2 text-[8px] font-black px-2 py-1 rounded-full bg-slate-50 text-slate-400 border border-dashed border-slate-300 flex-shrink-0 whitespace-nowrap">
                    Sin PIN
                  </span>
                )}
              </div>

              {/* Input PIN + botón */}
              <div className="flex gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <input
                    type={mostrarPin ? "text" : "password"}
                    inputMode="numeric"
                    maxLength={6}
                    placeholder={tieneAcceso ? "Nuevo PIN..." : "Asignar PIN"}
                    value={nuevoPin[r.id] || ""}
                    onChange={(e) => setNuevoPin((prev) => ({ ...prev, [r.id]: e.target.value.replace(/\D/g, "") }))}
                    className="w-full bg-slate-50 border border-slate-200 p-2 pr-7 rounded-xl text-sm font-black tracking-widest outline-none focus:border-slate-400 focus:bg-white transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => ({ ...prev, [r.id]: !prev[r.id] }))}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {mostrarPin ? <EyeOff size={12} /> : <Eye size={12} />}
                  </button>
                </div>
                <button
                  onClick={() => guardarPin(r.id)}
                  disabled={!nuevoPin[r.id] || guardando === r.id}
                  className="px-3 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black disabled:opacity-30 hover:bg-slate-800 active:scale-95 transition-all flex items-center gap-1 flex-shrink-0"
                >
                  {guardando === r.id
                    ? <Loader2 size={11} className="animate-spin" />
                    : exito === r.id
                      ? <CheckCircle2 size={11} className="text-emerald-400" />
                      : <KeyRound size={11} />
                  }
                  <span className="hidden sm:inline">{tieneAcceso ? "OK" : "Activar"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Subcomponente: Gestión de PQRS ─────────────────────────────────────────
function GestionPQRS() {
  const [pqrsList, setPqrsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [abierta, setAbierta] = useState<number | null>(null);
  const [respuestas, setRespuestas] = useState<Record<number, string>>({});
  const [guardando, setGuardando] = useState<number | null>(null);
  const [filtroEstado, setFiltroEstado] = useState<string>("Todos");

  const cargar = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("pqrs")
      .select("*, residentes(nombre, torre, apartamento)")
      .order("created_at", { ascending: false });
    if (data) setPqrsList(data);
    setLoading(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function guardarRespuesta(id: number, estadoNuevo: string) {
    const respuesta = respuestas[id]?.trim();
    if (!respuesta && estadoNuevo !== "En proceso") {
      alert("Escribe una respuesta antes de marcar como resuelto.");
      return;
    }
    setGuardando(id);
    await supabase.from("pqrs").update({
      estado: estadoNuevo,
      respuesta: respuesta || null,
      respondido_en: respuesta ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    setGuardando(null);
    setRespuestas((prev) => ({ ...prev, [id]: "" }));
    setAbierta(null);
    cargar();
  }

  const estadoFiltros = ["Todos", "Abierto", "En proceso", "Cerrado"];
  const filtrados = pqrsList.filter((p) =>
    filtroEstado === "Todos" ? true : p.estado === filtroEstado
  );
  const contadores = pqrsList.reduce<Record<string, number>>((acc, p) => {
    acc[p.estado] = (acc[p.estado] || 0) + 1;
    return acc;
  }, {});

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-slate-300" size={24} /></div>;

  return (
    <div className="space-y-4">
      {/* Resumen */}
      <div className="grid grid-cols-3 gap-3">
        {["Abierto", "En proceso", "Cerrado"].map((e) => {
          const conf = ESTADO_CONFIG[e];
          return (
            <div key={e} className={`rounded-2xl border p-3.5 text-center ${conf.bg} ${conf.text} border-opacity-50`}>
              <p className="text-xl font-black tabular-nums">{contadores[e] || 0}</p>
              <p className="text-[9px] font-black uppercase tracking-widest mt-0.5 opacity-80">{e}</p>
            </div>
          );
        })}
      </div>

      {/* Filtro */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {estadoFiltros.map((f) => (
          <button
            key={f}
            onClick={() => setFiltroEstado(f)}
            className={`flex-shrink-0 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wide transition-all border ${filtroEstado === f
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-500 border-slate-200 hover:border-slate-300"
              }`}
          >
            {f}
            {f !== "Todos" && contadores[f] ? (
              <span className="ml-1.5 opacity-60">({contadores[f]})</span>
            ) : null}
          </button>
        ))}
      </div>

      {/* Lista */}
      <div className="space-y-2">
        {filtrados.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-100 py-12 text-center">
            <MessageSquare size={24} className="mx-auto mb-2 text-slate-200" />
            <p className="text-xs font-black text-slate-400 uppercase">Sin solicitudes</p>
          </div>
        ) : filtrados.map((p) => {
          const conf = ESTADO_CONFIG[p.estado] || ESTADO_CONFIG["Abierto"];
          const isOpen = abierta === p.id;
          const res = p.residentes;
          const unidad = res ? `T${res.torre?.slice(-1)}-${res.apartamento}` : "—";
          const fecha = new Date(p.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });

          return (
            <div key={p.id} className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
              <button
                onClick={() => setAbierta(isOpen ? null : p.id)}
                className="w-full px-5 py-4 flex items-center gap-3 hover:bg-slate-50 transition-colors text-left"
              >
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${conf.dot}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[9px] font-black bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full uppercase">{p.tipo}</span>
                    <span className="text-[10px] font-bold text-slate-400">{unidad} · {fecha}</span>
                  </div>
                  <p className="text-xs font-black text-slate-800 truncate">{p.asunto}</p>
                </div>
                <span className={`flex-shrink-0 text-[9px] font-black px-2.5 py-1 rounded-full border ${conf.bg} ${conf.text}`}>
                  {p.estado}
                </span>
                {isOpen ? <ChevronUp size={13} className="text-slate-400 flex-shrink-0" /> : <ChevronDown size={13} className="text-slate-400 flex-shrink-0" />}
              </button>

              {isOpen && (
                <div className="border-t border-slate-100 px-5 py-4 space-y-3">
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Residente</p>
                    <p className="text-xs font-bold text-slate-700 uppercase">{res?.nombre} · {unidad}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Solicitud</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{p.descripcion}</p>
                  </div>

                  {p.respuesta && (
                    <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3.5">
                      <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-1">Respuesta registrada</p>
                      <p className="text-xs text-emerald-800">{p.respuesta}</p>
                    </div>
                  )}

                  {p.estado !== "Cerrado" && (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={respuestas[p.id] || ""}
                        onChange={(e) => setRespuestas((prev) => ({ ...prev, [p.id]: e.target.value }))}
                        placeholder="Escribe la respuesta para el residente..."
                        className="w-full bg-slate-50 border border-slate-200 text-slate-800 text-xs p-3 rounded-xl outline-none focus:border-slate-400 focus:bg-white transition-all resize-none"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => guardarRespuesta(p.id, "En proceso")}
                          disabled={guardando === p.id}
                          className="px-4 py-2 bg-blue-50 text-blue-700 border border-blue-200 rounded-xl text-[10px] font-black uppercase tracking-wide hover:bg-blue-100 transition-all flex items-center gap-1.5"
                        >
                          <Clock size={11} /> En proceso
                        </button>
                        <button
                          onClick={() => guardarRespuesta(p.id, "Cerrado")}
                          disabled={guardando === p.id}
                          className="flex-1 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-wide hover:bg-slate-800 transition-all flex items-center justify-center gap-1.5 active:scale-[0.98]"
                        >
                          {guardando === p.id
                            ? <Loader2 size={12} className="animate-spin" />
                            : <><Send size={11} /> Responder y cerrar</>
                          }
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Subcomponente: Gestión de Comunicados ──────────────────────────────────
function GestionComunicados() {
  const [comunicados, setComunicados] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [form, setForm] = useState({ titulo: "", cuerpo: "", importante: false });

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
    await supabase.from("comunicados").insert([{
      titulo: form.titulo.trim(),
      cuerpo: form.cuerpo.trim(),
      importante: form.importante,
      activo: true,
    }]);
    setGuardando(false);
    setShowForm(false);
    setForm({ titulo: "", cuerpo: "", importante: false });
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

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-slate-300" size={24} /></div>;

  return (
    <div className="space-y-4">
      <button
        onClick={() => setShowForm(!showForm)}
        className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-black py-3.5 rounded-2xl text-xs uppercase tracking-widest transition-all active:scale-[0.98]"
      >
        {showForm ? <X size={14} /> : <PlusCircle size={14} />}
        {showForm ? "Cancelar" : "Nuevo comunicado"}
      </button>

      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
          <form onSubmit={guardar} className="p-5 space-y-4">
            <input
              value={form.titulo}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              placeholder="Título del comunicado"
              className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-2xl text-sm font-bold outline-none focus:border-slate-400 focus:bg-white transition-all"
              required
            />
            <textarea
              value={form.cuerpo}
              onChange={(e) => setForm({ ...form, cuerpo: e.target.value })}
              rows={4}
              placeholder="Escribe el contenido del comunicado..."
              className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-2xl text-sm font-medium outline-none focus:border-slate-400 focus:bg-white transition-all resize-none"
              required
            />
            <label className="flex items-center gap-3 cursor-pointer select-none">
              <div
                onClick={() => setForm({ ...form, importante: !form.importante })}
                className={`w-10 h-5 rounded-full transition-all flex items-center px-0.5 ${form.importante ? "bg-amber-400" : "bg-slate-200"
                  }`}
              >
                <div className={`w-4 h-4 bg-white rounded-full shadow transition-transform ${form.importante ? "translate-x-5" : "translate-x-0"
                  }`} />
              </div>
              <span className="text-xs font-bold text-slate-600">Marcar como importante</span>
              {form.importante && <Pin size={13} className="text-amber-500" />}
            </label>
            <button
              type="submit"
              disabled={guardando}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-white font-black py-3.5 rounded-2xl text-xs uppercase tracking-widest transition-all disabled:opacity-40 flex items-center justify-center gap-2"
            >
              {guardando ? <Loader2 size={14} className="animate-spin" /> : "Publicar comunicado"}
            </button>
          </form>
        </div>
      )}

      <div className="space-y-2">
        {comunicados.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-100 py-12 text-center">
            <Megaphone size={24} className="mx-auto mb-2 text-slate-200" />
            <p className="text-xs font-black text-slate-400 uppercase">Sin comunicados</p>
          </div>
        ) : comunicados.map((c) => (
          <div key={c.id} className={`bg-white rounded-2xl border p-4 ${c.importante ? "border-amber-200" : "border-slate-100"} ${!c.activo ? "opacity-50" : ""}`}>
            <div className="flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  {c.importante && <Pin size={11} className="text-amber-500" />}
                  <p className="text-xs font-black text-slate-800 truncate">{c.titulo}</p>
                </div>
                <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">{c.cuerpo}</p>
                <p className="text-[10px] text-slate-400 font-bold mt-1.5">
                  {new Date(c.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" })}
                  {" · "}
                  <span className={c.activo ? "text-emerald-500" : "text-slate-400"}>
                    {c.activo ? "Visible" : "Oculto"}
                  </span>
                </p>
              </div>
              <div className="flex flex-col gap-1.5 flex-shrink-0">
                <button
                  onClick={() => toggleActivo(c.id, c.activo)}
                  className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-all"
                  title={c.activo ? "Ocultar" : "Mostrar"}
                >
                  {c.activo ? <Eye size={13} /> : <EyeOff size={13} />}
                </button>
                <button
                  onClick={() => eliminar(c.id)}
                  className="p-2 rounded-xl bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-500 transition-all"
                  title="Eliminar"
                >
                  <Trash2 size={13} />
                </button>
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

  const TABS: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: "pines", label: "Acceso / PINs", icon: <KeyRound size={14} /> },
    { id: "pqrs", label: "PQRS", icon: <MessageSquare size={14} /> },
    { id: "comunicados", label: "Comunicados", icon: <Megaphone size={14} /> },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-slate-100 rounded-2xl flex items-center justify-center">
          <KeyRound size={18} className="text-slate-600" />
        </div>
        <div>
          <h2 className="text-lg font-black text-slate-900 tracking-tight">Portal de Residentes</h2>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            Administración del portal público
          </p>
        </div>
        <a
          href="/portal"
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-black uppercase tracking-wide rounded-xl hover:bg-emerald-100 transition-all"
        >
          Ver portal ↗
        </a>
      </div>

      {/* Tabs */}
      <div className="flex bg-slate-100 p-1 rounded-2xl gap-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wide transition-all ${tab === t.id
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
              }`}
          >
            {t.icon}
            <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      {tab === "pines" && <GestionPines />}
      {tab === "pqrs" && <GestionPQRS />}
      {tab === "comunicados" && <GestionComunicados />}
    </div>
  );
}