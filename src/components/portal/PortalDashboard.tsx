"use client";
import { useState } from "react";
import { usePortal } from "./PortalContext";
import PortalEstadoCuenta from "./PortalEstadoCuenta";
import PortalReservas from "./PortalReservas";
import PortalPQRS from "./PortalPQRS";
import PortalComunicados from "./PortalComunicados";
import {
  Flower2, LogOut, Home, FileText, CalendarCheck,
  MessageSquarePlus, Megaphone, Menu, X, ChevronRight,
  User,
} from "lucide-react";

type Tab = "cuenta" | "reservas" | "pqrs" | "comunicados";

const NAV_ITEMS: { id: Tab; label: string; icon: React.ReactNode; shortLabel: string }[] = [
  { id: "cuenta",       label: "Mi estado de cuenta",  shortLabel: "Cuenta",      icon: <FileText size={18} /> },
  { id: "reservas",     label: "Reservar zona común",   shortLabel: "Reservas",    icon: <CalendarCheck size={18} /> },
  { id: "pqrs",         label: "Peticiones y quejas",   shortLabel: "PQRS",        icon: <MessageSquarePlus size={18} /> },
  { id: "comunicados",  label: "Comunicados",            shortLabel: "Avisos",      icon: <Megaphone size={18} /> },
];

export default function PortalDashboard() {
  const { residente, logout } = usePortal();
  const [activeTab, setActiveTab] = useState<Tab>("cuenta");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!residente) return null;

  const unidad = `T${residente.torre.slice(-1)}-${residente.apartamento}`;
  const activeItem = NAV_ITEMS.find(n => n.id === activeTab)!;

  const handleLogout = () => {
    if (confirm("¿Cerrar sesión del portal?")) logout();
  };

  return (
    <div className="flex h-screen bg-[#F0F4F8] overflow-hidden font-sans">

      {/* ── SIDEBAR OVERLAY (mobile) ──────────────────────────────── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 backdrop-blur-sm z-[200] md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── SIDEBAR ──────────────────────────────────────────────── */}
      <aside className={`
        fixed md:relative inset-y-0 left-0 w-64 bg-slate-900 flex flex-col z-[210]
        transition-transform duration-300 border-r border-white/5 shadow-2xl
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
      `}>

        {/* Logo */}
        <div className="px-5 py-5 flex items-center gap-3 border-b border-white/5">
          <div className="w-9 h-9 bg-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20 shrink-0">
            <Flower2 className="text-black" size={18} strokeWidth={2.5} />
          </div>
          <div>
            <p className="text-white text-[13px] font-black tracking-tight italic leading-none">PORTAL</p>
            <p className="text-zinc-500 text-[7px] font-bold uppercase tracking-[0.2em] mt-0.5">Parque de las Flores</p>
          </div>
          {/* Close button mobile */}
          <button
            onClick={() => setSidebarOpen(false)}
            className="ml-auto md:hidden text-zinc-500 hover:text-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Residente info */}
        <div className="px-4 py-4 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center flex-shrink-0">
              <User size={18} className="text-emerald-400" />
            </div>
            <div className="min-w-0">
              <p className="text-white text-xs font-black uppercase truncate leading-tight">
                {residente.nombre}
              </p>
              <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-wider mt-0.5">
                {residente.torre} · Apto {residente.apartamento}
              </p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-3 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { setActiveTab(item.id); setSidebarOpen(false); }}
                className={`
                  w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all duration-150 group relative text-left
                  ${isActive
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.03]"
                  }
                `}
              >
                {isActive && (
                  <div className="absolute left-0 w-0.5 h-5 bg-emerald-500 rounded-r-full" />
                )}
                <span className={isActive ? "text-emerald-400" : "group-hover:text-emerald-400 transition-colors"}>
                  {item.icon}
                </span>
                <span className={`text-[12px] tracking-tight ${isActive ? "font-black" : "font-semibold"}`}>
                  {item.label}
                </span>
                <ChevronRight size={10} className="ml-auto opacity-0 group-hover:opacity-40 transition-opacity" />
              </button>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="p-3 border-t border-white/5">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-rose-500 hover:bg-rose-500/10 transition-all group"
          >
            <div className="w-8 h-8 rounded-lg bg-rose-500/10 flex items-center justify-center group-hover:bg-rose-500 group-hover:text-white transition-all">
              <LogOut size={15} />
            </div>
            <span className="text-[11px] font-black uppercase tracking-widest">Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* ── MAIN ────────────────────────────────────────────────── */}
      <main className="flex-1 overflow-y-auto flex flex-col min-w-0">

        {/* Header */}
        <header className="sticky top-0 bg-white/80 backdrop-blur-md border-b border-slate-100 z-50 px-4 py-3 md:px-8 md:py-4">
          <div className="flex items-center justify-between gap-3">

            <div className="flex items-center gap-3 min-w-0">
              {/* Hamburger */}
              <button
                onClick={() => setSidebarOpen(true)}
                className="md:hidden flex-shrink-0 p-2 bg-slate-50 text-slate-600 rounded-xl hover:bg-slate-100 active:scale-95 transition-all"
              >
                <Menu size={17} strokeWidth={2.5} />
              </button>

              {/* Section icon */}
              <div className="hidden sm:flex w-9 h-9 bg-emerald-50 text-emerald-600 rounded-xl items-center justify-center shadow-sm shadow-emerald-500/10 flex-shrink-0">
                {activeItem.icon}
              </div>

              <div className="min-w-0">
                <span className="hidden sm:block text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">
                  Mi Portal
                </span>
                <h1 className="text-base md:text-lg font-black text-slate-900 tracking-tight leading-none truncate">
                  {activeItem.label}
                  <span className="inline-block w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse ml-2 align-middle" />
                </h1>
              </div>
            </div>

            {/* Unidad badge */}
            <div className="flex-shrink-0 flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white rounded-xl text-[11px] font-black uppercase tracking-wide">
                <Home size={11} />
                {unidad}
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 p-4 sm:p-6 md:p-10 max-w-4xl w-full mx-auto">
          {activeTab === "cuenta"      && <PortalEstadoCuenta />}
          {activeTab === "reservas"    && <PortalReservas />}
          {activeTab === "pqrs"        && <PortalPQRS />}
          {activeTab === "comunicados" && <PortalComunicados />}
        </div>
      </main>
    </div>
  );
}
