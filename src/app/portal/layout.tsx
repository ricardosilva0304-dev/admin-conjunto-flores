import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { PortalProvider } from "@/components/portal/PortalContext";
import PortalThemeRoot from "@/components/portal/PortalThemeRoot";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Portal Residentes · Parque de las Flores",
  description: "Portal de residentes — Agrupación Residencial El Parque de las Flores",
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${geist.variable} font-sans antialiased`}>
      <PortalProvider>
        <PortalThemeRoot>{children}</PortalThemeRoot>
      </PortalProvider>
    </div>
  );
}