"use client";
import { useState, useEffect, useRef, cloneElement } from "react";
import { usePortal } from "./PortalContext";
import PortalEstadoCuenta from "./PortalEstadoCuenta";
import PortalReservas from "./PortalReservas";
import PortalPQRS from "./PortalPQRS";
import PortalComunicados from "./PortalComunicados";
import PortalConfiguracion from "./PortalConfiguracion";
import PortalNotificaciones from "./PortalNotificaciones";
import PortalRail from "./PortalRail";
import { textoSobre } from "./PortalUI";
import { HeaderLeaves } from "../ui/BrandDecor";
import {
  LogOut, FileText, CalendarCheck,
  MessageSquarePlus, Megaphone, Settings, Home,
} from "lucide-react";

type Tab = "cuenta" | "reservas" | "pqrs" | "comunicados" | "configuracion";

const NAV_ITEMS: { id: Tab; label: string; shortLabel: string; icon: React.ReactElement<{ size?: number }> }[] = [
  { id: "cuenta", label: "Mi cuenta", shortLabel: "Cuenta", icon: <FileText size={22} /> },
  { id: "reservas", label: "Reservas", shortLabel: "Reservas", icon: <CalendarCheck size={22} /> },
  { id: "pqrs", label: "PQRS", shortLabel: "PQRS", icon: <MessageSquarePlus size={22} /> },
  { id: "comunicados", label: "Comunicados", shortLabel: "Avisos", icon: <Megaphone size={22} /> },
  { id: "configuracion", label: "Configuración", shortLabel: "Ajustes", icon: <Settings size={22} /> },
];

// Barra superior SOLO del celular: título de la sección + notificaciones + salir.
// En PC no hay barra: la campana y "Salir" viven en el menú lateral.
function BarraMovil({ titulo, unidad, acento, onLogout, onNavigate }: {
  titulo: string; unidad: string; acento: string; onLogout: () => void; onNavigate: (tab: string) => void;
}) {
  return (
    <header className="md:hidden relative shrink-0 z-50 bg-black border-b border-white/[0.1] overflow-hidden">
      <HeaderLeaves color={acento} className="absolute bottom-0 right-0 h-full w-24 opacity-50 pointer-events-none" />
      <div className="relative flex items-center gap-2.5 h-[52px] pl-4 pr-2">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.14em] leading-none text-slate-400">
            <Home size={11} style={{ color: acento }} /> <span className="truncate">{unidad}</span>
          </p>
          <h1 className="mt-1 flex items-center gap-2 min-w-0 text-white font-bold text-[17px] leading-tight">
            <span className="truncate">{titulo}</span>
            <span className="shrink-0 w-1.5 h-1.5 rounded-full" style={{ backgroundColor: acento }} />
          </h1>
        </div>
        <PortalNotificaciones onNavigate={onNavigate} variante="barra" />
        <button
          onClick={onLogout}
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          className="shrink-0 w-10 h-10 flex items-center justify-center rounded-xl text-slate-300 hover:text-rose-300 hover:bg-white/10 active:scale-95 transition-all"
        >
          <LogOut size={20} />
        </button>
      </div>
    </header>
  );
}

export default function PortalDashboard() {
  const { residente, logout, tema, colorAcento } = usePortal();
  const [activeTab, setActiveTab] = useState<Tab>("cuenta");
  const mainRef = useRef<HTMLElement>(null);
  // Al cambiar de sección se vuelve al inicio de la página
  useEffect(() => { mainRef.current?.scrollTo({ top: 0 }); }, [activeTab]);

  if (!residente) return null;

  const unidad = `T${residente.torre.slice(-1)}-${residente.apartamento}`;
  const acento = colorAcento;
  const txtAcento = textoSobre(acento);
  const seccionActual = NAV_ITEMS.find((i) => i.id === activeTab) ?? NAV_ITEMS[0];
  const irA = (tab: string) => { if (NAV_ITEMS.some(i => i.id === tab)) setActiveTab(tab as Tab); };

  const handleLogout = () => { if (confirm("¿Cerrar sesión del portal?")) logout(); };

  return (
    <div
      data-portal-theme={tema}
      style={{ ["--portal-accent" as any]: acento }}
      className="flex h-[100dvh] bg-[var(--portal-bg)] overflow-hidden"
    >
      {/* ── MENÚ LATERAL (solo PC): el mismo riel del panel de administración, con el acento del residente.
          (El contenedor es el que se oculta en celular; .rail define su propio display.) ── */}
      <div className="hidden md:flex shrink-0">
        <PortalRail
          items={NAV_ITEMS.map(i => ({ id: i.id, label: i.shortLabel, title: i.label, icon: i.icon }))}
          activeTab={activeTab}
          onSelect={(id) => setActiveTab(id as Tab)}
          onLogout={handleLogout}
          acento={acento}
          unidad={unidad}
          notificaciones={<PortalNotificaciones onNavigate={irA} variante="rail" />}
        />
      </div>

      {/* ── COLUMNA PRINCIPAL ── */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col">

        {/* Barra superior: solo celular */}
        <BarraMovil titulo={seccionActual.label} unidad={unidad} acento={acento} onLogout={handleLogout} onNavigate={irA} />

        {/* ── CONTENIDO ── */}
        <main ref={mainRef} className="flex-1 min-h-0 overflow-y-auto">
          <div className="p-3 sm:p-5 md:p-6 max-w-3xl md:max-w-none w-full mx-auto pb-6 md:pb-8">
            {activeTab === "cuenta" && <PortalEstadoCuenta />}
            {activeTab === "reservas" && <PortalReservas />}
            {activeTab === "pqrs" && <PortalPQRS />}
            {activeTab === "comunicados" && <PortalComunicados />}
            {activeTab === "configuracion" && <PortalConfiguracion />}
          </div>
        </main>

        {/* ── BARRA INFERIOR (móvil): único menú en pantallas pequeñas, negra como el menú de PC ── */}
        <nav className="md:hidden shrink-0 bg-black border-t border-white/[0.1] px-1.5 pt-2.5 pb-2 flex safe-area-bottom z-40">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? "page" : undefined}
                className="flex-1 min-w-0 flex flex-col items-center gap-1.5 py-0.5 px-0.5 rounded-xl transition-all active:scale-95"
              >
                <span
                  className="relative flex items-center justify-center w-12 h-9 rounded-2xl transition-all"
                  style={isActive
                    ? { backgroundColor: acento, color: txtAcento }
                    : { color: "#94a3b8" }}
                >
                  {cloneElement(item.icon, { size: 22 })}
                </span>
                <span
                  className="max-w-full truncate text-[11.5px] leading-none"
                  style={isActive
                    ? { color: "#ffffff", fontWeight: 800 }
                    : { color: "#94a3b8", fontWeight: 600 }}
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