import { FORMATOS } from "@/lib/formatos";
import { CALENDARIO_FORMATO, enPalabras, lineaBCV, precioPorJugador, type Formato } from "@/lib/formato";
import { getCategorias } from "@/server/queries/catalogos";

/**
 * Bases de la competición. Solo datos ya definidos (formatos, horarios, mínimos,
 * categorías, formato de partido y facturación). Sin puntos ni desempates.
 * TODO(copy): confirmar con Andrea/Tony
 */
export async function BasesCompeticion({ titulo = "h2" }: { titulo?: "h1" | "h2" }) {
  const categorias = await getCategorias();
  const Titulo = titulo;
  return (
    <section className="sobre-claro bg-gris py-16" id="bases">
      <div className="contenedor-estado">
        <Titulo className="t-seccion">Fórmula LEP</Titulo>
        <p className="t-texto mt-3 max-w-2xl">Así se juega la LEP en la temporada 2027.</p>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {(Object.keys(FORMATOS) as Formato[]).map((f) => {
            const d = FORMATOS[f];
            const c = CALENDARIO_FORMATO[f];
            return (
              <article key={f} className="rounded-xl bg-blanco p-6 shadow-[0_8px_30px_rgb(22_41_110/0.1)]">
                <h3 className="text-xl font-extrabold text-marino">{c.nombre}</h3>
                <dl className="mt-4 grid gap-3 text-sm">
                  <div><dt className="font-bold">Días</dt><dd>{c.dias}</dd></div>
                  <div><dt className="font-bold">Horario</dt><dd>{c.horario}</dd></div>
                  <div><dt className="font-bold">Jugadores por equipo</dt><dd>Mínimo {enPalabras(d.minimoJugadores)}</dd></div>
                  <div><dt className="font-bold">Partidos</dt><dd>{d.partidosGarantizados} garantizados y {d.partidosFinal} más si llegas a la final</dd></div>
                  <div><dt className="font-bold">Costo</dt><dd>{precioPorJugador({ formato: f, precioJugador: d.precioJugador })}, mínimo {d.minimoEquipo} $ por equipo</dd></div>
                </dl>
              </article>
            );
          })}
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="text-lg font-extrabold text-marino">Categorías</h3>
            <ul className="mt-3 grid gap-1 text-sm">
              {categorias.map((c) => <li key={c.id}>{c.nombre}</li>)}
            </ul>
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-marino">Formato de cada partido</h3>
            <p className="mt-3 text-sm">Dos sets y, si hay uno por bando, un super tie-break a diez puntos.</p>
            <h3 className="mt-6 text-lg font-extrabold text-marino">Facturación</h3>
            <p className="mt-3 text-sm">{lineaBCV}.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
