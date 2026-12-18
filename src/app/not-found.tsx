import type { Metadata } from "next";
import { BarraSuperior } from "@/components/BarraSuperior";
import { Boton } from "@/components/Boton";
import { Pie } from "@/components/Pie";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function NoEncontrada() {
  return (
    <>
      <BarraSuperior />
      <main className="flex-1">
        <section className="grid min-h-[70vh] place-items-center bg-marino px-6 py-20 text-center text-blanco">
          <div>
            <h1 className="mx-auto max-w-xl text-2xl leading-snug font-extrabold md:text-4xl">
              Esa página no existe. Vuelve al mapa y elige tu estado.
            </h1>
            <Boton href="/#temporada" className="mt-8">
              Elige tu estado
            </Boton>
          </div>
        </section>
      </main>
      <Pie />
    </>
  );
}
