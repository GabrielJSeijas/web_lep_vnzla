import { Suspense } from "react";
import { SkeletonMatriz, Titulo } from "@/components/admin/ui";
import { PanelSedes, type SedeVista } from "@/components/admin/globales/PanelSedes";
import { requirePanel } from "@/server/auth/guardas";
import { listarEstados, listarSedes } from "@/server/queries/admin/panel";

export const metadata = { title: "Sedes" };

async function Contenido() {
  await requirePanel(["ADMIN"]);
  const [sedesRaw, estados] = await Promise.all([listarSedes(), listarEstados()]);
  const opcionesEstado = estados.map((e) => ({ valor: String(e.id), etiqueta: e.nombre }));

  const sedes: SedeVista[] = sedesRaw.map((s) => ({
    id: s.id,
    estadoId: s.estadoId,
    estadoNombre: s.estado.nombre,
    nombre: s.nombre,
    ciudad: s.ciudad,
    direccion: s.direccion,
    canchas: s.canchas,
    contacto: s.contacto,
    estacionamiento: s.estacionamiento,
    url: s.url,
    mapaUrl: s.mapaUrl,
    logoUrl: s.logoUrl,
    edicionesCount: s._count.ediciones,
  }));

  return (
    <>
      <Titulo sub="Clubes donde se juegan las paradas. Asignar una sede a una edición (en Ediciones) quita «Sede por confirmar».">
        Sedes
      </Titulo>
      <PanelSedes sedes={sedes} opcionesEstado={opcionesEstado} />
    </>
  );
}

export default function Sedes() {
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <Contenido />
    </Suspense>
  );
}
