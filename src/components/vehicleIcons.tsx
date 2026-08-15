export const CarIcon = ({ className, size = 20 }: { className?: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M5 17H3v-5l2-5h14l2 5v5h-2" />
    <circle cx="7.5" cy="17.5" r="2.5" />
    <circle cx="16.5" cy="17.5" r="2.5" />
    <path d="M5 12h14" />
  </svg>
);

export const MotoIcon = ({ className, size = 20 }: { className?: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="7" cy="17" r="3" />
    <circle cx="17" cy="17" r="3" />
    <path d="M10 17h4" />
    <path d="M12 17V9c0-1.5.8-2.5 2-3 1-.4 2-.2 3 .5" />
    <path d="M7 14c-1-1.5-1-3.5 1-4.5L11 8l2 3h4" />
  </svg>
);

export const BikeIcon = ({ className, size = 20 }: { className?: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="5.5" cy="17.5" r="3.5" />
    <circle cx="18.5" cy="17.5" r="3.5" />
    <path d="M5.5 17.5L10 6h4" />
    <path d="M10 6l2.5 5.5" />
    <path d="M12.5 11.5L18.5 17.5" />
    <path d="M18.5 14V6.5" />
    <path d="M16 6.5h5" />
  </svg>
);

// Chip de conteo de vehículos con nombre visible (ej. "2 Carros"), pensado
// para vivir dentro de una tarjeta ya densa. Se ve bien tanto apilado en
// móvil (wrap) como en línea en pantallas más grandes.
export const VehicleMiniBadge = ({
  icon: Icon, count, label, colorClass, bgClass
}: {
  icon: React.FC<{ className?: string; size?: number }>;
  count: number;
  label: string;
  colorClass: string;
  bgClass: string;
}) => {
  const activo = count > 0;
  const texto = `${label}${count === 1 ? "" : "s"}`;
  return (
    <span
      className={`inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full font-black transition-colors ${activo ? bgClass : "bg-slate-100"
        }`}
    >
      <Icon size={13} className={activo ? colorClass : "text-slate-300"} />
      <span className={`text-[10.5px] tabular-nums leading-none ${activo ? colorClass : "text-slate-300"}`}>
        {count}
      </span>
      <span className={`text-[9px] uppercase tracking-wide leading-none ${activo ? colorClass : "text-slate-300"}`}>
        {texto}
      </span>
    </span>
  );
};

export const ESTRUCTURA_TORRES: Record<string, string[]> = {
  "Torre 1": ["101", "102", "103", "104", "105", "106", "107", "108", "109", "110"],
  "Torre 5": generarAptosEstandar(),
  "Torre 6": generarAptosEstandar(),
  "Torre 7": generarAptosEstandar(),
  "Torre 8": generarAptosEstandar(),
};

export function generarAptosEstandar() {
  const aptos: string[] = [];
  for (let piso = 1; piso <= 6; piso++)
    for (let apto = 1; apto <= 4; apto++)
      aptos.push(`${piso}0${apto}`);
  return aptos;
}
