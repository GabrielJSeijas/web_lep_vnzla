import { colorDe } from "@/lib/jornadas/reglas";
import type { EquipoLogo } from "@/lib/jornadas/tipos";

/** Solo el logo: el nombre va en el texto alternativo, el tooltip y el aria-label. */
export function LogoEquipo({ equipo, tam = 40 }: { equipo: EquipoLogo; tam?: number }) {
  const caja = { width: tam, height: tam };
  if (equipo.logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={equipo.logoUrl}
        alt={equipo.nombre}
        title={equipo.nombre}
        style={caja}
        className="shrink-0 rounded-full border bg-white object-contain"
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={equipo.nombre}
      title={equipo.nombre}
      style={{ ...caja, background: colorDe(equipo.id), fontSize: Math.round(tam * 0.38) }}
      className="inline-flex shrink-0 items-center justify-center rounded-full font-extrabold text-white"
    >
      {equipo.iniciales}
    </span>
  );
}
