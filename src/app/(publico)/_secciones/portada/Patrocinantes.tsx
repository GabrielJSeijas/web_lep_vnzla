import { marcasPorJerarquia } from "@/server/adapters/publico/marcas";
import { CarruselLogos } from "@/components/CarruselLogos";
import { PATROCINANTES_2026, logosVisibles } from "@/data/patrocinantes";

/**
 * Patrocinantes principales: carrusel que desfila solo, en fichas blancas sobre el azul.
 * Salen del panel; mientras no haya ninguno cargado se muestran los de la temporada 2026.
 */
export async function Patrocinantes() {
  const { principales } = await marcasPorJerarquia();
  const logos = logosVisibles(principales, PATROCINANTES_2026.principales);
  return (
    <section className="bg-marino py-20 md:py-28">
      <div className="contenedor">
        <h2 className="t-antetitulo text-center text-lima">Patrocinantes principales</h2>
        <div aria-hidden className="mx-auto mt-6 h-[3px] w-14 bg-lima" />
        <div className="mx-auto mt-12 max-w-[1100px]">
          <CarruselLogos logos={logos} version="principales" />
        </div>
      </div>
    </section>
  );
}

/** Aliados: franja azul con su carrusel, a la mitad del tamaño de los principales. */
export async function Aliados() {
  const { aliados } = await marcasPorJerarquia();
  const logos = logosVisibles(aliados, PATROCINANTES_2026.aliados);
  return (
    <section className="bg-marino py-14 md:py-16">
      <div className="contenedor">
        <h2 className="mb-8 text-center text-xs font-bold tracking-[4px] text-lima uppercase">Aliados</h2>
        <CarruselLogos logos={logos} version="aliados" />
      </div>
    </section>
  );
}
