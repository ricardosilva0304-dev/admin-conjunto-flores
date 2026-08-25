"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { X, Loader2, ChevronDown } from "lucide-react";
import { CarIcon, MotoIcon, BikeIcon } from "./vehicleIcons";
import { useConfigGlobal } from "@/lib/useConfigGlobal";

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

  return (
    <div
      className="fixed inset-0 bg-[#111114]/50 backdrop-blur-sm z-[250] flex flex-col items-center justify-end sm:justify-center p-0 sm:p-6"
      style={{ ["--accent" as any]: config.colorAcento }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-lg sm:rounded-lg shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200">
        <form onSubmit={manejarGuardar}>

          {/* Header modal */}
          <div className="px-5 pt-5 pb-4 sm:px-6 sm:pt-6 flex justify-between items-center border-b border-slate-100">
            <div>
              <h3 className="font-black text-slate-900 text-base uppercase tracking-tight">
                {residenteEditando ? "Editar Residente" : "Nuevo Residente"}
              </h3>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                {residenteEditando ? "Actualiza los datos del residente" : "Completa los datos para registrar"}
              </p>
            </div>
            <button type="button" onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors">
              <X size={18} />
            </button>
          </div>

          {/* Cuerpo modal */}
          <div className="px-5 py-4 sm:px-6 sm:py-5 space-y-4 overflow-y-auto max-h-[70vh] sm:max-h-none">

            {/* Nombre */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">Nombre Completo *</label>
              <input
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-sm font-semibold uppercase text-slate-800 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent transition-all"
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Nombre completo" required
              />
            </div>

            {/* Celular + Email */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Celular", key: "celular", type: "tel", placeholder: "312 000 0000" },
                { label: "Email", key: "email", type: "email", placeholder: "correo@ejemplo.com" },
              ].map(({ label, key, type, placeholder }) => (
                <div key={key} className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">{label}</label>
                  <input
                    type={type}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent transition-all"
                    value={form[key as keyof typeof form] as string}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    placeholder={placeholder}
                  />
                </div>
              ))}
            </div>

            {/* Torre + Apto */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">Torre *</label>
                <div className="relative">
                  <select
                    className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent transition-all"
                    value={form.torre}
                    onChange={(e) => setForm({ ...form, torre: e.target.value, apto: "" })}
                    required
                  >
                    <option value="">Seleccionar…</option>
                    {Object.keys(ESTRUCTURA_TORRES).map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <ChevronDown size={14} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">Apartamento *</label>
                <div className="relative">
                  <select
                    className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-sm font-semibold text-slate-800 disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent transition-all"
                    value={form.apto}
                    onChange={(e) => setForm({ ...form, apto: e.target.value })}
                    disabled={!form.torre} required
                  >
                    <option value="">Elegir apto…</option>
                    {form.torre && (ESTRUCTURA_TORRES[form.torre] || []).map((a: string) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                  <ChevronDown size={14} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Vehículos — solo si no es Torre 1 */}
            {form.torre !== "Torre 1" && (
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">Vehículos</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: "carros", label: "Carros", Icon: CarIcon, color: "text-emerald-500" },
                    { key: "motos", label: "Motos", Icon: MotoIcon, color: "text-amber-500" },
                    { key: "bicis", label: "Bicis", Icon: BikeIcon, color: "text-blue-500" },
                  ].map(({ key, label, Icon, color }) => (
                    <div key={key} className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex flex-col items-center gap-2">
                      <Icon size={18} className={color} />
                      <p className="text-[9px] font-black text-slate-500 uppercase">{label}</p>
                      <input
                        type="number" inputMode="numeric" min={0} max={9}
                        className="w-14 text-center bg-white border border-slate-200 rounded-lg py-1.5 font-black text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent"
                        value={form[key as keyof typeof form]}
                        onChange={(e) => setForm({ ...form, [key]: parseInt(e.target.value) || 0 })}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer modal */}
          <div className="px-5 pb-5 pt-3 sm:px-6 sm:pb-6 flex gap-2.5 border-t border-slate-100">
            <button
              type="submit" disabled={guardando}
              className="flex-1 flex items-center justify-center gap-2 hover:opacity-90 text-white font-bold py-3 rounded-lg text-xs uppercase tracking-wide transition-all shadow-md active:scale-95 disabled:opacity-60"
              style={{ backgroundColor: config.colorAcento }}
            >
              {guardando
                ? <Loader2 className="animate-spin" size={16} />
                : residenteEditando ? "Actualizar" : "Guardar Residente"
              }
            </button>
            <button
              type="button" onClick={onClose}
              className="px-5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-3 rounded-lg text-xs uppercase tracking-wide transition-colors"
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
