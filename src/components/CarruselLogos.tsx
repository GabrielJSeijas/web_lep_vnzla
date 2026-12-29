import Image from "next/image";
import type { Logo } from "@/server/queries/compartido";

const versiones = {
  patrocinantes: {
    caja: "h-24 w-56 bg-blanco/10",
    imagen: "h-auto w-auto max-h-14 max-w-40 brightness-0 invert",
    nombre: "text-blanco/70",
  },
  /** Tamaño 1: logos a color en fichas blancas sobre el azul (160 px de alto). */
  principales: {
    caja: "h-32 w-56 bg-blanco sm:h-48 sm:w-80",
    imagen: "h-28 w-48 sm:h-40 sm:w-72",
    nombre: "text-marino/70",
  },
  /** Mitad del tamaño de los principales (80 px de alto): logos a color en fichas blancas sobre la franja azul. */
  aliados: {
    caja: "h-20 w-52 bg-blanco sm:h-28 sm:w-72",
    imagen: "h-14 w-40 sm:h-20 sm:w-56",
    nombre: "text-marino/70",
  },
  /** Un cuarto del tamaño de los principales (40 px de alto). */
  equiposMini: {
    caja: "h-12 w-28 bg-gris sm:h-16 sm:w-40",
    imagen: "h-8 w-24 mix-blend-multiply sm:h-10 sm:w-32",
    nombre: "text-texto/70",
  },
  equipos: {
    caja: "h-11 w-28 bg-gris",
    imagen:
      "h-auto w-auto max-h-8 max-w-20 mix-blend-multiply grayscale opacity-70 transition group-hover:grayscale-0 group-hover:opacity-100",
    nombre: "text-texto/70",
  },
  /** Bloque de marcas (P6, P7): logos a color sobre blanco, sin fichas marcadas. Principales toma el tamaño que tenían los aliados. */
  marcasPrincipales: {
    caja: "h-20 w-52 sm:h-28 sm:w-72",
    imagen: "h-14 w-40 sm:h-20 sm:w-56",
    nombre: "text-marino/70",
  },
  /** Aliados: tamaño intermedio. */
  marcasAliados: {
    caja: "h-14 w-40 sm:h-20 sm:w-52",
    imagen: "h-10 w-32 sm:h-14 sm:w-44",
    nombre: "text-marino/70",
  },
  /** Equipos: se queda como estaba. */
  marcasEquipos: {
    caja: "h-12 w-28 sm:h-16 sm:w-40",
    imagen: "h-8 w-24 mix-blend-multiply sm:h-10 sm:w-32",
    nombre: "text-texto/70",
  },
  participantes: {
    caja: "h-[62px] w-[152px] bg-gris",
    imagen:
      "h-auto w-auto max-h-11 max-w-30 mix-blend-multiply grayscale opacity-70 transition group-hover:grayscale-0 group-hover:opacity-100",
    nombre: "text-texto/70",
  },
} as const;

/** A partir de esta cantidad los logos desfilan; con menos quedan centrados. */
const MINIMO_PARA_DESFILAR = { patrocinantes: 5, principales: 5, aliados: 6, equiposMini: 10, equipos: 8, participantes: 8, marcasPrincipales: 5, marcasAliados: 6, marcasEquipos: 10 };

export function CarruselLogos({
  logos,
  version,
}: {
  logos: Logo[];
  version: keyof typeof versiones;
}) {
  if (logos.length === 0) return null;
  const v = versiones[version];
  const desfila = logos.length >= MINIMO_PARA_DESFILAR[version];

  const lista = (copia: boolean) => (
    <ul
      aria-hidden={copia || undefined}
      className={`flex gap-[18px] ${desfila ? "pr-[18px]" : "flex-wrap justify-center"}`}
    >
      {logos.map((l) => (
        <li key={l.id} className={`group grid shrink-0 place-items-center rounded-lg px-3 ${v.caja}`}>
          {l.logoUrl ? (
            <Image
              src={l.logoUrl}
              alt={copia ? "" : l.confirmado ? l.nombre : "Logo de empresa participante"}
              width={400}
              height={160}
              loading="lazy"
              className={`object-contain ${v.imagen}`}
            />
          ) : (
            <span className={`text-center text-xs font-bold uppercase ${v.nombre}`}>{l.nombre}</span>
          )}
        </li>
      ))}
    </ul>
  );

  if (!desfila) return lista(false);

  return (
    <div className="carrusel overflow-hidden" tabIndex={0} role="group" aria-label="Logos">
      <div className="desfile flex w-max" style={{ "--duracion": `${logos.length * 3}s` } as React.CSSProperties}>
        {lista(false)}
        {lista(true)}
      </div>
    </div>
  );
}
