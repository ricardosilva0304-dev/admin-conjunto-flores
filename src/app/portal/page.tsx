"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal, hashPin, ResidentePortal } from "@/components/portal/PortalContext";
import PortalDashboard from "@/components/portal/PortalDashboard";
import { Flower2, Lock, Hash, ChevronDown, Loader2, AlertCircle, Eye, EyeOff, Building2 } from "lucide-react";

const ESTRUCTURA_TORRES: Record<string, string[]> = {
  "Torre 5": generarAptos(),
  "Torre 6": generarAptos(),
  "Torre 7": generarAptos(),
  "Torre 8": generarAptos(),
};
const ORDEN_TORRES = ["Torre 5", "Torre 6", "Torre 7", "Torre 8"];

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

  if (residente) return <PortalDashboard />;

  const aptosDisponibles = ESTRUCTURA_TORRES[torre] || [];

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apartamento) { setError("Selecciona tu apartamento."); return; }
    if (pin.length < 4) { setError("El PIN debe tener al menos 4 dígitos."); return; }
    setLoading(true);
    setError("");
    try {
      const { data: resData, error: resErr } = await supabase
        .from("residentes")
        .select("id, nombre, torre, apartamento, email, celular, carros, motos, bicis")
        .eq("torre", torre).eq("apartamento", apartamento).single();
      if (resErr || !resData) { setError("No encontramos esa unidad. Contacta a la administración."); return; }
      const pinHash = await hashPin(pin.toUpperCase());
      const { data: sesData, error: sesErr } = await supabase
        .from("sesiones_portal").select("id, pin_hash, activo")
        .eq("residente_id", resData.id).single();
      if (sesErr || !sesData) { setError("Esta unidad no tiene acceso habilitado. Contacta a la administración."); return; }
      if (!sesData.activo) { setError("El acceso está desactivado. Contacta a la administración."); return; }
      if (sesData.pin_hash !== pinHash) { setError("PIN incorrecto. Inténtalo de nuevo."); return; }
      await supabase.from("sesiones_portal").update({ ultimo_acceso: new Date().toISOString() }).eq("id", sesData.id);
      setResidente(resData as ResidentePortal);
    } catch {
      setError("Error de conexión. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-emerald-50/30 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Decoración de fondo */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -right-40 w-[500px] h-[500px] rounded-full bg-emerald-100/40 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-[400px] h-[400px] rounded-full bg-teal-100/30 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-slate-50/50 blur-3xl" />
      </div>

      <div className="w-full max-w-[360px] relative z-10">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-emerald-500 rounded-2xl shadow-xl shadow-emerald-500/30 mb-5">
            <Flower2 className="text-white" size={30} strokeWidth={2} />
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight leading-none">Portal Residentes</h1>
          <p className="text-slate-500 text-sm mt-2">Parque de las Flores · Soacha</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-3xl shadow-2xl shadow-slate-200/80 border border-slate-100/80 overflow-hidden">
          {/* Banner superior */}
          <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-4">
            <p className="text-white/70 text-[11px] font-bold uppercase tracking-widest">Acceso seguro</p>
            <p className="text-white font-black text-base leading-tight">Ingresa a tu cuenta</p>
          </div>

          <form onSubmit={handleLogin} className="p-6 space-y-4">
            {/* Torre */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                <Building2 size={10} /> Torre
              </label>
              <div className="relative">
                <select
                  value={torre}
                  onChange={(e) => { setTorre(e.target.value); setApartamento(""); }}
                  className="w-full appearance-none bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-sm p-3.5 pr-10 rounded-xl outline-none focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 transition-all"
                >
                  {ORDEN_TORRES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={15} />
              </div>
            </div>

            {/* Apartamento */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                <Hash size={10} /> Apartamento
              </label>
              <div className="relative">
                <select
                  value={apartamento}
                  onChange={(e) => setApartamento(e.target.value)}
                  className="w-full appearance-none bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-sm p-3.5 pr-10 rounded-xl outline-none focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 transition-all"
                  required
                >
                  <option value="">Selecciona tu apartamento</option>
                  {aptosDisponibles.map(a => <option key={a} value={a}>{a}</option>)}
                </select>
                <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={15} />
              </div>
            </div>

            {/* PIN */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                <Lock size={10} /> PIN de acceso
              </label>
              <div className="relative">
                <input
                  type={showPin ? "text" : "password"}
                  maxLength={8}
                  placeholder="• • • •"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 font-black text-xl tracking-[0.5em] p-3.5 pr-12 rounded-xl outline-none focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 transition-all placeholder:tracking-normal placeholder:font-normal placeholder:text-base placeholder:text-slate-300"
                  required
                />
                <button type="button" onClick={() => setShowPin(!showPin)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded-lg transition-colors">
                  {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <p className="text-[11px] text-slate-400">El PIN puede contener letras y números. ¿No tienes PIN? Solicítalo a la administración.</p>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 p-3.5 rounded-xl">
                <AlertCircle size={14} className="text-rose-500 flex-shrink-0 mt-0.5" />
                <p className="text-rose-600 text-xs font-medium leading-snug">{error}</p>
              </div>
            )}

            {/* Botón */}
            <button type="submit" disabled={loading}
              className="w-full bg-emerald-500 hover:bg-emerald-600 active:scale-[0.98] text-white font-black py-4 rounded-xl text-sm uppercase tracking-widest transition-all shadow-lg shadow-emerald-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2">
              {loading ? <><Loader2 className="animate-spin" size={16} /> Verificando...</> : "Ingresar al portal"}
            </button>
          </form>
        </div>

        <p className="text-center mt-5 text-xs text-slate-400">
          ¿Eres administrador?{" "}
          <a href="/" className="text-emerald-600 font-bold hover:underline">Ir al panel</a>
        </p>
      </div>
    </main>
  );
}