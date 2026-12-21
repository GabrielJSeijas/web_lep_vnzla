import Image from "next/image";
import { marcasPorJerarquia } from "@/server/adapters/publico/marcas";
import { CarruselLogos } from "@/components/CarruselLogos";

/**
 * Patrocinantes principales (carrusel grande) y aliados (mitad del tamaño), desde el panel.
 * Mientras el panel no tenga patrocinantes cargados se muestra el tablero 2026.
 * TODO(asset): cuando estén los logos 2027 en el panel, el tablero deja de usarse y se puede borrar.
 */
export async function Patrocinantes() {
  const { principales, aliados } = await marcasPorJerarquia();
  const hayMarcas = principales.length > 0 || aliados.length > 0;
  return (
    <section className="bg-marino py-16 md:py-[72px]">
      <div className="contenedor">
        <h2 className="t-antetitulo text-center text-lima">Patrocinantes</h2>
        <div aria-hidden className="mx-auto mt-5 h-[3px] w-14 bg-lima" />
        {hayMarcas ? (
          <div className="mt-9 flex flex-col gap-10">
            {principales.length > 0 && <CarruselLogos logos={principales} version="principales" />}
            {aliados.length > 0 && (
              <div>
                <h3 className="mb-5 text-center text-xs font-bold tracking-[4px] text-blanco/80 uppercase">Aliados</h3>
                <CarruselLogos logos={aliados} version="aliados" />
              </div>
            )}
          </div>
        ) : (
          <div className="mt-9">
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
          </div>
        )}
      </div>
    </section>
  );
}
