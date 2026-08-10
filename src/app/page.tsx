"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useConfigGlobal, LOGO_GENERICO } from "@/lib/useConfigGlobal";
import { hexToRgba } from "@/lib/utils";

// --- IMPORTACIÓN DE COMPONENTES ---
import Sidebar from "@/components/Sidebar";
import Configuracion from "@/components/Configuracion";
import ZonasComunes from "@/components/ZonasComunes";
import Causacion from "@/components/Causacion";
import Ingresos from "@/components/Ingresos";
import HistorialRecibos from "@/components/HistorialRecibos";
import Resumen from "@/components/Resumen";
import Reportes from "@/components/Reportes";
import Egresos from "@/components/Egresos";
import Deudores from "@/components/Deudores";
import Documentos from "@/components/Documentos";
import AdminPortal from "@/components/AdminPortal";
import GlobalSearch from "@/components/GlobalSearch";

// --- ICONOS ---
import {
  Lock, Fingerprint, Loader2,
  LayoutDashboard, Settings, Users, MapPin, Zap,
  PieChart, Wallet, LogOut, UserCircle2, BarChart3, Receipt,
  Menu, Info, FolderOpen, Globe, Mail, Eye, EyeOff, ShieldCheck,
} from "lucide-react";

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("resumen");

  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [adminName, setAdminName] = useState("");
  const [currentTime, setCurrentTime] = useState(new Date());
  const [userRole, setUserRole] = useState("");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { config, actualizarLocal } = useConfigGlobal();

  // ── RESTAURAR SESIÓN AL RECARGAR ──────────────────────────────────────────
  useEffect(() => {
    const restoreSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();

      if (session?.user) {
        const { data: profileData } = await supabase
          .from("perfiles_admin")
          .select("nombre, rol")
          .eq("auth_user_id", session.user.id)
          .single();

        if (profileData) {
          setAdminName(profileData.nombre);
          setUserRole(profileData.rol);
          setIsLoggedIn(true);
        }
      }

      setAuthLoading(false);
    };

    restoreSession();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const nombre = sectionMeta[activeTab]?.label || activeTab;
    document.title = `${nombre} · Parque de las Flores`;
  }, [activeTab, isLoggedIn]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: correo,
        password: password,
      });

      if (authError || !authData.user) {
        setError("El correo o la contraseña son incorrectos.");
        return;
      }

      const { data: profileData, error: profileError } = await supabase
        .from("perfiles_admin")
        .select("nombre, rol")
        .eq("auth_user_id", authData.user.id)
        .single();

      if (profileError || !profileData) {
        setError("El usuario no tiene un perfil asignado en la base de datos.");
        await supabase.auth.signOut();
        return;
      }

      setAdminName(profileData.nombre);
      setUserRole(profileData.rol);
      setIsLoggedIn(true);

    } catch {
      setError("Error de conexión.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    if (confirm("¿Estás segura de que deseas cerrar sesión?")) {
      await supabase.auth.signOut();
      setIsLoggedIn(false);
      setAdminName("");
      setUserRole("");
      setActiveTab("resumen");
      setIsSidebarOpen(false);
    }
  };

  const sectionMeta: any = {
    resumen: { label: "Panel Principal", labelShort: "Dashboard", icon: <LayoutDashboard size={20} strokeWidth={2.5} /> },
    ingresos: { label: "Caja de Ingresos", labelShort: "Ingresos", icon: <Wallet size={20} strokeWidth={2.5} /> },
    recibos: { label: "Historial Recibos", labelShort: "Recibos", icon: <Receipt size={20} strokeWidth={2.5} /> },
    causacion: { label: "Causación Mensual", labelShort: "Causación", icon: <Zap size={20} strokeWidth={2.5} /> },
    egresos: { label: "Gestión de Gastos", labelShort: "Egresos", icon: <LogOut size={20} strokeWidth={2.5} /> },
    deudores: { label: "Control Cartera", labelShort: "Cartera", icon: <UserCircle2 size={20} strokeWidth={2.5} /> },
    documentos: { label: "Documentos", labelShort: "Docs", icon: <FolderOpen size={20} strokeWidth={2.5} /> },
    zonas: { label: "Reservas Áreas", labelShort: "Zonas", icon: <MapPin size={20} strokeWidth={2.5} /> },
    reportes: { label: "Reporte Mensual", labelShort: "Reportes", icon: <BarChart3 size={20} strokeWidth={2.5} /> },
    config: { label: "Configuración", labelShort: "Config", icon: <Settings size={20} strokeWidth={2.5} /> },
    portal: { label: "Portal Residentes", labelShort: "Portal", icon: <Globe size={20} strokeWidth={2.5} /> },
  };

  const currentMeta = sectionMeta[activeTab] || { label: activeTab, labelShort: activeTab, icon: <Info size={20} /> };

  // ── LOADING inicial ────────────────────────────────────────────────
  if (authLoading) {
    return (
      <main className="min-h-screen bg-[#09090b] flex items-center justify-center">
        <Loader2 className="animate-spin text-emerald-500" size={32} />
      </main>
    );
  }

  // ── LOGIN ──────────────────────────────────────────────────────────
  if (!isLoggedIn) {
    const acento = config.colorAcento;
    const tieneLogo = config.logoUrl && config.logoUrl !== LOGO_GENERICO;

    return (
      <main
        className="min-h-screen bg-[#09090b] flex items-center justify-center p-5 xs:p-6 relative overflow-hidden font-sans text-white"
        style={{ ["--accent" as any]: acento }}
      >
        {/* Halos de fondo con el color de acento configurado */}
        <div
          className="absolute top-[-15%] left-[-15%] w-[70%] h-[70%] blur-[110px] rounded-full pointer-events-none"
          style={{ backgroundColor: hexToRgba(acento, 0.14) }}
        ></div>
        <div
          className="absolute bottom-[-15%] right-[-15%] w-[70%] h-[70%] blur-[110px] rounded-full pointer-events-none"
          style={{ backgroundColor: hexToRgba(acento, 0.07) }}
        ></div>
        <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] bg-[size:24px_24px]"></div>

        <div className="w-full max-w-[400px] sm:max-w-[420px] z-10 animate-in fade-in zoom-in-95 duration-700">

          {/* MARCA */}
          <div className="flex flex-col items-center mb-8 sm:mb-10">
            <div
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-[1.5rem] sm:rounded-[2rem] flex items-center justify-center shadow-2xl mb-6 sm:mb-8 rotate-3 transition-all hover:rotate-0 duration-500 overflow-hidden flex-shrink-0"
              style={{
                background: tieneLogo ? "#ffffff" : `linear-gradient(135deg, ${acento}, ${hexToRgba(acento, 0.55)})`,
                boxShadow: `0 20px 45px -12px ${hexToRgba(acento, 0.4)}`,
              }}
            >
              {tieneLogo ? (
                <img src={config.logoUrl} alt="Logo" className="w-full h-full object-contain p-2.5" />
              ) : (
                <Fingerprint className="text-black" size={34} strokeWidth={2.5} />
              )}
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tighter mb-2 italic text-center leading-none">
              ADMIN.
            </h1>
            <p className="text-zinc-500 font-bold uppercase text-[9px] sm:text-[10px] tracking-[0.3em] sm:tracking-[0.4em] text-center px-2 leading-relaxed">
              {config.nombreConjunto || "Panel Administrativo"}
            </p>
          </div>

          {/* TARJETA DE ACCESO */}
          <div className="bg-zinc-900/50 backdrop-blur-2xl border border-white/[0.06] p-6 sm:p-10 rounded-[2rem] sm:rounded-[3rem] shadow-2xl">
            <form onSubmit={handleLogin} className="space-y-5 sm:space-y-6">
              <div className="space-y-2">
                <label className="text-zinc-500 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] ml-1.5">
                  Correo Electrónico
                </label>
                <div className="relative group">
                  <Mail
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600 transition-colors group-focus-within:text-[var(--accent)]"
                    size={19}
                  />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="usuario@correo.com"
                    value={correo}
                    className="w-full bg-black/40 border border-white/[0.06] text-white pl-12 pr-4 py-3.5 sm:py-4 rounded-2xl outline-none font-bold text-sm sm:text-base transition-all focus:border-[var(--accent)] focus:ring-4"
                    style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.12) }}
                    onChange={(e) => setCorreo(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-zinc-500 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] ml-1.5">
                  Clave de Acceso
                </label>
                <div className="relative group">
                  <Lock
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600 transition-colors group-focus-within:text-[var(--accent)]"
                    size={19}
                  />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    className="w-full bg-black/40 border border-white/[0.06] text-white pl-12 pr-12 py-3.5 sm:py-4 rounded-2xl outline-none font-bold text-sm sm:text-base transition-all focus:border-[var(--accent)] focus:ring-4"
                    style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.12) }}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword(v => !v)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-300 transition-colors"
                    aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-rose-400 text-center text-[11px] font-black bg-rose-500/10 py-3.5 sm:py-4 rounded-2xl border border-rose-500/10 leading-relaxed px-3">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full text-black font-black py-4 sm:py-5 rounded-2xl transition-all shadow-xl active:scale-95 disabled:opacity-40 uppercase tracking-widest text-xs flex items-center justify-center gap-2"
                style={{ backgroundColor: acento, boxShadow: `0 20px 35px -12px ${hexToRgba(acento, 0.45)}` }}
              >
                {loading ? <Loader2 className="animate-spin" size={16} /> : <>Iniciar Gestión <ShieldCheck size={15} /></>}
              </button>
            </form>
          </div>

          {/* Link al portal de residentes */}
          <p className="text-center mt-6 text-[11px] text-zinc-600 px-4">
            ¿Eres residente?{" "}
            <a href="/portal" className="font-bold hover:underline transition-colors" style={{ color: acento }}>
              Ir al portal de residentes →
            </a>
          </p>
        </div>
      </main>
    );
  }

  // ── DASHBOARD ─────────────────────────────────────────────────────
  return (
    <div className="flex h-screen bg-[#F8FAFC] overflow-hidden font-sans text-slate-900">

      <Sidebar
        activeTab={activeTab}
        setActiveTab={(t: string) => { setActiveTab(t); setIsSidebarOpen(false); }}
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
        onLogout={handleLogout}
        role={userRole}
        colorAcento={config.colorAcento}
        logoUrl={config.logoUrl}
        nombreConjunto={config.nombreConjunto}
      />

      <main className="flex-1 overflow-y-auto relative scroll-smooth flex flex-col min-w-0">

        {/* ── HEADER ────────────────────────────────────────────── */}
        <header className="sticky top-0 bg-black z-50 px-3 py-2.5 md:px-8 md:py-3">
          <div className="flex items-center justify-between gap-2">

            {/* IZQUIERDA: Hamburger + Sección */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                onClick={() => setIsSidebarOpen(true)}
                className="md:hidden flex-shrink-0 p-2 text-white/60 hover:text-white hover:bg-white/10 rounded-xl active:scale-95 transition-all"
              >
                <Menu size={18} strokeWidth={2.5} />
              </button>

              <div
                className="hidden sm:flex w-8 h-8 md:w-9 md:h-9 rounded-xl items-center justify-center flex-shrink-0"
                style={{ backgroundColor: "rgba(255,255,255,0.1)", color: config.colorAcento }}
              >
                {currentMeta.icon}
              </div>

              <div className="flex flex-col min-w-0">
                <span className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em] leading-none mb-0.5 hidden sm:block">
                  Plataforma de Gestión
                </span>
                <h1 className="font-black tracking-tight leading-none text-white truncate text-base sm:text-lg">
                  <span className="sm:hidden">{currentMeta.labelShort}</span>
                  <span className="hidden sm:inline">{currentMeta.label}</span>
                  <span
                    className="inline-block w-1.5 h-1.5 rounded-full animate-pulse ml-2 align-middle"
                    style={{ backgroundColor: config.colorAcento }}
                  />
                </h1>
              </div>
            </div>

            {/* DERECHA: Búsqueda global + Reloj + Fecha */}
            <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">

              {/* ── BÚSQUEDA GLOBAL ── */}
              <GlobalSearch onNavigate={(tab) => setActiveTab(tab)} />

              {/* Hora */}
              <div className="flex items-baseline gap-0.5">
                <span className="font-black tabular-nums tracking-tighter text-lg md:text-2xl text-white">
                  {currentTime.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false })}
                </span>
                <span className="text-[10px] md:text-xs font-bold tabular-nums ml-0.5" style={{ color: config.colorAcento }}>
                  {currentTime.getSeconds().toString().padStart(2, '0')}
                </span>
              </div>

              {/* Fecha — bloque tipo hoja de calendario de escritorio */}
              <div className="hidden sm:flex items-center gap-2 pl-3 md:pl-4 border-l border-white/10">
                <div className="flex flex-col items-center rounded-lg overflow-hidden border border-white/10 shadow-sm leading-none shrink-0">
                  <div
                    className="w-9 text-center text-[7px] font-black uppercase py-0.5 tracking-wider"
                    style={{ backgroundColor: config.colorAcento, color: "#000" }}
                  >
                    {currentTime.toLocaleDateString('es-CO', { month: 'short' }).replace('.', '')}
                  </div>
                  <div className="w-9 text-center text-[13px] font-black text-white py-1 bg-white/5">
                    {currentTime.getDate().toString().padStart(2, '0')}
                  </div>
                </div>
                <div className="flex flex-col leading-none">
                  <span className="text-[10px] font-black text-white uppercase tracking-wide">
                    {currentTime.toLocaleDateString('es-CO', { weekday: 'long' })}
                  </span>
                  <span className="text-[9px] font-bold text-white/35 uppercase tracking-wide mt-1">
                    {currentTime.getFullYear()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* ── CONTENIDO ─────────────────────────────────────────── */}
        <div className="flex-1 p-3 sm:p-6 md:p-12 max-w-[1400px] w-full mx-auto animate-in fade-in duration-1000">

          {activeTab === "resumen" && <Resumen adminName={adminName} goToDeudores={() => setActiveTab("deudores")} />}
          {activeTab === "ingresos" && <Ingresos role={userRole} />}
          {activeTab === "recibos" && <HistorialRecibos />}
          {activeTab === "causacion" && <Causacion role={userRole} />}
          {activeTab === "egresos" && <Egresos role={userRole} />}
          {activeTab === "deudores" && <Deudores role={userRole} />}
          {activeTab === "documentos" && <Documentos role={userRole} />}
          {activeTab === "zonas" && <ZonasComunes />}
          {activeTab === "reportes" && <Reportes />}
          {activeTab === "config" && (
            <Configuracion
              role={userRole}
              adminName={adminName}
              onConfigChange={actualizarLocal}
              onAdminNameChange={setAdminName}
              onLogout={handleLogout}
            />
          )}
          {activeTab === "portal" && <AdminPortal />}

          {!sectionMeta[activeTab] && (
            <div className="flex flex-col items-center justify-center py-40 opacity-20">
              <Loader2 className="animate-spin text-slate-500" size={60} />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}