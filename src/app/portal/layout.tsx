import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { PortalProvider } from "@/components/portal/PortalContext";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Portal Residentes · Parque de las Flores",
  description: "Portal de residentes — Agrupación Residencial El Parque de las Flores",
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${geist.variable} min-h-screen bg-[#0a0e14] font-sans antialiased`}>
      <PortalProvider>
        {children}
      </PortalProvider>
    </div>
  );
}
