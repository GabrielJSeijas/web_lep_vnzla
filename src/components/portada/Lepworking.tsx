import { FOTOS } from "@/data/fotos";
import { FotoFondo } from "../FotoFondo";

export function Lepworking() {
  return (
    <section id="lepworking" className="relative isolate flex min-h-[440px] items-center text-blanco">
      <FotoFondo src={FOTOS.lepworking} />
      <div className="mx-auto w-full max-w-[624px] px-8 py-16">
        <p className="t-antetitulo text-lima">Más que pádel</p>
        <h2 className="t-seccion mt-3">Lepworking</h2>
        <p className="t-texto mt-5 max-w-[600px] text-blanco/85">
          Antes de jugar sabes qué marcas están. Durante, juegas. Después, te quedan las
          relaciones. No hace falta saber jugar para entrar.
        </p>
        {/* TODO: apuntar a la página o sección de Lepworking cuando exista. */}
        <a href="#preguntas" className="mt-5 inline-block border-b-2 border-lima pb-1 text-[15px] font-bold text-lima">
          Qué es el Lepworking
        </a>
      </div>
    </section>
  );
}
