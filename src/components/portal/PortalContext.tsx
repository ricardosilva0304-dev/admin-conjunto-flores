"use client";
import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export interface ResidentePortal {
  id: number;
  nombre: string;
  torre: string;
  apartamento: string;
  email: string;
  telefono: string;
  num_carros: number;
  num_motos: number;
  num_bicis: number;
}

interface PortalContextValue {
  residente: ResidentePortal | null;
  setResidente: (r: ResidentePortal | null) => void;
  logout: () => void;
}

const PortalContext = createContext<PortalContextValue>({
  residente: null,
  setResidente: () => {},
  logout: () => {},
});

const STORAGE_KEY = "portal_residente";

export function PortalProvider({ children }: { children: ReactNode }) {
  const [residente, setResidenteState] = useState<ResidentePortal | null>(null);

  // Restaurar sesión desde sessionStorage al montar
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) setResidenteState(JSON.parse(raw));
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const setResidente = (r: ResidentePortal | null) => {
    setResidenteState(r);
    if (r) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(r));
    else sessionStorage.removeItem(STORAGE_KEY);
  };

  const logout = () => setResidente(null);

  return (
    <PortalContext.Provider value={{ residente, setResidente, logout }}>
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
