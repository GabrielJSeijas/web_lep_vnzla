import Image from "next/image";
import { FOTOS } from "@/data/fotos";
import { Boton } from "../Boton";

function Foto({ src }: { src: string | null }) {
  return (
    <div className="fondo-foto relative h-[210px]">
      {src && (
        <Image src={src} alt="" fill sizes="(min-width: 768px) 574px, 100vw" className="scale-[1.1] object-cover" loading="lazy" />
      )}
    </div>
  );
}

const tarjeta = "flex flex-col overflow-hidden rounded-2xl shadow-[0_10px_40px_rgb(22_41_110/0.1)]";
const cuerpo = "flex flex-1 flex-col items-start gap-4 p-7 md:p-[30px]";

export function Tarjetas() {
  return (
    <section className="sobre-claro py-16 md:py-[84px]">
      <div className="contenedor grid gap-8 md:grid-cols-2">
        <article className={`${tarjeta} bg-blanco`}>
          <Foto src={FOTOS.tarjetaInscribe} />
          <div className={cuerpo}>
            <h2 className="text-[26px] font-extrabold uppercase">Inscribe a tu equipo</h2>
            <p className="text-[15px] leading-[1.7] text-texto">
              En Regiones, 60 $ por jugador, todo incluido, mínimo 240 $ por equipo. En Caracas,
              85 $ + IVA por jugador, mínimo 850 $ por equipo. Se factura a la empresa en
              bolívares a la tasa del BCV.
            </p>
            <Boton href="/inscripcion" className="mt-auto">Inscribir mi equipo</Boton>
          </div>
        </article>
        <article className={`${tarjeta} bg-real text-blanco`}>
          <Foto src={FOTOS.tarjetaPatrocina} />
          <div className={cuerpo}>
            <h2 className="text-[26px] font-extrabold uppercase">Patrocina la liga</h2>
            <p className="text-[15px] leading-[1.7] text-blanco/80">
              Tu marca en siete ciudades, en la cancha y en las redes, frente a las
              empresas que te interesan. Armamos la propuesta contigo.
            </p>
            <Boton href="/patrocinio" variante="secundario">Quiero patrocinar</Boton>
          </div>
        </article>
      </div>
    </section>
  );
}
