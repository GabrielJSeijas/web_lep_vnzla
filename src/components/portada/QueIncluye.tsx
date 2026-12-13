// El mockup muestra las nueve tarjetas solo con texto, sin íconos.
const INCLUYE = [
  "Sede", "Canchas", "Programación", "Pelotas", "Hidratación",
  "Mesa técnica", "Árbitro", "Resultados", "Medallas y premios",
];

export function QueIncluye() {
  return (
    <section className="bg-gris py-16 md:py-[76px]">
      <div className="contenedor">
        <h2 className="t-seccion text-center">La liga se encarga de todo</h2>
        <ul className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-[22px]">
          {INCLUYE.map((x) => (
            <li key={x} className="grid min-h-16 place-items-center rounded-xl bg-blanco px-3 py-4 text-center text-sm font-bold">
              {x}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
