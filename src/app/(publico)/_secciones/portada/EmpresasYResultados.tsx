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
    <section
      id="equipos"
      className="relative isolate overflow-hidden bg-gradient-to-br from-[#0a1736] via-[#12265c] to-[#1a3b96] py-12 text-white"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
        />
        <div
          className="absolute inset-y-0 -left-24 w-[45%] bg-white/[0.03]"
          style={{ transform: "skewX(-18deg)" }}
        />
      </div>

      <div className="contenedor text-center">
        <h2 className="font-display text-xl font-black tracking-[0.14em] text-white uppercase md:text-2xl">
          Equipos
        </h2>
        <div aria-hidden className="mx-auto mt-3 h-[2px] w-10 rounded-full bg-[#c3e72e]" />
      </div>

      <div
        className="relative mt-8 w-full"
        style={{
          maskImage:
            "linear-gradient(to right, transparent, black 8%, black 92%, transparent)",
          WebkitMaskImage:
            "linear-gradient(to right, transparent, black 8%, black 92%, transparent)",
        }}
      >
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
