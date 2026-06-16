"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal, hashPin, ResidentePortal } from "@/components/portal/PortalContext";
import PortalDashboard from "@/components/portal/PortalDashboard";
import { Flower2, Lock, Loader2, AlertCircle, Eye, EyeOff } from "lucide-react";

export default function PortalPage() {
  const { residente, setResidente } = usePortal();
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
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
            <p className="text-white font-black text-base leading-tight">Ingresa con tu PIN</p>
          </div>

          <form onSubmit={handleLogin} className="p-6 space-y-4">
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
                  autoFocus
                  onChange={(e) => setPin(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 font-black text-xl tracking-[0.5em] p-3.5 pr-12 rounded-xl outline-none focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 transition-all placeholder:tracking-normal placeholder:font-normal placeholder:text-base placeholder:text-slate-300"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded-lg transition-colors"
                >
                  {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                El PIN puede contener letras y números. ¿No tienes PIN? Solicítalo a la administración.
              </p>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 p-3.5 rounded-xl">
                <AlertCircle size={14} className="text-rose-500 flex-shrink-0 mt-0.5" />
                <p className="text-rose-600 text-xs font-medium leading-snug">{error}</p>
              </div>
            )}

            {/* Botón */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-500 hover:bg-emerald-600 active:scale-[0.98] text-white font-black py-4 rounded-xl text-sm uppercase tracking-widest transition-all shadow-lg shadow-emerald-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
            >
              {loading ? <><Loader2 className="animate-spin" size={16} /> Verificando...</> : "Ingresar al portal"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}