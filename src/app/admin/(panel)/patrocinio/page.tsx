import { Suspense } from "react";
import { GestorMarcas } from "@/components/admin/patrocinio/GestorMarcas";
import { SkeletonMatriz, Titulo } from "@/components/admin/ui";
import { requirePanel } from "@/server/auth/guardas";
import { listarMarcas } from "@/server/queries/admin/panel";

export const metadata = { title: "Empresas y carruseles" };

async function Contenido() {
  await requirePanel(["ADMIN"]);
  const marcas = (await listarMarcas()).map(({ _count, ...m }) => ({ ...m, equipos: _count.equipos, preinscripciones: _count.preinscripciones }));
  return (
    <div className="mx-auto max-w-[1160px]">
      <Titulo sub="Activa en qué carrusel aparece cada marca con los interruptores y sube su logo sobre fondo blanco.">Empresas y carruseles</Titulo>
      <GestorMarcas marcas={marcas} />
    </div>
  );
}

export default function Patrocinantes() {
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <Contenido />
    </Suspense>
  );
}
