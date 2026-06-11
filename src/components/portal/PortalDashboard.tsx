"use client";
import { useState } from "react";
import { usePortal } from "./PortalContext";
import PortalEstadoCuenta from "./PortalEstadoCuenta";
import PortalReservas from "./PortalReservas";
import PortalPQRS from "./PortalPQRS";
import PortalComunicados from "./PortalComunicados";
import {
  Flower2, LogOut, FileText, CalendarCheck,
  MessageSquarePlus, Megaphone, Menu, X,
  Home, ChevronRight,
} from "lucide-react";

type Tab = "cuenta" | "reservas" | "pqrs" | "comunicados";

const NAV_ITEMS: { id: Tab; label: string; shortLabel: string; icon: React.ReactNode; color: string; bg: string }[] = [
  { id: "cuenta", label: "Mi cuenta", shortLabel: "Cuenta", icon: <FileText size={20} />, color: "text-emerald-600", bg: "bg-emerald-50" },
  { id: "reservas", label: "Reservas", shortLabel: "Reservas", icon: <CalendarCheck size={20} />, color: "text-blue-600", bg: "bg-blue-50" },
  { id: "pqrs", label: "PQRS", shortLabel: "PQRS", icon: <MessageSquarePlus size={20} />, color: "text-violet-600", bg: "bg-violet-50" },
  { id: "comunicados", label: "Comunicados", shortLabel: "Avisos", icon: <Megaphone size={20} />, color: "text-amber-600", bg: "bg-amber-50" },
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
    <div className="flex h-[100dvh] bg-slate-50 overflow-hidden">

      {/* Overlay mobile */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[200] md:hidden"
          onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── SIDEBAR ── */}
      <aside className={`
        fixed md:static inset-y-0 left-0 w-72 bg-white border-r border-slate-100
        flex flex-col z-[210] transition-transform duration-300 ease-out shadow-xl md:shadow-none
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
      `}>
        {/* Logo */}
        <div className="px-5 pt-6 pb-5 flex items-center gap-3 border-b border-slate-100">
          <div className="w-9 h-9 bg-emerald-500 rounded-xl flex items-center justify-center shadow-md shadow-emerald-500/30 shrink-0">
            <Flower2 className="text-white" size={17} strokeWidth={2.5} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-slate-900 text-[13px] font-black tracking-tight leading-none">Parque de las Flores</p>
            <p className="text-slate-400 text-[10px] font-semibold mt-0.5">Portal Residentes</p>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="md:hidden text-slate-400 hover:text-slate-600 p-1 rounded-lg">
            <X size={18} />
          </button>
        </div>

        {/* Perfil */}
        <div className="px-4 py-4 mx-3 mt-3 bg-slate-50 rounded-2xl border border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-500 flex items-center justify-center flex-shrink-0 shadow-sm">
              <span className="text-white font-black text-sm">{iniciales}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-slate-900 text-sm font-black truncate leading-tight">{residente.nombre}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <Home size={9} className="text-slate-400" />
                <p className="text-slate-500 text-[11px] font-semibold">{residente.torre} · Apto {residente.apartamento}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button key={item.id}
                onClick={() => { setActiveTab(item.id); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl transition-all duration-150 group text-left
                  ${isActive ? `${item.bg} ${item.color}` : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"}`}
              >
                <span className={`transition-colors ${isActive ? item.color : "text-slate-400 group-hover:text-slate-600"}`}>
                  {item.icon}
                </span>
                <span className={`text-sm flex-1 ${isActive ? "font-black" : "font-semibold"}`}>
                  {item.label}
                </span>
                {isActive && <ChevronRight size={14} className={item.color} />}
              </button>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="p-3 border-t border-slate-100">
          <button onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-all group">
            <LogOut size={18} />
            <span className="text-sm font-semibold">Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* ── MAIN ── */}
      <main className="flex-1 overflow-y-auto flex flex-col min-w-0">

        {/* Header top bar */}
        <header className="sticky top-0 bg-white/90 backdrop-blur-md border-b border-slate-100 z-50 px-4 md:px-6 py-3.5 flex items-center gap-3">
          <button onClick={() => setSidebarOpen(true)}
            className="md:hidden p-2.5 text-slate-600 hover:bg-slate-100 rounded-xl transition-colors flex-shrink-0">
            <Menu size={18} strokeWidth={2.5} />
          </button>

          {/* Ícono sección */}
          <div className={`hidden sm:flex w-9 h-9 rounded-xl items-center justify-center flex-shrink-0 ${activeItem.bg} ${activeItem.color}`}>
            {activeItem.icon}
          </div>

          <div className="flex-1 min-w-0">
            <h1 className="text-base font-black text-slate-900 leading-tight truncate">{activeItem.label}</h1>
          </div>

          {/* Badge unidad */}
          <div className="flex-shrink-0 bg-slate-900 text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5">
            <Home size={11} />
            <span>{unidad}</span>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 p-4 sm:p-6 max-w-2xl w-full mx-auto">
          {activeTab === "cuenta" && <PortalEstadoCuenta />}
          {activeTab === "reservas" && <PortalReservas />}
          {activeTab === "pqrs" && <PortalPQRS />}
          {activeTab === "comunicados" && <PortalComunicados />}
        </div>

        {/* ── BOTTOM NAV (móvil) ── */}
        <nav className="md:hidden sticky bottom-0 bg-white border-t border-slate-100 px-2 py-2 flex safe-area-bottom">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex-1 flex flex-col items-center gap-1 py-2 px-1 rounded-xl transition-all
                  ${isActive ? `${item.color} font-black` : "text-slate-400 font-medium"}`}
              >
                <span className={`transition-all ${isActive ? `scale-110 ${item.color}` : ""}`}>
                  {item.icon}
                </span>
                <span className="text-[10px] leading-none">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </main>
    </div>
  );
}