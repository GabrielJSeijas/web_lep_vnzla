import { fechaLarga, nombreEquipo } from "@/lib/formato";
import { getPartidosDeEdicion, getPatrocinantes } from "@/lib/queries";
import { CarruselLogos } from "../CarruselLogos";
import { TablaPosiciones } from "../TablaPosiciones";
import { TarjetaPartido } from "../TarjetaPartido";
import type { Estado, Parada } from "./DatosParada";

export async function PatrocinantesParada({ estado, parada }: { estado: Estado; parada: Parada }) {
  const logos = await getPatrocinantes("REGIONAL", estado.id, parada.id);
  if (logos.length === 0) return null;
  return (
    <section className="bg-marino py-14">
      <div className="contenedor-estado">
        <h3 className="t-antetitulo mb-6 text-center text-lima">Patrocinantes de esta parada</h3>
        <CarruselLogos logos={logos} version="patrocinantes" />
      </div>
    </section>
  );
}

export function EmpresasInscritas({ parada }: { parada: Parada }) {
  if (parada.empresas.length === 0) return null;
  return (
    <section className="py-14">
      <div className="contenedor-estado">
        <h3 className="t-antetitulo mb-6 text-center text-lima-oscuro">Empresas inscritas</h3>
        <CarruselLogos logos={parada.empresas} version="participantes" />
      </div>
    </section>
  );
}

const tituloCategoria = (nombre: string) => (nombre.endsWith("ª") ? `${nombre} categoría` : nombre);

export async function TablaParada({ parada }: { parada: Parada }) {
  const sinEmpezar =
    parada.situacion === "PROXIMAMENTE" || parada.situacion === "INSCRIPCIONES_ABIERTAS";
  const partidos = sinEmpezar ? [] : await getPartidosDeEdicion(parada.id);

  // TODO (backend): tablas calculadas con computeStandings() y cuadro de honor.
  return (
    <section className="sobre-claro bg-gris py-16">
      <div className="contenedor-estado">
        {sinEmpezar ? (
          <>
            {parada.equipos.length === 0 && <h3 className="t-antetitulo mb-3 text-lima-oscuro">Tabla de posiciones</h3>}
            <p className="text-[17px] text-texto">Todavía no se juega. Estos son los equipos inscritos.</p>
            {parada.categorias.map((c) => {
              const equipos = parada.equipos.filter((e) => e.categoriaId === c.id);
              if (equipos.length === 0) return null;
              return (
                <div key={c.id} className="mt-8">
                  <h3 className="t-antetitulo mb-4 text-lima-oscuro">Tabla de posiciones · {tituloCategoria(c.nombre)}</h3>
                  <TablaPosiciones
                    titulo={`Tabla de posiciones, ${tituloCategoria(c.nombre)}`}
                    filas={equipos.map((e) => ({
                      equipoId: e.id, equipo: nombreEquipo(e),
                      jugados: 0, ganados: 0, perdidos: 0, setsFavor: 0, setsContra: 0, puntos: 0,
                    }))}
                  />
                </div>
              );
            })}
          </>
        ) : (
          <>
            <h3 className="t-antetitulo mb-6 text-lima-oscuro">Resultados</h3>
            {partidos.length === 0 ? (
              <p className="text-[17px] text-texto">La parada arranca el {fechaLarga(parada.fechaInicio)}.</p>
            ) : (
              <div className="grid gap-5 md:grid-cols-3">
                {partidos.map((p) => (
                  <TarjetaPartido key={p.id} partido={p} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
