import { FOTOS } from "@/data/fotos";
import { Boton } from "../Boton";
import { FotoFondo } from "../FotoFondo";

const PREGUNTAS = [
  ["¿Hay que saber jugar?", "No. La séptima categoría es de iniciación y el Lepworking no se juega en la cancha."],
  ["¿Los jugadores tienen que ser empleados?", "No. Tienen que representar a la empresa y usar su camisa."],
  ["¿Y si no tengo el equipo completo?", "Te inscribes igual y te ayudamos a completarlo."],
  ["¿Cuánto cuesta?", "Depende del formato. En Regiones, 60 $ por jugador, todo incluido, y mínimo 240 $ por equipo de cuatro. En Caracas, 85 $ + IVA por jugador y mínimo 850 $ por equipo de diez. Se factura a la empresa en bolívares a la tasa del BCV."],
  ["¿Puedo jugar en varias ciudades?", "Sí. Puedes inscribir equipos en las paradas que quieras."],
];

export function Preguntas() {
  return (
    <section id="preguntas" className="sobre-claro py-16 md:py-[84px]">
      <div className="mx-auto max-w-[924px] px-8">
        <h2 className="t-seccion text-center">Preguntas frecuentes</h2>
        <div className="mt-8">
          {PREGUNTAS.map(([pregunta, respuesta]) => (
            <details key={pregunta} className="group border-b border-marino/10">
              <summary className="cursor-pointer list-none py-[18px] text-[17px] font-bold hover:text-real [&::-webkit-details-marker]:hidden">
                {pregunta}
              </summary>
              <p className="t-texto pb-5 text-texto">{respuesta}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Cierre() {
  return (
    <section className="relative isolate flex min-h-[337px] items-center text-blanco">
      <FotoFondo src={FOTOS.cierre} />
      <div className="contenedor py-16 text-center">
        <p className="t-antetitulo text-lima">La temporada arranca en febrero</p>
        <h2 className="t-seccion mt-3 md:text-5xl!">¿Tu empresa va a estar?</h2>
        <Boton href="/inscripcion" className="mt-7">Inscribe a tu equipo</Boton>
      </div>
    </section>
  );
}
