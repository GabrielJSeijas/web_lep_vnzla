import { Suspense } from "react";
import { GestorEmpresas } from "@/components/admin/empresas/GestorEmpresas";
import { SkeletonMatriz, Titulo } from "@/components/admin/ui";
import { requirePanel } from "@/server/auth/guardas";
import { listarMarcas, listarOpcionesEdiciones } from "@/server/queries/admin/panel";

export const metadata = { title: "Empresas" };

async function Contenido() {
  await requirePanel(["ADMIN"]);
  const [empresas, ediciones] = await Promise.all([listarMarcas(), listarOpcionesEdiciones()]);
  return (
    <div className="mx-auto max-w-[1160px]">
      <Titulo sub="Directorio maestro de marcas, patrocinantes, aliados y equipos.">
        Empresas
      </Titulo>
      <GestorEmpresas empresas={empresas} ediciones={ediciones} />
    </div>
  );
}

export default function EmpresasPage() {
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <Contenido />
    </Suspense>
  );
}
