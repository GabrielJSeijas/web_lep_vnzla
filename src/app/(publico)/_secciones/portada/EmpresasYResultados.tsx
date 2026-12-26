import Link from "next/link";
import { getUltimosResultados, hayPartidosJugados } from "@/server/queries/partidos";
import { obtenerConfigWeb } from "@/server/queries/config";
import { CarruselLogos } from "@/components/CarruselLogos";
import { TarjetaPartido } from "@/components/TarjetaPartido";
import { PATROCINANTES_2026, logosVisibles } from "@/data/patrocinantes";
import { getEmpresasCarrusel } from "@/server/queries/empresas";

export async function Empresas() {
  const logos = logosVisibles(await getEmpresasCarrusel(), PATROCINANTES_2026.equipos);
  return (
    <section className="py-12">
      <div className="contenedor">
        <h2 className="t-antetitulo mb-6 text-center text-lima-oscuro">Equipos</h2>
        <CarruselLogos logos={logos} version="equiposMini" />
      </div>
    </section>
  );
}

export async function UltimosResultados() {
  // Modo privado: ni se consulta ni se renderiza nada de partidos.
  if (!(await obtenerConfigWeb()).resultadosPublicos) return null;
  if (!(await hayPartidosJugados())) return null;
  const partidos = await getUltimosResultados();
  return (
    <section className="sobre-claro bg-gris py-16">
      <div className="contenedor">
        <h2 className="t-antetitulo text-lima-oscuro">Última jornada</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {partidos.map((p) => (
            <TarjetaPartido key={p.id} partido={p} />
          ))}
        </div>
        <p className="mt-8 text-center">
          <Link href="/resultados" className="inline-block border-b-2 border-lima pb-1 text-[15px] font-bold text-real">
            Ver la tabla completa
          </Link>
        </p>
      </div>
    </section>
  );
}
