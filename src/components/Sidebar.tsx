"use client";
import {
  useCallback, useEffect, useLayoutEffect, useRef, useState,
} from "react";
import {
  Wallet, Zap, ArrowLeftRight, LogOut, Users, MapPin, BarChart3, Settings,
  FolderOpen, Globe, Building2, PiggyBank, Landmark, Search, X,
} from "lucide-react";
import GlobalSearch from "@/components/GlobalSearch";
import { COLOR_ACENTO_DEFAULT } from "@/lib/useConfigGlobal";
import { RailTopLeaves, RailBottomDecor, PillLeaves } from "@/components/ui/BrandDecor";

// `label` es el nombre corto que cabe debajo del ícono; `title` es el nombre completo.
const menuItems = [
  { id: "ingresos", label: "Ingresos", title: "Caja de Ingresos", icon: Wallet },
  { id: "reportes", label: "Reportes", title: "Reportes Mensuales", icon: BarChart3 },
  { id: "causacion", label: "Causación", title: "Causación Mensual", icon: Zap },
  { id: "egresos", label: "Egresos", title: "Gestión de Gastos", icon: ArrowLeftRight },
  { id: "presupuesto", label: "Presupuesto", title: "Presupuesto Anual", icon: PiggyBank },
  { id: "deudores", label: "Cartera", title: "Cartera & Mora", icon: Users },
  { id: "documentos", label: "Documentos", title: "Documentos", icon: FolderOpen },
  { id: "zonas", label: "Reservas", title: "Reservas de Áreas", icon: MapPin },
  { id: "asamblea", label: "Asambleas", title: "Asambleas", icon: Landmark },
  { id: "portal", label: "Portal", title: "Portal de Residentes", icon: Globe },
  { id: "config", label: "Ajustes", title: "Configuración", icon: Settings },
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
  /** Navega a una sección desde el buscador global. */
  onNavigate?: (tab: string) => void;
}

/** Reloj del riel. Vive aparte para que el segundero no re-renderice el menú. */
function RailClock() {
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const hh = now.getHours().toString().padStart(2, "0");
  const mm = now.getMinutes().toString().padStart(2, "0");
  const ss = now.getSeconds().toString().padStart(2, "0");
  const dia = now.toLocaleDateString("es-CO", { weekday: "short" }).replace(".", "");
  const mes = now.toLocaleDateString("es-CO", { month: "short" }).replace(".", "");

  return (
    <div className="rail__clock" suppressHydrationWarning aria-label={`${hh}:${mm}`}>
      <span className="rail__hh">{hh}</span>
      <span className="rail__mm">
        {mm}
        <sup className="rail__ss">{ss}</sup>
      </span>
      <span className="rail__date">{dia} {now.getDate()} {mes}</span>
    </div>
  );
}

export default function Sidebar({
  activeTab, setActiveTab, isOpen, setIsOpen, onLogout, role,
  colorAcento = COLOR_ACENTO_DEFAULT, nombreConjunto, badges = {}, onNavigate,
}: SidebarProps) {
  // El rol "contador" solo ve Cartera, Reportes y Presupuesto (este último en solo lectura).
  const filteredMenuItems = menuItems.filter(item => {
    if (role === "contador") return ["deudores", "reportes", "presupuesto"].includes(item.id);
    return true;
  });

  // ── Píldora que se desliza hasta la sección activa ─────────────────────
  const navRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const btnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const primeraVez = useRef(true);

  // Se escribe directo en el DOM (sin estado) para que el deslizamiento sea fluido.
  const medir = useCallback(() => {
    const pillEl = pillRef.current;
    if (!pillEl) return;
    const el = btnRefs.current.get(activeTab);
    if (!el) { pillEl.style.opacity = "0"; return; }
    pillEl.style.width = `${el.offsetWidth}px`;
    pillEl.style.height = `${el.offsetHeight}px`;
    pillEl.style.transform = `translate(${el.offsetLeft}px, ${el.offsetTop}px)`;
    pillEl.style.opacity = "1";
  }, [activeTab]);

  useLayoutEffect(() => {
    const pillEl = pillRef.current;
    // La primera ubicación no se anima; las siguientes sí.
    if (primeraVez.current && pillEl) pillEl.style.transition = "none";
    medir();
    if (primeraVez.current && pillEl) {
      primeraVez.current = false;
      requestAnimationFrame(() => { pillEl.style.transition = ""; });
    }
  }, [medir, role]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const ro = new ResizeObserver(medir);
    ro.observe(nav);
    window.addEventListener("resize", medir);
    return () => { ro.disconnect(); window.removeEventListener("resize", medir); };
  }, [medir]);

  // Esc cierra el cajón en celular
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setIsOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, setIsOpen]);

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-[3px] z-[200] md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      <aside
        className="rail"
        data-open={isOpen}
        style={{ ["--acc" as string]: colorAcento }}
      >
        {/* Fondo: negro puro con hojas y un resplandor muy tenue */}
        <div className="rail__bg" aria-hidden="true">
          <RailTopLeaves color={colorAcento} className="rail__leaves-top" />
          <RailBottomDecor color={colorAcento} className="rail__leaves-bottom" />
        </div>

        {/* ── CABECERA: marca + búsqueda ─────────────────────────── */}
        <div className="rail__top">
          <div className="rail__logo" title={nombreConjunto || "Panel Administrativo"}>
            <Building2 size={20} strokeWidth={2} />
          </div>

          <button
            onClick={() => setIsOpen(false)}
            className="rail__close"
            aria-label="Cerrar menú"
          >
            <X size={20} strokeWidth={2} />
          </button>

          <GlobalSearch
            onNavigate={onNavigate}
            renderTrigger={(abrir) => (
              <button
                onClick={() => { abrir(); setIsOpen(false); }}
                className="rail__search"
                title="Búsqueda global (Ctrl + K)"
                aria-label="Buscar"
              >
                <Search size={18} strokeWidth={2} />
              </button>
            )}
          />
        </div>

        {/* ── NAVEGACIÓN ─────────────────────────────────────────── */}
        <nav ref={navRef} className="rail__nav no-scrollbar" aria-label="Secciones">
          <span ref={pillRef} aria-hidden="true" className="rail__pill">
            <PillLeaves color={colorAcento} className="rail__pill-leaves" />
          </span>

          <ul className="rail__list">
            {filteredMenuItems.map((item) => {
              const isActive = activeTab === item.id;
              const Icon = item.icon;
              const avisos = badges[item.id] ?? 0;
              return (
                <li key={item.id} className="rail__item">
                  <button
                    ref={(el) => {
                      if (el) btnRefs.current.set(item.id, el);
                      else btnRefs.current.delete(item.id);
                    }}
                    onClick={() => {
                      setActiveTab(item.id);
                      if (typeof window !== "undefined" && window.innerWidth < 768) setIsOpen(false);
                    }}
                    aria-current={isActive ? "page" : undefined}
                    title={item.title}
                    className="rail__btn"
                  >
                    <span className="rail__icon">
                      <Icon size={22} strokeWidth={1.8} />
                      {avisos > 0 && (
                        <span className="rail__badge">{avisos > 99 ? "99+" : avisos}</span>
                      )}
                    </span>
                    <span className="rail__label">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* ── PIE: reloj + salir ─────────────────────────────────── */}
        <div className="rail__foot">
          <RailClock />
          <button onClick={onLogout} className="rail__exit" title="Cerrar sesión">
            <LogOut size={21} strokeWidth={1.8} />
            <span className="rail__label">Salir</span>
          </button>
        </div>
      </aside>
    </>
  );
}
