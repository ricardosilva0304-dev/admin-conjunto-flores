"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal, hashPin, ResidentePortal } from "@/components/portal/PortalContext";
import PortalDashboard from "@/components/portal/PortalDashboard";
import { hexToRgba } from "@/lib/utils";
import { Flower2, Lock, Loader2, AlertCircle } from "lucide-react";

export default function PortalPage() {
  const { residente, setResidente, tema, colorAcento } = usePortal();
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (residente) return <PortalDashboard />;
  const acento = colorAcento;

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
    <main
      data-portal-theme={tema}
      style={{ ["--portal-accent" as any]: acento }}
      className="min-h-[100dvh] bg-[var(--portal-bg)] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden"
    >
      {/* Decoración de fondo — blobs difuminados con el color de acento del residente */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -right-40 w-[520px] h-[520px] rounded-full blur-3xl" style={{ backgroundColor: hexToRgba(acento, 0.12) }} />
        <div className="absolute -bottom-40 -left-40 w-[420px] h-[420px] rounded-full blur-3xl" style={{ backgroundColor: hexToRgba(acento, 0.08) }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-slate-500/5 blur-3xl" />
      </div>

      <div className="w-full max-w-[400px] relative z-10">
        {/* Header */}
        <div className="text-center mb-7 sm:mb-8">
          <div
            className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-lg shadow-2xl mb-4 sm:mb-5"
            style={{ backgroundColor: acento, boxShadow: `0 20px 40px -12px ${hexToRgba(acento, 0.45)}` }}
          >
            <Flower2 className="text-white" size={32} strokeWidth={2} />
          </div>
          <h1 className="text-2xl sm:text-[28px] font-black text-[var(--portal-text)] tracking-tight leading-none">Portal Residentes</h1>
          <p className="text-[var(--portal-text-faint)] text-sm sm:text-base mt-2.5">Parque de las Flores · Soacha</p>
        </div>

        {/* Card */}
        <div className="bg-[var(--portal-card)] rounded-lg shadow-2xl shadow-black/20 border border-[var(--portal-border-strong)] overflow-hidden">
          {/* Banner superior */}
          <div className="px-6 py-5" style={{ background: `linear-gradient(120deg, ${acento}, ${hexToRgba(acento, 0.7)})` }}>
            <p className="text-white/75 text-xs font-bold uppercase tracking-widest">Acceso seguro</p>
            <p className="text-white font-black text-lg leading-tight mt-0.5">Ingresa con tu PIN</p>
          </div>

          <form onSubmit={handleLogin} className="p-5 sm:p-6 space-y-5">
            {/* PIN */}
            <div className="space-y-2">
              <label className="text-sm font-black text-[var(--portal-text-secondary)] uppercase tracking-wide flex items-center gap-2">
                <Lock size={14} /> PIN de acceso
              </label>
              <input
                type="text"
                maxLength={8}
                placeholder="••••"
                value={pin}
                autoFocus
                inputMode="text"
                onChange={(e) => setPin(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())}
                className="w-full bg-[var(--portal-input-bg)] border-2 border-[var(--portal-input-border)] text-[var(--portal-text)] font-black text-2xl tracking-[0.4em] p-4 rounded-lg outline-none transition-all placeholder:tracking-normal placeholder:font-normal placeholder:text-lg placeholder:text-[var(--portal-text-dim)]"
                style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }}
                onFocus={(e) => { e.currentTarget.style.borderColor = acento; e.currentTarget.style.boxShadow = `0 0 0 4px ${hexToRgba(acento, 0.15)}`; }}
                onBlur={(e) => { e.currentTarget.style.borderColor = "var(--portal-input-border)"; e.currentTarget.style.boxShadow = "none"; }}
                required
              />
              <p className="text-sm text-[var(--portal-text-faint)] leading-snug">
                El PIN puede tener letras y números. Si no lo tienes, pídelo a la administración.
              </p>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-3 bg-rose-500/10 border border-rose-500/30 p-4 rounded-lg">
                <AlertCircle size={18} className="text-rose-400 flex-shrink-0 mt-0.5" />
                <p className="text-rose-300 text-sm font-medium leading-snug">{error}</p>
              </div>
            )}

            {/* Botón */}
            <button
              type="submit"
              disabled={loading}
              className="w-full active:scale-[0.98] text-white font-black py-4 sm:py-5 rounded-lg text-base uppercase tracking-widest transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
              style={{ backgroundColor: acento, boxShadow: `0 14px 28px -10px ${hexToRgba(acento, 0.45)}` }}
            >
              {loading ? <><Loader2 className="animate-spin" size={20} /> Verificando...</> : "Ingresar al portal"}
            </button>
          </form>
        </div>

        <p className="text-center text-[var(--portal-text-dim)] text-sm mt-6 px-2">
          ¿Problemas para ingresar? Comunícate con la administración del conjunto.
        </p>
      </div>
    </main>
  );
}