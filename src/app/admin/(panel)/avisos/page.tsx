import { BotonAccion } from "@/components/admin/FormAdmin";
import { Etiqueta, Subtitulo, Tarjeta, Titulo, Vacio } from "@/components/admin/ui";
import { alternarAvisoAvisado, alternarSolicitudAtendida } from "@/server/actions/admin/patrocinio";
import { requirePanel } from "@/server/auth/guardas";
import { listarSolicitudes } from "@/server/queries/admin/panel";

export const metadata = { title: "Avisos y solicitudes" };

export default async function Avisos() {
  await requirePanel();
  const [solicitudes, avisos] = await listarSolicitudes();
  return (
    <>
      <Titulo>Avisos y solicitudes</Titulo>
      <Subtitulo>Solicitudes de patrocinio</Subtitulo>
      {solicitudes.length === 0 ? <Vacio>Aún no hay solicitudes.</Vacio> : (
        <div className="mb-8 grid gap-3">
          {solicitudes.map((s) => (
            <Tarjeta key={s.id} className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-extrabold text-marino">{s.empresa}</p>
                <Etiqueta tono="real">{s.nivel}</Etiqueta>
                <Etiqueta tono={s.atendida ? "lima" : "gris"}>{s.atendida ? "Atendida" : "Pendiente"}</Etiqueta>
              </div>
              <p className="text-sm">{s.nombre}{s.cargo ? ` (${s.cargo})` : ""} · {s.whatsapp} · {s.correo}</p>
              <p className="text-sm">Ciudades: {s.ciudades.join(", ")} · Sector: {s.sector}</p>
              {s.objetivo && <p className="text-sm">«{s.objetivo}»</p>}
              <div>
                <BotonAccion accion={alternarSolicitudAtendida.bind(null, s.id)} variante={s.atendida ? "contorno" : "principal"}>
                  {s.atendida ? "Marcar como pendiente" : "Marcar como atendida"}
                </BotonAccion>
              </div>
            </Tarjeta>
          ))}
        </div>
      )}
      <Subtitulo>«Notifícame cuando abran»</Subtitulo>
      {avisos.length === 0 ? <Vacio>Aún no hay avisos.</Vacio> : (
        <Tarjeta>
          <ul className="divide-y divide-gris">
            {avisos.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span>
                  <b>{a.correo}</b>{a.empresa ? ` · ${a.empresa}` : ""} · {a.edicion?.ciudad ?? a.estado.nombre}
                </span>
                <BotonAccion accion={alternarAvisoAvisado.bind(null, a.id)} variante={a.avisado ? "contorno" : "principal"}>
                  {a.avisado ? "Avisado" : "Marcar como avisado"}
                </BotonAccion>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
    </>
  );
}
