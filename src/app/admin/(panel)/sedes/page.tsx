import { BotonAccion, FormAdmin } from "@/components/admin/FormAdmin";
import { Subtitulo, Tarjeta, Titulo } from "@/components/admin/ui";
import { Lista, Texto } from "@/components/formularios/campos";
import { borrarSede, guardarSede } from "@/server/actions/admin/sedes";
import { requirePanel } from "@/server/auth/guardas";
import { listarEstados, listarSedes } from "@/server/queries/admin/panel";

export const metadata = { title: "Sedes" };

export default async function Sedes() {
  await requirePanel();
  const [sedes, estados] = await Promise.all([listarSedes(), listarEstados()]);
  const opcionesEstado = estados.map((e) => ({ valor: String(e.id), etiqueta: e.nombre }));

  const campos = (s?: (typeof sedes)[number]) => (
    <div className="grid gap-4 sm:grid-cols-2">
      <Lista etiqueta="Estado" nombre="estadoId" opciones={opcionesEstado} defaultValue={s ? String(s.estadoId) : ""} />
      <Texto etiqueta="Nombre del club" nombre="nombre" defaultValue={s?.nombre} />
      <Texto etiqueta="Enlace (slug)" nombre="slug" defaultValue={s?.slug} ayuda="Minúsculas y guiones. Ejemplo: la-marina" />
      <Texto etiqueta="Ciudad" nombre="ciudad" defaultValue={s?.ciudad} />
      <Texto etiqueta="Dirección" nombre="direccion" defaultValue={s?.direccion ?? ""} />
      <Texto etiqueta="Canchas" nombre="canchas" type="number" inputMode="numeric" defaultValue={s?.canchas ?? ""} />
      <Texto etiqueta="Latitud" nombre="lat" defaultValue={s?.lat?.toString() ?? ""} />
      <Texto etiqueta="Longitud" nombre="lng" defaultValue={s?.lng?.toString() ?? ""} />
      <Texto etiqueta="Contacto" nombre="contacto" defaultValue={s?.contacto ?? ""} />
      <Texto etiqueta="Sitio web o Instagram" nombre="url" type="url" defaultValue={s?.url ?? ""} ayuda="Dirección completa, con https://" />
      <Texto etiqueta="Estacionamiento" nombre="estacionamiento" defaultValue={s?.estacionamiento ?? ""} />
    </div>
  );

  return (
    <>
      <Titulo sub="Asignar una sede a una edición (en Ediciones) quita «Sede por confirmar».">Sedes</Titulo>
      <Tarjeta className="mb-6">
        <Subtitulo>Nueva sede</Subtitulo>
        <FormAdmin accion={guardarSede.bind(null, 0)} enviar="Crear sede" limpiar>{campos()}</FormAdmin>
      </Tarjeta>
      <div className="grid gap-4">
        {sedes.map((s) => (
          <Tarjeta key={s.id}>
            <details>
              <summary className="cursor-pointer text-lg font-extrabold text-marino">
                {s.nombre} <span className="text-sm font-semibold text-texto">· {s.ciudad}, {s.estado.nombre} · {s._count.ediciones} edición(es)</span>
              </summary>
              <div className="mt-4 flex flex-col gap-4">
                <FormAdmin accion={guardarSede.bind(null, s.id)}>{campos(s)}</FormAdmin>
                <BotonAccion accion={borrarSede.bind(null, s.id)} variante="peligro" confirmar={`¿Eliminar la sede ${s.nombre}?`}>
                  Eliminar sede
                </BotonAccion>
              </div>
            </details>
          </Tarjeta>
        ))}
      </div>
    </>
  );
}
