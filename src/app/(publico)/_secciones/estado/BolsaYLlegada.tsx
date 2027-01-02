import Link from "next/link";
import { DIRECCION_PENDIENTE, PREGUNTA_REFUERZOS } from "@/lib/constantes";
import { Boton } from "@/components/Boton";
import type { Estado } from "./DatosParada";

/** Invitación a enviar una solicitud de refuerzo (se revisan solo en /admin/refuerzos). */
export function BolsaEstado() {
  return (
    <section className="relative isolate overflow-hidden bg-gradient-to-br from-[#95b50d] via-[#a8cc12] to-[#c3e72e] py-14 text-[#0f2147] md:py-16">
      <svg
        aria-hidden
        viewBox="0 0 1440 360"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <polygon points="980,0 1440,0 1440,360 780,360" fill="#0f2147" fillOpacity="0.07" />
        <line x1="978" y1="0" x2="778" y2="360" stroke="#0f2147" strokeOpacity="0.14" strokeWidth="1.2" />
      </svg>

      <div className="contenedor-estado relative z-10 mx-auto max-w-3xl text-center">
        <p className="text-[11px] font-black tracking-[0.26em] text-[#0f2147]/75 uppercase">
          Refuerzos
        </p>
        <p className="mt-3 text-lg leading-relaxed font-extrabold text-[#0f2147] sm:text-xl">
          {PREGUNTA_REFUERZOS}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3.5">
          <Link
            href="/refuerzos?tipo=equipo"
            className="t-boton inline-flex min-h-11 items-center justify-center rounded-full bg-[#0f2147] px-7 text-[13px] text-[#c3e72e] shadow-md transition hover:bg-[#1a3e9e] hover:text-white"
          >
            Soy jugador
          </Link>
          <Link
            href="/refuerzos?tipo=jugador"
            className="t-boton inline-flex min-h-11 items-center justify-center rounded-full border-2 border-[#0f2147] px-7 text-[13px] text-[#0f2147] transition hover:bg-[#0f2147] hover:text-white"
          >
            Soy un equipo
          </Link>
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
  type SedeAgrupada = NonNullable<Estado["ediciones"][number]["sede"]> & {
    ciudad: string;
    numeros: number[];
  };
  const sedes = new Map<string, SedeAgrupada>();
  for (const e of estado.ediciones) {
    if (!e.sede) continue;
    const prev = sedes.get(e.sede.slug);
    if (prev) {
      prev.numeros.push(e.numero);
    } else {
      sedes.set(e.sede.slug, { ...e.sede, ciudad: e.ciudad, numeros: [e.numero] });
    }
  }
  const variasSedes = sedes.size > 1;

  return (
    <section className="sobre-claro bg-gris py-16">
      <div className="contenedor-estado flex flex-col gap-12">
        {sedes.size === 0 ? (
          <div>
            <h2 className="t-antetitulo text-lima-oscuro">Cómo llegar</h2>
            <p className="t-texto mt-4 text-texto">Sede por confirmar. Publicaremos la ubicación exacta apenas esté definida.</p>
          </div>
        ) : (
          [...sedes.values()].map((s) => (
            <div key={s.slug} className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
              <div>
                <p className="t-antetitulo text-lima-oscuro">
                  Cómo llegar
                  {variasSedes ? ` · ${s.numeros.map((num) => `${num}.ª`).join(" y ")} edición` : ""}
                </p>
                <div className="mt-3 flex items-center gap-3.5">
                  {s.logoUrl && (
                    <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border border-marino/15 bg-blanco p-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.logoUrl} alt={`Logo de ${s.nombre}`} className="size-full object-contain" />
                    </span>
                  )}
                  <h2 className="text-[28px] leading-tight font-extrabold uppercase">{s.nombre}</h2>
                </div>
                <p className="t-texto mt-4 text-texto">
                  {s.direccion ?? DIRECCION_PENDIENTE} · {s.ciudad}, estado {estado.nombre}
                </p>
                {(s.canchas || s.estacionamiento || s.contacto) && (
                  <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold text-marino">
                    {s.canchas ? (
                      <span className="rounded-full border border-marino/15 bg-blanco px-3 py-1">
                        {s.canchas} {s.canchas === 1 ? "cancha" : "canchas"}
                      </span>
                    ) : null}
                    {s.estacionamiento && (
                      <span className="rounded-full border border-marino/15 bg-blanco px-3 py-1">
                        Estacionamiento: {s.estacionamiento}
                      </span>
                    )}
                    {s.contacto && (
                      <span className="rounded-full border border-marino/15 bg-blanco px-3 py-1">
                        {s.contacto}
                      </span>
                    )}
                  </div>
                )}
                <div className="mt-5 flex flex-wrap items-center gap-6">
                  <Boton
                    href={enlaceMapa(
                      `${s.nombre}${s.direccion ? `, ${s.direccion}` : ""}, ${s.ciudad}, Venezuela`,
                    )}
                  >
                    Cómo llegar
                  </Boton>
                  {s.url && (
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="border-b-2 border-lima pb-1 text-[15px] font-bold text-real"
                    >
                      Sitio web / Instagram
                    </a>
                  )}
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
