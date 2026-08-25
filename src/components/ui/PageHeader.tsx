"use client";
import { ReactNode } from "react";
import { hexToRgba } from "@/lib/utils";
import { COLOR_ACENTO_DEFAULT } from "@/lib/useConfigGlobal";

interface PageHeaderProps {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  colorAcento?: string;
  /** Contenido a la derecha: botones de acción, filtros rápidos, etc. */
  actions?: ReactNode;
  /** Fila opcional debajo (chips de KPI rápidos, tabs, etc.) */
  children?: ReactNode;
}

/**
 * Cabecera oscura estándar para toda la app (mismo tono que el Sidebar,
 * #111114). Da a cada sección un punto de anclaje visual consistente:
 * ícono + título + descripción a la izquierda, acciones a la derecha,
 * y una fila opcional debajo para KPIs / filtros.
 */
export default function PageHeader({
  icon,
  title,
  subtitle,
  colorAcento = COLOR_ACENTO_DEFAULT,
  actions,
  children,
}: PageHeaderProps) {
  return (
    <div
      className="cf-panel-dark relative overflow-hidden mb-5 sm:mb-6 px-4 py-5 sm:px-7 sm:py-6"
      style={{ ["--accent" as any]: colorAcento }}
    >
      {/* halo decorativo con el color de acento */}
      <div
        className="absolute -top-16 -right-16 w-56 h-56 rounded-full blur-3xl pointer-events-none opacity-60"
        style={{ backgroundColor: hexToRgba(colorAcento, 0.16) }}
      />
      <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: hexToRgba(colorAcento, 0.15), color: colorAcento }}
          >
            {icon}
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-white leading-tight truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-[11px] sm:text-xs font-semibold text-white/40 mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>
        )}
      </div>

      {children && (
        <div className="relative mt-5 pt-5 border-t border-white/[0.08]">{children}</div>
      )}
    </div>
  );
}
