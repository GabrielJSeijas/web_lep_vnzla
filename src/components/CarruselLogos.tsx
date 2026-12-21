import Image from "next/image";
import type { Logo } from "@/server/queries/compartido";

const versiones = {
  patrocinantes: {
    caja: "h-24 w-56 bg-blanco/10",
    imagen: "max-h-14 max-w-40 brightness-0 invert",
    nombre: "text-blanco/70",
  },
  principales: {
    caja: "h-28 w-64 bg-blanco/10",
    imagen: "max-h-16 max-w-48 brightness-0 invert",
    nombre: "text-blanco/70",
  },
  aliados: {
    caja: "h-14 w-32 bg-blanco/10",
    imagen: "max-h-8 max-w-24 brightness-0 invert",
    nombre: "text-blanco/70",
  },
  equipos: {
    caja: "h-11 w-28 bg-gris",
    imagen:
      "max-h-8 max-w-20 mix-blend-multiply grayscale opacity-70 transition group-hover:grayscale-0 group-hover:opacity-100",
    nombre: "text-texto/70",
  },
  participantes: {
    caja: "h-[62px] w-[152px] bg-gris",
    imagen:
      "max-h-11 max-w-30 mix-blend-multiply grayscale opacity-70 transition group-hover:grayscale-0 group-hover:opacity-100",
    nombre: "text-texto/70",
  },
} as const;

/** A partir de esta cantidad los logos desfilan; con menos quedan centrados. */
const MINIMO_PARA_DESFILAR = { patrocinantes: 5, principales: 5, aliados: 6, equipos: 8, participantes: 8 };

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
              width={150}
              height={70}
              loading="lazy"
              className={`h-auto w-auto object-contain ${v.imagen}`}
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
