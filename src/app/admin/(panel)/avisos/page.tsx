import Link from "next/link";
import { StatusBadge, Tarjeta, Titulo, EmptyState } from "@/components/admin/ui";
import { AccionDirecta, CopiarTexto } from "@/components/admin/globales/Acciones";
import { Pestanas } from "@/components/admin/globales/Pestanas";
import { alternarAvisoAvisado, alternarSolicitudAtendida } from "@/server/actions/admin/patrocinio";
import { requirePanel } from "@/server/auth/guardas";
import { listarSolicitudes } from "@/server/queries/admin/panel";

export const metadata = { title: "Comercial" };

const soloDigitos = (t: string) => t.replace(/\D/g, "");
const fecha = (d: Date) => new Intl.DateTimeFormat("es-VE", { dateStyle: "medium", timeZone: "America/Caracas" }).format(d);

export default async function Comercial({ searchParams }: PageProps<"/admin/avisos">) {
  await requirePanel(["ADMIN"]);
  const q = await searchParams;
  const get = (k: string) => (Array.isArray(q[k]) ? q[k]![0] : q[k]) as string | undefined;
  const tab = get("tab") === "notificame" ? "notificame" : "solicitudes";
  const verTodas = get("estado") === "todas";
  const [solicitudes, avisos] = await listarSolicitudes();
  const pendientes = solicitudes.filter((s) => !s.atendida);
  const lista = verTodas ? solicitudes : pendientes;

  // «Notifícame» agrupado por parada (edición o, si no hay, el estado).
  const grupos = new Map<string, typeof avisos>();
  for (const a of avisos) {
    const k = a.edicion?.ciudad ?? a.estado.nombre;
    grupos.set(k, [...(grupos.get(k) ?? []), a]);
  }

  return (
    <div className="mx-auto max-w-[1060px]">
      <Titulo sub="Solicitudes de empresas y personas que quieren enterarse cuando abran inscripciones.">Comercial</Titulo>
      <Pestanas
        etiqueta="Comercial" activa={tab}
        items={[
          { clave: "solicitudes", etiqueta: "Solicitudes de patrocinio", href: "/admin/avisos", contador: pendientes.length },
          { clave: "notificame", etiqueta: "Lista «Notifícame»", href: "/admin/avisos?tab=notificame", contador: avisos.filter((a) => !a.avisado).length },
        ]}
      />

      {tab === "solicitudes" ? (
        <>
          <div className="mb-4 flex gap-2 text-sm font-bold">
            <Link href="/admin/avisos" aria-current={!verTodas ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-full border px-4 ${!verTodas ? "border-[var(--lep-navy)] bg-[var(--lep-navy)] text-white" : "border-[var(--lep-border-strong)] text-[var(--lep-navy)]"}`}>Pendientes {pendientes.length}</Link>
            <Link href="/admin/avisos?estado=todas" aria-current={verTodas ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-full border px-4 ${verTodas ? "border-[var(--lep-navy)] bg-[var(--lep-navy)] text-white" : "border-[var(--lep-border-strong)] text-[var(--lep-navy)]"}`}>Todas {solicitudes.length}</Link>
          </div>
          {lista.length === 0 ? (
            <EmptyState titulo={verTodas ? "Aún no hay solicitudes." : "No hay solicitudes pendientes."} descripcion="Cuando llegue una desde el formulario público, aparecerá aquí." />
          ) : (
            <ul className="grid gap-3">
              {lista.map((s) => (
                <li key={s.id}>
                  <Tarjeta className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-extrabold text-[var(--lep-navy)]">{s.empresa}</p>
                      <StatusBadge tono="neutro">{s.nivel}</StatusBadge>
                      <StatusBadge tono={s.atendida ? "activo" : "borrador"}>{s.atendida ? "Atendida" : "Pendiente"}</StatusBadge>
                      <span className="ml-auto text-xs text-[var(--lep-text-muted)]">{fecha(s.creadaEn)}</span>
                    </div>
                    <p className="text-sm">{s.nombre}{s.cargo ? ` (${s.cargo})` : ""} · {s.whatsapp} · {s.correo}</p>
                    <p className="text-sm">Ciudades: {s.ciudades.join(", ")} · Sector: {s.sector}</p>
                    {s.objetivo && <p className="text-sm">«{s.objetivo}»</p>}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <a href={`https://wa.me/${soloDigitos(s.whatsapp)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--lep-border-strong)] px-4 text-[13px] font-bold text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)] lg:min-h-10">WhatsApp</a>
                      <CopiarTexto texto={s.correo} mensaje="Correo copiado.">Copiar correo</CopiarTexto>
                      <AccionDirecta
                        estilo={s.atendida ? "contorno" : "lima"} accion={alternarSolicitudAtendida} args={[s.id]}
                        okMensaje={s.atendida ? "Volvió a pendiente." : "Marcada como atendida."}
                      >{s.atendida ? "Volver a pendiente" : "Marcar atendida"}</AccionDirecta>
                    </div>
                  </Tarjeta>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : avisos.length === 0 ? (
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
