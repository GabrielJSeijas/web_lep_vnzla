import { etiquetaSituacion, rangoFechas } from "@/lib/formato";
import { getProximaParada } from "@/server/queries/ediciones";
import { Boton } from "@/components/Boton";

export async function ProximaParada() {
  const p = await getProximaParada();
  if (!p) return null;
  return (
    <section className="sobre-claro bg-lima text-marino">
      <div className="contenedor flex flex-col items-start gap-5 py-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xs font-bold tracking-[4px] uppercase">Próxima parada</h2>
          <p className="mt-1 text-xl leading-normal font-extrabold">
            {p.ciudad}, {p.estado.nombre} · {rangoFechas(p.fechaInicio, p.fechaFin)} ·{" "}
            {etiquetaSituacion(p.situacion)}
          </p>
        </div>
        <Boton href={`/inscripcion?estado=${p.estado.slug}`} variante="marino" className="shrink-0">
          Inscribir mi equipo
        </Boton>
      </div>
    </section>
  );
}
