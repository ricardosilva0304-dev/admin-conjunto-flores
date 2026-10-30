import type { Metadata, Viewport } from "next";
import { PortalProvider } from "@/components/portal/PortalContext";
import PortalThemeRoot from "@/components/portal/PortalThemeRoot";
import PortalPwa from "@/components/portal/PortalPwa";

// La fuente (Plus Jakarta Sans) ya se carga una sola vez en src/app/layout.tsx
// y la variable --font-jakarta se hereda desde el <body>. No volver a declararla
// aquí con otras opciones: Turbopack falla al resolver la misma fuente con
// configuraciones distintas.

export const metadata: Metadata = {
  title: "Portal Residentes · Parque de las Flores",
  description: "Portal de residentes — Agrupación Residencial El Parque de las Flores",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Mi Conjunto", statusBarStyle: "black-translucent" },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#151c27" };

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="font-sans antialiased">
      <PortalProvider>
        <PortalPwa />
        <PortalThemeRoot>{children}</PortalThemeRoot>
      </PortalProvider>
    </div>
  );
}