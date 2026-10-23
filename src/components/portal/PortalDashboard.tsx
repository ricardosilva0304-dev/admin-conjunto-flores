"use client";
import { useState, useEffect, useRef, cloneElement } from "react";
import { usePortal } from "./PortalContext";
import PortalEstadoCuenta from "./PortalEstadoCuenta";
import PortalReservas from "./PortalReservas";
import PortalPQRS from "./PortalPQRS";
import PortalComunicados from "./PortalComunicados";
import PortalConfiguracion from "./PortalConfiguracion";
import { HojasMarca, FONDO_HERO, textoSobre } from "./PortalUI";
import { SidebarBottomDecor } from "../ui/BrandDecor";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { hexToRgba, nombreVisible, partirNombre } from "@/lib/utils";
import {
  Flower2, LogOut, FileText, CalendarCheck, ChevronRight,
  MessageSquarePlus, Megaphone, Home, Settings,
} from "lucide-react";

type Tab = "cuenta" | "reservas" | "pqrs" | "comunicados" | "configuracion";

const NAV_ITEMS: { id: Tab; label: string; shortLabel: string; icon: React.ReactElement<{ size?: number }> }[] = [
  { id: "cuenta", label: "Mi cuenta", shortLabel: "Cuenta", icon: <FileText size={22} /> },
  { id: "reservas", label: "Reservas", shortLabel: "Reservas", icon: <CalendarCheck size={22} /> },
  { id: "pqrs", label: "PQRS", shortLabel: "PQRS", icon: <MessageSquarePlus size={22} /> },
  { id: "comunicados", label: "Comunicados", shortLabel: "Avisos", icon: <Megaphone size={22} /> },
  { id: "configuracion", label: "Configuración", shortLabel: "Ajustes", icon: <Settings size={22} /> },
];

export default function PortalDashboard() {
  const { residente, logout, tema, colorAcento } = usePortal();
  const { config } = useConfigGlobal();
  const [activeTab, setActiveTab] = useState<Tab>("cuenta");
  const mainRef = useRef<HTMLElement>(null);

  // Al cambiar de sección se vuelve al inicio de la página
  useEffect(() => { mainRef.current?.scrollTo({ top: 0 }); }, [activeTab]);

  if (!residente) return null;

  const unidad = `T${residente.torre.slice(-1)}-${residente.apartamento}`;
  const acento = colorAcento;
  const txtAcento = textoSobre(acento);
  const nombreMarca = nombreVisible(config.nombreConjunto) || "Parque de las Flores";
  const lineasNombre = partirNombre(config.nombreConjunto || nombreMarca);
  const seccionActual = NAV_ITEMS.find((i) => i.id === activeTab) ?? NAV_ITEMS[0];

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
            {NAV_ITEMS.map((item) => {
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

        {/* ENCABEZADO MÓVIL: oscuro con hojas (en PC lo reemplaza el encabezado de sección) */}
        <header className="md:hidden relative z-50 shrink-0 border-b border-white/10" style={{ background: FONDO_HERO }}>
          <div className="relative overflow-hidden">
            <HojasMarca color={acento} className="top-0 right-0 h-full opacity-50" />

            <div className="relative px-4 h-16 flex items-center gap-3">
              <span
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: acento, color: txtAcento }}
              >
                <Flower2 size={21} strokeWidth={2.2} />
              </span>

              <div className="min-w-0 flex-1">
                <p className="text-base font-extrabold text-white leading-tight truncate">{nombreMarca}</p>
                <p className="text-xs font-medium text-slate-400 leading-tight mt-0.5 truncate">Portal de residentes</p>
              </div>

              <span
                className="shrink-0 flex items-center gap-1.5 px-3 h-10 rounded-xl text-sm font-extrabold text-white border"
                style={{ backgroundColor: hexToRgba(acento, 0.2), borderColor: hexToRgba(acento, 0.45) }}
              >
                <Home size={14} />
                {unidad}
              </span>

              <button
                onClick={handleLogout}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center bg-white/10 text-slate-300 hover:text-rose-300 hover:bg-rose-500/15 transition-all active:scale-95"
              >
                <LogOut size={18} />
              </button>
            </div>
          </div>
        </header>

        {/* ENCABEZADO PC: franja oscura con la sección activa, igual que el AppHeader del panel */}
        <header
          className="hidden md:block relative z-50 shrink-0 overflow-hidden shadow-[0_10px_30px_-12px_rgba(15,23,42,0.5)]"
          style={{ background: FONDO_HERO }}
        >
          <HojasMarca color={acento} className="top-0 right-0 h-full opacity-50" />
          <div className="relative h-[84px] flex items-center gap-4 px-8">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] font-semibold uppercase tracking-[0.24em] leading-none text-slate-400">
                {nombreMarca} · Portal de residentes
              </p>
              <h2 className="mt-1 flex items-center min-w-0 text-white font-bold leading-[1.3] text-[22px]">
                <span className="truncate py-0.5">{seccionActual.label}</span>
                <span className="flex shrink-0 items-center ml-4" aria-hidden="true">
                  <span className="w-7 h-[2px] rounded-full" style={{ backgroundColor: acento }} />
                  <span className="w-1.5 h-1.5 rounded-full -ml-0.5" style={{ backgroundColor: acento }} />
                  <span
                    className="w-14 h-[2px] ml-0.5 rounded-full"
                    style={{ background: `linear-gradient(90deg, ${hexToRgba(acento, 0.35)}, transparent)` }}
                  />
                </span>
              </h2>
            </div>

            <span
              className="shrink-0 flex items-center gap-2 px-4 h-11 rounded-xl text-sm font-extrabold text-white border"
              style={{ backgroundColor: hexToRgba(acento, 0.2), borderColor: hexToRgba(acento, 0.45) }}
            >
              <Home size={15} />
              {unidad}
            </span>
          </div>
        </header>

        {/* ── CONTENIDO ── */}
        <main ref={mainRef} className="flex-1 min-h-0 overflow-y-auto">
          <div className="p-4 sm:p-6 md:p-8 max-w-3xl md:max-w-none w-full mx-auto pb-28 md:pb-10">
            {activeTab === "cuenta" && <PortalEstadoCuenta />}
            {activeTab === "reservas" && <PortalReservas />}
            {activeTab === "pqrs" && <PortalPQRS />}
            {activeTab === "comunicados" && <PortalComunicados />}
            {activeTab === "configuracion" && <PortalConfiguracion />}
          </div>
        </main>

        {/* ── BARRA INFERIOR (móvil): único menú en pantallas pequeñas ── */}
        <nav className="md:hidden shrink-0 bg-[var(--portal-card)]/95 backdrop-blur-md border-t border-[var(--portal-border-strong)] px-1.5 pt-2 pb-1 flex safe-area-bottom z-40">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? "page" : undefined}
                className="flex-1 flex flex-col items-center gap-1 py-1 px-0.5 rounded-2xl transition-all active:scale-95"
              >
                <span
                  className="flex items-center justify-center w-12 h-9 rounded-2xl transition-all"
                  style={isActive
                    ? { backgroundColor: acento, color: txtAcento }
                    : { color: "var(--portal-text-faint)" }}
                >
                  {item.icon}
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
