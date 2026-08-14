"use client";
import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export interface ResidentePortal {
  id: number;
  nombre: string;
  torre: string;
  apartamento: string;
  email: string;
  celular: string;
  carros: number;
  motos: number;
  bicis: number;
}

// Tamaño de texto accesible: pensado para residentes mayores que necesitan
// letra más grande. Se aplica al <html> completo (todo usa unidades rem),
// así que un solo cambio agranda absolutamente todo el portal.
export type TamanoTexto = "normal" | "grande" | "xl";
const ESCALA_TEXTO: Record<TamanoTexto, string> = {
  normal: "16px",
  grande: "18px",
  xl: "21px",
};
const TEXTO_KEY = "portal_tamano_texto";

interface PortalContextValue {
  residente: ResidentePortal | null;
  setResidente: (r: ResidentePortal | null) => void;
  logout: () => void;
  tamanoTexto: TamanoTexto;
  setTamanoTexto: (t: TamanoTexto) => void;
}

const PortalContext = createContext<PortalContextValue>({
  residente: null,
  setResidente: () => { },
  logout: () => { },
  tamanoTexto: "normal",
  setTamanoTexto: () => { },
});

const STORAGE_KEY = "portal_residente";

export function PortalProvider({ children }: { children: ReactNode }) {
  const [residente, setResidenteState] = useState<ResidentePortal | null>(null);
  const [tamanoTexto, setTamanoTextoState] = useState<TamanoTexto>("normal");

  // Restaurar sesión desde sessionStorage al montar
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) setResidenteState(JSON.parse(raw));
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
    }
    try {
      const savedTexto = localStorage.getItem(TEXTO_KEY) as TamanoTexto | null;
      if (savedTexto && ESCALA_TEXTO[savedTexto]) setTamanoTextoState(savedTexto);
    } catch { /* localStorage no disponible */ }
  }, []);

  // Aplica el tamaño de letra a todo el documento (portal completo, incluida
  // la pantalla de login) y lo revierte si se sale de la ruta /portal.
  useEffect(() => {
    document.documentElement.style.fontSize = ESCALA_TEXTO[tamanoTexto];
    return () => { document.documentElement.style.fontSize = ""; };
  }, [tamanoTexto]);

  const setResidente = (r: ResidentePortal | null) => {
    setResidenteState(r);
    if (r) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(r));
    else sessionStorage.removeItem(STORAGE_KEY);
  };

  const setTamanoTexto = (t: TamanoTexto) => {
    setTamanoTextoState(t);
    try { localStorage.setItem(TEXTO_KEY, t); } catch { /* ignore */ }
  };

  const logout = () => setResidente(null);

  return (
    <PortalContext.Provider value={{ residente, setResidente, logout, tamanoTexto, setTamanoTexto }}>
      {children}
    </PortalContext.Provider>
  );
}

export function usePortal() {
  return useContext(PortalContext);
}

// ── Utilidad: hash SHA-256 del PIN ────────────────────────────────────────────
export async function hashPin(pin: string): Promise<string> {
  const encoded = new TextEncoder().encode(pin);
  const buf = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
