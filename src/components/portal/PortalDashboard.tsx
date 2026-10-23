"use client";
import { useState, cloneElement } from "react";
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

const NAV_ITEMS: { id: Tab; label: string; shortLabel: string; icon: React.ReactElement<{ size?: number }> }[] = [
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
  const acento = colorAcento;

  const handleLogout = () => { if (confirm("¿Cerrar sesión del portal?")) logout(); };

  return (
    <div
      data-portal-theme={tema}
      style={{ ["--portal-accent" as any]: acento }}
      className="flex flex-col h-[100dvh] bg-[var(--portal-bg)] overflow-hidden"
    >
      {/* ── HEADER — compacto, en una sola fila principal ── */}
      <header className="sticky top-0 bg-[var(--portal-bg)]/95 backdrop-blur-md border-b border-[var(--portal-border)] z-50 flex-shrink-0">
        <div className="px-4 md:px-6 h-14 flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: hexToRgba(acento, 0.15) }}
          >
            <Flower2 size={16} strokeWidth={2.5} style={{ color: acento }} />
          </div>

          <p className="text-[13px] font-bold text-[var(--portal-text)] tracking-tight leading-none truncate min-w-0 flex-1">
            Parque de las Flores
          </p>

          <div
            className="flex-shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold"
            style={{ backgroundColor: hexToRgba(acento, 0.12), color: acento }}
          >
            <Home size={12} />
            <span>{unidad}</span>
          </div>

          <button
            onClick={handleLogout}
            title="Cerrar sesión"
            className="flex-shrink-0 p-2 rounded-lg text-[var(--portal-text-faint)] hover:text-rose-400 hover:bg-rose-500/10 transition-all"
          >
            <LogOut size={17} />
          </button>
        </div>

        {/* Fila de navegación — visible siempre en escritorio (reemplaza el menú lateral);
            en móvil se usan los botones de abajo, así que aquí no se repite. */}
        <nav className="hidden md:flex px-4 md:px-6 gap-1 overflow-x-auto no-scrollbar border-t border-[var(--portal-border)]">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className="relative flex items-center gap-2 px-3.5 py-2.5 text-sm font-bold transition-colors whitespace-nowrap"
                style={{ color: isActive ? acento : "var(--portal-text-faint)" }}
              >
                {cloneElement(item.icon, { size: 17 })}
                {item.label}
                {isActive && (
                  <span className="absolute left-0 right-0 -bottom-px h-[2.5px] rounded-t-full" style={{ backgroundColor: acento }} />
                )}
              </button>
            );
          })}
        </nav>

        {/* Título de la sección activa — visible solo en móvil, muy compacto */}
        <div className="md:hidden px-4 h-9 flex items-center gap-2 border-t border-[var(--portal-border)]">
          <span className="flex-shrink-0" style={{ color: acento }}>{cloneElement(activeItem.icon, { size: 15 })}</span>
          <h1 className="text-[13px] font-bold text-[var(--portal-text)] leading-none">{activeItem.label}</h1>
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