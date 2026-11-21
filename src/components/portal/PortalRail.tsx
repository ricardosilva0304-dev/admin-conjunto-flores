"use client";
import {
    cloneElement, useCallback, useEffect, useLayoutEffect, useRef,
    type ReactElement, type ReactNode,
} from "react";
import { LogOut, Home } from "lucide-react";
import { RailBottomDecor, PillLeaves } from "../ui/BrandDecor";

export interface ItemRail {
    id: string;
    label: string;   // nombre corto bajo el ícono
    title: string;   // nombre completo (tooltip)
    icon: ReactElement<{ size?: number; strokeWidth?: number }>;
}

/**
 * Riel lateral del portal de residentes (solo PC): el mismo diseño del menú del
 * panel de administración — negro puro, ícono sobre etiqueta y una píldora que se
 * desliza hasta la sección activa — pero con el color de acento de la sesión del residente.
 * Los estilos son las clases .rail* de globals.css; el acento llega por --acc.
 */
export default function PortalRail({ items, activeTab, onSelect, onLogout, acento, unidad, votando, notificaciones }: {
    items: ItemRail[];
    activeTab: string;
    onSelect: (id: string) => void;
    onLogout: () => void;
    acento: string;
    unidad: string;
    /** Hay una votación abierta en la asamblea (se marca con un globito en esa sección) */
    votando?: boolean;
    /** Botón de notificaciones (se dibuja encima de "Salir") */
    notificaciones: ReactNode;
}) {
    // ── Píldora que se desliza hasta la sección activa (igual que el admin) ──
    const navRef = useRef<HTMLElement>(null);
    const pillRef = useRef<HTMLSpanElement>(null);
    const btnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
    const primeraVez = useRef(true);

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
        if (primeraVez.current && pillEl) pillEl.style.transition = "none";
        medir();
        if (primeraVez.current && pillEl) {
            primeraVez.current = false;
            requestAnimationFrame(() => { pillEl.style.transition = ""; });
        }
    }, [medir, items.length]);

    useEffect(() => {
        const nav = navRef.current;
        if (!nav) return;
        const ro = new ResizeObserver(medir);
        ro.observe(nav);
        window.addEventListener("resize", medir);
        return () => { ro.disconnect(); window.removeEventListener("resize", medir); };
    }, [medir]);

    return (
        <aside className="rail" data-open="true" style={{ ["--acc" as string]: acento }}>
            <div className="rail__bg" aria-hidden="true">
                <RailBottomDecor color={acento} className="rail__leaves-bottom" />
            </div>

            {/* Unidad del residente */}
            <div className="rail__unit" title={`Tu unidad: ${unidad}`}>
                <Home size={14} strokeWidth={2} />
                <span>{unidad}</span>
            </div>

            <nav ref={navRef} className="rail__nav no-scrollbar" aria-label="Secciones">
                <span ref={pillRef} aria-hidden="true" className="rail__pill">
                    <PillLeaves color={acento} className="rail__pill-leaves" />
                </span>

                <ul className="rail__list">
                    {items.map((item) => {
                        const isActive = activeTab === item.id;
                        return (
                            <li key={item.id} className="rail__item">
                                <button
                                    ref={(el) => {
                                        if (el) btnRefs.current.set(item.id, el);
                                        else btnRefs.current.delete(item.id);
                                    }}
                                    onClick={() => onSelect(item.id)}
                                    aria-current={isActive ? "page" : undefined}
                                    title={item.title}
                                    className="rail__btn"
                                >
                                    <span className="rail__icon">
                                        {cloneElement(item.icon, { size: 22, strokeWidth: 1.8 })}
                                        {item.id === "asamblea" && votando && (
                                            <span className="rail__badge animate-pulse">!</span>
                                        )}
                                    </span>
                                    <span className="rail__label">{item.label}</span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </nav>

            <div className="rail__foot">
                {notificaciones}
                <button onClick={onLogout} className="rail__exit" title="Cerrar sesión">
                    <LogOut size={21} strokeWidth={1.8} />
                    <span className="rail__label">Salir</span>
                </button>
            </div>
        </aside>
    );
}