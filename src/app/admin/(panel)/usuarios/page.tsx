import { BotonAccion, FormAdmin } from "@/components/admin/FormAdmin";
import { PH } from "@/lib/placeholders";
import { Etiqueta, Subtitulo, Tarjeta, Titulo } from "@/components/admin/ui";
import { Lista, Texto } from "@/components/formularios/campos";
import { alternarUsuarioActivo, cambiarClave, crearUsuario } from "@/server/actions/admin/usuarios";
import { requirePanel } from "@/server/auth/guardas";
import { listarUsuarios, ultimaAuditoria } from "@/server/queries/admin/panel";

export const metadata = { title: "Usuarios" };

export default async function Usuarios() {
  await requirePanel(["ADMIN"]);
  const [usuarios, auditoria] = await Promise.all([listarUsuarios(), ultimaAuditoria()]);
  return (
    <>
      <Titulo sub="Solo el administrador ve esta pantalla. Cambiar una clave cierra las sesiones de ese usuario.">Usuarios</Titulo>
      <Tarjeta className="mb-6">
        <Subtitulo>Nuevo usuario</Subtitulo>
        <FormAdmin accion={crearUsuario} enviar="Crear usuario" limpiar validacion="usuario">
          <div className="grid gap-4 sm:grid-cols-2">
            <Texto etiqueta="Usuario" nombre="usuario" filtro="usuario" placeholder={PH.usuarioNuevo} />
            <Texto etiqueta="Clave" nombre="clave" type="password" autoComplete="new-password" placeholder={PH.claveNueva} ayuda="Mínimo 10 caracteres." />
            <Lista etiqueta="Rol" nombre="rol" vacio="Elige el rol" opciones={[
              { valor: "ADMIN", etiqueta: "Administrador" }, { valor: "MESA_TECNICA", etiqueta: "Mesa técnica" },
              { valor: "EQUIPO", etiqueta: "Equipo" }, { valor: "PATROCINANTE", etiqueta: "Patrocinante" },
            ]} />
            <Texto etiqueta="Correo (opcional)" nombre="correo" type="email" placeholder={PH.correo} />
          </div>
        </FormAdmin>
      </Tarjeta>
      <div className="grid gap-3">
        {usuarios.map((u) => (
          <Tarjeta key={u.id}>
            <details>
              <summary className="flex cursor-pointer flex-wrap items-center gap-2 font-extrabold text-marino">
                {u.usuario} <Etiqueta tono="real">{u.rol}</Etiqueta>
                {!u.activo && <Etiqueta tono="error">Desactivado</Etiqueta>}
              </summary>
              <div className="mt-4 flex flex-col gap-4">
                <FormAdmin accion={cambiarClave.bind(null, u.id)} enviar="Cambiar clave" validacion="clave">
                  <Texto etiqueta="Nueva clave" nombre="clave" type="password" autoComplete="new-password" placeholder={PH.claveNueva} ayuda="Mínimo 10 caracteres." />
                </FormAdmin>
                <BotonAccion accion={alternarUsuarioActivo.bind(null, u.id)} variante={u.activo ? "peligro" : "principal"} confirmar={u.activo ? `¿Desactivar a ${u.usuario}?` : undefined}>
                  {u.activo ? "Desactivar" : "Activar"}
                </BotonAccion>
              </div>
            </details>
          </Tarjeta>
        ))}
      </div>
      <Tarjeta className="mt-8">
        <Subtitulo>Últimos movimientos</Subtitulo>
        <ul className="divide-y divide-gris text-sm">
          {auditoria.map((a) => (
            <li key={a.id} className="py-2">
              <b>{a.usuario}</b> · {a.accion} {a.entidad}{a.entidadId ? ` #${a.entidadId}` : ""} ·{" "}
              {new Intl.DateTimeFormat("es-VE", { dateStyle: "short", timeStyle: "short", timeZone: "America/Caracas" }).format(a.creadaEn)}
            </li>
          ))}
        </ul>
      </Tarjeta>
    </>
  );
}
