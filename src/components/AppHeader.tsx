"use client";
import { useEffect, useState } from "react";
import { Menu, Clock } from "lucide-react";
import GlobalSearch from "@/components/GlobalSearch";
import { SidebarTopLeaves, HeaderCornerMobile, HeaderLeaves } from "@/components/ui/BrandDecor";
import { hexToRgba, nombreVisible, nombreCorto } from "@/lib/utils";

interface AppHeaderProps {
    titulo: string;
    tituloCorto: string;
    nombreConjunto?: string;
    colorAcento: string;
    onOpenMenu: () => void;
    onNavigate: (tab: string) => void;
}

export default function AppHeader({
    titulo, tituloCorto, nombreConjunto, colorAcento, onOpenMenu, onNavigate,
}: AppHeaderProps) {
    // El reloj vive aquí para que el segundero no re-renderice toda la aplicación.
    const [now, setNow] = useState<Date>(() => new Date());
    useEffect(() => {
        const t = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(t);
    }, []);

    const hora = now.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: false });
    const segundos = now.getSeconds().toString().padStart(2, "0");
    const mes = now.toLocaleDateString("es-CO", { month: "short" }).replace(".", "");
    const dia = now.getDate().toString().padStart(2, "0");
    const diaSemana = now.toLocaleDateString("es-CO", { weekday: "long" });
    const anio = now.getFullYear();

    const nombreLargo = nombreVisible(nombreConjunto) || "Plataforma de Gestión";
    const nombreBreve = nombreCorto(nombreConjunto) || "Plataforma de Gestión";

    return (
        <header className="sticky top-0 z-50">
            <div
                className="relative overflow-hidden shadow-[0_10px_30px_-12px_rgba(15,23,42,0.5)]"
                style={{ background: "linear-gradient(135deg, #1c2430 0%, #151c27 100%)" }}
            >
                {/* Decoración — escritorio */}
                {/* Continuación del dibujo del sidebar: mismo color que el sidebar que se difumina hacia el header + hojas en espejo */}
                <div
                    aria-hidden="true"
                    className="hidden md:block absolute left-0 inset-y-0 w-44 pointer-events-none"
                    style={{ background: "linear-gradient(90deg, #0e141c 0%, rgba(14,20,28,0.75) 35%, rgba(14,20,28,0) 100%)" }}
                />
                <SidebarTopLeaves color={colorAcento} className="hidden md:block absolute left-0 top-0 w-36 h-auto opacity-80 -scale-x-100" />
                <HeaderLeaves color={colorAcento} className="hidden xl:block absolute bottom-0 right-[400px] h-full w-40 opacity-60" />

                {/* Decoración — celular / tablet */}
                <HeaderCornerMobile color={colorAcento} className="md:hidden absolute left-0 bottom-0 h-full w-[120px]" />
                <HeaderLeaves color={colorAcento} className="xl:hidden absolute bottom-0 right-0 h-full w-20 opacity-60" />

                <div className="relative flex items-center gap-2.5 min-[400px]:gap-3 h-[62px] md:h-[72px] pl-2 pr-3 min-[400px]:pr-4 md:pl-[112px] md:pr-8">

                    {/* Botón de menú (solo celular) */}
                    <button
                        onClick={onOpenMenu}
                        aria-label="Abrir menú"
                        className="md:hidden shrink-0 w-10 h-10 flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
                    >
                        <Menu size={24} strokeWidth={2} />
                    </button>

                    {/* Título */}
                    <div className="flex-1 min-w-0 pl-1 md:pl-0">
                        <p className="truncate text-[8.5px] min-[400px]:text-[9.5px] md:text-[10px] font-semibold uppercase tracking-[0.14em] min-[400px]:tracking-[0.18em] xl:tracking-[0.24em] leading-none text-slate-400">
                            <span className="xl:hidden">{nombreBreve}</span>
                            <span className="hidden xl:inline">{nombreLargo}</span>
                        </p>
                        <h1 className="mt-1 flex items-center min-w-0 text-white font-bold tracking-normal leading-[1.3] text-[16px] min-[400px]:text-[18px] md:text-[22px]">
                            <span className="truncate py-0.5">
                                <span className="min-[380px]:hidden">{tituloCorto}</span>
                                <span className="hidden min-[380px]:inline">{titulo}</span>
                            </span>
                            {/* Mobile: punto simple */}
                            <span
                                className="xl:hidden shrink-0 ml-2.5 w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: colorAcento }}
                            />
                            {/* Escritorio: línea + punto + estela */}
                            <span className="hidden xl:flex shrink-0 items-center ml-4" aria-hidden="true">
                                <span className="w-7 h-[2px] rounded-full" style={{ backgroundColor: colorAcento }} />
                                <span className="w-1.5 h-1.5 rounded-full -ml-0.5" style={{ backgroundColor: colorAcento }} />
                                <span
                                    className="w-14 h-[2px] ml-0.5 rounded-full"
                                    style={{ background: `linear-gradient(90deg, ${hexToRgba(colorAcento, 0.35)}, transparent)` }}
                                />
                            </span>
                        </h1>
                    </div>

                    {/* Búsqueda global */}
                    <GlobalSearch onNavigate={onNavigate} />

                    {/* Divisor */}
                    <span className="hidden min-[400px]:block shrink-0 w-px h-9 md:h-10 bg-white/10" />

                    {/* Hora */}
                    <div className="flex shrink-0 items-center gap-2" suppressHydrationWarning>
                        <Clock
                            size={22}
                            strokeWidth={2}
                            className="hidden min-[400px]:block md:w-6 md:h-6"
                            style={{ color: colorAcento }}
                        />
                        <div className="flex items-baseline gap-1 text-white">
                            <span className="text-[15px] min-[400px]:text-[17px] md:text-[22px] font-bold tabular-nums tracking-tight leading-none">
                                {hora}
                            </span>
                            <span
                                className="text-[10px] md:text-[12px] font-semibold tabular-nums leading-none"
                                style={{ color: colorAcento }}
                            >
                                {segundos}
                            </span>
                        </div>
                    </div>

                    {/* Fecha: hoja de calendario */}
                    <div className="flex shrink-0 items-center gap-2.5" suppressHydrationWarning>
                        <div className="rounded-xl bg-white/[0.06] ring-1 ring-white/[0.07] p-[3px] md:p-1">
                            <div className="w-8 md:w-10 overflow-hidden rounded-lg text-center leading-none shadow-sm">
                                <div
                                    className="py-[3px] text-[7.5px] md:text-[8.5px] font-extrabold uppercase tracking-wider"
                                    style={{ backgroundColor: colorAcento, color: "#241a05" }}
                                >
                                    {mes}
                                </div>
                                <div className="bg-white py-1 md:py-1.5 text-[13px] md:text-[17px] font-extrabold text-slate-900">
                                    {dia}
                                </div>
                            </div>
                        </div>

                        <div className="hidden min-[520px]:flex flex-col leading-none">
                            <span className="text-[11px] md:text-[12px] font-semibold uppercase tracking-[0.12em] text-slate-300">
                                <span className="xl:hidden">{diaSemana.slice(0, 3)} ·</span>
                                <span className="hidden xl:inline">{diaSemana}</span>
                            </span>
                            <span className="mt-1.5 text-[11px] md:text-[12px] font-medium tracking-[0.1em] text-slate-500">
                                {anio}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </header>
    );
}