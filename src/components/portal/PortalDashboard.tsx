"use client";
import { useState, useEffect, useRef, cloneElement } from "react";
import { usePortal } from "./PortalContext";
import PortalEstadoCuenta from "./PortalEstadoCuenta";
import PortalReservas from "./PortalReservas";
import PortalPQRS from "./PortalPQRS";
import PortalComunicados from "./PortalComunicados";
import PortalConfiguracion from "./PortalConfiguracion";
import PortalAsamblea from "./PortalAsamblea";
import PortalNotificaciones from "./PortalNotificaciones";
import { supabase } from "@/lib/supabase";
import { FONDO_HERO, textoSobre } from "./PortalUI";
import { SidebarBottomDecor, HeaderSeam, HeaderCornerMobile, HeaderLeaves } from "../ui/BrandDecor";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { hexToRgba, nombreVisible, nombreCorto, partirNombre } from "@/lib/utils";
import {
  Flower2, LogOut, FileText, CalendarCheck, ChevronRight,
  MessageSquarePlus, Megaphone, Home, Settings, Clock, Landmark,
} from "lucide-react";

type Tab = "cuenta" | "reservas" | "pqrs" | "comunicados" | "asamblea" | "configuracion";

const NAV_ITEMS: { id: Tab; label: string; shortLabel: string; icon: React.ReactElement<{ size?: number }> }[] = [
  { id: "cuenta", label: "Mi cuenta", shortLabel: "Cuenta", icon: <FileText size={22} /> },
  { id: "reservas", label: "Reservas", shortLabel: "Reservas", icon: <CalendarCheck size={22} /> },
  { id: "pqrs", label: "PQRS", shortLabel: "PQRS", icon: <MessageSquarePlus size={22} /> },
  { id: "comunicados", label: "Comunicados", shortLabel: "Avisos", icon: <Megaphone size={22} /> },
  { id: "configuracion", label: "Configuración", shortLabel: "Ajustes", icon: <Settings size={22} /> },
];

// La pestaña "Asamblea" solo aparece mientras hay una asamblea convocada, en curso o recién terminada.
const NAV_ASAMBLEA = { id: "asamblea" as Tab, label: "Asamblea", shortLabel: "Asamblea", icon: <Landmark size={22} /> };

// Encabezado del portal: réplica del AppHeader del panel de administración
// (mismo fondo, hojas, título con línea de acento, reloj y hoja de calendario),
// sin el buscador global ni el botón de menú (en celular el menú es la barra inferior).
// El reloj vive aquí para que el segundero no re-renderice todo el portal.
function PortalTopbar({ titulo, tituloCorto, nombreConjunto, colorAcento, unidad, onLogout, onNavigate }: {
  titulo: string; tituloCorto: string; nombreConjunto?: string; colorAcento: string; unidad: string; onLogout: () => void; onNavigate: (tab: string) => void;
}) {
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const hora = now.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: false });
  const segundos = now.getSeconds().toString().padStart(2, "0");
  const mes = now.toLocaleDateString("es-CO", { month: "short" }).replace(".", "");
  const dia = now.getDate().toString().padStart(2, "0");
  const diaSemana = now.toLocaleDateString("es-CO", { weekday: "long" });
  const anio = now.getFullYear();

  const nombreLargo = nombreVisible(nombreConjunto) || "Parque de las Flores";
  const nombreBreve = nombreCorto(nombreConjunto) || nombreLargo;

  return (
    <header className="relative z-50 shrink-0">
      <div className="relative overflow-hidden shadow-[0_10px_30px_-12px_rgba(15,23,42,0.5)]" style={{ background: FONDO_HERO }}>
        {/* Decoración — escritorio */}
        <div
          aria-hidden="true"
          className="hidden md:block absolute left-0 inset-y-0 w-32 pointer-events-none"
          style={{ background: "linear-gradient(90deg, #0e141c 0%, rgba(14,20,28,0.7) 40%, rgba(14,20,28,0) 100%)" }}
        />
        <HeaderSeam color={colorAcento} className="hidden md:block absolute left-0 top-0 h-full w-[130px]" />
        <HeaderLeaves color={colorAcento} className="hidden xl:block absolute bottom-0 right-[260px] h-full w-40 opacity-60" />

        {/* Decoración — celular / tablet */}
        <HeaderCornerMobile color={colorAcento} className="md:hidden absolute left-0 bottom-0 h-full w-[120px]" />
        <HeaderLeaves color={colorAcento} className="xl:hidden absolute bottom-0 right-0 h-full w-20 opacity-60" />

        <div className="relative flex items-center gap-2.5 min-[400px]:gap-3 h-[62px] md:h-[84px] pl-4 pr-3 min-[400px]:pr-4 md:pl-[132px] md:pr-8">

          {/* Título */}
          <div className="flex-1 min-w-0">
            <p className="truncate text-[8.5px] min-[400px]:text-[9.5px] md:text-[10px] font-semibold uppercase tracking-[0.14em] min-[400px]:tracking-[0.18em] xl:tracking-[0.24em] leading-none text-slate-400">
              <span className="md:hidden">{unidad} · {nombreBreve}</span>
              <span className="hidden md:inline xl:hidden">{nombreBreve} · Portal</span>
              <span className="hidden xl:inline">{nombreLargo} · Portal de residentes</span>
            </p>
            <h1 className="mt-1 flex items-center min-w-0 text-white font-bold tracking-normal leading-[1.3] text-[16px] min-[400px]:text-[18px] md:text-[22px]">
              <span className="truncate py-0.5">
                <span className="min-[380px]:hidden">{tituloCorto}</span>
                <span className="hidden min-[380px]:inline">{titulo}</span>
              </span>
              <span className="xl:hidden shrink-0 ml-2.5 w-1.5 h-1.5 rounded-full" style={{ backgroundColor: colorAcento }} />
              <span className="hidden xl:flex shrink-0 items-center ml-4" aria-hidden="true">
                <span className="w-7 h-[2px] rounded-full" style={{ backgroundColor: colorAcento }} />
                <span className="w-1.5 h-1.5 rounded-full -ml-0.5" style={{ backgroundColor: colorAcento }} />
                <span className="w-14 h-[2px] ml-0.5 rounded-full" style={{ background: `linear-gradient(90deg, ${hexToRgba(colorAcento, 0.35)}, transparent)` }} />
              </span>
            </h1>
          </div>

          {/* Divisor */}
          <span className="hidden min-[400px]:block shrink-0 w-px h-9 md:h-10 bg-white/10" />

          {/* Hora */}
          <div className="flex shrink-0 items-center gap-2" suppressHydrationWarning>
            <Clock size={22} strokeWidth={2} className="hidden min-[400px]:block md:w-6 md:h-6" style={{ color: colorAcento }} />
            <div className="flex items-baseline gap-1 text-white">
              <span className="text-[15px] min-[400px]:text-[17px] md:text-[22px] font-bold tabular-nums tracking-tight leading-none">{hora}</span>
              <span className="text-[10px] md:text-[12px] font-semibold tabular-nums leading-none" style={{ color: colorAcento }}>{segundos}</span>
            </div>
          </div>

          {/* Fecha: hoja de calendario */}
          <div className="flex shrink-0 items-center gap-2.5" suppressHydrationWarning>
            <div className="rounded-xl bg-white/[0.06] ring-1 ring-white/[0.07] p-[3px] md:p-1">
              <div className="w-8 md:w-10 overflow-hidden rounded-lg text-center leading-none shadow-sm">
                <div
                  className="py-[3px] text-[7.5px] md:text-[8.5px] font-extrabold uppercase tracking-wider"
                  style={{ backgroundColor: colorAcento, color: textoSobre(colorAcento) }}
                >
                  {mes}
                </div>
                <div className="bg-white py-1 md:py-1.5 text-[13px] md:text-[17px] font-extrabold text-slate-900">{dia}</div>
              </div>
            </div>
            <div className="hidden min-[520px]:flex flex-col leading-none">
              <span className="text-[11px] md:text-[12px] font-semibold uppercase tracking-[0.12em] text-slate-300">
                <span className="xl:hidden">{diaSemana.slice(0, 3)} ·</span>
                <span className="hidden xl:inline">{diaSemana}</span>
              </span>
              <span className="mt-1.5 text-[11px] md:text-[12px] font-medium tracking-[0.1em] text-slate-500">{anio}</span>
            </div>
          </div>

          {/* Notificaciones */}
          <PortalNotificaciones onNavigate={onNavigate} />

          {/* Cerrar sesión (solo celular: en PC está en el menú lateral) */}
          <button
            onClick={onLogout}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            className="md:hidden shrink-0 w-10 h-10 flex items-center justify-center rounded-xl text-slate-300 hover:text-rose-300 hover:bg-white/10 active:scale-95 transition-all"
          >
            <LogOut size={20} />
          </button>
        </div>
      </div>
    </header>
  );
}

export default function PortalDashboard() {
  const { residente, logout, tema, colorAcento, token } = usePortal();
  const { config } = useConfigGlobal();
  const [activeTab, setActiveTab] = useState<Tab>("cuenta");
  const mainRef = useRef<HTMLElement>(null);
  const [asm, setAsm] = useState<{ hay: boolean; votacion_abierta: boolean }>({ hay: false, votacion_abierta: false });

  // ¿Hay una asamblea vigente? (muestra la pestaña y avisa si hay votación abierta)
  useEffect(() => {
    if (!token) return;
    let vivo = true;
    const revisar = async () => {
      const { data } = await supabase.rpc("portal_asamblea_vigente", { p_token: token });
      if (vivo && data && !data.error) setAsm({ hay: !!data.hay, votacion_abierta: !!data.votacion_abierta });
    };
    revisar();
    const t = setInterval(() => { if (document.visibilityState === "visible") revisar(); }, asm.votacion_abierta ? 10000 : 30000);
    return () => { vivo = false; clearInterval(t); };
  }, [token, asm.votacion_abierta]);

  const navItems = asm.hay
    ? [...NAV_ITEMS.slice(0, NAV_ITEMS.length - 1), NAV_ASAMBLEA, NAV_ITEMS[NAV_ITEMS.length - 1]]
    : NAV_ITEMS;
  // Si la pestaña desaparece mientras está abierta, se vuelve a "Mi cuenta"
  useEffect(() => { if (!asm.hay && activeTab === "asamblea") setActiveTab("cuenta"); }, [asm.hay, activeTab]);

  // Al cambiar de sección se vuelve al inicio de la página
  useEffect(() => { mainRef.current?.scrollTo({ top: 0 }); }, [activeTab]);

  if (!residente) return null;

  const unidad = `T${residente.torre.slice(-1)}-${residente.apartamento}`;
  const acento = colorAcento;
  const txtAcento = textoSobre(acento);
  const nombreMarca = nombreVisible(config.nombreConjunto) || "Parque de las Flores";
  const lineasNombre = partirNombre(config.nombreConjunto || nombreMarca);
  const seccionActual = navItems.find((i) => i.id === activeTab) ?? navItems[0];
  const irA = (tab: string) => { if (navItems.some(i => i.id === tab)) setActiveTab(tab as Tab); };

  const handleLogout = () => { if (confirm("¿Cerrar sesión del portal?")) logout(); };

  return (
    <div
      data-portal-theme={tema}
      style={{ ["--portal-accent" as any]: acento }}
      className="flex h-[100dvh] bg-[var(--portal-bg)] overflow-hidden"
    >
      {/* ── MENÚ LATERAL (solo PC): mismo diseño que el sidebar del panel de administración ── */}
      <aside
        className="hidden md:flex w-[288px] shrink-0 flex-col overflow-hidden border-r border-white/[0.06] shadow-[0_0_40px_-10px_rgba(2,6,23,0.6)]"
        style={{ background: "linear-gradient(180deg, #0e141c 0%, #0b1017 100%)" }}
      >
        {/* Encabezado del menú */}
        <div className="relative shrink-0 h-[84px] flex items-center px-5 border-b border-white/[0.07] overflow-hidden">
          <div className="relative flex items-center gap-3.5 min-w-0 w-full">
            <div
              className="w-[48px] h-[48px] rounded-2xl flex items-center justify-center shrink-0"
              style={{
                background: `linear-gradient(160deg, color-mix(in srgb, ${acento} 78%, white), ${acento})`,
                boxShadow: `0 10px 24px -10px ${hexToRgba(acento, 0.65)}`,
              }}
            >
              <Flower2 size={24} strokeWidth={2} className="text-[#14110a]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-white text-[18px] font-extrabold tracking-tight leading-none">
                PORTAL<span style={{ color: acento }}>.</span>
              </h1>
              <p className="mt-1.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] leading-[1.5] text-[#7f8ea6]">
                {lineasNombre.map((linea, i) => (
                  <span key={i} className="block">{linea}</span>
                ))}
              </p>
            </div>
          </div>
        </div>

        {/* Navegación */}
        <nav className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-3.5 pt-6 pb-3">
          <p className="px-1 pb-3 text-[12px] font-bold uppercase tracking-[0.2em] text-[#7f8ea6]">Menú</p>
          <ul className="space-y-1">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <li key={item.id} className="relative">
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute -left-[9px] top-1/2 -translate-y-1/2 h-9 w-[4px] rounded-full"
                      style={{ backgroundColor: acento, boxShadow: `0 0 12px ${hexToRgba(acento, 0.6)}` }}
                    />
                  )}
                  <button
                    onClick={() => setActiveTab(item.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={`
                      group w-full flex items-center gap-3.5 p-1.5 pr-3.5 rounded-2xl border text-left
                      transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2
                      ${isActive ? "" : "border-transparent hover:bg-white/[0.035]"}
                    `}
                    style={
                      isActive
                        ? {
                          background: `linear-gradient(90deg, ${hexToRgba(acento, 0.22)}, ${hexToRgba(acento, 0.07)})`,
                          borderColor: hexToRgba(acento, 0.38),
                          ["--tw-ring-color" as string]: hexToRgba(acento, 0.5),
                        }
                        : { ["--tw-ring-color" as string]: hexToRgba(acento, 0.5) }
                    }
                  >
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${isActive ? "" : "bg-white/[0.06] border-white/[0.04] text-[#d3d9e3] group-hover:text-white"}`}
                      style={isActive
                        ? { backgroundColor: hexToRgba(acento, 0.24), borderColor: hexToRgba(acento, 0.3), color: acento }
                        : undefined}
                    >
                      {cloneElement(item.icon, { size: 19 })}
                    </span>
                    <span className={`flex-1 min-w-0 truncate text-[15px] ${isActive ? "font-semibold text-white" : "font-medium text-[#d9dee7]"}`}>
                      {item.label}
                    </span>
                    {item.id === "asamblea" && asm.votacion_abierta && (
                      <span className="shrink-0 text-[10px] font-extrabold uppercase tracking-wide px-2 py-1 rounded-full animate-pulse" style={{ backgroundColor: acento, color: txtAcento }}>Vota</span>
                    )}
                    <ChevronRight
                      size={17}
                      strokeWidth={2}
                      className={`shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 ${isActive ? "" : "text-[#6d7a8e]"}`}
                      style={isActive ? { color: acento } : undefined}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Unidad del residente */}
        <div className="shrink-0 px-3.5 pb-3.5">
          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.04] p-3.5 flex items-center gap-3">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: hexToRgba(acento, 0.2), color: acento }}
            >
              <Home size={18} />
            </span>
            <div className="min-w-0">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#7f8ea6]">Tu unidad</p>
              <p className="text-white font-extrabold text-base leading-tight truncate">{unidad}</p>
              <p className="text-xs font-medium text-[#7f8ea6] truncate">{residente.nombre}</p>
            </div>
          </div>
        </div>

        {/* Cerrar sesión */}
        <div className="relative shrink-0 border-t border-white/[0.07] px-3.5 py-3.5 overflow-hidden">
          <SidebarBottomDecor color={acento} className="absolute bottom-0 right-0 w-[200px] h-auto opacity-90" />
          <button
            onClick={handleLogout}
            className="group relative w-full flex items-center gap-3.5 p-1.5 pr-3.5 rounded-2xl text-left transition-colors hover:bg-white/[0.035] focus-visible:outline-none focus-visible:ring-2"
            style={{ ["--tw-ring-color" as string]: hexToRgba(acento, 0.5) }}
          >
            <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-white/[0.06] border border-white/[0.04] text-[#d3d9e3] transition-colors group-hover:text-rose-300">
              <LogOut size={19} strokeWidth={1.9} />
            </span>
            <span className="text-[15px] font-medium text-[#d9dee7]">Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* ── COLUMNA PRINCIPAL ── */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col">

        {/* ENCABEZADO — mismo diseño que el AppHeader del panel de administración */}
        <PortalTopbar
          titulo={seccionActual.label}
          tituloCorto={seccionActual.shortLabel}
          nombreConjunto={config.nombreConjunto}
          colorAcento={acento}
          unidad={unidad}
          onLogout={handleLogout}
          onNavigate={irA}
        />

        {/* ── CONTENIDO ── */}
        <main ref={mainRef} className="flex-1 min-h-0 overflow-y-auto">
          <div className="p-4 sm:p-6 md:p-8 max-w-3xl md:max-w-none w-full mx-auto pb-28 md:pb-10">
            {activeTab === "cuenta" && <PortalEstadoCuenta />}
            {activeTab === "reservas" && <PortalReservas />}
            {activeTab === "pqrs" && <PortalPQRS />}
            {activeTab === "comunicados" && <PortalComunicados />}
            {activeTab === "asamblea" && <PortalAsamblea onNavigate={irA} />}
            {activeTab === "configuracion" && <PortalConfiguracion />}
          </div>
        </main>

        {/* ── BARRA INFERIOR (móvil): único menú en pantallas pequeñas ── */}
        <nav className="md:hidden shrink-0 bg-[var(--portal-card)]/95 backdrop-blur-md border-t border-[var(--portal-border-strong)] px-1.5 pt-2 pb-1 flex safe-area-bottom z-40">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? "page" : undefined}
                className="flex-1 flex flex-col items-center gap-1 py-1 px-0.5 rounded-2xl transition-all active:scale-95"
              >
                <span
                  className="relative flex items-center justify-center w-12 h-9 rounded-2xl transition-all"
                  style={isActive
                    ? { backgroundColor: acento, color: txtAcento }
                    : { color: "var(--portal-text-faint)" }}
                >
                  {item.icon}
                  {item.id === "asamblea" && asm.votacion_abierta && <span className="absolute top-0.5 right-1.5 w-2.5 h-2.5 rounded-full animate-pulse ring-2 ring-[var(--portal-card)]" style={{ backgroundColor: "#f43f5e" }} />}
                </span>
                <span
                  className="text-xs leading-none"
                  style={isActive
                    ? { color: "var(--portal-text)", fontWeight: 800 }
                    : { color: "var(--portal-text-faint)", fontWeight: 600 }}
                >
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}