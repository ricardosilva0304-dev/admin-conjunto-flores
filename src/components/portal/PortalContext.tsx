"use client";
import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { supabase } from "@/lib/supabase";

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
// Escala base más compacta: "normal" (14.5px) es el tamaño por defecto; cada residente
// puede achicarlo o agrandarlo desde Configuración.
export type TamanoTexto = "pequeno" | "normal" | "grande" | "xl";
const ESCALA_TEXTO: Record<TamanoTexto, string> = {
  pequeno: "13px",
  normal: "14.5px",
  grande: "16.5px",
  xl: "19px",
};
const TEXTO_KEY = "portal_tamano_texto";

// ── Tema (claro/oscuro) y color de acento ───────────────────────────────────
// Cada residente puede elegir su propio tema y color, y solo se aplican a su
// perfil: las preferencias se guardan en este dispositivo bajo una llave que
// incluye su id de residente, así que si varias personas usan el mismo
// computador/tablet para entrar al portal, cada una conserva lo suyo.
//
// Además se guarda una copia "del dispositivo" (sin id), que es la que se usa
// para pintar la pantalla de login ANTES de identificar al residente (ahí
// todavía no sabemos quién va a entrar). En la práctica, cada residente suele
// entrar siempre desde su propio celular, así que el login ya se ve con su
// tema y color desde el primer momento.
export type TemaPortal = "oscuro" | "claro";
export const COLOR_ACENTO_PORTAL_DEFAULT = "#10b981";
const TEMA_KEY_PREFIJO = "portal_tema_";
const ACENTO_KEY_PREFIJO = "portal_color_acento_";
const TEMA_KEY_DISPOSITIVO = "portal_tema_dispositivo";
const ACENTO_KEY_DISPOSITIVO = "portal_color_acento_dispositivo";

function leerPreferencia(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function guardarPreferencia(key: string, valor: string) {
  try { localStorage.setItem(key, valor); } catch { /* localStorage no disponible */ }
}

interface PortalContextValue {
  residente: ResidentePortal | null;
  token: string | null;
  verificandoSesion: boolean;
  iniciarSesion: (token: string, r: ResidentePortal) => void;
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
  token: null,
  verificandoSesion: true,
  iniciarSesion: () => { },
  setResidente: () => { },
  logout: () => { },
  tamanoTexto: "normal",
  setTamanoTexto: () => { },
  tema: "oscuro",
  setTema: () => { },
  colorAcento: COLOR_ACENTO_PORTAL_DEFAULT,
  setColorAcento: () => { },
});

// Solo guardamos el token de sesión (opaco, emitido por portal_login) en
// sessionStorage. Los datos del residente que se muestran en pantalla se
// vuelven a pedir al servidor con ese token (portal_sesion_actual) cada
// vez que se abre el portal, en lugar de confiar en un objeto que el propio
// navegador podría alterar.
const TOKEN_KEY = "portal_token";

export function PortalProvider({ children }: { children: ReactNode }) {
  const [residente, setResidenteState] = useState<ResidentePortal | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [verificandoSesion, setVerificandoSesion] = useState(true);
  const [tamanoTexto, setTamanoTextoState] = useState<TamanoTexto>("normal");
  const [tema, setTemaState] = useState<TemaPortal>("oscuro");
  const [colorAcento, setColorAcentoState] = useState<string>(COLOR_ACENTO_PORTAL_DEFAULT);

  // Restaurar sesión: se valida el token contra la base de datos (no se
  // confía en nada que ya estuviera guardado en el navegador).
  useEffect(() => {
    // Primero, el tema/color "del dispositivo" (para que el login ya se vea bien
    // desde antes de saber quién va a entrar).
    const tDispositivo = leerPreferencia(TEMA_KEY_DISPOSITIVO);
    if (tDispositivo === "oscuro" || tDispositivo === "claro") setTemaState(tDispositivo);
    const cDispositivo = leerPreferencia(ACENTO_KEY_DISPOSITIVO);
    if (cDispositivo && /^#[0-9A-Fa-f]{6}$/.test(cDispositivo)) setColorAcentoState(cDispositivo);

    try {
      const savedTexto = localStorage.getItem(TEXTO_KEY) as TamanoTexto | null;
      if (savedTexto && ESCALA_TEXTO[savedTexto]) setTamanoTextoState(savedTexto);
    } catch { /* localStorage no disponible */ }

    (async () => {
      let tokenGuardado: string | null = null;
      try { tokenGuardado = sessionStorage.getItem(TOKEN_KEY); } catch { /* ignore */ }

      if (!tokenGuardado) { setVerificandoSesion(false); return; }

      const { data, error } = await supabase.rpc("portal_sesion_actual", { p_token: tokenGuardado });
      if (error || !data) {
        try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
        setVerificandoSesion(false);
        return;
      }

      setTokenState(tokenGuardado);
      setResidenteState(data as ResidentePortal);

      const t = leerPreferencia(TEMA_KEY_PREFIJO + data.id);
      if (t === "oscuro" || t === "claro") setTemaState(t);
      const c = leerPreferencia(ACENTO_KEY_PREFIJO + data.id);
      if (c && /^#[0-9A-Fa-f]{6}$/.test(c)) setColorAcentoState(c);

      setVerificandoSesion(false);
    })();
  }, []);

  // Aplica el tamaño de letra a todo el documento (portal completo, incluida
  // la pantalla de login) y lo revierte si se sale de la ruta /portal.
  useEffect(() => {
    document.documentElement.style.fontSize = ESCALA_TEXTO[tamanoTexto];
    return () => { document.documentElement.style.fontSize = ""; };
  }, [tamanoTexto]);

  // Se llama justo después de un login exitoso (portal_login ya devolvió
  // el token y los datos del residente verificados por el servidor).
  const iniciarSesion = (nuevoToken: string, r: ResidentePortal) => {
    setTokenState(nuevoToken);
    setResidenteState(r);
    try { sessionStorage.setItem(TOKEN_KEY, nuevoToken); } catch { /* ignore */ }
    const t = leerPreferencia(TEMA_KEY_PREFIJO + r.id) || leerPreferencia(TEMA_KEY_DISPOSITIVO);
    setTemaState(t === "oscuro" || t === "claro" ? t : "oscuro");
    const c = leerPreferencia(ACENTO_KEY_PREFIJO + r.id) || leerPreferencia(ACENTO_KEY_DISPOSITIVO);
    setColorAcentoState(c && /^#[0-9A-Fa-f]{6}$/.test(c) ? c : COLOR_ACENTO_PORTAL_DEFAULT);
  };

  // Actualiza solo la copia en memoria del residente (por ejemplo, después
  // de guardar cambios de perfil/vehículos con las funciones RPC). No crea
  // sesión ni toca el token.
  const setResidente = (r: ResidentePortal | null) => {
    setResidenteState(r);
    if (!r) {
      setTokenState(null);
      try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
    }
  };

  const setTamanoTexto = (t: TamanoTexto) => {
    setTamanoTextoState(t);
    try { localStorage.setItem(TEXTO_KEY, t); } catch { /* ignore */ }
  };

  const setTema = (t: TemaPortal) => {
    setTemaState(t);
    if (residente) guardarPreferencia(TEMA_KEY_PREFIJO + residente.id, t);
    guardarPreferencia(TEMA_KEY_DISPOSITIVO, t);
  };

  const setColorAcento = (c: string) => {
    setColorAcentoState(c);
    if (residente) guardarPreferencia(ACENTO_KEY_PREFIJO + residente.id, c);
    guardarPreferencia(ACENTO_KEY_DISPOSITIVO, c);
  };

  const logout = () => {
    // Best-effort: revoca el token en el servidor (si falla igual se cierra
    // la sesión localmente, así que la experiencia no cambia para el residente).
    if (token) supabase.rpc("portal_cerrar_sesion", { p_token: token }).then(() => { }, () => { });
    setResidente(null);
  };

  return (
    <PortalContext.Provider value={{
      residente, token, verificandoSesion, iniciarSesion, setResidente, logout,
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