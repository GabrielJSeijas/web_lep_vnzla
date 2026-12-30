import { connection } from "next/server";
import { AccesoEquipos } from "@/components/AccesoEquipos";
import { obtenerConfigWeb } from "@/server/queries/config";
import { hoyVE } from "@/lib/fechas";
import { fechaLarga } from "@/lib/formato";
import { getCartelera, getPartidosDeEdicion } from "@/server/queries/partidos";
import { getTablasEdicion } from "@/server/queries/tablas";
import { getPatrocinantes } from "@/server/queries/patrocinantes";
import { CarruselLogos } from "@/components/CarruselLogos";
import { TablaPosiciones } from "@/components/TablaPosiciones";
import { TarjetaPartido } from "@/components/TarjetaPartido";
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

function CuadroDeHonor({ honor }: { honor: { campeon: string | null; segundo: string | null; tercero: string | null } }) {
  const puestos = [
    ["Campeón", honor.campeon],
    ["Segundo lugar", honor.segundo],
    ["Tercer lugar", honor.tercero],
  ] as const;
  if (puestos.every(([, n]) => !n)) return null;
  return (
    <dl className="mb-5 grid gap-3 sm:grid-cols-3">
      {puestos.map(([titulo, nombre]) => (
        <div key={titulo} className="rounded-xl bg-marino p-5 text-center text-blanco">
          <dt className="t-antetitulo text-lima">{titulo}</dt>
          <dd className="mt-2 text-lg font-extrabold">{nombre ?? "Por definir"}</dd>
        </div>
      ))}
    </dl>
  );
}

export async function TablaParada({ parada }: { parada: Parada }) {
  const sinEmpezar =
    parada.situacion === "PROXIMAMENTE" ||
    parada.situacion === "INSCRIPCIONES_ABIERTAS" ||
    parada.situacion === "INSCRIPCIONES_CERRADAS";
  // Modo privado: no se consulta nada de tablas ni partidos. Quien juega entra con su clave.
  if (!(await obtenerConfigWeb()).resultadosPublicos) {
    if (sinEmpezar) return null;
    return (
      <section className="sobre-claro bg-gris py-16">
        <div className="contenedor-estado"><AccesoEquipos /></div>
      </section>
    );
  }
  if (!sinEmpezar) await connection(); // la cartelera depende de la fecha de hoy
  const [tablas, partidos, cartelera] = await Promise.all([
    getTablasEdicion(parada.id),
    sinEmpezar ? [] : getPartidosDeEdicion(parada.id),
    sinEmpezar || parada.situacion === "FINALIZADA" ? [] : getCartelera(parada.id, hoyVE()),
  ]);

  const tablasPorCategoria = parada.categorias.flatMap((c) => {
    const t = tablas.find((x) => x.categoriaId === c.id);
    return t && t.filas.length > 0 ? [{ categoria: c, ...t }] : [];
  });

  return (
    <section className="sobre-claro bg-gris py-16">
      <div className="contenedor-estado">
        {sinEmpezar ? (
          <>
            {tablasPorCategoria.length === 0 && <h3 className="t-antetitulo mb-3 text-lima-oscuro">Tabla de posiciones</h3>}
            <p className="text-[17px] text-texto">Todavía no se juega. Estos son los equipos inscritos.</p>
          </>
        ) : (
          <>
            {cartelera.length > 0 && (
              <div className="mb-12">
                <h3 className="t-antetitulo mb-6 text-lima-oscuro">Próximos partidos</h3>
                <div className="grid gap-5 md:grid-cols-3">
                  {cartelera.map((p) => (
                    <TarjetaPartido key={p.id} partido={p} />
                  ))}
                </div>
              </div>
            )}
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

        {tablasPorCategoria.map(({ categoria, filas, honor }) => (
          <div key={categoria.id} className="mt-10">
            <h3 className="t-antetitulo mb-4 text-lima-oscuro">
              {honor ? "Tabla final" : "Tabla de posiciones"} · {tituloCategoria(categoria.nombre)}
            </h3>
            {honor && <CuadroDeHonor honor={honor} />}
            <TablaPosiciones
              titulo={`${honor ? "Tabla final" : "Tabla de posiciones"}, ${tituloCategoria(categoria.nombre)}`}
              filas={filas.map((f) => ({ ...f, equipo: f.retirado ? `${f.equipo} (retirado)` : f.equipo }))}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
