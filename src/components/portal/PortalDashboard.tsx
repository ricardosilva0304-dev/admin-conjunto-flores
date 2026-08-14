"use client";
import { useState } from "react";
import { usePortal } from "./PortalContext";
import PortalEstadoCuenta from "./PortalEstadoCuenta";
import PortalReservas from "./PortalReservas";
import PortalPQRS from "./PortalPQRS";
import PortalComunicados from "./PortalComunicados";
import PortalConfiguracion from "./PortalConfiguracion";
import {
  Flower2, LogOut, FileText, CalendarCheck,
  MessageSquarePlus, Megaphone, Menu, X,
  Home, ChevronRight, Settings,
} from "lucide-react";

type Tab = "cuenta" | "reservas" | "pqrs" | "comunicados" | "configuracion";

const NAV_ITEMS: { id: Tab; label: string; shortLabel: string; icon: React.ReactNode; color: string; bg: string; ring: string }[] = [
  { id: "cuenta", label: "Mi cuenta", shortLabel: "Cuenta", icon: <FileText size={22} />, color: "text-emerald-400", bg: "bg-emerald-500/10", ring: "ring-emerald-500/30" },
  { id: "reservas", label: "Reservas", shortLabel: "Reservas", icon: <CalendarCheck size={22} />, color: "text-blue-400", bg: "bg-blue-500/10", ring: "ring-blue-500/30" },
  { id: "pqrs", label: "PQRS", shortLabel: "PQRS", icon: <MessageSquarePlus size={22} />, color: "text-violet-400", bg: "bg-violet-500/10", ring: "ring-violet-500/30" },
  { id: "comunicados", label: "Comunicados", shortLabel: "Avisos", icon: <Megaphone size={22} />, color: "text-amber-400", bg: "bg-amber-500/10", ring: "ring-amber-500/30" },
  { id: "configuracion", label: "Configuración", shortLabel: "Ajustes", icon: <Settings size={22} />, color: "text-slate-300", bg: "bg-slate-500/10", ring: "ring-slate-500/30" },
];

export default function PortalDashboard() {
  const { residente, logout } = usePortal();
  const [activeTab, setActiveTab] = useState<Tab>("cuenta");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!residente) return null;

  const unidad = `T${residente.torre.slice(-1)}-${residente.apartamento}`;
  const activeItem = NAV_ITEMS.find(n => n.id === activeTab)!;
  const iniciales = residente.nombre.split(" ").slice(0, 2).map(n => n[0]).join("").toUpperCase();

  const handleLogout = () => { if (confirm("¿Cerrar sesión del portal?")) logout(); };

  return (
    <div className="flex h-[100dvh] bg-[#0a0e14] overflow-hidden">

      {/* Overlay mobile */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[200] md:hidden"
          onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── SIDEBAR ── */}
      <aside className={`
        fixed md:static inset-y-0 left-0 w-80 bg-[#0d1319] border-r border-white/5
        flex flex-col z-[210] transition-transform duration-300 ease-out shadow-2xl md:shadow-none
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
      `}>
        {/* Logo */}
        <div className="px-5 pt-6 pb-5 flex items-center gap-3 border-b border-white/5">
          <div className="w-11 h-11 bg-emerald-500 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-500/30 shrink-0">
            <Flower2 className="text-white" size={20} strokeWidth={2.5} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-[15px] font-black tracking-tight leading-none">Parque de las Flores</p>
            <p className="text-slate-500 text-xs font-semibold mt-1">Portal Residentes</p>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="md:hidden text-slate-400 hover:text-white p-1.5 rounded-lg">
            <X size={20} />
          </button>
        </div>

        {/* Perfil */}
        <button
          onClick={() => { setActiveTab("configuracion"); setSidebarOpen(false); }}
          className="mx-3 mt-4 px-4 py-4 bg-white/5 hover:bg-white/[0.08] rounded-2xl border border-white/5 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500 flex items-center justify-center flex-shrink-0 shadow-sm">
              <span className="text-white font-black text-base">{iniciales}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-white text-[15px] font-black truncate leading-tight">{residente.nombre}</p>
              <div className="flex items-center gap-1.5 mt-1">
                <Home size={11} className="text-slate-500" />
                <p className="text-slate-400 text-sm font-semibold">{residente.torre} · Apto {residente.apartamento}</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-600 flex-shrink-0" />
          </div>
        </button>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button key={item.id}
                onClick={() => { setActiveTab(item.id); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all duration-150 group text-left
                  ${isActive ? `${item.bg} ${item.color} ring-1 ${item.ring}` : "text-slate-400 hover:bg-white/5 hover:text-slate-200"}`}
              >
                <span className={`transition-colors ${isActive ? item.color : "text-slate-500 group-hover:text-slate-300"}`}>
                  {item.icon}
                </span>
                <span className={`text-base flex-1 ${isActive ? "font-black" : "font-semibold"}`}>
                  {item.label}
                </span>
                {isActive && <ChevronRight size={16} className={item.color} />}
              </button>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="p-3 border-t border-white/5">
          <button onClick={handleLogout}
            className="w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all group">
            <LogOut size={20} />
            <span className="text-base font-semibold">Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* ── MAIN ── */}
      <main className="flex-1 overflow-y-auto flex flex-col min-w-0">

        {/* Header top bar */}
        <header className="sticky top-0 bg-[#0a0e14]/90 backdrop-blur-md border-b border-white/5 z-50 px-4 md:px-6 py-4 flex items-center gap-3">
          <button onClick={() => setSidebarOpen(true)}
            className="md:hidden p-3 text-slate-300 hover:bg-white/10 rounded-2xl transition-colors flex-shrink-0 -ml-1">
            <Menu size={22} strokeWidth={2.5} />
          </button>

          {/* Ícono sección */}
          <div className={`hidden sm:flex w-10 h-10 rounded-2xl items-center justify-center flex-shrink-0 ${activeItem.bg} ${activeItem.color}`}>
            {activeItem.icon}
          </div>

          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-black text-white leading-tight truncate">{activeItem.label}</h1>
          </div>

          {/* Badge unidad */}
          <div className="flex-shrink-0 bg-white/5 border border-white/10 text-white px-3.5 py-2 rounded-2xl text-sm font-black flex items-center gap-2">
            <Home size={13} className="text-emerald-400" />
            <span>{unidad}</span>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 p-4 sm:p-6 max-w-2xl w-full mx-auto pb-24 md:pb-6">
          {activeTab === "cuenta" && <PortalEstadoCuenta />}
          {activeTab === "reservas" && <PortalReservas />}
          {activeTab === "pqrs" && <PortalPQRS />}
          {activeTab === "comunicados" && <PortalComunicados />}
          {activeTab === "configuracion" && <PortalConfiguracion />}
        </div>

        {/* ── BOTTOM NAV (móvil) ── */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-[#0d1319]/95 backdrop-blur-md border-t border-white/10 px-1 py-2 flex safe-area-bottom z-40">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button key={item.id}
                onClick={() => setActiveTab(item.id)}
                className="flex-1 flex flex-col items-center gap-1 py-1.5 px-1 rounded-xl transition-all"
              >
                <span className={`flex items-center justify-center w-9 h-9 rounded-xl transition-all ${isActive ? `${item.bg} ${item.color} scale-105` : "text-slate-500"}`}>
                  {item.icon}
                </span>
                <span className={`text-[11px] leading-none ${isActive ? `${item.color} font-black` : "text-slate-500 font-medium"}`}>
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </nav>
      </main>
    </div>
  );
}
