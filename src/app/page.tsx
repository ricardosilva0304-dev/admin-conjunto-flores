"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { hexToRgba, nombreVisible, nombreCorto } from "@/lib/utils";

// --- IMPORTACIÓN DE COMPONENTES ---
import Sidebar from "@/components/Sidebar";
import Configuracion from "@/components/Configuracion";
import ZonasComunes from "@/components/ZonasComunes";
import AdminAsamblea from "@/components/asamblea/AdminAsamblea";
import Causacion from "@/components/Causacion";
import Ingresos from "@/components/Ingresos";
import Reportes from "@/components/Reportes";
import Egresos from "@/components/Egresos";
import Presupuesto from "@/components/Presupuesto";
import { PantallaCarga, CargandoInline } from "@/components/ui/PantallaCarga";
import Deudores from "@/components/Deudores";
import Documentos from "@/components/Documentos";
import AdminPortal from "@/components/AdminPortal";
import AppHeader from "@/components/AppHeader";
import { LoginCorner } from "@/components/ui/BrandDecor";

// --- ICONOS ---
import {
  Lock, Loader2, Settings, MapPin, Zap, Landmark,
  Wallet, LogOut, UserCircle2, BarChart3, PiggyBank,
  Info, FolderOpen, Globe, Mail, Eye, EyeOff, ShieldCheck,
  LogIn, Building2,
} from "lucide-react";

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("ingresos");

  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [adminName, setAdminName] = useState("");
  const [userRole, setUserRole] = useState("");

  // El rol "contador" solo ve Cartera, Reportes y Presupuesto: si entra a otra sección, lo llevamos a Cartera.
  useEffect(() => {
    if (userRole === "contador" && !["deudores", "reportes", "presupuesto"].includes(activeTab)) {
      setActiveTab("deudores");
    }
  }, [userRole, activeTab]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { config, loading: configCargando, actualizarLocal } = useConfigGlobal();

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
    const nombre = sectionMeta[activeTab]?.label || activeTab;
    document.title = config.nombreConjunto ? `${nombre} · ${config.nombreConjunto}` : nombre;
  }, [activeTab, isLoggedIn, config.nombreConjunto]);

  // Globitos del menú: pagos reportados por revisar, reservas por aprobar, poderes y votaciones de asamblea
  const [badges, setBadges] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!isLoggedIn || userRole !== "admin") return;
    let vivo = true;
    const contar = async () => {
      const head = { count: "exact" as const, head: true };
      const [pagos, reservas, asm, poderes, palabra] = await Promise.all([
        supabase.from("pagos_reportados").select("id", head).eq("estado", "PENDIENTE"),
        supabase.from("reservas").select("id", head).eq("estado", "Pendiente"),
        supabase.from("asambleas").select("id", head).eq("estado", "EN_CURSO"),
        supabase.from("asamblea_poderes").select("id", head).eq("estado", "PENDIENTE"),
        supabase.from("asamblea_intervenciones").select("id", head).eq("estado", "PENDIENTE"),
      ]);
      if (!vivo) return;
      setBadges({
        portal: pagos.count ?? 0,
        zonas: reservas.count ?? 0,
        asamblea: (poderes.count ?? 0) + (palabra.count ?? 0) + (asm.count ? 1 : 0),
      });
    };
    contar();
    const t = setInterval(() => { if (document.visibilityState === "visible") contar(); }, 45000);
    return () => { vivo = false; clearInterval(t); };
  }, [isLoggedIn, userRole, activeTab]);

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
      setActiveTab("ingresos");
      setIsSidebarOpen(false);
    }
  };

  const sectionMeta: any = {
    ingresos: { label: "Caja de Ingresos", labelShort: "Ingresos", icon: <Wallet size={20} strokeWidth={2.5} /> },
    causacion: { label: "Causación Mensual", labelShort: "Causación", icon: <Zap size={20} strokeWidth={2.5} /> },
    egresos: { label: "Gestión de Gastos", labelShort: "Egresos", icon: <LogOut size={20} strokeWidth={2.5} /> },
    presupuesto: { label: "Presupuesto Anual", labelShort: "Presupuesto", icon: <PiggyBank size={20} strokeWidth={2.5} /> },
    deudores: { label: "Control Cartera", labelShort: "Cartera", icon: <UserCircle2 size={20} strokeWidth={2.5} /> },
    documentos: { label: "Documentos", labelShort: "Docs", icon: <FolderOpen size={20} strokeWidth={2.5} /> },
    zonas: { label: "Reservas Áreas", labelShort: "Zonas", icon: <MapPin size={20} strokeWidth={2.5} /> },
    asamblea: { label: "Asambleas", labelShort: "Asamblea", icon: <Landmark size={20} strokeWidth={2.5} /> },
    reportes: { label: "Reporte Mensual", labelShort: "Reportes", icon: <BarChart3 size={20} strokeWidth={2.5} /> },
    config: { label: "Configuración", labelShort: "Config", icon: <Settings size={20} strokeWidth={2.5} /> },
    portal: { label: "Portal Residentes", labelShort: "Portal", icon: <Globe size={20} strokeWidth={2.5} /> },
  };

  const currentMeta = sectionMeta[activeTab] || { label: activeTab, labelShort: activeTab, icon: <Info size={20} /> };

  // ── LOADING inicial ────────────────────────────────────────────────
  if (authLoading) {
    return (
      <PantallaCarga
        acento={config.colorAcento}
        nombreConjunto={config.nombreConjunto}
        configCargando={configCargando}
        mensaje="Verificando tu sesión"
      />
    );
  }

  // ── LOGIN ──────────────────────────────────────────────────────────
  if (!isLoggedIn) {
    const acento = config.colorAcento;
    const nombreMarca = nombreVisible(config.nombreConjunto) || "Panel Administrativo";
    const nombreBreve = nombreCorto(config.nombreConjunto) || nombreMarca;

    return (
      <main
        className="relative min-h-dvh w-full overflow-hidden bg-[#0a0905] text-white font-sans flex items-center justify-center px-4 py-10 sm:px-6"
        style={{
          ["--accent" as string]: acento,
          ["--accent-ring" as string]: hexToRgba(acento, 0.16),
        }}
      >
        {/* Fondo: resplandor superior + brillos en las esquinas inferiores */}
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
              <Building2 className="text-[#14110a] w-9 h-9 sm:w-11 sm:h-11" strokeWidth={1.8} />
            </div>
            <h1 className="mt-5 sm:mt-6 text-[46px] sm:text-[58px] font-extrabold italic tracking-tight leading-none">
              ADMIN<span style={{ color: acento }}>.</span>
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
                Inicia sesión
              </h2>
              <p className="mt-2 max-w-[19rem] text-[14px] sm:text-[15px] leading-snug text-zinc-400">
                Accede al sistema para gestionar la información de la copropiedad.
              </p>
            </div>

            <form onSubmit={handleLogin} className="mt-7 sm:mt-8 space-y-3.5 sm:space-y-4">
              {/* Correo */}
              <label className="group flex items-center gap-3 h-[64px] sm:h-[68px] pl-2.5 pr-4 rounded-[20px] sm:rounded-[22px] border border-white/10 bg-black/45 cursor-text transition-all focus-within:border-[color:var(--accent)] focus-within:ring-4 focus-within:ring-[color:var(--accent-ring)]">
                <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white/[0.06] flex items-center justify-center shrink-0 text-zinc-200 transition-colors group-focus-within:text-[color:var(--accent)]">
                  <Mail size={21} strokeWidth={1.8} />
                </span>
                <span className="flex flex-col min-w-0 flex-1">
                  <span className="text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-300">
                    Correo electrónico
                  </span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="usuario@correo.com"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    className="login-input mt-1 w-full bg-transparent border-0 p-0 text-[16px] text-white placeholder:text-zinc-500 outline-none"
                  />
                </span>
              </label>

              {/* Clave */}
              <label className="group flex items-center gap-3 h-[64px] sm:h-[68px] pl-2.5 pr-3 rounded-[20px] sm:rounded-[22px] border border-white/10 bg-black/45 cursor-text transition-all focus-within:border-[color:var(--accent)] focus-within:ring-4 focus-within:ring-[color:var(--accent-ring)]">
                <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white/[0.06] flex items-center justify-center shrink-0 text-zinc-200 transition-colors group-focus-within:text-[color:var(--accent)]">
                  <Lock size={21} strokeWidth={1.8} />
                </span>
                <span className="flex flex-col min-w-0 flex-1">
                  <span className="text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-300">
                    Clave de acceso
                  </span>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="login-input mt-1 w-full bg-transparent border-0 p-0 text-[16px] text-white placeholder:text-zinc-500 outline-none"
                  />
                </span>
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="shrink-0 w-10 h-10 flex items-center justify-center rounded-xl text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]"
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? <EyeOff size={21} strokeWidth={1.8} /> : <Eye size={21} strokeWidth={1.8} />}
                </button>
              </label>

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
                  <Loader2 className="animate-spin" size={22} />
                ) : (
                  <>
                    <LogIn size={22} strokeWidth={2.2} />
                    Iniciar sesión
                  </>
                )}
              </button>
            </form>

            {/* Pie de la tarjeta */}
            <div className="mt-7 sm:mt-8 pt-5 border-t border-white/[0.07] flex items-center justify-center gap-3 sm:gap-4 text-[12.5px] sm:text-[13px]">
              <span className="flex items-center gap-2 text-zinc-200 shrink-0">
                <ShieldCheck size={18} strokeWidth={1.9} style={{ color: acento }} />
                Acceso seguro
              </span>
              <span className="h-5 w-px bg-white/10 shrink-0" />
              <span className="text-zinc-500 truncate min-w-0">{nombreBreve}</span>
            </div>
          </section>

          {/* Acceso al portal de residentes */}
          <p className="text-center mt-6 text-[12px] text-zinc-500 px-4">
            ¿Eres residente?{" "}
            <a href="/portal" className="font-semibold hover:underline transition-colors" style={{ color: acento }}>
              Ir al portal de residentes
            </a>
          </p>
        </div>
      </main>
    );
  }

  // ── DASHBOARD ─────────────────────────────────────────────────────
  return (
    <div className="flex h-dvh bg-[#F8FAFC] overflow-hidden font-sans text-slate-900">

      <Sidebar
        activeTab={activeTab}
        setActiveTab={(t: string) => { setActiveTab(t); setIsSidebarOpen(false); }}
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
        onLogout={handleLogout}
        role={userRole}
        badges={badges}
        colorAcento={config.colorAcento}
        nombreConjunto={config.nombreConjunto}
      />

      <main className="flex-1 overflow-y-auto relative scroll-smooth flex flex-col min-w-0">

        {/* ── HEADER ────────────────────────────────────────────── */}
        <AppHeader
          titulo={currentMeta.label}
          tituloCorto={currentMeta.labelShort}
          nombreConjunto={config.nombreConjunto}
          colorAcento={config.colorAcento}
          onOpenMenu={() => setIsSidebarOpen(true)}
          onNavigate={(tab) => setActiveTab(tab)}
        />

        {/* ── CONTENIDO ─────────────────────────────────────────── */}
        <div
          className="flex-1 w-full animate-in fade-in duration-1000 p-3 sm:p-5 md:p-8"
        >

          {activeTab === "ingresos" && <Ingresos role={userRole} />}
          {activeTab === "causacion" && <Causacion role={userRole} />}
          {activeTab === "egresos" && <Egresos role={userRole} />}
          {activeTab === "presupuesto" && <Presupuesto role={userRole} />}
          {activeTab === "deudores" && <Deudores role={userRole} />}
          {activeTab === "documentos" && <Documentos role={userRole} />}
          {activeTab === "zonas" && <ZonasComunes />}
          {activeTab === "asamblea" && userRole === "admin" && <AdminAsamblea />}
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
          {activeTab === "portal" && <AdminPortal onNavigate={setActiveTab} />}

          {!sectionMeta[activeTab] && (
            <div className="flex flex-col items-center justify-center py-40">
              <CargandoInline acento={config.colorAcento} mensaje="Cargando sección" />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}