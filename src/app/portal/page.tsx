"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal, hashPin, ResidentePortal } from "@/components/portal/PortalContext";
import PortalDashboard from "@/components/portal/PortalDashboard";
import { Flower2, Lock, Loader2, AlertCircle, Eye, EyeOff } from "lucide-react";

export default function PortalPage() {
  const { residente, setResidente } = usePortal();
  const [pin, setPin] = useState("");
  const [verPin, setVerPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (residente) return <PortalDashboard />;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length < 4) { setError("El PIN debe tener al menos 4 dígitos."); return; }
    setLoading(true);
    setError("");
    try {
      const pinHash = await hashPin(pin.toUpperCase());

      // Buscar directamente por pin_hash en sesiones_portal
      const { data: sesData, error: sesErr } = await supabase
        .from("sesiones_portal")
        .select("id, pin_hash, activo, residente_id")
        .eq("pin_hash", pinHash)
        .single();

      if (sesErr || !sesData) { setError("PIN incorrecto. Inténtalo de nuevo."); return; }
      if (!sesData.activo) { setError("El acceso está desactivado. Contacta a la administración."); return; }

      // Obtener datos del residente
      const { data: resData, error: resErr } = await supabase
        .from("residentes")
        .select("id, nombre, torre, apartamento, email, celular, carros, motos, bicis")
        .eq("id", sesData.residente_id)
        .single();

      if (resErr || !resData) { setError("No se encontró el residente. Contacta a la administración."); return; }

      await supabase
        .from("sesiones_portal")
        .update({ ultimo_acceso: new Date().toISOString() })
        .eq("id", sesData.id);

      setResidente(resData as ResidentePortal);
    } catch {
      setError("Error de conexión. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#0a0e14] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Decoración de fondo — blobs difuminados con el verde de marca */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -right-40 w-[520px] h-[520px] rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-[420px] h-[420px] rounded-full bg-teal-500/10 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-slate-500/5 blur-3xl" />
      </div>

      <div className="w-full max-w-[400px] relative z-10">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-emerald-500 rounded-3xl shadow-2xl shadow-emerald-500/40 mb-5">
            <Flower2 className="text-white" size={38} strokeWidth={2} />
          </div>
          <h1 className="text-[28px] font-black text-white tracking-tight leading-none">Portal Residentes</h1>
          <p className="text-slate-400 text-base mt-2.5">Parque de las Flores · Soacha</p>
        </div>

        {/* Card */}
        <div className="bg-[#111823] rounded-3xl shadow-2xl shadow-black/50 border border-white/10 overflow-hidden">
          {/* Banner superior */}
          <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-5">
            <p className="text-white/70 text-xs font-bold uppercase tracking-widest">Acceso seguro</p>
            <p className="text-white font-black text-lg leading-tight mt-0.5">Ingresa con tu PIN</p>
          </div>

          <form onSubmit={handleLogin} className="p-6 space-y-5">
            {/* PIN */}
            <div className="space-y-2">
              <label className="text-sm font-black text-slate-300 uppercase tracking-wide flex items-center gap-2">
                <Lock size={14} /> PIN de acceso
              </label>
              <div className="relative">
                <input
                  type={verPin ? "text" : "password"}
                  maxLength={8}
                  placeholder="••••"
                  value={pin}
                  autoFocus
                  inputMode="text"
                  onChange={(e) => setPin(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())}
                  className="w-full bg-[#0a0e14] border-2 border-slate-700 text-white font-black text-2xl tracking-[0.4em] p-4 pr-14 rounded-2xl outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15 transition-all placeholder:tracking-normal placeholder:font-normal placeholder:text-lg placeholder:text-slate-600"
                  required
                />
                <button
                  type="button"
                  onClick={() => setVerPin(v => !v)}
                  tabIndex={-1}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-1"
                  aria-label={verPin ? "Ocultar PIN" : "Mostrar PIN"}
                >
                  {verPin ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              <p className="text-sm text-slate-500 leading-snug">
                El PIN puede tener letras y números. Si no lo tienes, pídelo a la administración.
              </p>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-3 bg-rose-500/10 border border-rose-500/30 p-4 rounded-2xl">
                <AlertCircle size={18} className="text-rose-400 flex-shrink-0 mt-0.5" />
                <p className="text-rose-300 text-sm font-medium leading-snug">{error}</p>
              </div>
            )}

            {/* Botón */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-white font-black py-5 rounded-2xl text-base uppercase tracking-widest transition-all shadow-lg shadow-emerald-500/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
            >
              {loading ? <><Loader2 className="animate-spin" size={20} /> Verificando...</> : "Ingresar al portal"}
            </button>
          </form>
        </div>

        <p className="text-center text-slate-600 text-sm mt-6">
          ¿Problemas para ingresar? Comunícate con la administración del conjunto.
        </p>
      </div>
    </main>
  );
}
