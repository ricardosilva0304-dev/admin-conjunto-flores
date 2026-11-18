"use client";
import { useId } from "react";

/**
 * Decoración de marca (hojas doradas + curvas) usada en el login, el header
 * y el sidebar. Todo se dibuja en SVG con `currentColor`, así que toma el
 * color de acento configurado en Configuración.
 */

type LeafSpec = {
    bx: number; by: number; // base de la hoja
    tx: number; ty: number; // punta de la hoja
    w: number;              // ancho (aprox. el doble del semiancho visible)
    o?: number;             // opacidad relativa
};

function leafPath({ bx, by, tx, ty, w }: LeafSpec) {
    const dx = tx - bx;
    const dy = ty - by;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const p = (t: number, k: number) => `${(bx + dx * t + nx * w * k).toFixed(1)} ${(by + dy * t + ny * w * k).toFixed(1)}`;
    return (
        `M${bx} ${by} C${p(0.2, 1)} ${p(0.78, 0.8)} ${tx} ${ty} ` +
        `C${p(0.78, -0.8)} ${p(0.2, -1)} ${bx} ${by}Z`
    );
}

function Leaves({ leaves, gid }: { leaves: LeafSpec[]; gid: string }) {
    return (
        <>
            <defs>
                <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="currentColor" stopOpacity="0.5" />
                    <stop offset="1" stopColor="currentColor" stopOpacity="0.04" />
                </linearGradient>
            </defs>
            {leaves.map((l, i) => (
                <g key={i} opacity={l.o ?? 1}>
                    <path d={leafPath(l)} fill={`url(#${gid})`} stroke="currentColor" strokeOpacity="0.22" strokeWidth="0.8" />
                    <path d={`M${l.bx} ${l.by} L${l.tx} ${l.ty}`} stroke="currentColor" strokeOpacity="0.18" strokeWidth="0.8" />
                </g>
            ))}
        </>
    );
}

function useGid(prefix: string) {
    return `${prefix}${useId().replace(/:/g, "")}`;
}

interface DecorProps {
    color: string;
    className?: string;
}

/** Racimo grande de hojas + curva con punto (esquina del login). Para la
 *  esquina inferior derecha se rota 180° con `className="rotate-180"`. */
export function LoginCorner({ color, className = "" }: DecorProps) {
    const gid = useGid("lc");
    return (
        <svg
            viewBox="0 0 460 360"
            className={`pointer-events-none select-none ${className}`}
            style={{ color }}
            fill="none"
            aria-hidden="true"
        >
            <Leaves
                gid={gid}
                leaves={[
                    { bx: 20, by: -40, tx: 130, ty: 215, w: 120 },
                    { bx: -40, by: 70, tx: 105, ty: 245, w: 100, o: 0.8 },
                    { bx: 70, by: -20, tx: 295, ty: 175, w: 80, o: 0.9 },
                    { bx: -30, by: -30, tx: 215, ty: 85, w: 70, o: 0.55 },
                ]}
            />
            <path
                d="M0 338 C90 300 190 190 281 97 C322 55 346 24 374 0"
                stroke="currentColor"
                strokeOpacity="0.7"
                strokeWidth="1.3"
            />
            <circle cx="281" cy="97" r="14" fill="currentColor" fillOpacity="0.18" />
            <circle cx="281" cy="97" r="6.5" fill="currentColor" />
        </svg>
    );
}

/** Hojas de la esquina superior derecha del sidebar. */
export function SidebarTopLeaves({ color, className = "" }: DecorProps) {
    const gid = useGid("st");
    return (
        <svg
            viewBox="0 0 160 140"
            className={`pointer-events-none select-none ${className}`}
            style={{ color }}
            fill="none"
            aria-hidden="true"
        >
            <Leaves
                gid={gid}
                leaves={[
                    { bx: 178, by: -12, tx: 112, ty: 122, w: 58 },
                    { bx: 168, by: 30, tx: 66, ty: 98, w: 46, o: 0.85 },
                    { bx: 150, by: -24, tx: 142, ty: 92, w: 40, o: 0.7 },
                ]}
            />
        </svg>
    );
}

/** Curva con punto + hojas de la esquina inferior derecha del sidebar. */
export function SidebarBottomDecor({ color, className = "" }: DecorProps) {
    const gid = useGid("sb");
    return (
        <svg
            viewBox="0 0 240 110"
            className={`pointer-events-none select-none ${className}`}
            style={{ color }}
            fill="none"
            aria-hidden="true"
        >
            <Leaves
                gid={gid}
                leaves={[
                    { bx: 252, by: 128, tx: 190, ty: 36, w: 54 },
                    { bx: 256, by: 122, tx: 140, ty: 100, w: 46, o: 0.85 },
                ]}
            />
            <path
                d="M0 98 C58 106 112 98 150 64 C166 50 180 38 196 28"
                stroke="currentColor"
                strokeOpacity="0.6"
                strokeWidth="1.1"
            />
            <circle cx="187" cy="35" r="9" fill="currentColor" fillOpacity="0.2" />
            <circle cx="187" cy="35" r="4.5" fill="currentColor" />
        </svg>
    );
}

/** Esquina izquierda del header en escritorio: cuarto de círculo dorado + arco fino. */
export function HeaderCornerDesktop({ color, className = "" }: DecorProps) {
    const gid = useGid("hd");
    return (
        <svg
            viewBox="0 0 120 68"
            preserveAspectRatio="xMinYMax slice"
            className={`pointer-events-none select-none ${className}`}
            style={{ color }}
            fill="none"
            aria-hidden="true"
        >
            <defs>
                <linearGradient id={gid} x1="0" y1="1" x2="1" y2="0">
                    <stop offset="0" stopColor="currentColor" stopOpacity="0.95" />
                    <stop offset="1" stopColor="currentColor" stopOpacity="0.55" />
                </linearGradient>
            </defs>
            <circle cx="0" cy="68" r="86" stroke="currentColor" strokeOpacity="0.32" strokeWidth="1" />
            <circle cx="0" cy="68" r="48" fill={`url(#${gid})`} />
        </svg>
    );
}

/** Esquina izquierda del header en celular: curva fina + hojas en la base. */
export function HeaderCornerMobile({ color, className = "" }: DecorProps) {
    const gid = useGid("hm");
    return (
        <svg
            viewBox="0 0 120 60"
            preserveAspectRatio="xMinYMax slice"
            className={`pointer-events-none select-none ${className}`}
            style={{ color }}
            fill="none"
            aria-hidden="true"
        >
            <Leaves
                gid={gid}
                leaves={[
                    { bx: -8, by: 66, tx: 34, ty: 34, w: 26 },
                    { bx: 18, by: 68, tx: 78, ty: 52, w: 20, o: 0.7 },
                ]}
            />
            <path d="M70 0 C 62 22 44 44 20 62" stroke="currentColor" strokeOpacity="0.75" strokeWidth="1" />
        </svg>
    );
}

/** Hojas tenues detrás de la búsqueda (escritorio) o en la esquina derecha (celular). */
export function HeaderLeaves({ color, className = "" }: DecorProps) {
    const gid = useGid("hl");
    return (
        <svg
            viewBox="0 0 150 56"
            preserveAspectRatio="xMidYMax slice"
            className={`pointer-events-none select-none ${className}`}
            style={{ color }}
            fill="none"
            aria-hidden="true"
        >
            <Leaves
                gid={gid}
                leaves={[
                    { bx: 34, by: 62, tx: 18, ty: 20, w: 26, o: 0.8 },
                    { bx: 74, by: 62, tx: 92, ty: 4, w: 34 },
                    { bx: 100, by: 62, tx: 148, ty: 34, w: 30, o: 0.8 },
                    { bx: 60, by: 62, tx: 30, ty: 44, w: 22, o: 0.6 },
                ]}
            />
        </svg>
    );
}

/** Ornamento en la unión sidebar → header (solo escritorio): hojas finas que
 *  nacen del borde izquierdo del header, con curva, punto y un brillo base. */
export function HeaderSeam({ color, className = "" }: DecorProps) {
    const gid = useGid("hs");
    const glow = useGid("hg");
    return (
        <svg
            viewBox="0 0 110 84"
            preserveAspectRatio="xMinYMid slice"
            className={`pointer-events-none select-none ${className}`}
            style={{ color }}
            fill="none"
            aria-hidden="true"
        >
            <defs>
                <radialGradient id={glow} cx="0" cy="1" r="1">
                    <stop offset="0" stopColor="currentColor" stopOpacity="0.42" />
                    <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                </radialGradient>
            </defs>
            <circle cx="0" cy="84" r="64" fill={`url(#${glow})`} />
            <Leaves
                gid={gid}
                leaves={[
                    { bx: -8, by: 92, tx: 52, ty: 8, w: 22 },
                    { bx: -8, by: 52, tx: 94, ty: 42, w: 20, o: 0.8 },
                    { bx: -8, by: 94, tx: 98, ty: 80, w: 15, o: 0.55 },
                ]}
            />
            <path d="M0 62 C30 64 62 50 86 22" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1" />
            <circle cx="86" cy="22" r="6" fill="currentColor" fillOpacity="0.2" />
            <circle cx="86" cy="22" r="2.8" fill="currentColor" />
        </svg>
    );
}

/** Hojas que caen desde la esquina superior derecha del riel lateral (angosto). */
export function RailTopLeaves({ color, className = "" }: DecorProps) {
    const gid = useGid("rt");
    return (
        <svg
            viewBox="0 0 120 130"
            preserveAspectRatio="xMaxYMin meet"
            className={`pointer-events-none select-none ${className}`}
            style={{ color }}
            fill="none"
            aria-hidden="true"
        >
            <Leaves
                gid={gid}
                leaves={[
                    { bx: 138, by: -14, tx: 62, ty: 108, w: 40 },
                    { bx: 130, by: 24, tx: 30, ty: 88, w: 30, o: 0.8 },
                    { bx: 112, by: -22, tx: 112, ty: 80, w: 26, o: 0.6 },
                ]}
            />
        </svg>
    );
}

/** Curva con punto + hojas que suben desde la esquina inferior derecha del riel. */
export function RailBottomDecor({ color, className = "" }: DecorProps) {
    const gid = useGid("rb");
    return (
        <svg
            viewBox="0 0 120 150"
            preserveAspectRatio="xMaxYMax meet"
            className={`pointer-events-none select-none ${className}`}
            style={{ color }}
            fill="none"
            aria-hidden="true"
        >
            <Leaves
                gid={gid}
                leaves={[
                    { bx: 136, by: 166, tx: 86, ty: 58, w: 34 },
                    { bx: 142, by: 160, tx: 38, ty: 122, w: 28, o: 0.8 },
                ]}
            />
            <path
                d="M-4 142 C28 150 62 128 82 94 C92 78 100 64 112 50"
                stroke="currentColor"
                strokeOpacity="0.55"
                strokeWidth="1"
            />
            <circle cx="104" cy="60" r="7" fill="currentColor" fillOpacity="0.2" />
            <circle cx="104" cy="60" r="3.2" fill="currentColor" />
        </svg>
    );
}

/** Dos hojitas que viajan dentro de la píldora activa del menú. */
export function PillLeaves({ color, className = "" }: DecorProps) {
    const gid = useGid("pl");
    return (
        <svg
            viewBox="0 0 60 60"
            preserveAspectRatio="xMaxYMin meet"
            className={`pointer-events-none select-none ${className}`}
            style={{ color }}
            fill="none"
            aria-hidden="true"
        >
            <Leaves
                gid={gid}
                leaves={[
                    { bx: 68, by: -8, tx: 20, ty: 42, w: 17 },
                    { bx: 66, by: 16, tx: 32, ty: 54, w: 12, o: 0.7 },
                ]}
            />
        </svg>
    );
}
