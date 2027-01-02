import type { Metadata } from "next";
import { BarraSuperior } from "@/components/BarraSuperior";
import { Pie } from "@/components/Pie";
import { VistaNoEncontrada } from "@/components/VistaNoEncontrada";

export const metadata: Metadata = { title: "Página no encontrada" };

/** 404 raíz (rutas fuera del layout público). */
export default function NoEncontrada() {
  return (
    <>
      <BarraSuperior />
      <main className="flex-1">
        <VistaNoEncontrada />
      </main>
      <Pie />
    </>
  );
}
