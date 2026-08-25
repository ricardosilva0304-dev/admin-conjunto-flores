import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import FaviconManager from "@/components/FaviconManager";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Parque de las Flores · Admin",
  description: "Sistema de administración Agrupación Residencial El Parque de las Flores",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <FaviconManager />
        {children}
      </body>
    </html>
  );
}