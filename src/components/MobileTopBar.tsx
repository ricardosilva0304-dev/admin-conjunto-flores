"use client";
import { Menu } from "lucide-react";
import { RailTopLeaves } from "@/components/ui/BrandDecor";

interface MobileTopBarProps {
  nombre: string;
  colorAcento: string;
  /** true si alguna sección tiene avisos pendientes (punto rojo en la hamburguesa). */
  hayAvisos?: boolean;
  onOpenMenu: () => void;
}

/** Barra mínima del celular: hamburguesa + nombre del conjunto. En PC no se muestra. */
export default function MobileTopBar({ nombre, colorAcento, hayAvisos = false, onOpenMenu }: MobileTopBarProps) {
  return (
    <header className="mobilebar md:hidden" style={{ ["--acc" as string]: colorAcento }}>
      <RailTopLeaves color={colorAcento} className="mobilebar__leaves" />
      <button onClick={onOpenMenu} className="mobilebar__btn" aria-label="Abrir menú">
        <Menu size={26} strokeWidth={2} />
        {hayAvisos && <span className="mobilebar__dot" />}
      </button>
      <h1 className="mobilebar__name">{nombre}</h1>
    </header>
  );
}
