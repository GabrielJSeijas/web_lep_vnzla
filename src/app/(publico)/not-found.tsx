import type { Metadata } from "next";
import { VistaNoEncontrada } from "@/components/VistaNoEncontrada";

export const metadata: Metadata = { title: "Página no encontrada" };

/** 404 dentro del layout público (sin duplicar BarraSuperior ni Pie). */
export default function NoEncontradaPublica() {
  return <VistaNoEncontrada />;
}
