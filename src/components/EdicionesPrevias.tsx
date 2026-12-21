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
              {e.ganador && <p className="mt-2 text-sm font-bold text-marino">Ganador: {e.ganador}</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
