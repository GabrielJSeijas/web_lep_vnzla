import { CarruselLogos } from "@/components/CarruselLogos";
import { PATROCINANTES_2026 } from "@/data/patrocinantes";
import { marcasPorJerarquia } from "@/server/adapters/publico/marcas";
import { getEmpresasCarrusel } from "@/server/queries/empresas";

const MASCARA = "linear-gradient(to right, transparent, black 6%, black 94%, transparent)";

function Fila({ titulo, hay, children }: { titulo: string; hay: boolean; children: React.ReactNode }) {
  if (!hay) return null;
  return (
    <div className="mt-10 first:mt-0">
      <h3 className="contenedor text-center font-display text-xl font-black tracking-[0.14em] text-[#0f2147] uppercase md:text-2xl">
        {titulo}
      </h3>
      <div aria-hidden className="mx-auto mt-3 h-[2px] w-10 rounded-full bg-[#c3e72e]" />
      {/* Logos directo sobre fondo blanco con desvanecido lateral suave. */}
      <div className="mt-5 py-4" style={{ maskImage: MASCARA, WebkitMaskImage: MASCARA }}>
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
  const [m, eq] = await Promise.all([marcasPorJerarquia(), getEmpresasCarrusel()]);
  // Mientras el panel no tenga ninguna marca activa se usan los logos de 2026; con alguna, manda el panel
  // (si el administrador apaga un carrusel completo, ese carrusel desaparece).
  const hayPanel = m.principales.length + m.aliados.length + eq.length > 0;
  const principales = hayPanel ? m.principales : PATROCINANTES_2026.principales;
  const aliados = hayPanel ? m.aliados : PATROCINANTES_2026.aliados;
  const equipos = hayPanel ? eq : PATROCINANTES_2026.equipos;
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
      <Fila titulo="Patrocinantes principales" hay={principales.length > 0}>
        <CarruselLogos logos={principales} version="marcasPrincipales" />
      </Fila>
      <Fila titulo="Aliados" hay={aliados.length > 0}>
        <CarruselLogos logos={aliados} version="marcasAliados" />
      </Fila>
      <Fila titulo="Equipos" hay={equipos.length > 0}>
        <CarruselLogos logos={equipos} version="marcasEquipos" />
      </Fila>
    </section>
  );
}
