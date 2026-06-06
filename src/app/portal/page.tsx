"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal, hashPin, ResidentePortal } from "@/components/portal/PortalContext";
import PortalDashboard from "@/components/portal/PortalDashboard";
import {
  Flower2, Lock, Hash, ChevronDown, Loader2, AlertCircle, Eye, EyeOff,
} from "lucide-react";

// Torres y apartamentos disponibles (espejo de Residentes.tsx)
const ESTRUCTURA_TORRES: Record<string, string[]> = {
  "Torre 1": ["101","102","103","104","105","106","107","108","109","110"],
  "Torre 5": generarAptos(),
  "Torre 6": generarAptos(),
  "Torre 7": generarAptos(),
  "Torre 8": generarAptos(),
};
const ORDEN_TORRES = ["Torre 5", "Torre 6", "Torre 7", "Torre 8", "Torre 1"];

function generarAptos() {
  const aptos: string[] = [];
  for (let piso = 1; piso <= 6; piso++)
    for (let apto = 1; apto <= 4; apto++)
      aptos.push(`${piso}0${apto}`);
  return aptos;
}

export default function PortalPage() {
  const { residente, setResidente } = usePortal();

  const [torre, setTorre] = useState("Torre 5");
  const [apartamento, setApartamento] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Si ya hay sesión activa, mostrar dashboard
  if (residente) return <PortalDashboard />;

  const aptosDisponibles = ESTRUCTURA_TORRES[torre] || [];

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apartamento) { setError("Selecciona tu apartamento."); return; }
    if (pin.length < 4) { setError("El PIN debe tener al menos 4 dígitos."); return; }

    setLoading(true);
    setError("");

    try {
      // 1. Buscar residente por torre + apartamento
      const { data: resData, error: resErr } = await supabase
        .from("residentes")
        .select("id, nombre, torre, apartamento, email, telefono, num_carros, num_motos, num_bicis")
        .eq("torre", torre)
        .eq("apartamento", apartamento)
        .single();

      if (resErr || !resData) {
        setError("No encontramos esa unidad. Contacta a la administración.");
        return;
      }

      // 2. Verificar PIN
      const pinHash = await hashPin(pin);
      const { data: sesData, error: sesErr } = await supabase
        .from("sesiones_portal")
        .select("id, pin_hash, activo")
        .eq("residente_id", resData.id)
        .single();

      if (sesErr || !sesData) {
        setError("Esta unidad no tiene acceso al portal habilitado. Contacta a la administración.");
        return;
      }
      if (!sesData.activo) {
        setError("El acceso a esta unidad está desactivado. Contacta a la administración.");
        return;
      }
      if (sesData.pin_hash !== pinHash) {
        setError("PIN incorrecto. Inténtalo de nuevo.");
        return;
      }

      // 3. Actualizar último acceso
      await supabase
        .from("sesiones_portal")
        .update({ ultimo_acceso: new Date().toISOString() })
        .eq("id", sesData.id);

      // 4. Guardar sesión
      setResidente(resData as ResidentePortal);

    } catch {
      setError("Error de conexión. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F0F4F8] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Fondo decorativo */}
      <div className="absolute top-0 left-0 right-0 h-72 bg-gradient-to-b from-emerald-600/8 to-transparent pointer-events-none" />
      <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-emerald-400/5 blur-3xl pointer-events-none" />

      <div className="w-full max-w-sm z-10">

        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 bg-white rounded-2xl shadow-sm border border-emerald-100 flex items-center justify-center mb-4">
            <Flower2 className="text-emerald-500" size={32} strokeWidth={2} />
          </div>
          <h1 className="text-xl font-black text-slate-900 tracking-tight">Portal Residentes</h1>
          <p className="text-slate-400 text-xs font-medium mt-1 uppercase tracking-widest">Parque de las Flores</p>
        </div>

        {/* Card de login */}
        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 sm:p-8">
          <h2 className="text-sm font-black text-slate-800 uppercase tracking-wide mb-6">
            Ingresa a tu cuenta
          </h2>

          <form onSubmit={handleLogin} className="space-y-4">

            {/* Torre */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Tu torre
              </label>
              <div className="relative">
                <select
                  value={torre}
                  onChange={(e) => { setTorre(e.target.value); setApartamento(""); }}
                  className="w-full appearance-none bg-slate-50 border border-slate-200 text-slate-800 font-bold text-sm p-3.5 pl-4 pr-10 rounded-2xl outline-none focus:border-emerald-400 focus:bg-white transition-all"
                >
                  {ORDEN_TORRES.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
              </div>
            </div>

            {/* Apartamento */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Tu apartamento
              </label>
              <div className="relative">
                <Hash className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                <select
                  value={apartamento}
                  onChange={(e) => setApartamento(e.target.value)}
                  className="w-full appearance-none bg-slate-50 border border-slate-200 text-slate-800 font-bold text-sm p-3.5 pl-10 pr-10 rounded-2xl outline-none focus:border-emerald-400 focus:bg-white transition-all"
                  required
                >
                  <option value="">Selecciona apartamento</option>
                  {aptosDisponibles.map(a => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
              </div>
            </div>

            {/* PIN */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                PIN de acceso
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                <input
                  type={showPin ? "text" : "password"}
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="••••"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 font-black text-lg tracking-[0.4em] p-3.5 pl-10 pr-12 rounded-2xl outline-none focus:border-emerald-400 focus:bg-white transition-all placeholder:tracking-normal placeholder:font-normal placeholder:text-base"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <p className="text-[10px] text-slate-400 ml-1">
                No tienes PIN? Solicítalo a la administración.
              </p>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2.5 bg-rose-50 border border-rose-100 p-3.5 rounded-2xl">
                <AlertCircle size={15} className="text-rose-500 flex-shrink-0 mt-0.5" />
                <p className="text-rose-600 text-xs font-semibold leading-snug">{error}</p>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-white font-black py-4 rounded-2xl text-xs uppercase tracking-widest transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {loading
                ? <Loader2 className="animate-spin mx-auto" size={18} />
                : "Ingresar al portal"
              }
            </button>
          </form>
        </div>

        {/* Enlace al admin */}
        <p className="text-center mt-6 text-[11px] text-slate-400">
          ¿Eres administrador?{" "}
          <a href="/" className="text-emerald-600 font-bold hover:underline">
            Ir al panel admin
          </a>
        </p>
      </div>
    </main>
  );
}
