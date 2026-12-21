import Image from "next/image";
import { FOTOS_QUIENES_SOMOS } from "@/data/fotos";

export function QuienesSomos() {
  return (
    <section id="quienes-somos" className="sobre-claro scroll-mt-20 bg-gris">
      <div className="contenedor grid items-center gap-10 py-16 lg:grid-cols-[624fr_610fr] lg:gap-14 lg:py-[84px]">
        <div className={`grid gap-3 ${FOTOS_QUIENES_SOMOS.length > 1 ? "grid-cols-2" : ""}`}>
          {FOTOS_QUIENES_SOMOS.map((foto, i) => (
            <div key={foto} className={`fondo-foto relative aspect-[4/3] overflow-hidden rounded-2xl ${FOTOS_QUIENES_SOMOS.length > 2 && i === 0 ? "col-span-2" : ""}`}>
              <Image
                src={foto}
                alt="Representantes de las empresas en la presentación de la temporada 2027"
                fill
                sizes="(min-width: 1024px) 560px, 100vw"
                className="object-cover"
                loading="lazy"
              />
            </div>
          ))}
        </div>
        <div>
          <p className="t-antetitulo text-lima-oscuro">Quiénes somos</p>
          <h2 className="t-seccion mt-3 leading-[1.1]!">La única liga empresarial de pádel de Venezuela</h2>
          <p className="t-texto mt-6 text-texto">
            Avalada por la Federación Venezolana de Pádel. Tu empresa inscribe un equipo,
            juega con su camisa y conoce a las empresas con las que quiere hacer
            negocios. El pádel es la excusa; el networking es el objetivo.
          </p>
          <a href="#como-funciona" className="mt-6 inline-block border-b-2 border-lima pb-1 text-[15px] font-bold text-real">
            Cómo funciona
          </a>
        </div>
      </div>
    </section>
  );
}
