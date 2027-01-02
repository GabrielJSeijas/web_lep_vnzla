import { Suspense } from "react";
import { GestorCarruseles } from "@/components/admin/carruseles/GestorCarruseles";
import { SkeletonMatriz, Titulo } from "@/components/admin/ui";
import { requirePanel } from "@/server/auth/guardas";
import { listarMarcas } from "@/server/queries/admin/panel";

export const metadata = { title: "Carruseles" };

async function Contenido() {
  await requirePanel(["ADMIN"]);
  const marcas = await listarMarcas();
  return (
    <div className="mx-auto max-w-[1160px]">
      <Titulo sub="Activa qué logos aparecen en los 3 carruseles de portada. Puedes activar un mismo logo en más de uno.">
        Carruseles
      </Titulo>
      <GestorCarruseles empresas={marcas} />
    </div>
  );
}

export default function CarruselesPage() {
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <Contenido />
    </Suspense>
  );
}
