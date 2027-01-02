import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormularioEmpresa } from "@/components/admin/empresas/CamposEmpresa";
import { SkeletonMatriz, Titulo } from "@/components/admin/ui";
import { requirePanel } from "@/server/auth/guardas";
import { listarMarcas, listarOpcionesEdiciones } from "@/server/queries/admin/panel";

export const metadata = { title: "Editar empresa" };

async function Contenido({ params }: { params: Promise<{ id: string }> }) {
  await requirePanel(["ADMIN"]);
  const { id: idParam } = await params;
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const [empresas, ediciones] = await Promise.all([listarMarcas(), listarOpcionesEdiciones()]);
  const empresa = empresas.find((e) => e.id === id);
  if (!empresa) notFound();

  const nombre = empresa.marca || empresa.nombre;

  return (
    <div className="mx-auto max-w-[1000px]">
      <Titulo sub={empresa.sector}>{nombre}</Titulo>
      <p className="mb-4 text-sm">
        <Link href="/admin/empresas" className="font-bold text-[var(--lep-navy)] underline">
          ← Volver a Empresas
        </Link>
      </p>
      <FormularioEmpresa empresa={empresa} ediciones={ediciones} />
    </div>
  );
}

export default function EditarEmpresaPage({ params }: PageProps<"/admin/empresas/[id]">) {
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <Contenido params={params} />
    </Suspense>
  );
}
