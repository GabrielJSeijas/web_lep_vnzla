import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormAdmin } from "@/components/admin/FormAdmin";
import { BotonEliminarSede } from "@/components/admin/globales/BotonEliminarSede";
import { CamposSede } from "@/components/admin/globales/CamposSede";
import type { SedeVista } from "@/components/admin/globales/PanelSedes";
import { SubirLogoSede } from "@/components/admin/globales/SubirLogoSede";
import { SkeletonMatriz, Tarjeta, Titulo } from "@/components/admin/ui";
import { guardarSede } from "@/server/actions/admin/sedes";
import { requirePanel } from "@/server/auth/guardas";
import { db } from "@/server/db";
import { listarEstados } from "@/server/queries/admin/panel";

export const metadata = { title: "Editar sede" };

async function Contenido({ params }: { params: Promise<{ id: string }> }) {
  await requirePanel(["ADMIN"]);
  const { id: idParam } = await params;
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const [sedeRaw, estados, enJuegoCount] = await Promise.all([
    db.sede.findUnique({
      where: { id },
      include: { estado: { select: { nombre: true } }, _count: { select: { ediciones: true } } },
    }),
    listarEstados(),
    db.edicion.count({ where: { sedeId: id, situacion: "EN_JUEGO" } }),
  ]);
  if (!sedeRaw) notFound();

  const opcionesEstado = estados.map((e) => ({ valor: String(e.id), etiqueta: e.nombre }));
  const sede: SedeVista = {
    id: sedeRaw.id,
    estadoId: sedeRaw.estadoId,
    estadoNombre: sedeRaw.estado.nombre,
    nombre: sedeRaw.nombre,
    ciudad: sedeRaw.ciudad,
    direccion: sedeRaw.direccion,
    canchas: sedeRaw.canchas,
    contacto: sedeRaw.contacto,
    estacionamiento: sedeRaw.estacionamiento,
    url: sedeRaw.url,
    mapaUrl: sedeRaw.mapaUrl,
    logoUrl: sedeRaw.logoUrl,
    edicionesCount: sedeRaw._count.ediciones,
    tieneEnJuego: enJuegoCount > 0,
  };

  return (
    <>
      <Titulo sub={`${sede.ciudad}, ${sede.estadoNombre}`}>
        {sede.nombre}
      </Titulo>
      <div className="mx-auto flex max-w-[920px] flex-col gap-5">
        <p className="text-sm">
          <Link href="/admin/sedes" className="font-bold text-[var(--lep-navy)] underline">
            ← Volver a Sedes
          </Link>
        </p>
        <SubirLogoSede sedeId={sede.id} nombre={sede.nombre} logoUrl={sede.logoUrl} />
        <Tarjeta>
          <FormAdmin accion={guardarSede.bind(null, sede.id)} validacion="sede">
            <CamposSede s={sede} opcionesEstado={opcionesEstado} />
          </FormAdmin>
        </Tarjeta>
        <div>
          <BotonEliminarSede id={sede.id} nombre={sede.nombre} ediciones={sede.edicionesCount} />
        </div>
      </div>
    </>
  );
}

export default function EditarSede({ params }: PageProps<"/admin/sedes/[id]">) {
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <Contenido params={params} />
    </Suspense>
  );
}
