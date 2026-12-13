const PASOS = [
  ["Eliges tu ciudad", "Ocho torneos en siete ciudades. Juegas donde te sirva."],
  ["Inscribes tu equipo", "Mínimo cuatro jugadores en el interior, diez en Caracas. No tienen que ser empleados."],
  ["Juegas tu categoría", "Seis partidos garantizados en el interior, dieciocho en Caracas."],
  ["Te quedan las relaciones", "Conociste a las empresas con las que querías hablar."],
];

export function ComoFunciona() {
  return (
    <section id="como-funciona" className="py-16 md:py-[92px]">
      <div className="contenedor">
        <h2 className="t-antetitulo text-center text-lima-oscuro">Así se entra</h2>
        <ol className="mt-10 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {PASOS.map(([titulo, texto], i) => (
            <li key={titulo}>
              <span aria-hidden className="block text-[40px] leading-none font-black text-lima">{i + 1}</span>
              <h3 className="mt-3 text-[17px] font-extrabold">{titulo}</h3>
              <p className="mt-3 text-[15px] leading-[1.7] text-texto">{texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
