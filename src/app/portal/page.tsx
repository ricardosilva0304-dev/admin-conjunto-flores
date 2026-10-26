"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal, hashPin, ResidentePortal, COLOR_ACENTO_PORTAL_DEFAULT } from "@/components/portal/PortalContext";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { LoginCorner } from "@/components/ui/BrandDecor";
import PortalDashboard from "@/components/portal/PortalDashboard";
import { hexToRgba, nombreVisible, nombreCorto } from "@/lib/utils";
import { Flower2, Lock, Loader2, LogIn, ShieldCheck } from "lucide-react";
import { PantallaCarga } from "@/components/ui/PantallaCarga";

export default function PortalPage() {
  const { residente, iniciarSesion, verificandoSesion, tema, colorAcento } = usePortal();
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { config, loading: configCargando } = useConfigGlobal();

  // Si el dispositivo no tiene un color elegido por el residente, el login
  // usa el color de acento del conjunto para mantener la misma marca.
  const acento = colorAcento === COLOR_ACENTO_PORTAL_DEFAULT ? config.colorAcento : colorAcento;
  const nombreMarca = nombreVisible(config.nombreConjunto) || "Parque de las Flores";
  const nombreBreve = nombreCorto(config.nombreConjunto) || nombreMarca;

  // Mientras se valida un token guardado contra el servidor, no mostrar
  // el formulario de login (evita el parpadeo de "pide PIN" -> dashboard).
  if (verificandoSesion) {
    return (
      <main data-portal-theme={tema} className="min-h-[100dvh] bg-[var(--portal-bg)]">
        <PantallaCarga
          acento={acento}
          nombreConjunto={config.nombreConjunto}
          titulo="PORTAL"
          icono={<Flower2 strokeWidth={1.8} />}
          mensaje="Verificando tu sesión"
          tema={tema === "claro" ? "claro" : "oscuro"}
          fondo="var(--portal-bg)"
          configCargando={configCargando && colorAcento === COLOR_ACENTO_PORTAL_DEFAULT}
        />
      </main>
    );
  }

  if (residente) return <PortalDashboard />;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length < 4) { setError("El PIN debe tener al menos 4 dígitos."); return; }
    setLoading(true);
    setError("");
    try {
      const pinHash = await hashPin(pin.toUpperCase());

      // La validación del PIN, la búsqueda del residente y el registro del
      // último acceso ahora ocurren dentro de una sola función en el
      // servidor (portal_login), que nunca expone el pin_hash guardado y
      // devuelve un token de sesión de un solo uso por dispositivo.
      const { data, error: rpcErr } = await supabase.rpc("portal_login", { p_pin_hash: pinHash });

      if (rpcErr || !data) { setError("PIN incorrecto. Inténtalo de nuevo."); return; }
      if (data.error === "inactivo") { setError("El acceso está desactivado. Contacta a la administración."); return; }

      iniciarSesion(data.token as string, data.residente as ResidentePortal);
    } catch {
      setError("Error de conexión. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      className="relative min-h-dvh w-full overflow-hidden bg-[#0a0905] text-white font-sans flex items-center justify-center px-4 py-10 sm:px-6"
      style={{
        ["--accent" as string]: acento,
        ["--accent-ring" as string]: hexToRgba(acento, 0.16),
      }}
    >
      {/* Fondo: resplandor superior + brillos en las esquinas */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: [
            `radial-gradient(60% 42% at 50% 0%, ${hexToRgba(acento, 0.16)}, transparent 72%)`,
            `radial-gradient(45% 35% at 100% 100%, ${hexToRgba(acento, 0.1)}, transparent 70%)`,
            `radial-gradient(40% 30% at 0% 0%, ${hexToRgba(acento, 0.08)}, transparent 70%)`,
          ].join(","),
        }}
      />

      {/* Hojas y curvas decorativas */}
      <LoginCorner color={acento} className="absolute top-0 left-0 w-[250px] sm:w-[400px] lg:w-[470px] h-auto opacity-90" />
      <LoginCorner color={acento} className="absolute bottom-0 right-0 w-[250px] sm:w-[400px] lg:w-[470px] h-auto opacity-90 rotate-180" />

      <div className="relative z-10 w-full max-w-[460px] flex flex-col items-center">

        {/* MARCA */}
        <div className="flex flex-col items-center text-center w-max max-w-[calc(100vw-2rem)]">
          <div
            className="w-[72px] h-[72px] sm:w-[88px] sm:h-[88px] rounded-[22px] sm:rounded-[26px] flex items-center justify-center"
            style={{
              background: `linear-gradient(160deg, color-mix(in srgb, ${acento} 78%, white), ${acento})`,
              boxShadow: `0 18px 50px -12px ${hexToRgba(acento, 0.55)}`,
            }}
          >
            <Flower2 className="text-[#14110a] w-9 h-9 sm:w-11 sm:h-11" strokeWidth={1.8} />
          </div>
          <h1 className="mt-5 sm:mt-6 text-[40px] sm:text-[52px] font-extrabold italic tracking-tight leading-none">
            PORTAL<span style={{ color: acento }}>.</span>
          </h1>
          <p className="mt-3 sm:mt-3.5 text-[10px] sm:text-[12px] font-medium uppercase tracking-[0.2em] sm:tracking-[0.34em] leading-relaxed text-zinc-400 text-balance sm:whitespace-nowrap">
            {nombreMarca}
          </p>
          <span className="mt-4 block h-[2px] w-12 rounded-full" style={{ backgroundColor: acento }} />
        </div>

        {/* TARJETA DE ACCESO */}
        <section
          className="mt-8 sm:mt-10 w-full rounded-[28px] sm:rounded-[34px] border p-6 sm:p-10 backdrop-blur-xl"
          style={{
            background: "linear-gradient(165deg, rgba(31,29,23,0.84), rgba(13,13,11,0.92))",
            borderColor: hexToRgba(acento, 0.35),
            boxShadow: `0 40px 90px -30px rgba(0,0,0,0.9), 0 0 70px -30px ${hexToRgba(acento, 0.45)}, inset 0 1px 0 ${hexToRgba(acento, 0.18)}`,
          }}
        >
          <div className="px-1 sm:px-4">
            <p className="text-[11px] sm:text-[12px] font-semibold uppercase tracking-[0.3em] text-zinc-400">
              Bienvenido
            </p>
            <h2 className="mt-1.5 text-[26px] sm:text-[31px] font-bold tracking-tight leading-tight text-white">
              Ingresa con tu PIN
            </h2>
            <p className="mt-2 max-w-[19rem] text-[14px] sm:text-[15px] leading-snug text-zinc-400">
              Consulta tu estado de cuenta, reservas y comunicados del conjunto.
            </p>
          </div>

          <form onSubmit={handleLogin} className="mt-7 sm:mt-8 space-y-3.5 sm:space-y-4">
            <label className="group flex items-center gap-3 h-[64px] sm:h-[68px] pl-2.5 pr-4 rounded-[20px] sm:rounded-[22px] border border-white/10 bg-black/45 cursor-text transition-all focus-within:border-[color:var(--accent)] focus-within:ring-4 focus-within:ring-[color:var(--accent-ring)]">
              <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white/[0.06] flex items-center justify-center shrink-0 text-zinc-200 transition-colors group-focus-within:text-[color:var(--accent)]">
                <Lock size={21} strokeWidth={1.8} />
              </span>
              <span className="flex flex-col min-w-0 flex-1">
                <span className="text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-300">
                  PIN de acceso
                </span>
                <input
                  type="text"
                  maxLength={8}
                  placeholder="••••"
                  value={pin}
                  autoFocus
                  autoComplete="off"
                  inputMode="text"
                  onChange={(e) => setPin(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())}
                  className="login-input mt-1 w-full bg-transparent border-0 p-0 text-[18px] font-bold tracking-[0.3em] text-white placeholder:tracking-normal placeholder:font-normal placeholder:text-zinc-500 outline-none"
                  required
                />
              </span>
            </label>

            <p className="px-2 text-[12.5px] leading-snug text-zinc-500">
              El PIN puede tener letras y números. Si no lo tienes, pídelo a la administración.
            </p>

            {error && (
              <p role="alert" className="text-rose-300 text-center text-[12px] font-semibold bg-rose-500/10 py-3 rounded-2xl border border-rose-500/20 leading-relaxed px-3">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-[58px] sm:h-[64px] mt-1 rounded-[20px] sm:rounded-[22px] text-[#14110a] font-extrabold uppercase tracking-[0.2em] text-[13px] sm:text-[14px] flex items-center justify-center gap-3 transition-all active:scale-[0.98] hover:brightness-105 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[color:var(--accent-ring)]"
              style={{
                background: `linear-gradient(180deg, color-mix(in srgb, ${acento} 82%, white), ${acento})`,
                boxShadow: `0 18px 40px -14px ${hexToRgba(acento, 0.65)}, inset 0 1px 0 rgba(255,255,255,0.35)`,
              }}
            >
              {loading ? (
                <><Loader2 className="animate-spin" size={22} /> Verificando...</>
              ) : (
                <>
                  <LogIn size={22} strokeWidth={2.2} />
                  Ingresar al portal
                </>
              )}
            </button>
          </form>

          <div className="mt-7 sm:mt-8 pt-5 border-t border-white/[0.07] flex items-center justify-center gap-3 sm:gap-4 text-[12.5px] sm:text-[13px]">
            <span className="flex items-center gap-2 text-zinc-200 shrink-0">
              <ShieldCheck size={18} strokeWidth={1.9} style={{ color: acento }} />
              Acceso seguro
            </span>
            <span className="h-5 w-px bg-white/10 shrink-0" />
            <span className="text-zinc-500 truncate min-w-0">{nombreBreve}</span>
          </div>
        </section>

        <p className="text-center mt-6 text-[12px] text-zinc-500 px-4">
          ¿Problemas para ingresar? Comunícate con la administración del conjunto.
        </p>
      </div>
    </main>
  );
}