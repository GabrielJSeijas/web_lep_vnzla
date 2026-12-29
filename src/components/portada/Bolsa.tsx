import Image from "next/image";
import Link from "next/link";
import { FOTOS } from "@/data/fotos";

/** Refuerzos en el inicio: dos mensajes en dos tonos de azul, con su botón debajo, y una imagen de la LEP a la derecha. */
export function FranjaBolsa() {
  const imagen = FOTOS.tarjetaInscribe; // TODO(asset): imagen de la LEP definitiva
  return (
    <section id="bolsa" className="relative isolate overflow-hidden bg-[#f2f4f9] py-14 md:py-[72px]">
      <div className="contenedor grid items-stretch gap-4 lg:grid-cols-[1fr_1fr_0.8fr]">
        <div className="flex flex-col justify-between gap-6 rounded-2xl bg-[#16296e] p-7 text-blanco">
          <h2 className="font-display text-2xl leading-tight font-black text-balance md:text-[28px]">
            ¿Eres un equipo buscando un refuerzo?
          </h2>
          <Link
            href="/bolsa?tipo=jugador"
            className="inline-flex min-h-12 items-center justify-center self-start rounded-full bg-[#c3e72e] px-7 text-xs font-extrabold tracking-[0.14em] text-[#0f2147] uppercase transition hover:brightness-95"
          >
            Soy un equipo
          </Link>
        </div>
        <div className="flex flex-col justify-between gap-6 rounded-2xl bg-[#1e45ae] p-7 text-blanco">
          <h2 className="font-display text-2xl leading-tight font-black text-balance md:text-[28px]">
            ¿Eres un jugador que quiere reforzar un equipo empresarial?
          </h2>
          <Link
            href="/bolsa?tipo=equipo"
            className="inline-flex min-h-12 items-center justify-center self-start rounded-full bg-blanco px-7 text-xs font-extrabold tracking-[0.14em] text-[#0f2147] uppercase transition hover:brightness-95"
          >
            Soy jugador
          </Link>
        </div>
        <div className="relative hidden min-h-56 overflow-hidden rounded-2xl bg-[#0f2147] lg:block">
          {imagen && <Image src={imagen} alt="Jugadores de la LEP en la cancha" fill sizes="320px" className="object-cover" loading="lazy" />}
        </div>
      </div>
    </section>
  );
}
