"use client";
import { usePortal } from "./PortalContext";

// Envuelve todo /portal para que el fondo exterior (detrás del header, en
// overscroll, etc.) también siga el tema activo, y no se quede fijo en
// oscuro cuando el residente eligió el tema claro.
export default function PortalThemeRoot({ children }: { children: React.ReactNode }) {
    const { tema, colorAcento } = usePortal();
    return (
        <div
            data-portal-theme={tema}
            style={{ ["--portal-accent" as any]: colorAcento }}
            className="min-h-screen bg-[var(--portal-bg)]"
        >
            {children}
        </div>
    );
}