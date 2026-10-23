"use client";
import { useState, useEffect, useRef, cloneElement } from "react";
import { usePortal } from "./PortalContext";
import PortalEstadoCuenta from "./PortalEstadoCuenta";
import PortalReservas from "./PortalReservas";
import PortalPQRS from "./PortalPQRS";
import PortalComunicados from "./PortalComunicados";
import PortalConfiguracion from "./PortalConfiguracion";
import { HojasMarca, FONDO_HERO, textoSobre } from "./PortalUI";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { hexToRgba, nombreVisible } from "@/lib/utils";
import {
  Flower2, LogOut, FileText, CalendarCheck,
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

  const handleLogout = () => { if (confirm("¿Cerrar sesión del portal?")) logout(); };

  return (
    <div
      data-portal-theme={tema}
      style={{ ["--portal-accent" as any]: acento }}
      className="flex flex-col h-[100dvh] bg-[var(--portal-bg)] overflow-hidden"
    >
      {/* ── ENCABEZADO: oscuro con hojas, igual que el panel de administración ── */}
      <header className="relative z-50 shrink-0 border-b border-white/10" style={{ background: FONDO_HERO }}>
        <div className="relative overflow-hidden">
          <HojasMarca color={acento} className="top-0 right-0 h-full opacity-50" />

          <div className="relative px-4 md:px-6 h-16 flex items-center gap-3">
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

        {/* Navegación de escritorio (en móvil se usa la barra de abajo) */}
        <nav className="hidden md:flex px-4 md:px-6 gap-1 overflow-x-auto no-scrollbar border-t border-white/10">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? "page" : undefined}
                className="relative flex items-center gap-2 px-4 h-12 text-sm font-bold transition-colors whitespace-nowrap rounded-t-xl"
                style={{
                  color: isActive ? "#fff" : "#94a3b8",
                  backgroundColor: isActive ? "rgba(255,255,255,0.06)" : "transparent",
                }}
              >
                <span style={{ color: isActive ? acento : undefined }}>{cloneElement(item.icon, { size: 18 })}</span>
                {item.label}
                {isActive && (
                  <span className="absolute left-3 right-3 -bottom-px h-[3px] rounded-t-full" style={{ backgroundColor: acento }} />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* ── CONTENIDO ── */}
      <main ref={mainRef} className="flex-1 overflow-y-auto">
        <div className="p-4 sm:p-6 max-w-3xl w-full mx-auto pb-28 md:pb-10">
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
  );
}