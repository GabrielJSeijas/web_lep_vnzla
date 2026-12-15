import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Boton } from "@/components/Boton";
import { TarjetaEstado } from "@/components/TarjetaEstado";
import { TarjetaPartido } from "@/components/TarjetaPartido";
import { fechaLarga, rangoFechas } from "@/lib/formato";
import { getEstadosConEdiciones } from "@/server/queries/ediciones";
import { getProximosPartidos, getUltimosResultados } from "@/server/queries/partidos";
import { hoyVE } from "@/lib/fechas";

export const metadata: Metadata = {
  title: "Resultados",
  description: "Resultados y tablas de las paradas de la temporada 2027 de la LEP.",
};

async function Contenido() {
  await connection(); // «hoy» cambia cada día
  const [estados, partidos, proximos] = await Promise.all([
    getEstadosConEdiciones(),
    getUltimosResultados(9),
    getProximosPartidos(hoyVE()),
  ]);
  const paradas = estados
    .flatMap((estado) => estado.ediciones.map((parada) => ({ estado, parada })))
    .sort((a, b) => a.parada.fechaInicio.getTime() - b.parada.fechaInicio.getTime());
  const proxima = paradas.find((p) => p.parada.situacion !== "FINALIZADA");

  return (
    <>
      <section className="bg-marino py-20 text-center text-blanco">
        <div className="contenedor">
          <p className="t-antetitulo text-lima">Resultados</p>
          <h1 className="t-seccion mt-4">
            {proxima
              ? `La parada arranca el ${fechaLarga(proxima.parada.fechaInicio)}`
              : "La temporada 2027 ya se jugó"}
          </h1>
          {proxima && (
            <>
              <p className="t-subtitulo mt-3 text-blanco/85">
                {proxima.parada.ciudad}, {proxima.estado.nombre}
              </p>
              <Boton href={`/${proxima.estado.slug}`} className="mt-7">Ver la parada</Boton>
            </>
          )}
        </div>
      </section>

      {proximos.length > 0 && (
        <section className="sobre-claro py-16">
          <div className="contenedor">
            <h2 className="t-seccion mb-8 text-center">Próximos partidos</h2>
            <div className="grid gap-5 md:grid-cols-3">
              {proximos.map((p) => (
                <TarjetaPartido key={p.id} partido={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {partidos.length > 0 && (
        <section className="sobre-claro bg-gris py-16">
          <div className="contenedor grid gap-5 md:grid-cols-3">
            {partidos.map((p) => (
              <TarjetaPartido key={p.id} partido={p} />
            ))}
          </div>
        </section>
      )}

      <section className="sobre-claro py-16">
        <div className="contenedor">
          <h2 className="t-seccion text-center">Temporada 2027</h2>
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {paradas.map(({ estado, parada }) => (
              <li key={parada.id}>
                <TarjetaEstado
                  href={`/${estado.slug}`}
                  estado={estado.nombre}
                  ciudad={parada.ciudad}
                  fechas={rangoFechas(parada.fechaInicio, parada.fechaFin)}
                  situacion={parada.situacion}
                  fotoUrl={estado.fotoUrl}
                />
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

export default function PaginaResultados() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-marino" />}>
      <Contenido />
    </Suspense>
  );
}
