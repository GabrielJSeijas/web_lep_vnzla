import { BotonAccion, FormAdmin } from "@/components/admin/FormAdmin";
import { PH } from "@/lib/placeholders";
import { Etiqueta, estiloFiltro, Tarjeta, Titulo, Vacio } from "@/components/admin/ui";
import { Lista, Texto } from "@/components/formularios/campos";
import { nombreEquipo } from "@/lib/formato";
import { asignarEquipoManual, crearUsuarioEquipo, editarEquipo, retirarEquipo } from "@/server/actions/admin/equipos";
import { alternarUsuarioActivo, cambiarClave } from "@/server/actions/admin/usuarios";
import { requirePanel } from "@/server/auth/guardas";
import { listarCategorias, listarEdiciones, listarEmpresas, listarEquipos } from "@/server/queries/admin/panel";

export const metadata = { title: "Equipos" };

export default async function Equipos({ searchParams }: PageProps<"/admin/equipos">) {
  await requirePanel();
  const q = await searchParams;
  const ediciones = await listarEdiciones();
  const edicionId = Number(q.edicion) || ediciones.find((e) => e._count.equipos > 0)?.id || ediciones[0]?.id;
  const categorias = await listarCategorias();
  const categoriaId = Number(q.categoria) || undefined;
  const equipos = edicionId ? await listarEquipos(edicionId, categoriaId) : [];
  const empresas = await listarEmpresas();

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
      {edicionId && (
        <Tarjeta className="mb-6">
          <details>
            <summary className="cursor-pointer text-lg font-extrabold text-marino">Asignar un equipo sin inscripción</summary>
            <div className="mt-4">
              <FormAdmin accion={asignarEquipoManual} enviar="Asignar equipo" limpiar>
                <input type="hidden" name="edicionId" value={edicionId} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Lista etiqueta="Empresa existente" nombre="empresaId" vacio="Empresa nueva (escribe el nombre)" opciones={empresas.map((e) => ({ valor: String(e.id), etiqueta: e.marca || e.nombre }))} />
                  <Texto etiqueta="Nombre de la empresa nueva" nombre="empresaNueva" placeholder={PH.empresaNueva} />
                  <Lista etiqueta="Categoría" nombre="categoriaId" vacio="Elige la categoría" opciones={categorias.map((c) => ({ valor: String(c.id), etiqueta: c.nombre }))} />
                  <span />
                  <Texto etiqueta="Usuario del equipo (opcional)" nombre="usuario" filtro="usuario" placeholder={PH.usuarioEquipo} />
                  <Texto etiqueta="Clave inicial" nombre="clave" type="password" autoComplete="new-password" placeholder={PH.claveNueva} ayuda="Mínimo 10 caracteres." />
                </div>
              </FormAdmin>
            </div>
          </details>
        </Tarjeta>
      )}
      {equipos.length === 0 ? (
        <Vacio>No hay equipos en esta edición. Aprueba inscripciones para crearlos.</Vacio>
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
                    <Texto etiqueta="Capitán" nombre="capitan" defaultValue={e.capitan ?? ""} placeholder={PH.capitan} />
                    <Texto etiqueta="Letra (A, B, C…)" nombre="sufijo" filtro="letra" defaultValue={e.sufijo} placeholder={PH.letraEquipo} ayuda="En blanco si la empresa solo tiene un equipo en la categoría." />
                    <Texto etiqueta="Puesto final (1, 2 o 3)" nombre="posicionFinal" filtro="entero" maxLength={1} defaultValue={e.posicionFinal ?? ""} placeholder={PH.puestoFinal} ayuda="El tercer puesto se anota a mano. Campeón y segundo salen de la final." />
                  </FormAdmin>
                  <div className="flex flex-col gap-4">
                    {e.usuario ? (
                      <div className="grid gap-3">
                        <p className="text-sm">
                          Usuario del equipo: <b>{e.usuario.usuario}</b> {!e.usuario.activo && <Etiqueta tono="error">Acceso revocado</Etiqueta>}
                        </p>
                        <FormAdmin accion={cambiarClave.bind(null, e.usuario.id)} enviar="Restablecer clave" confirmar="Se cerrarán las sesiones de este equipo. ¿Continuar?" validacion="clave">
                          <Texto etiqueta="Clave nueva" nombre="clave" type="password" autoComplete="new-password" placeholder={PH.claveNueva} ayuda="Mínimo 10 caracteres." />
                        </FormAdmin>
                        <BotonAccion
                          accion={alternarUsuarioActivo.bind(null, e.usuario.id)}
                          variante={e.usuario.activo ? "peligro" : undefined}
                          confirmar={e.usuario.activo ? "¿Revocar el acceso de este equipo? Se cierran sus sesiones." : "¿Devolver el acceso a este equipo?"}
                        >
                          {e.usuario.activo ? "Revocar acceso" : "Devolver acceso"}
                        </BotonAccion>
                      </div>
                    ) : (
                      <FormAdmin accion={crearUsuarioEquipo.bind(null, e.id)} enviar="Crear usuario del equipo" validacion="usuarioEquipo">
                        <Texto etiqueta="Usuario" nombre="usuario" filtro="usuario" placeholder={PH.usuarioEquipo} />
                        <Texto etiqueta="Clave inicial" nombre="clave" type="password" autoComplete="new-password" placeholder={PH.claveNueva} ayuda="Mínimo 10 caracteres." />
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
