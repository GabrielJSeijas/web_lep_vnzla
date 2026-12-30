import { Suspense } from "react";
import { FormAdmin } from "@/components/admin/FormAdmin";
import { PH } from "@/lib/placeholders";
import { SkeletonMatriz, Tarjeta, Titulo, StatusBadge } from "@/components/admin/ui";
import { BotonEliminarSede } from "@/components/admin/globales/BotonEliminarSede";
import { SubirLogoSede } from "@/components/admin/globales/SubirLogoSede";
import { Lista, Texto } from "@/components/formularios/campos";
import { guardarSede } from "@/server/actions/admin/sedes";
import { requirePanel } from "@/server/auth/guardas";
import { listarEstados, listarSedes } from "@/server/queries/admin/panel";

export const metadata = { title: "Sedes" };

const ESTACIONAMIENTO = [{ valor: "Sí", etiqueta: "Sí" }, { valor: "No", etiqueta: "No" }];

async function Contenido() {
  await requirePanel(["ADMIN"]);
  const [sedes, estados] = await Promise.all([listarSedes(), listarEstados()]);
  const opcionesEstado = estados.map((e) => ({ valor: String(e.id), etiqueta: e.nombre }));

  const campos = (s?: (typeof sedes)[number]) => (
    <div className="grid gap-4 sm:grid-cols-2">
      <Lista etiqueta="Estado" nombre="estadoId" vacio="Elige el estado" opciones={opcionesEstado} defaultValue={s ? String(s.estadoId) : ""} />
      <Texto etiqueta="Nombre del club" nombre="nombre" placeholder={PH.club} defaultValue={s?.nombre} />
      <Texto etiqueta="Enlace (slug)" nombre="slug" filtro="slug" placeholder={PH.slug} defaultValue={s?.slug} ayuda="Minúsculas y guiones. Ejemplo: la-marina" />
      <Texto etiqueta="Ciudad" nombre="ciudad" placeholder={PH.ciudad} defaultValue={s?.ciudad} />
      <Texto etiqueta="Dirección" nombre="direccion" placeholder={PH.direccion} defaultValue={s?.direccion ?? ""} />
      <Texto etiqueta="Canchas" nombre="canchas" filtro="entero" maxLength={2} placeholder={PH.canchas} defaultValue={s?.canchas ?? ""} />
      <Texto etiqueta="Latitud" nombre="lat" filtro="decimal" placeholder={PH.latitud} defaultValue={s?.lat?.toString() ?? ""} />
      <Texto etiqueta="Longitud" nombre="lng" filtro="decimal" placeholder={PH.longitud} defaultValue={s?.lng?.toString() ?? ""} />
      <Texto etiqueta="Contacto" nombre="contacto" placeholder={PH.contactoSede} defaultValue={s?.contacto ?? ""} />
      <Texto etiqueta="Sitio web o Instagram" nombre="url" type="url" placeholder={PH.url} defaultValue={s?.url ?? ""} ayuda="Dirección completa, con https://" />
      <Lista etiqueta="Estacionamiento" nombre="estacionamiento" vacio="Sin confirmar" opciones={ESTACIONAMIENTO.concat(s?.estacionamiento && !ESTACIONAMIENTO.some((o) => o.valor === s.estacionamiento) ? [{ valor: s.estacionamiento, etiqueta: s.estacionamiento }] : [])} defaultValue={s?.estacionamiento ?? ""} />
    </div>
  );

  return (
    <>
      <Titulo sub="Asignar una sede a una edición (en Ediciones) quita «Sede por confirmar».">Sedes</Titulo>
      <div className="mx-auto max-w-[1120px]">
      <Tarjeta className="mb-6">
        <details>
          <summary className="min-h-11 cursor-pointer text-lg font-extrabold text-marino">+ Nueva sede</summary>
          <div className="mt-4"><FormAdmin accion={guardarSede.bind(null, 0)} enviar="Crear sede" limpiar validacion="sede">{campos()}</FormAdmin></div>
        </details>
      </Tarjeta>
      <div className="grid gap-4">
        {sedes.map((s) => (
          <Tarjeta key={s.id}>
            <details>
              <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-2 text-lg font-extrabold text-marino">
                {s.nombre}
                <span className="text-sm font-semibold text-texto">{s.ciudad}, {s.estado.nombre}</span>
                <StatusBadge tono={s.canchas ? "activo" : "borrador"}>{s.canchas ? `${s.canchas} canchas` : "Canchas sin confirmar"}</StatusBadge>
                <StatusBadge tono="neutro">{s._count.ediciones} {s._count.ediciones === 1 ? "edición" : "ediciones"}</StatusBadge>
              </summary>
              <div className="mt-4 flex flex-col gap-4">
                <SubirLogoSede sedeId={s.id} nombre={s.nombre} logoUrl={s.logoUrl} />
                <FormAdmin accion={guardarSede.bind(null, s.id)} validacion="sede">{campos(s)}</FormAdmin>
                <div><BotonEliminarSede id={s.id} nombre={s.nombre} ediciones={s._count.ediciones} /></div>
              </div>
            </details>
          </Tarjeta>
        ))}
      </div>
      </div>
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
