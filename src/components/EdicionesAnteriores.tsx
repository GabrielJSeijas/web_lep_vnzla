import { EDICIONES_ANTERIORES } from "@/lib/constantes";

/** Ediciones ya jugadas. Sin fechas ni campeones hasta que la liga los confirme. */
export function EdicionesAnteriores({ ciudad }: { ciudad?: string }) {
  const lista = EDICIONES_ANTERIORES.filter((e) => !ciudad || e.ciudad === ciudad);
  if (lista.length === 0) return null;
  return (
    <section id="ediciones-anteriores" className="sobre-claro bg-gris py-16">
      <div className="contenedor">
        <h2 className="t-antetitulo text-center text-lima-oscuro">Ediciones anteriores</h2>
        <ul className="mx-auto mt-6 grid max-w-3xl gap-4 md:grid-cols-2">
          {lista.map((e) => (
            <li key={e.titulo} className="rounded-xl bg-blanco p-6 text-center shadow-[0_8px_30px_rgb(22_41_110/0.1)]">
              <p className="text-lg font-extrabold text-marino">{e.titulo}</p>
              <p className="mt-1 text-sm text-texto">Jugada</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
