import { CarruselLogos } from "@/components/CarruselLogos";
import { PATROCINANTES_2026, logosVisibles } from "@/data/patrocinantes";
import { marcasPorJerarquia } from "@/server/adapters/publico/marcas";
import { getEmpresasCarrusel } from "@/server/queries/empresas";

const MASCARA = "linear-gradient(to right, transparent, black 6%, black 94%, transparent)";

function Fila({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="mt-10 first:mt-0">
      <h3 className="contenedor text-center font-display text-xl font-black tracking-[0.14em] text-white uppercase md:text-2xl">
        {titulo}
      </h3>
      <div aria-hidden className="mx-auto mt-3 h-[2px] w-10 rounded-full bg-[#c3e72e]" />
      {/* Cinta blanca sobre el fondo azul: los logos van sobre blanco, sin fichas. */}
      <div className="mt-5 bg-blanco py-5" style={{ maskImage: MASCARA, WebkitMaskImage: MASCARA }}>
        {children}
      </div>
    </div>
  );
}

/**
 * Los tres carruseles de marcas, siempre juntos y uno debajo del otro: Principales, Aliados y Equipos.
 * Van al final del inicio y en la página de patrocinio. TODO(P9): Tony confirma qué principales siguen en 2027.
 */
export async function MarcasJuntas() {
  const [{ principales, aliados }, equipos] = await Promise.all([marcasPorJerarquia(), getEmpresasCarrusel()]);
  return (
    <section
      id="marcas"
      className="relative isolate overflow-hidden bg-gradient-to-br from-[#0a1736] via-[#12265c] to-[#1a3b96] py-14 text-white md:py-[72px]"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
        style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)", backgroundSize: "28px 28px" }}
      />
      <Fila titulo="Patrocinantes principales">
        <CarruselLogos logos={logosVisibles(principales, PATROCINANTES_2026.principales)} version="marcasPrincipales" />
      </Fila>
      <Fila titulo="Aliados">
        <CarruselLogos logos={logosVisibles(aliados, PATROCINANTES_2026.aliados)} version="marcasAliados" />
      </Fila>
      <Fila titulo="Equipos">
        <CarruselLogos logos={logosVisibles(equipos, PATROCINANTES_2026.equipos)} version="marcasEquipos" />
      </Fila>
    </section>
  );
}
