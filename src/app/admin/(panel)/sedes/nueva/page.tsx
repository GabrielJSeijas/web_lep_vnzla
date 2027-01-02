import Link from "next/link";
import { Suspense } from "react";
import { FormAdmin } from "@/components/admin/FormAdmin";
import { CamposSede } from "@/components/admin/globales/CamposSede";
import { SkeletonMatriz, Tarjeta, Titulo } from "@/components/admin/ui";
import { guardarSede } from "@/server/actions/admin/sedes";
import { requirePanel } from "@/server/auth/guardas";
import { listarEstados } from "@/server/queries/admin/panel";

export const metadata = { title: "Nueva sede" };

async function Contenido() {
  await requirePanel(["ADMIN"]);
  const estados = await listarEstados();
  const opcionesEstado = estados.map((e) => ({ valor: String(e.id), etiqueta: e.nombre }));

  return (
    <>
      <Titulo sub="Luego podrás asignarla a cualquier edición desde la vista de Ediciones.">
        Nueva sede
      </Titulo>
      <div className="mx-auto max-w-[920px]">
        <p className="mb-4 text-sm">
          <Link href="/admin/sedes" className="font-bold text-[var(--lep-navy)] underline">
            ← Volver a Sedes
          </Link>
        </p>
        <Tarjeta>
          <FormAdmin accion={guardarSede.bind(null, 0)} enviar="Crear sede" limpiar validacion="sede">
            <CamposSede opcionesEstado={opcionesEstado} />
          </FormAdmin>
        </Tarjeta>
      </div>
    </>
  );
}

export default function NuevaSede() {
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <Contenido />
    </Suspense>
  );
}
