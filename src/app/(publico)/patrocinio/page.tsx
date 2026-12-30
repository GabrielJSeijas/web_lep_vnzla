import type { Metadata } from "next";
import { Suspense } from "react";
import { Boton } from "@/components/Boton";
import { MarcasJuntas } from "@/components/portada/MarcasJuntas";
import { CORREO, WHATSAPP_URL } from "@/lib/contacto";

export const metadata: Metadata = {
  title: "Patrocina la liga",
  description: "Lleva tu marca a la cancha. Escríbenos y armamos la propuesta según tus ciudades y objetivos.",
};

// Lo que gana una marca patrocinante (infografía LEP Nacional 2027).
const BENEFICIOS = [
  { titulo: "Visibilidad en sede y redes", texto: "Logo, entrevistas y publicaciones" },
  { titulo: "Producto en manos del jugador", texto: "Muestras, degustaciones y venta" },
  { titulo: "Relación con empresas", texto: "Contacto directo con directivos" },
  { titulo: "Contenido de la liga", texto: "Videos, entrevistas y resultados" },
] as const;

// Tres niveles, sin contenido ni precio en el sitio (decisión de Tony, P2).
const NIVELES = [
  { nombre: "Silver", barra: "bg-[#b9c2d0]" },
  { nombre: "Gold", barra: "bg-[#e8b923]" },
  { nombre: "Platinum", barra: "bg-[#8fa3c7]" },
] as const;

export default function PaginaPatrocinio() {
  return (
    <>
      <section className="relative isolate overflow-hidden bg-gradient-to-br from-[#071026] via-[#132668] to-[#1a3e9e] py-16 text-blanco sm:py-24">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
          style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)", backgroundSize: "28px 28px" }}
        />
        <div aria-hidden className="pointer-events-none absolute inset-y-0 -right-24 -z-10 w-[38%] bg-white/[0.04]" style={{ transform: "skewX(-18deg)" }} />
        <div className="contenedor">
          <p className="t-antetitulo text-lima">Patrocinio · Temporada 2027</p>
          <h1 className="mt-2 max-w-3xl text-4xl font-black tracking-tight uppercase sm:text-6xl">Lleva tu marca a la cancha</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-blanco/85">
            Más de <strong className="text-lima">60</strong> empresas ya forman parte de la liga. Tu marca llega a directivos, gerentes y jugadores en <strong className="text-lima">7</strong> ciudades
          </p>
          <p className="mt-6 text-xl font-extrabold">Si quieres patrocinar, escríbenos</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Boton href={`mailto:${CORREO}`}>Escribir a {CORREO}</Boton>
            <Boton href={WHATSAPP_URL} variante="secundario">Escribir por WhatsApp</Boton>
          </div>
        </div>
      </section>

      <section className="sobre-claro bg-[#f2f4f9] py-14 sm:py-20">
        <div className="contenedor">
          <p className="t-antetitulo text-[#6d8700]">Tu marca como patrocinante</p>
          <h2 className="t-seccion mt-2 text-[#16296e]">Qué ganas al patrocinar</h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFICIOS.map((b, i) => (
              <li key={b.titulo} className="relative overflow-hidden rounded-2xl border-t-4 border-t-[#c3e72e] bg-blanco p-6 shadow-sm">
                <span aria-hidden className="absolute top-2 right-4 text-6xl leading-none font-black text-[#16296e]/[0.06]">{i + 1}</span>
                <h3 className="relative text-lg font-black text-[#16296e]">{b.titulo}</h3>
                <p className="relative mt-2 text-[15px] leading-relaxed text-[#3d4c75]">{b.texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-blanco py-14 sm:py-20">
        <div className="contenedor">
          <p className="t-antetitulo text-[#6d8700]">Niveles</p>
          <h2 className="t-seccion mt-2 text-[#16296e]">Tres niveles de patrocinio</h2>
          <p className="mt-3 max-w-2xl text-lg text-[#3d4c75]">Por ciudad o en todo el circuito nacional</p>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {NIVELES.map((n) => (
              <li key={n.nombre} className="overflow-hidden rounded-2xl bg-[#0f2147] text-center text-blanco shadow-md">
                <span aria-hidden className={`block h-2 ${n.barra}`} />
                <p className="px-6 py-10 font-display text-3xl font-black tracking-wide uppercase">{n.nombre}</p>
              </li>
            ))}
          </ul>
          {/* TODO(decisión): confirmar con Tony si Silver, Gold y Platinum reemplazan a los niveles del panel (circuito, regional y aliado). */}
          <div className="mt-10">
            <Boton href={`mailto:${CORREO}`} variante="marino">Contáctanos y patrocina</Boton>
          </div>
        </div>
      </section>

      <Suspense fallback={<div className="h-64 bg-[#12265c]" />}>
        <MarcasJuntas />
      </Suspense>
    </>
  );
}
