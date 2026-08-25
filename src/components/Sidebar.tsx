"use client";
import { useState } from "react";
import {
  LayoutDashboard, Wallet, Zap,
  LogOut, UserCircle2, MapPin, BarChart3, Settings,
  ChevronRight, FolderOpen, Globe
} from "lucide-react";
import { hexToRgba } from "@/lib/utils";
import { COLOR_ACENTO_DEFAULT } from "@/lib/useConfigGlobal";
import { FAVICON_ICONS, FAVICON_ICON_DEFAULT, FAVICON_LOGO_ID, colorGlifoParaFondo } from "@/lib/faviconIcons";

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
  /** Ícono elegido en Configuración → Apariencia (uno de FAVICON_ICONS, o "logo"). */
  iconoFavicon?: string;
  /** Logo real del conjunto, usado cuando iconoFavicon === "logo". */
  logoUrl?: string;
}

export default function Sidebar({
  activeTab, setActiveTab, isOpen, setIsOpen, onLogout, role,
  colorAcento = COLOR_ACENTO_DEFAULT, nombreConjunto,
  iconoFavicon = FAVICON_ICON_DEFAULT, logoUrl,
}: SidebarProps) {
  const [hoverLogout, setHoverLogout] = useState(false);

  // Ícono del badge: sigue exactamente lo elegido en Configuración → Apariencia,
  // coloreado con el mismo cálculo que usa el favicon — así el badge del panel
  // y el ícono de la pestaña del navegador siempre lucen iguales, y como
  // colorAcento/iconoFavicon vienen del mismo config en tiempo real, este
  // badge cambia al instante, sin recargar ni cambiar de sección.
  const usaLogo = iconoFavicon === FAVICON_LOGO_ID;
  const iconoDef = FAVICON_ICONS.find(i => i.id === iconoFavicon) || FAVICON_ICONS.find(i => i.id === FAVICON_ICON_DEFAULT)!;
  const colorGlifo = colorGlifoParaFondo(colorAcento);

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

        {/* LOGO COMPACTO — sigue el ícono elegido en Configuración → Apariencia,
            tintado con el color de acento (o el logo real, si esa es la opción elegida) */}
        <div className="px-6 py-6 flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center shadow-lg shrink-0 overflow-hidden"
            style={{
              background: `linear-gradient(135deg, ${colorAcento}, ${hexToRgba(colorAcento, 0.55)})`,
              boxShadow: `0 10px 15px -3px ${hexToRgba(colorAcento, 0.3)}`,
            }}
          >
            {usaLogo && logoUrl ? (
              <img src={logoUrl} alt="Logo" className="w-full h-full object-contain p-1.5" />
            ) : (
              <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke={colorGlifo} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                {iconoDef.paths.map((d, i) => <path key={i} d={d} />)}
                {(iconoDef.circles || []).map((c, i) => <circle key={i} cx={c.cx} cy={c.cy} r={c.r} />)}
              </svg>
            )}
          </div>
          <div className="flex flex-col min-w-0">
            <h1 className="text-white text-base font-black tracking-tighter italic leading-none">ADMIN</h1>
            <p className="text-zinc-600 font-bold uppercase text-[7px] tracking-[0.2em] mt-1 leading-relaxed whitespace-normal break-words">
              {nombreConjunto || "Panel Administrativo"}
            </p>
          </div>
        </div>

        {/* NAVEGACIÓN - AQUÍ USAMOS filteredMenuItems */}
        <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto no-scrollbar">
          {filteredMenuItems.map((item) => { // <--- CAMBIO AQUÍ
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  if (window.innerWidth < 768) setIsOpen(false);
                }}
                className={`
                  w-full flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-200 group relative
                  ${isActive
                    ? ""
                    : "text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.03]"
                  }
                `}
                style={{
                  ...(isActive ? { backgroundColor: hexToRgba(colorAcento, 0.1), color: colorAcento } : {}),
                  ["--accent" as any]: colorAcento,
                }}
              >
                {isActive && (
                  <div
                    className="absolute left-0 w-1 h-5 rounded-r-full"
                    style={{ backgroundColor: colorAcento, boxShadow: `0 0 10px ${colorAcento}` }}
                  ></div>
                )}
                <span
                  className={!isActive ? "group-hover:text-[var(--accent)]" : ""}
                  style={isActive ? { color: colorAcento } : undefined}
                >
                  {item.icon}
                </span>
                <span className={`text-[12px] tracking-tight ${isActive ? "font-black" : "font-semibold"}`}>
                  {item.label}
                </span>
                <ChevronRight size={10} className={`ml-auto opacity-0 group-hover:opacity-40 transition-opacity`} />
              </button>
            );
          })}
        </nav>

        {/* BOTÓN CERRAR SESIÓN */}
        <div className="p-4 border-t border-white/5">
          <button
            onClick={onLogout}
            onMouseEnter={() => setHoverLogout(true)}
            onMouseLeave={() => setHoverLogout(false)}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg border active:scale-[0.98] transition-all"
            style={{
              color: colorAcento,
              backgroundColor: hoverLogout ? hexToRgba(colorAcento, 0.1) : "transparent",
              borderColor: hoverLogout ? hexToRgba(colorAcento, 0.25) : "transparent",
            }}
          >
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-all"
              style={{
                backgroundColor: hoverLogout ? colorAcento : hexToRgba(colorAcento, 0.12),
                color: hoverLogout ? "#fff" : colorAcento,
              }}
            >
              <LogOut size={16} />
            </div>
            <span className="text-xs font-black uppercase tracking-widest">Cerrar Sesión</span>
          </button>
        </div>

      </div>
    </>
  );
}