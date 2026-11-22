"use client";
import { useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { X, Loader2, UserPlus, Pencil, User, Phone, AtSign, Minus, Plus, Check } from "lucide-react";
import { CarIcon, MotoIcon, BikeIcon } from "./vehicleIcons";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { formatearUnidad, hexToRgba } from "@/lib/utils";
import { HeaderLeaves } from "./ui/BrandDecor";

// Mismo oscuro del AppHeader / Sidebar / Centro de Recaudo de Ingresos.
const FONDO_OSCURO = "#000"; // negro puro, igual que el resto de cabeceras

// Hojas del AppHeader a su proporción real (150×56) para que nunca se recorten.
function HojasMarca({ color, className = "" }: { color: string; className?: string }) {
  return (
    <div aria-hidden="true" className={`absolute pointer-events-none select-none aspect-[150/56] ${className}`}>
      <HeaderLeaves color={color} className="w-full h-full" />
    </div>
  );
}

// Texto legible (blanco u oscuro) sobre el color de acento que elija el usuario.
function textoSobre(hex: string): string {
  let h = (hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  if (h.length !== 6) return "#ffffff";
  const [r, g, b] = [0, 2, 4]
    .map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#111114" : "#ffffff";
}

// Título de sección con barra de acento
function Seccion({ acento, titulo, derecha, children }: { acento: string; titulo: string; derecha?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-widest">
          <span className="w-1 h-3.5 rounded-full" style={{ backgroundColor: acento }} /> {titulo}
        </p>
        {derecha}
      </div>
      {children}
    </div>
  );
}

interface Residente {
  id: number;
  nombre: string;
  celular?: string;
  email?: string;
  torre: string;
  apartamento: string;
  carros?: number;
  motos?: number;
  bicis?: number;
}

interface ResidenteFormModalProps {
  role?: string;
  residenteEditando: Residente | null; // null = crear nuevo
  residentesExistentes: Residente[]; // para validar unidad duplicada
  onClose: () => void;
  onGuardado: () => void;
}

// NOTA: este componente se debe montar con una `key` distinta por residente
// (ver Deudores.tsx) para que el formulario se reinicie solo al cambiar de
// destino, en vez de sincronizar props -> estado con un useEffect.
export default function ResidenteFormModal({
  role, residenteEditando, residentesExistentes, onClose, onGuardado
}: ResidenteFormModalProps) {
  const { config } = useConfigGlobal();
  const ESTRUCTURA_TORRES = config.estructuraTorres;
  const [guardando, setGuardando] = useState(false);
  const [form, setForm] = useState(() => residenteEditando ? {
    nombre: residenteEditando.nombre, celular: residenteEditando.celular || "",
    email: residenteEditando.email || "", torre: residenteEditando.torre,
    apto: residenteEditando.apartamento, carros: residenteEditando.carros || 0,
    motos: residenteEditando.motos || 0, bicis: residenteEditando.bicis || 0
  } : { nombre: "", celular: "", email: "", torre: "", apto: "", carros: 0, motos: 0, bicis: 0 });

  async function manejarGuardar(e: React.FormEvent) {
    e.preventDefault();
    if (role === "contador") return alert("No tienes permiso para modificar residentes.");
    if (!form.nombre || !form.torre || !form.apto) return alert("Llena los datos obligatorios");
    if (!residenteEditando) {
      const existe = residentesExistentes.find(r => r.torre === form.torre && r.apartamento === form.apto);
      if (existe) return alert(`⚠️ La unidad ${form.torre} - ${form.apto} ya está registrada a nombre de ${existe.nombre}.`);
    }
    setGuardando(true);
    const payload = {
      nombre: form.nombre.trim().toUpperCase(), celular: form.celular,
      email: form.email.trim().toLowerCase(), torre: form.torre,
      apartamento: form.apto, carros: Number(form.carros) || 0,
      motos: Number(form.motos) || 0, bicis: Number(form.bicis) || 0
    };
    const action = residenteEditando
      ? supabase.from("residentes").update(payload).eq("id", residenteEditando.id)
      : supabase.from("residentes").insert([payload]);
    const { error } = await action;
    setGuardando(false);
    if (!error) {
      onGuardado();
      onClose();
    } else {
      alert("Error al guardar: " + error.message);
    }
  }

  const acento = config.colorAcento;
  const txtAcento = textoSobre(acento);
  const esEdicion = !!residenteEditando;
  const aptos: string[] = form.torre ? (ESTRUCTURA_TORRES[form.torre] || []) : [];
  const unidadPreview = form.torre && form.apto
    ? formatearUnidad(`T${form.torre.slice(-1)}`, form.apto, config.formatoUnidad)
    : "";

  const campo = "w-full h-12 bg-slate-50 border border-slate-200 rounded-xl pl-11 pr-3.5 text-sm text-slate-800 outline-none focus:bg-white focus:border-[var(--accent)] focus:ring-4 transition-all placeholder:text-slate-400 placeholder:font-normal";
  const ringStyle = { ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) };
  const labelCls = "text-[10px] font-black text-slate-500 uppercase tracking-widest";

  const cambiarVehiculo = (key: "carros" | "motos" | "bicis", delta: number) =>
    setForm(f => ({ ...f, [key]: Math.min(9, Math.max(0, (Number(f[key]) || 0) + delta)) }));

  return (
    <div
      className="fixed inset-0 bg-slate-950/70 backdrop-blur-md z-[250] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
      style={{ ["--accent" as any]: acento }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[94dvh] sm:max-h-[90vh] overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300">
        <form onSubmit={manejarGuardar} className="flex flex-col min-h-0 flex-1">

          {/* ── Cabecera oscura ── */}
          <div className="relative overflow-hidden flex items-center justify-between gap-3 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.08] shrink-0" style={{ background: FONDO_OSCURO }}>
            <HojasMarca color={acento} className="bottom-0 right-0 h-[80%] sm:h-full opacity-60" />
            <div className="relative flex items-center gap-3 sm:gap-3.5 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
                {esEdicion ? <Pencil size={19} style={{ color: txtAcento }} /> : <UserPlus size={20} style={{ color: txtAcento }} />}
              </div>
              <span className="w-px h-8 bg-white/10 shrink-0 hidden sm:block" />
              <div className="min-w-0">
                <h3 className="text-white font-bold text-[15px] sm:text-lg leading-tight truncate">
                  {esEdicion ? "Editar residente" : "Nuevo residente"}
                </h3>
                <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-1 sm:mt-1.5 truncate">
                  {esEdicion ? "Actualiza los datos del residente" : "Completa los datos para registrar"}
                </p>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Cerrar"
              className="relative h-10 w-10 shrink-0 flex items-center justify-center bg-white/10 hover:bg-white/15 rounded-xl text-slate-300 hover:text-white transition-colors">
              <X size={18} />
            </button>
          </div>

          {/* ── Cuerpo (con scroll) ── */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-5 sm:space-y-6">

            {/* Datos personales */}
            <Seccion acento={acento} titulo="Datos personales">
              <div className="space-y-1.5">
                <label className={labelCls}>Nombre completo <span className="text-rose-500">*</span></label>
                <div className="relative">
                  <User size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    className={`${campo} font-bold uppercase placeholder:normal-case`}
                    style={ringStyle}
                    value={form.nombre}
                    onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                    placeholder="Nombre completo" required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className={labelCls}>Celular</label>
                  <div className="relative">
                    <Phone size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input type="tel" inputMode="tel"
                      className={`${campo} font-semibold`} style={ringStyle}
                      value={form.celular}
                      onChange={(e) => setForm({ ...form, celular: e.target.value })}
                      placeholder="312 000 0000" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className={labelCls}>Email</label>
                  <div className="relative">
                    <AtSign size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input type="email" inputMode="email"
                      className={`${campo} font-semibold`} style={ringStyle}
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="correo@ejemplo.com" />
                  </div>
                </div>
              </div>
            </Seccion>

            {/* Unidad */}
            <Seccion acento={acento} titulo="Unidad"
              derecha={unidadPreview ? (
                <span className="px-3 py-1 rounded-lg text-[11px] font-black text-white bg-black animate-in fade-in zoom-in-95 duration-200">{unidadPreview}</span>
              ) : undefined}>

              <div className="space-y-1.5">
                <label className={labelCls}>Torre <span className="text-rose-500">*</span></label>
                <div className="flex flex-wrap gap-2">
                  {Object.keys(ESTRUCTURA_TORRES).map(t => {
                    const activo = form.torre === t;
                    return (
                      <button key={t} type="button"
                        onClick={() => setForm({ ...form, torre: t, apto: t === form.torre ? form.apto : "" })}
                        className="h-11 px-4 rounded-xl text-xs font-black border transition-all active:scale-95"
                        style={activo
                          ? { backgroundColor: acento, color: txtAcento, borderColor: acento }
                          : { backgroundColor: "#f8fafc", color: "#475569", borderColor: "#e2e8f0" }}>
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>Apartamento <span className="text-rose-500">*</span></label>
                {!form.torre ? (
                  <div className="h-12 flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-400 italic">
                    Elige primero una torre
                  </div>
                ) : aptos.length === 0 ? (
                  <div className="h-12 flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-400 italic">
                    Esta torre no tiene apartamentos configurados
                  </div>
                ) : (
                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 max-h-44 overflow-y-auto p-1.5 rounded-xl bg-slate-50 border border-slate-200">
                    {aptos.map((a: string) => {
                      const activo = form.apto === a;
                      return (
                        <button key={a} type="button" onClick={() => setForm({ ...form, apto: a })}
                          className="h-10 rounded-lg text-xs font-black tabular-nums border transition-all active:scale-95 flex items-center justify-center gap-1"
                          style={activo
                            ? { backgroundColor: acento, color: txtAcento, borderColor: acento }
                            : { backgroundColor: "#fff", color: "#475569", borderColor: "#e2e8f0" }}>
                          {activo && <Check size={11} strokeWidth={3} />}{a}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </Seccion>

            {/* Vehículos — solo si no es Torre 1 */}
            {form.torre !== "Torre 1" && (
              <Seccion acento={acento} titulo="Vehículos">
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  {([
                    { key: "carros", label: "Carros", Icon: CarIcon, color: "#10b981" },
                    { key: "motos", label: "Motos", Icon: MotoIcon, color: "#f59e0b" },
                    { key: "bicis", label: "Bicis", Icon: BikeIcon, color: "#3b82f6" },
                  ] as const).map(({ key, label, Icon, color }) => {
                    const valor = Number(form[key]) || 0;
                    return (
                      <div key={key} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5 sm:p-3 flex flex-col items-center gap-2 min-w-0">
                        <span className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: hexToRgba(color, 0.14), color }}>
                          <Icon size={17} />
                        </span>
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-wide">{label}</p>
                        <div className="flex items-center gap-1 w-full justify-center">
                          <button type="button" onClick={() => cambiarVehiculo(key, -1)} disabled={valor <= 0} aria-label={`Quitar ${label}`}
                            className="w-8 h-8 shrink-0 rounded-lg bg-white border border-slate-200 text-slate-500 flex items-center justify-center disabled:opacity-30 active:scale-90 transition-all hover:border-[var(--accent)] hover:text-[var(--accent)]">
                            <Minus size={13} strokeWidth={3} />
                          </button>
                          <span className="w-6 text-center text-base font-black tabular-nums text-slate-800">{valor}</span>
                          <button type="button" onClick={() => cambiarVehiculo(key, 1)} disabled={valor >= 9} aria-label={`Agregar ${label}`}
                            className="w-8 h-8 shrink-0 rounded-lg bg-white border border-slate-200 text-slate-500 flex items-center justify-center disabled:opacity-30 active:scale-90 transition-all hover:border-[var(--accent)] hover:text-[var(--accent)]">
                            <Plus size={13} strokeWidth={3} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Seccion>
            )}
          </div>

          {/* ── Pie ── */}
          <div className="px-4 py-3.5 sm:px-6 sm:py-4 flex gap-2.5 border-t border-slate-100 bg-white shrink-0">
            <button type="button" onClick={onClose}
              className="h-12 px-5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-black text-[11px] uppercase tracking-widest transition-colors active:scale-95">
              Cancelar
            </button>
            <button type="submit" disabled={guardando}
              className="flex-1 h-12 flex items-center justify-center gap-2 rounded-xl font-black text-[11px] uppercase tracking-widest transition-all active:scale-95 hover:opacity-90 disabled:opacity-60"
              style={{ backgroundColor: acento, color: txtAcento, boxShadow: `0 12px 24px -12px ${hexToRgba(acento, 0.6)}` }}>
              {guardando
                ? <Loader2 className="animate-spin" size={16} />
                : esEdicion ? "Actualizar" : "Guardar residente"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}