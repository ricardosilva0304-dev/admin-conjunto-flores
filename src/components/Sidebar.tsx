"use client";
import {
  Wallet, Zap, ArrowLeftRight,
  LogOut, Users, MapPin, BarChart3, Settings,
  ChevronRight, FolderOpen, Globe, Building2, PiggyBank, Landmark,
} from "lucide-react";
import { hexToRgba, partirNombre } from "@/lib/utils";
import { COLOR_ACENTO_DEFAULT } from "@/lib/useConfigGlobal";
import { SidebarTopLeaves, SidebarBottomDecor } from "@/components/ui/BrandDecor";

// Orden del menú: Ingresos -> Reportes Mensuales -> resto.
const menuItems = [
  { id: "ingresos", label: "Ingresos", icon: Wallet },
  { id: "reportes", label: "Reportes Mensuales", icon: BarChart3 },
  { id: "causacion", label: "Causación Mensual", icon: Zap },
  { id: "egresos", label: "Egresos", icon: ArrowLeftRight },
  { id: "presupuesto", label: "Presupuesto", icon: PiggyBank },
  { id: "deudores", label: "Cartera & Mora", icon: Users },
  { id: "documentos", label: "Documentos", icon: FolderOpen },
  { id: "zonas", label: "Reservas Áreas", icon: MapPin },
  { id: "asamblea", label: "Asambleas", icon: Landmark },
  { id: "portal", label: "Portal Residentes", icon: Globe },
  { id: "config", label: "Configuración", icon: Settings },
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
  /** Globitos de aviso por sección (pagos por revisar, solicitudes, etc.) */
  badges?: Record<string, number>;
}

export default function Sidebar({
  activeTab, setActiveTab, isOpen, setIsOpen, onLogout, role,
  colorAcento = COLOR_ACENTO_DEFAULT, nombreConjunto, badges = {},
}: SidebarProps) {
  // El rol "contador" solo ve Cartera, Reportes y Presupuesto (este último en solo lectura).
  const filteredMenuItems = menuItems.filter(item => {
    if (role === "contador") return ["deudores", "reportes", "presupuesto"].includes(item.id);
    return true;
  });

  const lineasNombre = partirNombre(nombreConjunto || "Panel Administrativo");

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[200] md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-[210] w-[288px] max-w-[85vw]
          md:relative md:inset-auto md:shrink-0
          flex flex-col overflow-hidden
          border-r border-white/[0.06] md:border-r-0
          shadow-[0_0_40px_-10px_rgba(2,6,23,0.6)] md:shadow-none
          transition-transform duration-300 ease-out
          ${isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
        `}
        style={{ background: "linear-gradient(180deg, #0e141c 0%, #0b1017 100%)" }}
      >
        {/* ── ENCABEZADO ─────────────────────────────────────────── */}
        <div className="relative shrink-0 px-5 py-5 md:py-0 md:h-[84px] md:flex md:items-center border-b border-white/[0.07] overflow-hidden">
          <SidebarTopLeaves color={colorAcento} className="md:hidden absolute top-0 right-0 w-36 h-auto opacity-80" />
          <div className="relative flex items-center gap-3.5 min-w-0 md:w-full">
            <div
              className="w-[48px] h-[48px] rounded-2xl flex items-center justify-center shrink-0"
              style={{
                background: `linear-gradient(160deg, color-mix(in srgb, ${colorAcento} 78%, white), ${colorAcento})`,
                boxShadow: `0 10px 24px -10px ${hexToRgba(colorAcento, 0.65)}`,
              }}
            >
              <Building2 size={24} strokeWidth={2} className="text-[#14110a]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-white text-[18px] font-extrabold tracking-tight leading-none">
                ADMIN<span style={{ color: colorAcento }}>.</span>
              </h1>
              <p className="mt-1.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] leading-[1.5] text-[#7f8ea6]">
                {lineasNombre.map((linea, i) => (
                  <span key={i} className="block">{linea}</span>
                ))}
              </p>
            </div>
          </div>
        </div>

        {/* ── NAVEGACIÓN ─────────────────────────────────────────── */}
        <nav className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-3.5 pt-6 pb-3">
          <p className="px-1 pb-3 text-[12px] font-bold uppercase tracking-[0.2em] text-[#7f8ea6]">
            Menú
          </p>

          <ul className="space-y-1">
            {filteredMenuItems.map((item) => {
              const isActive = activeTab === item.id;
              const Icon = item.icon;
              return (
                <li key={item.id} className="relative">
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute -left-[9px] top-1/2 -translate-y-1/2 h-9 w-[4px] rounded-full"
                      style={{ backgroundColor: colorAcento, boxShadow: `0 0 12px ${hexToRgba(colorAcento, 0.6)}` }}
                    />
                  )}
                  <button
                    onClick={() => {
                      setActiveTab(item.id);
                      if (typeof window !== "undefined" && window.innerWidth < 768) setIsOpen(false);
                    }}
                    aria-current={isActive ? "page" : undefined}
                    className={`
                      group w-full flex items-center gap-3.5 p-1.5 pr-3.5 rounded-2xl border text-left
                      transition-colors duration-150
                      focus-visible:outline-none focus-visible:ring-2
                      ${isActive ? "" : "border-transparent hover:bg-white/[0.035]"}
                    `}
                    style={
                      isActive
                        ? {
                          background: `linear-gradient(90deg, ${hexToRgba(colorAcento, 0.22)}, ${hexToRgba(colorAcento, 0.07)})`,
                          borderColor: hexToRgba(colorAcento, 0.38),
                          ["--tw-ring-color" as string]: hexToRgba(colorAcento, 0.5),
                        }
                        : { ["--tw-ring-color" as string]: hexToRgba(colorAcento, 0.5) }
                    }
                  >
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${isActive ? "" : "bg-white/[0.06] border-white/[0.04] text-[#d3d9e3] group-hover:text-white"
                        }`}
                      style={
                        isActive
                          ? {
                            backgroundColor: hexToRgba(colorAcento, 0.24),
                            borderColor: hexToRgba(colorAcento, 0.3),
                            color: colorAcento,
                          }
                          : undefined
                      }
                    >
                      <Icon size={19} strokeWidth={1.9} />
                    </span>
                    <span
                      className={`flex-1 min-w-0 truncate text-[15px] ${isActive ? "font-semibold text-white" : "font-medium text-[#d9dee7]"
                        }`}
                    >
                      {item.label}
                    </span>
                    {(badges[item.id] ?? 0) > 0 && (
                      <span className="shrink-0 min-w-[1.35rem] h-[1.35rem] px-1.5 rounded-full text-[11px] font-extrabold flex items-center justify-center bg-rose-500 text-white shadow-[0_0_10px_rgba(244,63,94,0.5)]">
                        {badges[item.id] > 99 ? "99+" : badges[item.id]}
                      </span>
                    )}
                    <ChevronRight
                      size={17}
                      strokeWidth={2}
                      className={`shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 ${isActive ? "" : "text-[#6d7a8e]"
                        }`}
                      style={isActive ? { color: colorAcento } : undefined}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* ── CERRAR SESIÓN ──────────────────────────────────────── */}
        <div className="relative shrink-0 border-t border-white/[0.07] px-3.5 py-3.5 overflow-hidden">
          <SidebarBottomDecor color={colorAcento} className="absolute bottom-0 right-0 w-[200px] h-auto opacity-90" />
          <button
            onClick={onLogout}
            className="
              group relative w-full flex items-center gap-3.5 p-1.5 pr-3.5 rounded-2xl text-left
              transition-colors hover:bg-white/[0.035]
              focus-visible:outline-none focus-visible:ring-2
            "
            style={{ ["--tw-ring-color" as string]: hexToRgba(colorAcento, 0.5) }}
          >
            <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-white/[0.06] border border-white/[0.04] text-[#d3d9e3] transition-colors group-hover:text-white">
              <LogOut size={19} strokeWidth={1.9} />
            </span>
            <span className="text-[15px] font-medium text-[#d9dee7]">Cerrar Sesión</span>
          </button>
        </div>
      </aside>
    </>
  );
}