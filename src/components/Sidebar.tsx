"use client";
import { useState } from "react";
import {
  LayoutDashboard, Wallet, Zap,
  LogOut, UserCircle2, MapPin, BarChart3, Settings,
  ChevronRight, FolderOpen, Globe, Building2
} from "lucide-react";
import { hexToRgba } from "@/lib/utils";
import { COLOR_ACENTO_DEFAULT } from "@/lib/useConfigGlobal";

// Orden del menú: Resumen -> Reportes Mensuales -> resto. "Saldos" fue retirado.
const menuItems = [
  { id: 'resumen', label: 'Resumen', icon: <LayoutDashboard size={18} /> },
  { id: 'reportes', label: 'Reportes Mensuales', icon: <BarChart3 size={18} /> },
  { id: 'ingresos', label: 'Ingresos', icon: <Wallet size={18} /> },
  { id: 'causacion', label: 'Causación Mensual', icon: <Zap size={18} /> },
  { id: 'egresos', label: 'Egresos', icon: <LogOut size={18} className="rotate-180" /> },
  { id: 'deudores', label: 'Cartera & Mora', icon: <UserCircle2 size={18} /> },
  { id: 'documentos', label: 'Documentos', icon: <FolderOpen size={18} /> },
  { id: 'zonas', label: 'Reservas Áreas', icon: <MapPin size={18} /> },
  { id: 'portal', label: 'Portal Residentes', icon: <Globe size={18} /> },
  { id: 'config', label: 'Configuración', icon: <Settings size={18} /> },
];

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  onLogout: () => void;
  role: string;
  colorAcento?: string;
  nombreConjunto?: string;
}

export default function Sidebar({
  activeTab, setActiveTab, isOpen, setIsOpen, onLogout, role,
  colorAcento = COLOR_ACENTO_DEFAULT, nombreConjunto,
}: SidebarProps) {
  const [hoverLogout, setHoverLogout] = useState(false);

  // 1. Filtrar los items aquí
  const filteredMenuItems = menuItems.filter(item => {
    if (role === 'contador') {
      return ['resumen', 'deudores', 'reportes'].includes(item.id);
    }
    return true;
  });

  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[200] md:hidden transition-all" onClick={() => setIsOpen(false)}></div>
      )}

      <div className={`
        fixed md:relative inset-y-0 left-0 w-64 bg-[#111114] flex flex-col z-[210] 
        transition-all duration-300 shadow-2xl
        ${isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
      `}>

        {/* ENCABEZADO — ícono sólido de acento + nombre, igual al resto del programa */}
        <div className="relative px-5 py-6 border-b border-white/[0.06] overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 rounded-full pointer-events-none -translate-y-1/2 translate-x-1/3"
            style={{ background: `radial-gradient(circle, ${hexToRgba(colorAcento, 0.25)}, transparent 70%)` }} />
          <div className="relative flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: colorAcento }}>
              <Building2 size={20} className="text-[#111114]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-white text-base font-black uppercase tracking-tight leading-none truncate">
                Admin<span style={{ color: colorAcento }}>.</span>
              </h1>
              <p className="text-zinc-500 font-bold uppercase text-[9px] tracking-[0.14em] leading-relaxed mt-1.5 break-words">
                {nombreConjunto || "Panel Administrativo"}
              </p>
            </div>
          </div>
        </div>

        {/* NAVEGACIÓN */}
        <nav className="flex-1 px-3 pt-5 pb-3 space-y-1 overflow-y-auto no-scrollbar">
          <p className="px-3 pb-2 text-[10px] font-black uppercase tracking-[0.18em] text-zinc-600">
            Menú
          </p>
          {filteredMenuItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  if (window.innerWidth < 768) setIsOpen(false);
                }}
                className={`
                  w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all duration-150 group relative
                  ${isActive ? "" : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"}
                `}
                style={isActive ? { backgroundColor: hexToRgba(colorAcento, 0.14), color: colorAcento } : undefined}
              >
                {isActive && (
                  <span
                    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full"
                    style={{ backgroundColor: colorAcento }}
                  ></span>
                )}
                <span
                  className={!isActive ? "text-zinc-500 group-hover:text-zinc-300 transition-colors shrink-0" : "shrink-0"}
                  style={isActive ? { color: colorAcento } : undefined}
                >
                  {item.icon}
                </span>
                <span className={`text-[13px] tracking-tight truncate ${isActive ? "font-black" : "font-medium"}`}>
                  {item.label}
                </span>
                <ChevronRight
                  size={13}
                  className="ml-auto opacity-0 group-hover:opacity-40 -translate-x-0.5 group-hover:translate-x-0 transition-all duration-150 shrink-0"
                />
              </button>
            );
          })}
        </nav>

        {/* BOTÓN CERRAR SESIÓN */}
        <div className="p-3 border-t border-white/[0.06]">
          <button
            onClick={onLogout}
            onMouseEnter={() => setHoverLogout(true)}
            onMouseLeave={() => setHoverLogout(false)}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all duration-150"
            style={{
              color: hoverLogout ? colorAcento : "#a1a1aa",
              backgroundColor: hoverLogout ? hexToRgba(colorAcento, 0.1) : "transparent",
            }}
          >
            <LogOut size={16} />
            <span className="text-[13px] font-medium">Cerrar Sesión</span>
          </button>
        </div>

      </div>
    </>
  );
}