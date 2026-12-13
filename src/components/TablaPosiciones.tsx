export type FilaPosicion = {
  equipoId: number;
  equipo: string;
  jugados: number;
  ganados: number;
  perdidos: number;
  setsFavor: number;
  setsContra: number;
  puntos: number;
};

const columnas = [
  ["PJ", "Jugados", "jugados"],
  ["G", "Ganados", "ganados"],
  ["P", "Perdidos", "perdidos"],
  ["SF", "Sets a favor", "setsFavor"],
  ["SC", "Sets en contra", "setsContra"],
  ["Pts", "Puntos", "puntos"],
] as const;

/** Solo pinta: las filas llegan ya ordenadas y calculadas. */
export function TablaPosiciones({ filas, titulo }: { filas: FilaPosicion[]; titulo: string }) {
  return (
    <div className="overflow-x-auto rounded-xl bg-blanco shadow-[0_8px_30px_rgb(22_41_110/0.1)]">
      <table className="w-full text-left text-xs sm:text-[15px]">
        <caption className="sr-only">{titulo}</caption>
        <thead className="bg-marino text-blanco">
          <tr>
            <th scope="col" className="px-2 py-3 sm:px-4"><abbr title="Posición" className="no-underline">#</abbr></th>
            <th scope="col" className="px-1 py-3 sm:px-4">Equipo</th>
            {columnas.map(([corto, largo]) => (
              <th key={corto} scope="col" className="px-1.5 py-3 sm:px-4">
                <abbr title={largo} className="no-underline">{corto}</abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f, i) => (
            <tr key={f.equipoId} className="even:bg-gris">
              <td className="px-2 py-3 font-bold sm:px-4">{i + 1}</td>
              <th scope="row" className="px-1 py-3 font-bold sm:px-4">{f.equipo}</th>
              {columnas.map(([corto, , campo]) => (
                <td key={corto} className={`px-1.5 py-3 sm:px-4 ${campo === "puntos" ? "font-bold" : ""}`}>
                  {f[campo]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
