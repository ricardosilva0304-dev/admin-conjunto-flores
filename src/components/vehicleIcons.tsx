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

// Badge compacto de conteo de vehículos, pensado para vivir dentro de una
// tarjeta ya densa (fila horizontal, no ocupa mucho alto).
export const VehicleMiniBadge = ({
  icon: Icon, count, activeColor
}: {
  icon: React.FC<{ className?: string; size?: number }>;
  count: number;
  activeColor: string;
}) => (
  <span className={`inline-flex items-center gap-1 text-[10px] font-black tabular-nums ${count > 0 ? activeColor : "text-slate-300"}`}>
    <Icon size={13} className={count > 0 ? activeColor : "text-slate-300"} />
    {count}
  </span>
);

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
