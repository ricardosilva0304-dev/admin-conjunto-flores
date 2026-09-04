"use client";
import { useState } from "react";
import { usePortal } from "./PortalContext";
import PortalEstadoCuenta from "./PortalEstadoCuenta";
import PortalReservas from "./PortalReservas";
import PortalPQRS from "./PortalPQRS";
import PortalComunicados from "./PortalComunicados";
import PortalConfiguracion from "./PortalConfiguracion";
import { hexToRgba } from "@/lib/utils";
import {
  Flower2, LogOut, FileText, CalendarCheck,
  MessageSquarePlus, Megaphone, Home, Settings,
} from "lucide-react";

type Tab = "cuenta" | "reservas" | "pqrs" | "comunicados" | "configuracion";

const NAV_ITEMS: { id: Tab; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  { id: "cuenta", label: "Mi cuenta", shortLabel: "Cuenta", icon: <FileText size={22} /> },
  { id: "reservas", label: "Reservas", shortLabel: "Reservas", icon: <CalendarCheck size={22} /> },
  { id: "pqrs", label: "PQRS", shortLabel: "PQRS", icon: <MessageSquarePlus size={22} /> },
  { id: "comunicados", label: "Comunicados", shortLabel: "Avisos", icon: <Megaphone size={22} /> },
  { id: "configuracion", label: "Configuración", shortLabel: "Ajustes", icon: <Settings size={22} /> },
];

export default function PortalDashboard() {
  const { residente, logout, tema, colorAcento } = usePortal();
  const [activeTab, setActiveTab] = useState<Tab>("cuenta");

  if (!residente) return null;

  const unidad = `T${residente.torre.slice(-1)}-${residente.apartamento}`;
  const activeItem = NAV_ITEMS.find(n => n.id === activeTab)!;
  const iniciales = residente.nombre.split(" ").slice(0, 2).map(n => n[0]).join("").toUpperCase();
  const acento = colorAcento;

  const handleLogout = () => { if (confirm("¿Cerrar sesión del portal?")) logout(); };

  return (
    <div
      data-portal-theme={tema}
      style={{ ["--portal-accent" as any]: acento }}
      className="flex flex-col h-[100dvh] bg-[var(--portal-bg)] overflow-hidden"
    >
      {/* ── HEADER ── */}
      <header className="sticky top-0 bg-[var(--portal-bg)]/95 backdrop-blur-md border-b border-[var(--portal-border)] z-50 flex-shrink-0">
        {/* Fila superior: marca + perfil + salir */}
        <div className="px-4 md:px-6 py-3.5 flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 shadow-lg"
            style={{ backgroundColor: acento, boxShadow: `0 4px 14px -4px ${hexToRgba(acento, 0.5)}` }}
          >
            <Flower2 className="text-white" size={19} strokeWidth={2.5} />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[var(--portal-text)] text-[15px] font-black tracking-tight leading-none truncate">Parque de las Flores</p>
            <p className="text-[var(--portal-text-faint)] text-xs font-semibold mt-1">Portal Residentes</p>
          </div>

          {/* Badge unidad */}
          <div className="hidden sm:flex flex-shrink-0 bg-[var(--portal-surface)] border border-[var(--portal-border-strong)] text-[var(--portal-text)] px-3.5 py-2 rounded-lg text-sm font-black items-center gap-2">
            <Home size={13} style={{ color: acento }} />
            <span>{unidad}</span>
          </div>

          {/* Perfil (avatar) — atajo a Mi perfil / Configuración */}
          <button
            onClick={() => setActiveTab("configuracion")}
            title="Mi perfil y configuración"
            className="flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center font-black text-sm text-white transition-transform active:scale-95"
            style={{ backgroundColor: acento }}
          >
            {iniciales}
          </button>

          <button
            onClick={handleLogout}
            title="Cerrar sesión"
            className="flex-shrink-0 p-2.5 rounded-lg text-[var(--portal-text-faint)] hover:text-rose-400 hover:bg-rose-500/10 transition-all"
          >
            <LogOut size={19} />
          </button>
        </div>

        {/* Fila de navegación — visible siempre en escritorio (reemplaza el menú lateral);
            en móvil se usan los botones de abajo, así que aquí no se repite. */}
        <nav className="hidden md:flex px-4 md:px-6 gap-1 overflow-x-auto no-scrollbar">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className="relative flex items-center gap-2 px-4 py-3 text-sm font-black transition-colors whitespace-nowrap"
                style={{ color: isActive ? acento : "var(--portal-text-faint)" }}
              >
                {item.icon}
                {item.label}
                {isActive && (
                  <span className="absolute left-0 right-0 -bottom-px h-[3px] rounded-t-full" style={{ backgroundColor: acento }} />
                )}
              </button>
            );
          })}
        </nav>

        {/* Título de la sección activa — visible solo en móvil, a modo de encabezado simple */}
        <div className="md:hidden px-4 pb-3 flex items-center gap-2">
          <span style={{ color: acento }}>{activeItem.icon}</span>
          <h1 className="text-base font-black text-[var(--portal-text)] leading-tight">{activeItem.label}</h1>
          <div className="ml-auto flex-shrink-0 bg-[var(--portal-surface)] border border-[var(--portal-border-strong)] text-[var(--portal-text)] px-3 py-1.5 rounded-lg text-sm font-black flex items-center gap-1.5">
            <Home size={12} style={{ color: acento }} />
            <span>{unidad}</span>
          </div>
        </div>
      </header>

      {/* ── CONTENIDO ── */}
      <main className="flex-1 overflow-y-auto">
        <div className="p-4 sm:p-6 max-w-2xl w-full mx-auto pb-28 md:pb-8">
          {activeTab === "cuenta" && <PortalEstadoCuenta />}
          {activeTab === "reservas" && <PortalReservas />}
          {activeTab === "pqrs" && <PortalPQRS />}
          {activeTab === "comunicados" && <PortalComunicados />}
          {activeTab === "configuracion" && <PortalConfiguracion />}
        </div>
      </main>

      {/* ── BOTTOM NAV (móvil) — único menú de navegación en pantallas pequeñas ── */}
      <nav className="md:hidden flex-shrink-0 bg-[var(--portal-card)]/95 backdrop-blur-md border-t border-[var(--portal-border-strong)] px-1 py-2 flex safe-area-bottom z-40">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button key={item.id}
              onClick={() => setActiveTab(item.id)}
              className="flex-1 flex flex-col items-center gap-1 py-1.5 px-1 rounded-lg transition-all"
            >
              <span
                className="flex items-center justify-center w-9 h-9 rounded-lg transition-all"
                style={isActive
                  ? { backgroundColor: hexToRgba(acento, 0.14), color: acento, transform: "scale(1.05)" }
                  : { color: "var(--portal-text-faint)" }}
              >
                {item.icon}
              </span>
              <span
                className="text-[11px] leading-none"
                style={isActive ? { color: acento, fontWeight: 900 } : { color: "var(--portal-text-faint)", fontWeight: 500 }}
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
