import { ETIQUETA_PUESTO } from "@/lib/fase3/contratos";
import { edicionesPrevias } from "@/server/adapters/publico/ediciones-previas";

/** «Ediciones previas»: separada de «Temporada 2027». Con `estado` muestra solo las de ese estado. */
export async function EdicionesPrevias({ estado }: { estado?: string }) {
  const lista = (await edicionesPrevias()).filter((e) => !estado || e.estadoSlug === estado);
  if (lista.length === 0) return null;
  return (
    <section id="ediciones-previas" className="sobre-claro bg-gris py-16">
      <div className="contenedor">
        <h2 className="t-antetitulo text-center text-lima-oscuro">Ediciones previas</h2>
        <ul className="mx-auto mt-6 grid max-w-3xl gap-4 md:grid-cols-2">
          {lista.map((e) => (
            <li key={e.clave} className="rounded-xl bg-blanco p-6 text-center shadow-[0_8px_30px_rgb(22_41_110/0.1)]">
              <p className="text-lg font-extrabold text-marino">{e.titulo}</p>
              <p className="mt-1 text-sm text-texto">{e.fechas ?? "Jugada"}</p>
              {e.lugar && <p className="mt-0.5 text-xs font-semibold text-texto/80">{e.lugar}</p>}
              {e.podio.length > 0 ? (
                <div className="mt-3 space-y-3 text-left" aria-label={`Cuadro de honor de ${e.titulo}`}>
                  {e.podio.map((c) => (
                    <div key={c.categoria}>
                      <p className="text-xs font-extrabold uppercase tracking-wide text-lima-oscuro">{c.categoria}</p>
                      <ol className="mt-1 space-y-0.5 text-sm text-texto">
                        {c.puestos.map((p) => (
                          <li key={p.puesto}><span className="font-bold text-marino">{ETIQUETA_PUESTO[p.puesto]}:</span> {p.equipo}</li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              ) : (
                e.ganador && <p className="mt-2 text-sm font-bold text-marino">Ganador: {e.ganador}</p>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
