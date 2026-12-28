import Link from "next/link";
import { FormAdmin } from "@/components/admin/FormAdmin";
import { PH } from "@/lib/placeholders";
import { EmptyState, RoleBadge, StatusBadge, Subtitulo, Tarjeta, Titulo } from "@/components/admin/ui";
import { Lista, Texto } from "@/components/formularios/campos";
import { AccionDirecta } from "@/components/admin/globales/Acciones";
import { CampoClave } from "@/components/admin/globales/CampoClave";
import { Pestanas } from "@/components/admin/globales/Pestanas";
import { alternarUsuarioActivo, cambiarClave, crearUsuario } from "@/server/actions/admin/usuarios";
import { requirePanel } from "@/server/auth/guardas";
import { listarUsuarios, ultimaAuditoria } from "@/server/queries/admin/panel";

export const metadata = { title: "Usuarios" };

const ROLES = [
  { valor: "ADMIN", etiqueta: "Administrador" }, { valor: "MESA_TECNICA", etiqueta: "Mesa técnica" },
  { valor: "EQUIPO", etiqueta: "Equipo" }, { valor: "PATROCINANTE", etiqueta: "Patrocinante" },
];
const fechaHora = (d: Date) => new Intl.DateTimeFormat("es-VE", { dateStyle: "short", timeStyle: "short", timeZone: "America/Caracas" }).format(d);

export default async function Usuarios({ searchParams }: PageProps<"/admin/usuarios">) {
  const sesion = await requirePanel(["ADMIN"]);
  const q = await searchParams;
  const get = (k: string) => (Array.isArray(q[k]) ? q[k]![0] : q[k]) as string | undefined;
  const tab = get("tab") === "bitacora" ? "bitacora" : "cuentas";
  const rol = ROLES.some((r) => r.valor === get("rol")) ? get("rol")! : "todos";
  const [usuarios, auditoria] = await Promise.all([listarUsuarios(), ultimaAuditoria()]);
  const visibles = rol === "todos" ? usuarios : usuarios.filter((u) => u.rol === rol);

  return (
    <div className="mx-auto max-w-[1120px]">
      <Titulo sub="Solo el administrador ve esta pantalla. Cambiar una clave cierra las sesiones de ese usuario.">Usuarios y bitácora</Titulo>
      <Pestanas
        etiqueta="Usuarios" activa={tab}
        items={[
          { clave: "cuentas", etiqueta: "Cuentas de acceso", href: "/admin/usuarios", contador: usuarios.length },
          { clave: "bitacora", etiqueta: "Bitácora administrativa", href: "/admin/usuarios?tab=bitacora" },
        ]}
      />
      {tab === "cuentas" ? (
        <>
          <Tarjeta className="mb-6">
            <details>
              <summary className="min-h-11 cursor-pointer text-lg font-extrabold text-marino">+ Nuevo usuario</summary>
              <div className="mt-4">
                <FormAdmin accion={crearUsuario} enviar="Crear usuario" limpiar validacion="usuario">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Texto etiqueta="Usuario" nombre="usuario" filtro="usuario" placeholder={PH.usuarioNuevo} />
                    <CampoClave />
                    <Lista etiqueta="Rol" nombre="rol" vacio="Elige el rol" opciones={ROLES} />
                    <Texto etiqueta="Correo (opcional)" nombre="correo" type="email" placeholder={PH.correo} />
                  </div>
                </FormAdmin>
              </div>
            </details>
          </Tarjeta>
          <nav aria-label="Filtrar por rol" className="mb-4 flex flex-wrap gap-2 text-sm font-bold">
            {[{ valor: "todos", etiqueta: "Todos" }, ...ROLES].map((r) => (
              <Link
                key={r.valor} href={r.valor === "todos" ? "/admin/usuarios" : `/admin/usuarios?rol=${r.valor}`} aria-current={rol === r.valor ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full border px-4 ${rol === r.valor ? "border-[var(--lep-navy)] bg-[var(--lep-navy)] text-white" : "border-[var(--lep-border-strong)] text-[var(--lep-navy)]"}`}
              >{r.etiqueta}</Link>
            ))}
          </nav>
          {visibles.length === 0 ? <EmptyState titulo="No hay cuentas con ese rol." descripcion="Elige otro filtro." /> : (
            <div className="grid gap-3">
              {visibles.map((u) => {
                const esYo = u.id === sesion.id;
                return (
                  <Tarjeta key={u.id}>
                    <details>
                      <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-2 font-extrabold text-marino">
                        {u.usuario} <RoleBadge>{u.rol}</RoleBadge>
                        {esYo && <StatusBadge tono="neutro">Tú</StatusBadge>}
                        {!u.activo && <StatusBadge tono="alerta">Desactivado</StatusBadge>}
                      </summary>
                      <div className="mt-4 flex flex-col gap-4">
                        <FormAdmin accion={cambiarClave.bind(null, u.id)} enviar="Cambiar clave" validacion="clave"><CampoClave etiqueta="Nueva clave" /></FormAdmin>
                        {esYo ? (
                          <p className="text-sm text-[var(--lep-text-muted)]">No puedes desactivar tu propia cuenta.</p>
                        ) : (
                          <div>
                            <AccionDirecta
                              estilo={u.activo ? "peligro" : "lima"} accion={alternarUsuarioActivo} args={[u.id]}
                              confirmar={u.activo ? { titulo: `Desactivar a ${u.usuario}`, descripcion: "Sus sesiones se cierran y no podrá entrar hasta que lo actives de nuevo.", textoConfirmar: "Desactivar", riesgo: true } : undefined}
                            >{u.activo ? "Desactivar" : "Activar"}</AccionDirecta>
                          </div>
                        )}
                      </div>
                    </details>
                  </Tarjeta>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <Tarjeta>
          <Subtitulo>Últimos movimientos administrativos</Subtitulo>
          <p className="mb-3 text-sm text-[var(--lep-text-muted)]">Solo lectura. Los cambios de partidos están en Historial.</p>
          {auditoria.length === 0 ? <p className="text-sm">Aún no hay movimientos.</p> : (
            <ul className="divide-y divide-gris text-sm">
              {auditoria.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-x-3 py-2">
                  <b>{a.usuario}</b><code className="text-xs">{a.accion}</code><span>{a.entidad}{a.entidadId ? ` #${a.entidadId}` : ""}</span>
                  <span className="ml-auto text-xs text-[var(--lep-text-muted)]">{fechaHora(a.creadaEn)}</span>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      )}
    </div>
  );
}
