import type { Metadata } from "next";
import { Suspense } from "react";
import { BasesCompeticion } from "@/app/(publico)/_secciones/Bases";

export const metadata: Metadata = {
  title: "Fórmula LEP",
  description: "Formatos, horarios, categorías y costos de la temporada 2027 de la LEP.",
};

export default function PaginaBases() {
  return (
    <Suspense fallback={<div className="min-h-[70vh] bg-[#f2f4f9]" />}>
      <BasesCompeticion titulo="h1" />
    </Suspense>
  );
}
