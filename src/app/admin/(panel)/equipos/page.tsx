import { BotonAccion, FormAdmin } from "@/components/admin/FormAdmin";
import { Etiqueta, estiloFiltro, Tarjeta, Titulo, Vacio } from "@/components/admin/ui";
import { Texto } from "@/components/formularios/campos";
import { nombreEquipo } from "@/lib/formato";
import { crearUsuarioEquipo, editarEquipo, retirarEquipo } from "@/server/actions/admin/equipos";
import { requirePanel } from "@/server/auth/guardas";
import { listarCategorias, listarEdiciones, listarEquipos } from "@/server/queries/admin/panel";

export const metadata = { title: "Equipos" };

export default async function Equipos({ searchParams }: PageProps<"/admin/equipos">) {
  await requirePanel();
  const q = await searchParams;
  const ediciones = await listarEdiciones();
  const edicionId = Number(q.edicion) || ediciones.find((e) => e._count.equipos > 0)?.id || ediciones[0]?.id;
  const categorias = await listarCategorias();
  const categoriaId = Number(q.categoria) || undefined;
  const equipos = edicionId ? await listarEquipos(edicionId, categoriaId) : [];

  return (
    <>
      <Titulo sub="Equipos por edición y categoría.">Equipos</Titulo>
      <form method="get" className="mb-5 flex flex-wrap gap-2">
        <select name="edicion" defaultValue={edicionId} className={estiloFiltro} aria-label="Edición">
          {ediciones.map((e) => <option key={e.id} value={e.id}>{e.ciudad} · {e.numero}.ª</option>)}
        </select>
        <select name="categoria" defaultValue={categoriaId ?? ""} className={estiloFiltro} aria-label="Categoría">
          <option value="">Todas las categorías</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        <button className="t-boton min-h-11 rounded-lg border-2 border-marino px-4 text-[13px] text-marino">Ver</button>
      </form>
      {equipos.length === 0 ? (
        <Vacio>No hay equipos en esta edición. Aprueba preinscripciones para crearlos.</Vacio>
      ) : (
        <div className="grid gap-4">
          {equipos.map((e) => (
            <Tarjeta key={e.id}>
              <details>
                <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-lg font-extrabold text-marino">
                  {nombreEquipo(e)} <Etiqueta>{e.categoria.nombre}</Etiqueta>
                  <Etiqueta tono={e.situacion === "APROBADO" ? "lima" : e.situacion === "RETIRADO" ? "error" : "gris"}>{e.situacion}</Etiqueta>
                  <span className="text-sm font-semibold text-texto">{e._count.jugadores} jugadores</span>
                </summary>
                <div className="mt-4 grid gap-6 lg:grid-cols-2">
                  <FormAdmin accion={editarEquipo.bind(null, e.id)}>
                    <Texto etiqueta="Capitán" nombre="capitan" defaultValue={e.capitan ?? ""} />
                    <Texto etiqueta="Letra (A, B, C…)" nombre="sufijo" defaultValue={e.sufijo} maxLength={1} ayuda="En blanco si la empresa solo tiene un equipo en la categoría." />
                    <Texto etiqueta="Puesto final (1, 2 o 3)" nombre="posicionFinal" defaultValue={e.posicionFinal ?? ""} inputMode="numeric" ayuda="El tercer puesto se anota a mano. Campeón y segundo salen de la final." />
                  </FormAdmin>
                  <div className="flex flex-col gap-4">
                    {e.usuario ? (
                      <p className="text-sm">Usuario del equipo: <b>{e.usuario.usuario}</b></p>
                    ) : (
                      <FormAdmin accion={crearUsuarioEquipo.bind(null, e.id)} enviar="Crear usuario del equipo">
                        <Texto etiqueta="Usuario" nombre="usuario" autoCapitalize="none" />
                        <Texto etiqueta="Clave inicial" nombre="clave" type="password" ayuda="Mínimo 10 caracteres." />
                      </FormAdmin>
                    )}
                    {e.situacion !== "RETIRADO" && (
                      <BotonAccion
                        accion={retirarEquipo.bind(null, e.id)}
                        variante="peligro"
                        confirmar={`¿Retirar a ${nombreEquipo(e)}? Sus partidos pendientes quedarán anulados.`}
                      >
                        Retirar equipo
                      </BotonAccion>
                    )}
                  </div>
                </div>
              </details>
            </Tarjeta>
          ))}
        </div>
      )}
    </>
  );
}
