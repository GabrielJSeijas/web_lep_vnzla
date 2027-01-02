import Link from "next/link";
import { Suspense } from "react";
import { FormularioEmpresa } from "@/components/admin/empresas/CamposEmpresa";
import { SkeletonMatriz, Titulo } from "@/components/admin/ui";
import { requirePanel } from "@/server/auth/guardas";
import { listarOpcionesEdiciones } from "@/server/queries/admin/panel";

export const metadata = { title: "Nueva empresa" };

async function Contenido() {
  await requirePanel(["ADMIN"]);
  const ediciones = await listarOpcionesEdiciones();

  return (
    <div className="mx-auto max-w-[1000px]">
      <Titulo sub="Crea una empresa y configura sus roles comerciales en la LEP.">
        Nueva empresa
      </Titulo>
      <p className="mb-4 text-sm">
        <Link href="/admin/empresas" className="font-bold text-[var(--lep-navy)] underline">
          ← Volver a Empresas
        </Link>
      </p>
      <FormularioEmpresa ediciones={ediciones} />
    </div>
  );
}

export default function NuevaEmpresaPage() {
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <Contenido />
    </Suspense>
  );
}
