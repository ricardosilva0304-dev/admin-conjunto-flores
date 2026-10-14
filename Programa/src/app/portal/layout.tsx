import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { PortalProvider } from "@/components/portal/PortalContext";
import PortalThemeRoot from "@/components/portal/PortalThemeRoot";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], display: "swap" });

export const metadata: Metadata = {
  title: "Portal Residentes · Parque de las Flores",
  description: "Portal de residentes — Agrupación Residencial El Parque de las Flores",
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${jakarta.variable} font-sans antialiased`}>
      <PortalProvider>
        <PortalThemeRoot>{children}</PortalThemeRoot>
      </PortalProvider>
    </div>
  );
}