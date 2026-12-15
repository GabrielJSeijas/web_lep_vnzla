import Image from "next/image";
import { getPatrocinantes } from "@/server/queries/patrocinantes";
import { CarruselLogos } from "@/components/CarruselLogos";

// TODO logos: cuando estén los logos 2027, poner en false para mostrar los
// patrocinantes CIRCUITO de la base de datos en lugar del tablero.
const USAR_TABLERO = true;

async function LogosDeCircuito() {
  return <CarruselLogos logos={await getPatrocinantes("CIRCUITO")} version="patrocinantes" />;
}

export function Patrocinantes() {
  return (
    <section className="bg-marino py-16 md:py-[72px]">
      <div className="contenedor">
        <h2 className="t-antetitulo text-center text-lima">Patrocinantes</h2>
        <div aria-hidden className="mx-auto mt-5 h-[3px] w-14 bg-lima" />
        <div className="mt-9">
          {USAR_TABLERO ? (
            <Image
              src="/img/tablero-patrocinantes-2026.jpg"
              alt="Tablero de cierre de temporada 2026 con los patrocinantes principales, equipos y aliados de la LEP"
              width={1720}
              height={1018}
              sizes="(min-width: 924px) 860px, 100vw"
              quality={90}
              loading="lazy"
              className="mx-auto h-auto w-full max-w-[860px] rounded-2xl bg-blanco"
            />
          ) : (
            <LogosDeCircuito />
          )}
        </div>
      </div>
    </section>
  );
}
