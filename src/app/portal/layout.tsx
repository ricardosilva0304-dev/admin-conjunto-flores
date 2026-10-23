import type { Metadata } from "next";
import { PortalProvider } from "@/components/portal/PortalContext";
import PortalThemeRoot from "@/components/portal/PortalThemeRoot";

// La fuente (Plus Jakarta Sans) ya se carga una sola vez en src/app/layout.tsx
// y la variable --font-jakarta se hereda desde el <body>. No volver a declararla
// aquí con otras opciones: Turbopack falla al resolver la misma fuente con
// configuraciones distintas.

export const metadata: Metadata = {
  title: "Portal Residentes · Parque de las Flores",
  description: "Portal de residentes — Agrupación Residencial El Parque de las Flores",
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="font-sans antialiased">
      <PortalProvider>
        <PortalThemeRoot>{children}</PortalThemeRoot>
      </PortalProvider>
    </div>
  );
}