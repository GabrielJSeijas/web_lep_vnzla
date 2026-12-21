import { existsSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";

// El mockup muestra las nueve tarjetas solo con texto, sin íconos.
const INCLUYE = [
  "Sede", "Canchas", "Programación", "Pelotas", "Hidratación",
  "Mesa técnica", "Árbitro", "Resultados", "Medallas y premios",
];

/**
 * TODO(asset): logo de Aguafiel (no hay vectorizado ni en la lista del cliente).
 * Guardarlo como public/logos/aguafiel.svg (o .png) y cambiar la extensión aquí si hace falta.
 */
const LOGO_AGUAFIEL = "/logos/aguafiel.svg";
const hayLogoAguafiel = () => existsSync(join(process.cwd(), "public", LOGO_AGUAFIEL));

export function QueIncluye() {
  const logo = hayLogoAguafiel();
  return (
    <section className="bg-gris py-16 md:py-[76px]">
      <div className="contenedor">
        <h2 className="t-seccion text-center">La liga se encarga de todo</h2>
        <ul className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-[22px]">
          {INCLUYE.map((x) => (
            <li key={x} className="grid min-h-16 place-items-center rounded-xl bg-blanco px-3 py-4 text-center text-sm font-bold">
              {x === "Hidratación" ? (
                <span className="flex flex-col items-center gap-1.5">
                  {x}
                  {logo ? (
                    <Image src={LOGO_AGUAFIEL} alt="Aguafiel" width={96} height={32} className="h-8 w-auto" />
                  ) : (
                    <span className="rounded border border-dashed border-marino/30 px-2 py-0.5 text-xs font-bold text-marino/60">Aguafiel</span>
                  )}
                  <span className="text-[11px] font-semibold tracking-wide text-texto uppercase">Patrocinante oficial</span>
                </span>
              ) : (
                x
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
