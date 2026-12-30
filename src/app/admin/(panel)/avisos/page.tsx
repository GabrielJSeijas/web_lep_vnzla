import { Suspense } from "react";
import { SkeletonTabla, Tarjeta, Titulo, EmptyState } from "@/components/admin/ui";
import { AccionDirecta, CopiarTexto } from "@/components/admin/globales/Acciones";
import { alternarAvisoAvisado } from "@/server/actions/admin/patrocinio";
import { requirePanel } from "@/server/auth/guardas";
import { listarSolicitudes } from "@/server/queries/admin/panel";

export const metadata = { title: "Avisos de apertura" };

// Las solicitudes de patrocinio ya no llegan por formulario: se atienden por correo y WhatsApp.
async function Contenido() {
  await requirePanel(["ADMIN"]);
  const [, avisos] = await listarSolicitudes();

  // «Notifícame» agrupado por parada (edición o, si no hay, el estado).
  const grupos = new Map<string, typeof avisos>();
  for (const a of avisos) {
    const k = a.edicion?.ciudad ?? a.estado.nombre;
    grupos.set(k, [...(grupos.get(k) ?? []), a]);
  }

  return (
    <div className="mx-auto max-w-[1060px]">
      <Titulo sub="Personas y empresas que quieren enterarse cuando abran las inscripciones de una parada.">Avisos de apertura</Titulo>

      {avisos.length === 0 ? (
        <EmptyState titulo="Aún no hay avisos." descripcion="Quienes pidan «Notifícame cuando abran» aparecerán aquí." />
      ) : (
        <div className="grid gap-4">
          {[...grupos.entries()].map(([parada, filas]) => {
            const porAvisar = filas.filter((a) => !a.avisado);
            return (
              <Tarjeta key={parada}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold text-[var(--lep-navy)]">{parada} <span className="text-sm font-semibold text-[var(--lep-text-muted)]">· {porAvisar.length} por avisar</span></h2>
                  {porAvisar.length > 0 && <CopiarTexto texto={porAvisar.map((a) => a.correo).join(", ")} mensaje={`${porAvisar.length} correos copiados.`}>Copiar {porAvisar.length} correos pendientes</CopiarTexto>}
                </div>
                <ul className="divide-y divide-gris">
                  {filas.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                      <span><b>{a.correo}</b>{a.empresa ? ` · ${a.empresa}` : ""}</span>
                      <AccionDirecta estilo={a.avisado ? "contorno" : "lima"} accion={alternarAvisoAvisado} args={[a.id]} okMensaje={a.avisado ? "Volvió a pendiente." : "Marcado como avisado."}>
                        {a.avisado ? "Avisado" : "Marcar avisado"}
                      </AccionDirecta>
                    </li>
                  ))}
                </ul>
              </Tarjeta>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AvisosDeApertura() {
  return (
    <Suspense fallback={<SkeletonTabla />}>
      <Contenido />
    </Suspense>
  );
}
