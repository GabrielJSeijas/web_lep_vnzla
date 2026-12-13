import { Boton } from "../Boton";

export function FranjaBolsa() {
  return (
    <section className="sobre-claro bg-gris py-16">
      <div className="contenedor text-center">
        <h2 className="text-2xl font-extrabold text-balance uppercase md:text-[32px]">
          ¿Te falta un jugador o te falta un equipo?
        </h2>
        <p className="mt-2 text-[17px] text-texto">Publícate aquí y te contactan directo.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-4">
          <Boton href="/bolsa?tipo=equipo">Busco equipo</Boton>
          <Boton href="/bolsa?tipo=jugador" variante="contorno">Busco jugador</Boton>
        </div>
      </div>
    </section>
  );
}
