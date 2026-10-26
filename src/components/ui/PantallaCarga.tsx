"use client";
import { useMemo, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { Building2 } from "lucide-react";
import { LoginCorner } from "./BrandDecor";
import { COLOR_ACENTO_DEFAULT, MARCA_CACHE_KEY } from "@/lib/useConfigGlobal";
import { nombreCorto } from "@/lib/utils";

// ─────────────────────────────────────────────────────────────────────────────
// LOADER DE MARCA
//  · <PantallaCarga />  → pantalla completa (sesión, portal). Mismo lenguaje visual
//    que el login: fondo cálido con resplandor del acento, marca en cuadrado
//    redondeado, wordmark en cursiva, hojas en las esquinas.
//  · <CargandoInline /> → versión compacta para secciones dentro de la app.
//
// Todo es CSS puro (transform/opacity) y se adapta con clamp()/vmin a celular y PC.
// Respeta prefers-reduced-motion. El color de acento se toma de la configuración y,
// mientras esta llega de la base de datos, del último valor guardado en el
// navegador (así no aparece un destello del color por defecto).
// ─────────────────────────────────────────────────────────────────────────────

const HEX = /^#[0-9a-fA-F]{6}$/;
const colorValido = (c?: string | null) => (c && HEX.test(c) ? c : COLOR_ACENTO_DEFAULT);

// Lectura del navegador sin estado ni efectos: en el servidor devuelve "no montado" / sin caché,
// y en el cliente, ya hidratado, devuelve los valores reales (sin errores de hidratación).
const sinSuscripcion = () => () => {};
function leerMarcaCache(): string | null {
  try { return window.localStorage.getItem(MARCA_CACHE_KEY); } catch { return null; }
}

const CSS = `
@property --ld-a { syntax: "<color>"; inherits: true; initial-value: #10b981; }

.ld-root, .ld-inline {
  --ld-ease: cubic-bezier(.22, 1, .36, 1);
  --ld-w: 3px;
  --ld-dot: 8px;
}

/* ───────── Pantalla completa ───────── */
.ld-root {
  --ld-bg: #0a0905; --ld-fg: #fff; --ld-muted: #a1a1aa; --ld-faint: #71717a;
  --ld-track: rgba(255,255,255,.08); --ld-leaf: .55;
  --ld-g1: 16%; --ld-g2: 10%; --ld-g3: 8%; --ld-g4: 10%;
  --ld-m: clamp(72px, 9vmin, 100px);
  position: relative; display: flex; align-items: center; justify-content: center;
  width: 100%; min-height: 100vh; min-height: 100dvh; overflow: hidden;
  padding: max(1.5rem, env(safe-area-inset-top)) 1.5rem max(1.5rem, env(safe-area-inset-bottom));
  background: var(--ld-bg); color: var(--ld-fg);
  transition: --ld-a .7s ease;
}
.ld-bg {
  position: absolute; inset: 0; pointer-events: none;
  background:
    radial-gradient(34% 28% at 50% 46%, color-mix(in srgb, var(--ld-a) var(--ld-g4), transparent), transparent 72%),
    radial-gradient(60% 42% at 50% 0%, color-mix(in srgb, var(--ld-a) var(--ld-g1), transparent), transparent 72%),
    radial-gradient(45% 35% at 100% 100%, color-mix(in srgb, var(--ld-a) var(--ld-g2), transparent), transparent 70%),
    radial-gradient(40% 30% at 0% 0%, color-mix(in srgb, var(--ld-a) var(--ld-g3), transparent), transparent 70%);
  animation: ld-fade 1s ease both;
}
.ld-leaf { position: absolute; pointer-events: none; width: clamp(200px, 34vw, 440px); }
.ld-leaf svg { display: block; width: 100%; height: auto; }
.ld-leaf-a { top: 0; left: 0; animation: ld-leaf-a 1.3s var(--ld-ease) .1s both; }
.ld-leaf-b { bottom: 0; right: 0; transform: rotate(180deg); animation: ld-leaf-b 1.3s var(--ld-ease) .2s both; }

.ld-stack {
  position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center;
  text-align: center; width: max-content; max-width: calc(100vw - 2rem);
}

/* Órbita: pista + arco tipo cometa + arco interior + resplandor */
.ld-orbit, .ld-orbit-i {
  position: relative; display: grid; place-items: center; flex-shrink: 0;
}
.ld-orbit { width: calc(var(--ld-m) * 1.78); height: calc(var(--ld-m) * 1.78); animation: ld-in .8s var(--ld-ease) both; }
.ld-track, .ld-glow, .ld-spin, .ld-spin-b { position: absolute; border-radius: 50%; }
.ld-track { inset: 0; border: 1px solid var(--ld-track); }
.ld-glow {
  inset: -32%;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--ld-a) 40%, transparent), transparent 70%);
  animation: ld-glow 2.8s ease-in-out infinite;
}
.ld-spin { inset: 0; animation: ld-rot 1.6s cubic-bezier(.45,.05,.55,.95) infinite; will-change: transform; }
.ld-spin-b { inset: 11%; opacity: .5; --ld-w: 2px; animation: ld-rot-r 2.8s linear infinite; will-change: transform; }
.ld-arc {
  position: absolute; inset: 0; border-radius: 50%;
  background: conic-gradient(from 0deg, transparent 0deg, transparent 140deg,
    color-mix(in srgb, var(--ld-a) 28%, transparent) 220deg, var(--ld-a) 360deg);
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - var(--ld-w)), #000 calc(100% - var(--ld-w) + .6px));
          mask: radial-gradient(farthest-side, transparent calc(100% - var(--ld-w)), #000 calc(100% - var(--ld-w) + .6px));
}
.ld-spin-b .ld-arc {
  background: conic-gradient(from 0deg, transparent 0deg, transparent 220deg, var(--ld-a) 360deg);
}
.ld-dot {
  position: absolute; left: 50%; top: calc((var(--ld-w) - var(--ld-dot)) / 2);
  width: var(--ld-dot); height: var(--ld-dot); margin-left: calc(var(--ld-dot) / -2);
  border-radius: 50%; background: var(--ld-a);
  box-shadow: 0 0 12px 2px color-mix(in srgb, var(--ld-a) 70%, transparent);
}

/* Marca central */
.ld-mark {
  position: relative; z-index: 1; display: grid; place-items: center; overflow: hidden;
  width: var(--ld-m); height: var(--ld-m); border-radius: calc(var(--ld-m) * .3); color: #14110a;
  background: linear-gradient(160deg, color-mix(in srgb, var(--ld-a) 78%, white), var(--ld-a));
  box-shadow: 0 18px 50px -12px color-mix(in srgb, var(--ld-a) 55%, transparent);
  animation: ld-breathe 2.6s ease-in-out infinite;
}
.ld-mark svg { width: 50%; height: 50%; }
.ld-mark::after {
  content: ""; position: absolute; inset: -20%;
  background: linear-gradient(105deg, transparent 40%, rgba(255,255,255,.5) 50%, transparent 60%);
  transform: translateX(-120%); animation: ld-shine 2.8s ease-in-out .6s infinite;
}

/* Textos */
.ld-title {
  margin: calc(var(--ld-m) * .36) 0 0; font-weight: 800; font-style: italic; letter-spacing: -.025em;
  line-height: 1; font-size: clamp(34px, 5.4vmin, 52px); animation: ld-in .8s var(--ld-ease) .12s both;
}
.ld-title span { color: var(--ld-a); transition: color .7s ease; }
.ld-name {
  margin: .95em 0 0; max-width: 84vw; font-size: clamp(10px, 1.5vmin, 12px); font-weight: 500;
  text-transform: uppercase; letter-spacing: .3em; line-height: 1.6; color: var(--ld-muted);
  text-wrap: balance; animation: ld-in .8s var(--ld-ease) .22s both;
}
.ld-bar {
  position: relative; overflow: hidden; margin-top: 1.7rem; width: clamp(120px, 26vw, 170px); height: 3px;
  border-radius: 99px; background: var(--ld-track); animation: ld-in .8s var(--ld-ease) .32s both;
}
.ld-bar::before {
  content: ""; position: absolute; inset: 0 auto 0 0; width: 42%; border-radius: inherit;
  background: linear-gradient(90deg, transparent, var(--ld-a) 45%, var(--ld-a) 55%, transparent);
  animation: ld-bar 1.7s ease-in-out infinite;
}
.ld-msg {
  display: flex; align-items: center; margin: .95rem 0 0; font-size: 12.5px; font-weight: 500;
  letter-spacing: .02em; color: var(--ld-faint); animation: ld-in .8s var(--ld-ease) .42s both;
}
.ld-dots { display: inline-flex; margin-left: 4px; }
.ld-dots i { width: 3px; height: 3px; margin-left: 3px; border-radius: 50%; background: currentColor; animation: ld-dot 1.2s ease-in-out infinite both; }
.ld-dots i:nth-child(2) { animation-delay: .18s; }
.ld-dots i:nth-child(3) { animation-delay: .36s; }

/* ───────── Variante en línea (dentro de la app) ───────── */
.ld-inline {
  --ld-track: rgba(100,116,139,.22); --ld-size: 64px;
  --ld-w: max(2px, calc(var(--ld-size) * .045)); --ld-dot: max(5px, calc(var(--ld-size) * .11));
  display: inline-flex; flex-direction: column; align-items: center; gap: 14px; color: #64748b;
  transition: --ld-a .7s ease;
}
.ld-orbit-i { width: var(--ld-size); height: var(--ld-size); }
.ld-orbit-i .ld-glow { inset: -20%; background: radial-gradient(closest-side, color-mix(in srgb, var(--ld-a) 26%, transparent), transparent 70%); }
.ld-core {
  width: 24%; height: 24%; border-radius: 50%; background: var(--ld-a);
  box-shadow: 0 0 14px color-mix(in srgb, var(--ld-a) 60%, transparent);
  animation: ld-breathe 1.8s ease-in-out infinite;
}
.ld-i-msg { margin: 0; font-size: 13px; font-weight: 600; letter-spacing: .01em; }

/* ───────── Animaciones ───────── */
@keyframes ld-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes ld-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes ld-leaf-a { from { opacity: 0; transform: translate(-16px, -16px); } to { opacity: var(--ld-leaf); transform: none; } }
@keyframes ld-leaf-b { from { opacity: 0; transform: rotate(180deg) translate(-16px, -16px); } to { opacity: var(--ld-leaf); transform: rotate(180deg); } }
@keyframes ld-rot { to { transform: rotate(360deg); } }
@keyframes ld-rot-r { to { transform: rotate(-360deg); } }
@keyframes ld-glow { 0%, 100% { opacity: .55; transform: scale(.92); } 50% { opacity: 1; transform: scale(1.06); } }
@keyframes ld-breathe { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.045); } }
@keyframes ld-shine { 0% { transform: translateX(-120%); } 55%, 100% { transform: translateX(120%); } }
@keyframes ld-bar { 0% { transform: translateX(-110%); } 100% { transform: translateX(260%); } }
@keyframes ld-dot { 0%, 80%, 100% { opacity: .2; } 40% { opacity: 1; } }
@keyframes ld-glow-soft { 0%, 100% { opacity: .55; } 50% { opacity: 1; } }

/* Menos movimiento: sin giros ni desplazamientos, solo un pulso suave de opacidad */
@media (prefers-reduced-motion: reduce) {
  .ld-root *, .ld-root *::before, .ld-root *::after,
  .ld-inline *, .ld-inline *::before, .ld-inline *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; }
  .ld-glow { animation: ld-glow-soft 3s ease-in-out infinite !important; }
  .ld-bar::before { width: 60%; transform: none; animation: none !important; }
}
`;

// ═════════════════════════════════════════════════════════════════════════════
// PANTALLA COMPLETA
// ═════════════════════════════════════════════════════════════════════════════
interface PantallaCargaProps {
  /** Color de acento ya resuelto (config o preferencia del usuario). */
  acento?: string;
  /** Nombre completo del conjunto; se muestra abreviado. */
  nombreConjunto?: string;
  /** Palabra grande bajo la marca ("ADMIN", "PORTAL"). */
  titulo?: string;
  /** Ícono dentro de la marca. Por defecto, el edificio del login. */
  icono?: ReactNode;
  /** Texto bajo la barra de progreso. */
  mensaje?: string;
  tema?: "oscuro" | "claro";
  /** Fondo personalizado (p. ej. "var(--portal-bg)" para seguir el tema del portal). */
  fondo?: string;
  /** Mientras la configuración llega de la base de datos, usa el color y nombre
   *  guardados en el navegador en lugar de los valores por defecto. */
  configCargando?: boolean;
}

export function PantallaCarga({
  acento, nombreConjunto, titulo = "ADMIN", icono, mensaje = "Cargando",
  tema = "oscuro", fondo, configCargando = false,
}: PantallaCargaProps) {
  const montado = useSyncExternalStore(sinSuscripcion, () => true, () => false);
  const cacheRaw = useSyncExternalStore(sinSuscripcion, leerMarcaCache, () => null);
  const cache = useMemo<{ color?: string; nombre?: string } | null>(() => {
    if (!cacheRaw) return null;
    try {
      const j = JSON.parse(cacheRaw);
      return {
        color: typeof j?.color === "string" && HEX.test(j.color) ? j.color : undefined,
        nombre: typeof j?.nombre === "string" ? j.nombre.slice(0, 120) : undefined,
      };
    } catch { return null; } // dato corrupto: se usan los valores recibidos
  }, [cacheRaw]);

  const claro = tema === "claro";
  const usarCache = configCargando && cache;
  const color = colorValido((usarCache && cache.color) || acento);
  const nombre = nombreCorto((usarCache && cache.nombre) || nombreConjunto || "");

  const vars: CSSProperties = {
    ["--ld-a" as string]: color,
    ["--ld-bg" as string]: fondo ?? (claro ? "#eef1f6" : "#0a0905"),
    ...(claro ? {
      ["--ld-fg" as string]: "#0f172a",
      ["--ld-muted" as string]: "#64748b",
      ["--ld-faint" as string]: "#94a3b8",
      ["--ld-track" as string]: "rgba(15,23,42,.1)",
      ["--ld-leaf" as string]: ".35",
      ["--ld-g1" as string]: "12%", ["--ld-g2" as string]: "8%", ["--ld-g3" as string]: "6%", ["--ld-g4" as string]: "8%",
    } : {}),
  };

  // Antes de montar solo se pinta el fondo: así el servidor nunca dibuja el color por defecto.
  if (!montado) {
    return (<><style>{CSS}</style><div className="ld-root" style={vars} aria-hidden="true" /></>);
  }

  return (
    <div className="ld-root" style={vars} role="status" aria-live="polite" aria-busy="true" aria-label={mensaje}>
      <style>{CSS}</style>
      <div className="ld-bg" aria-hidden="true" />
      <div className="ld-leaf ld-leaf-a" aria-hidden="true"><LoginCorner color={color} /></div>
      <div className="ld-leaf ld-leaf-b" aria-hidden="true"><LoginCorner color={color} /></div>

      <div className="ld-stack">
        <div className="ld-orbit" aria-hidden="true">
          <span className="ld-track" />
          <span className="ld-glow" />
          <span className="ld-spin-b"><span className="ld-arc" /></span>
          <span className="ld-spin"><span className="ld-arc" /><span className="ld-dot" /></span>
          <div className="ld-mark">{icono ?? <Building2 strokeWidth={1.8} />}</div>
        </div>

        <h1 className="ld-title">{titulo}<span>.</span></h1>
        {nombre && <p className="ld-name">{nombre}</p>}
        <div className="ld-bar" aria-hidden="true" />
        <p className="ld-msg">{mensaje}<span className="ld-dots" aria-hidden="true"><i /><i /><i /></span></p>
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// EN LÍNEA (secciones dentro de la app)
// ═════════════════════════════════════════════════════════════════════════════
export function CargandoInline({ acento, mensaje, tamano = 64, className = "", colorTexto }: {
  /** Color de acento. Si no se pasa, usa el de la marca guardada en el navegador. */
  acento?: string; mensaje?: string; tamano?: number; className?: string;
  /** Color del mensaje (p. ej. "var(--portal-text-muted)" para respetar el tema del portal). */
  colorTexto?: string;
}) {
  const cacheRaw = useSyncExternalStore(sinSuscripcion, leerMarcaCache, () => null);
  const colorCache = useMemo(() => {
    if (!cacheRaw) return undefined;
    try { const j = JSON.parse(cacheRaw); return typeof j?.color === "string" && HEX.test(j.color) ? j.color : undefined; }
    catch { return undefined; }
  }, [cacheRaw]);

  const vars: CSSProperties = {
    ["--ld-a" as string]: colorValido(acento ?? colorCache),
    ["--ld-size" as string]: `${tamano}px`,
    ...(colorTexto ? { color: colorTexto } : {}),
  };
  return (
    <div className={`ld-inline ${className}`} style={vars} role="status" aria-live="polite" aria-label={mensaje || "Cargando"}>
      <style>{CSS}</style>
      <div className="ld-orbit-i" aria-hidden="true">
        <span className="ld-track" />
        <span className="ld-glow" />
        <span className="ld-spin"><span className="ld-arc" /><span className="ld-dot" /></span>
        <span className="ld-core" />
      </div>
      {mensaje && <p className="ld-i-msg">{mensaje}</p>}
    </div>
  );
}

export default PantallaCarga;
