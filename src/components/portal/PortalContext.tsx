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

// ── Tema (claro/oscuro) y color de acento ───────────────────────────────────
// Cada residente puede elegir su propio tema y color, y solo se aplican a su
// perfil: las preferencias se guardan en este dispositivo bajo una llave que
// incluye su id de residente, así que si varias personas usan el mismo
// computador/tablet para entrar al portal, cada una conserva lo suyo.
export type TemaPortal = "oscuro" | "claro";
export const COLOR_ACENTO_PORTAL_DEFAULT = "#10b981";
const TEMA_KEY_PREFIJO = "portal_tema_";
const ACENTO_KEY_PREFIJO = "portal_color_acento_";

function leerPreferencia(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function guardarPreferencia(key: string, valor: string) {
  try { localStorage.setItem(key, valor); } catch { /* localStorage no disponible */ }
}

interface PortalContextValue {
  residente: ResidentePortal | null;
  setResidente: (r: ResidentePortal | null) => void;
  logout: () => void;
  tamanoTexto: TamanoTexto;
  setTamanoTexto: (t: TamanoTexto) => void;
  tema: TemaPortal;
  setTema: (t: TemaPortal) => void;
  colorAcento: string;
  setColorAcento: (c: string) => void;
}

const PortalContext = createContext<PortalContextValue>({
  residente: null,
  setResidente: () => { },
  logout: () => { },
  tamanoTexto: "normal",
  setTamanoTexto: () => { },
  tema: "oscuro",
  setTema: () => { },
  colorAcento: COLOR_ACENTO_PORTAL_DEFAULT,
  setColorAcento: () => { },
});

const STORAGE_KEY = "portal_residente";

export function PortalProvider({ children }: { children: ReactNode }) {
  const [residente, setResidenteState] = useState<ResidentePortal | null>(null);
  const [tamanoTexto, setTamanoTextoState] = useState<TamanoTexto>("normal");
  const [tema, setTemaState] = useState<TemaPortal>("oscuro");
  const [colorAcento, setColorAcentoState] = useState<string>(COLOR_ACENTO_PORTAL_DEFAULT);

  // Restaurar sesión desde sessionStorage al montar
  useEffect(() => {
    let residenteRestaurado: ResidentePortal | null = null;
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        residenteRestaurado = JSON.parse(raw);
        setResidenteState(residenteRestaurado);
      }
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
    }
    try {
      const savedTexto = localStorage.getItem(TEXTO_KEY) as TamanoTexto | null;
      if (savedTexto && ESCALA_TEXTO[savedTexto]) setTamanoTextoState(savedTexto);
    } catch { /* localStorage no disponible */ }

    // Cargar tema/color propios de este residente (si ya había uno restaurado)
    if (residenteRestaurado) {
      const t = leerPreferencia(TEMA_KEY_PREFIJO + residenteRestaurado.id);
      if (t === "oscuro" || t === "claro") setTemaState(t);
      const c = leerPreferencia(ACENTO_KEY_PREFIJO + residenteRestaurado.id);
      if (c && /^#[0-9A-Fa-f]{6}$/.test(c)) setColorAcentoState(c);
    }
  }, []);

  // Aplica el tamaño de letra a todo el documento (portal completo, incluida
  // la pantalla de login) y lo revierte si se sale de la ruta /portal.
  useEffect(() => {
    document.documentElement.style.fontSize = ESCALA_TEXTO[tamanoTexto];
    return () => { document.documentElement.style.fontSize = ""; };
  }, [tamanoTexto]);

  const setResidente = (r: ResidentePortal | null) => {
    setResidenteState(r);
    if (r) {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(r));
      // Al iniciar sesión, cargar el tema y color guardados para ESTE residente
      const t = leerPreferencia(TEMA_KEY_PREFIJO + r.id);
      setTemaState(t === "oscuro" || t === "claro" ? t : "oscuro");
      const c = leerPreferencia(ACENTO_KEY_PREFIJO + r.id);
      setColorAcentoState(c && /^#[0-9A-Fa-f]{6}$/.test(c) ? c : COLOR_ACENTO_PORTAL_DEFAULT);
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  };

  const setTamanoTexto = (t: TamanoTexto) => {
    setTamanoTextoState(t);
    try { localStorage.setItem(TEXTO_KEY, t); } catch { /* ignore */ }
  };

  const setTema = (t: TemaPortal) => {
    setTemaState(t);
    if (residente) guardarPreferencia(TEMA_KEY_PREFIJO + residente.id, t);
  };

  const setColorAcento = (c: string) => {
    setColorAcentoState(c);
    if (residente) guardarPreferencia(ACENTO_KEY_PREFIJO + residente.id, c);
  };

  const logout = () => setResidente(null);

  return (
    <PortalContext.Provider value={{
      residente, setResidente, logout,
      tamanoTexto, setTamanoTexto,
      tema, setTema,
      colorAcento, setColorAcento,
    }}>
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
