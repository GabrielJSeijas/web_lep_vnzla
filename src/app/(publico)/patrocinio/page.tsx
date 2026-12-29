import type { Metadata } from "next";
import { Suspense } from "react";
import { Boton } from "@/components/Boton";
import { MarcasJuntas } from "@/components/portada/MarcasJuntas";
import { NIVELES_PATROCINIO } from "@/lib/constantes";
import { CORREO, WHATSAPP_URL } from "@/lib/contacto";

export const metadata: Metadata = {
  title: "Patrocina la liga",
  description: "Lleva tu marca a la cancha. Escríbenos y armamos la propuesta según tus ciudades y objetivos.",
};

export default function PaginaPatrocinio() {
  return (
    <>
      <section className="relative isolate overflow-hidden bg-gradient-to-br from-[#071026] via-[#132668] to-[#1a3e9e] py-16 text-blanco sm:py-20">
        <div className="contenedor">
          <p className="t-antetitulo text-lima">Patrocinio · Temporada 2027</p>
          <h1 className="mt-2 max-w-3xl text-4xl font-black tracking-tight uppercase sm:text-6xl">Lleva tu marca a la cancha</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-blanco/85">Si quieres patrocinar, escríbenos</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Boton href={`mailto:${CORREO}`}>Escribir a {CORREO}</Boton>
            <Boton href={WHATSAPP_URL} variante="secundario">Escribir por WhatsApp</Boton>
          </div>
        </div>
      </section>

      {/* TODO(copy: P2): los tres niveles tal como están en la lámina de Tony; aquí solo van los nombres, sin contenido ni precio. */}
      <section className="sobre-claro bg-[#f2f4f9] py-14 sm:py-16">
        <div className="contenedor">
          <h2 className="text-center text-2xl font-black tracking-tight text-[#16296e] uppercase sm:text-3xl">Niveles de patrocinio</h2>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {NIVELES_PATROCINIO.map((n, i) => (
              <li key={n.valor} className="rounded-2xl border-t-4 border-t-[#c3e72e] bg-blanco p-6 text-center shadow-sm">
                <span className="text-4xl font-black text-[#6d8700] tabular-nums">{i + 1}</span>
                <p className="mt-2 text-lg font-black text-[#16296e]">{n.etiqueta}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Suspense fallback={<div className="h-64 bg-[#12265c]" />}>
        <MarcasJuntas />
      </Suspense>
    </>
  );
}
