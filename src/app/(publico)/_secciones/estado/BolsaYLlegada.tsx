import Link from "next/link";
import { DIRECCION_PENDIENTE } from "@/lib/constantes";
import { POSICIONES } from "@/lib/schemas";
import { getBolsaPorEstado } from "@/server/queries/bolsa";
import { Boton } from "@/components/Boton";
import type { Estado } from "./DatosParada";

export async function BolsaEstado({ estado }: { estado: Estado }) {
  const publicaciones = await getBolsaPorEstado(estado.id);
  return (
    <section className="sobre-claro py-16">
      <div className="contenedor-estado text-center">
        <h2 className="t-antetitulo text-lima-oscuro">Refuerzos</h2>
        {publicaciones.length === 0 ? (
          <p className="mt-4 text-[17px] text-texto">Todavía no hay publicaciones. Sé el primero.</p>
        ) : (
          <ul className="mt-8 grid gap-4 text-left md:grid-cols-3">
            {publicaciones.map((p) => (
              <li key={p.id} className="rounded-xl bg-gris p-5 text-sm">
                <p className="text-xs font-bold tracking-[2px] text-real uppercase">
                  {p.tipo === "BUSCO_EQUIPO" ? "Jugador disponible" : "Equipo busca refuerzo"}
                </p>
                <p className="mt-1 text-base font-extrabold">{p.nombre}</p>
                <p className="text-texto">
                  {[p.categoria.nombre, POSICIONES.find((x) => x.valor === p.posicion)?.etiqueta, p.ciudad]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {p.nota && <p className="mt-2">{p.nota}</p>}
                <p className="mt-2 font-bold break-words">{p.contacto}</p>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-7 flex flex-wrap justify-center gap-4">
          <Boton href="/bolsa?tipo=equipo">Soy jugador</Boton>
          <Boton href="/bolsa?tipo=jugador" variante="contorno">Soy un equipo</Boton>
        </div>
      </div>
    </section>
  );
}

export const enlaceMapa = (consulta: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consulta)}`;

export function MapaPendiente() {
  // TODO mapa: incrustar el mapa real cuando estén la dirección y las coordenadas.
  return (
    <div className="grid min-h-[240px] place-items-center rounded-2xl bg-[#e4e8f4] text-sm font-bold text-texto/60 md:min-h-[332px]">
      Mapa de la sede
    </div>
  );
}

export function ComoLlegar({ estado }: { estado: Estado }) {
  const sedes = new Map(
    estado.ediciones.flatMap((e) => (e.sede ? [[e.sede.slug, { ...e.sede, ciudad: e.ciudad }] as const] : [])),
  );

  return (
    <section className="sobre-claro bg-gris py-16">
      <div className="contenedor-estado flex flex-col gap-12">
        {sedes.size === 0 ? (
          <div>
            <h2 className="t-antetitulo text-lima-oscuro">Cómo llegar</h2>
            <p className="t-texto mt-4 text-texto">Sede por confirmar. Te avisamos apenas cierre.</p>
          </div>
        ) : (
          [...sedes.values()].map((s) => (
            <div key={s.slug} className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
              <div>
                <p className="t-antetitulo text-lima-oscuro">Cómo llegar</p>
                <h2 className="mt-3 text-[28px] font-extrabold uppercase">{s.nombre}</h2>
                <p className="t-texto mt-4 text-texto">
                  {s.direccion ?? DIRECCION_PENDIENTE} · {s.ciudad}, estado {estado.nombre}
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-6">
                  <Boton href={enlaceMapa(`${s.nombre}, ${s.ciudad}, Venezuela`)}>Cómo llegar</Boton>
                  <Link href={`/${estado.slug}/${s.slug}`} className="border-b-2 border-lima pb-1 text-[15px] font-bold text-real">
                    Ver la sede
                  </Link>
                </div>
              </div>
              <MapaPendiente />
            </div>
          ))
        )}
      </div>
    </section>
  );
}
