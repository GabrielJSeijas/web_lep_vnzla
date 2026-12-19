import Link from "next/link";
import { Etiqueta, Tarjeta, Titulo, Vacio, estiloFiltro } from "@/components/admin/ui";
import { AvisoDatosDePrueba, NoDisponible } from "@/components/fase2/Visuales";
import { diffPayload } from "@/lib/fase2/diff";
import { TIPOS_EVENTO, type EventoPartidoVista } from "@/lib/fase2/tipos";
import { ETIQUETA_ROL, ETIQUETA_TIPO, fechaHoraVE } from "@/lib/fase2/ui";
import { requirePanel } from "@/server/auth/guardas";
import { listarEdiciones } from "@/server/queries/admin/panel";
import { listarActores, listarEventos, modoFase2 } from "@/server/queries/fase2";

export const metadata = { title: "Historial" };

// Pantalla de solo lectura: no importa ninguna acción de escritura (lo vigila historial.test.ts).

const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const entero = (v: string) => (/^\d+$/.test(v) ? Number(v) : undefined);
const fecha = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

function Diff({ e }: { e: EventoPartidoVista }) {
  const { filas, datosOcultos } = diffPayload(e.payloadAnterior, e.payloadNuevo);
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[22rem] text-left text-sm">
        <caption className="sr-only">Cambios del ticket {e.id}</caption>
        <thead>
          <tr className="text-xs text-texto/70"><th scope="col" className="py-1 pr-3">Dato</th><th scope="col" className="py-1 pr-3">Antes</th><th scope="col" className="py-1">Después</th></tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.clave} className={f.cambio === "igual" ? "text-texto/60" : "font-semibold text-marino"}>
              <th scope="row" className="py-1 pr-3 font-bold">{f.etiqueta}</th>
              <td className="py-1 pr-3">{f.antes ?? "—"}</td>
              <td className="py-1">{f.despues ?? "—"}{f.cambio !== "igual" && <span className="sr-only"> (cambió)</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {datosOcultos && <p className="mt-1 text-xs text-texto/70">Algunos datos privados no se muestran.</p>}
    </div>
  );
}

export default async function Historial({ searchParams }: PageProps<"/admin/historial">) {
  await requirePanel();
  if (modoFase2() === "no-disponible") return <><Titulo>Historial</Titulo><NoDisponible /></>;
  const q = await searchParams;
  const filtro = {
    edicionId: entero(un(q.edicion)),
    partidoId: entero(un(q.partido)),
    tipo: TIPOS_EVENTO.find((t) => t === un(q.tipo)),
    usuarioId: entero(un(q.usuario)),
    desde: fecha(un(q.desde)),
    hasta: fecha(un(q.hasta)),
    pagina: entero(un(q.pagina)) ?? 1,
    porPagina: 15,
  };
  const [ediciones, actores, pagina] = await Promise.all([listarEdiciones(), listarActores(filtro.edicionId), listarEventos(filtro)]);
  const totalPaginas = Math.max(1, Math.ceil(pagina.total / pagina.porPagina));
  const enlace = (n: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ edicion: filtro.edicionId, partido: filtro.partidoId, tipo: filtro.tipo, usuario: filtro.usuarioId, desde: filtro.desde, hasta: filtro.hasta })) if (v) p.set(k, String(v));
    p.set("pagina", String(n));
    return `/admin/historial?${p}`;
  };
  const edicionDe = new Map(ediciones.map((e) => [e.id, `${e.ciudad} · ${e.numero}.ª`]));

  return (
    <>
      <Titulo sub="Cada cambio de cruces, horarios y resultados queda registrado aquí. Solo se consulta: nada se edita ni se borra.">Historial</Titulo>
      <AvisoDatosDePrueba />
      <form method="get" className="mb-5 grid gap-3 rounded-xl bg-blanco p-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm font-bold">Edición
          <select name="edicion" defaultValue={filtro.edicionId ?? ""} className={estiloFiltro}>
            <option value="">Todas las ediciones</option>
            {ediciones.map((e) => <option key={e.id} value={e.id}>{e.ciudad} · {e.numero}.ª</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold">Tipo de cambio
          <select name="tipo" defaultValue={filtro.tipo ?? ""} className={estiloFiltro}>
            <option value="">Todos los tipos</option>
            {TIPOS_EVENTO.map((t) => <option key={t} value={t}>{ETIQUETA_TIPO[t]}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold">Usuario
          <select name="usuario" defaultValue={filtro.usuarioId ?? ""} className={estiloFiltro}>
            <option value="">Todos los usuarios</option>
            {actores.map((u) => <option key={u.id} value={u.id}>{u.usuario}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold">Partido (número)
          <input name="partido" inputMode="numeric" pattern="[0-9]*" defaultValue={filtro.partidoId ?? ""} placeholder="Ej. 901" className={estiloFiltro} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold">Desde
          <input name="desde" type="date" defaultValue={filtro.desde ?? ""} className={estiloFiltro} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold">Hasta
          <input name="hasta" type="date" defaultValue={filtro.hasta ?? ""} className={estiloFiltro} />
        </label>
        <div className="flex flex-wrap gap-3 sm:col-span-2 lg:col-span-3">
          <button className="t-boton min-h-11 rounded-lg bg-lima px-6 text-[13px] text-marino">Filtrar</button>
          <Link href="/admin/historial" className="inline-flex min-h-11 items-center px-3 font-bold text-real underline">Quitar filtros</Link>
        </div>
      </form>

      <p className="mb-3 text-sm font-semibold" role="status">{pagina.total} {pagina.total === 1 ? "ticket" : "tickets"}</p>
      {pagina.items.length === 0 ? (
        <Vacio>No hay tickets con esos filtros.</Vacio>
      ) : (
        <ol className="grid gap-3">
          {pagina.items.map((e) => (
            <li key={e.id}>
              <Tarjeta>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-marino">{ETIQUETA_TIPO[e.tipo]}</h2>
                    <p className="text-sm">{fechaHoraVE(e.creadoEn)} · {e.usuario} ({ETIQUETA_ROL[e.rol]})</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Etiqueta>{edicionDe.get(e.edicionId) ?? `Edición ${e.edicionId}`}</Etiqueta>
                    {e.partidoId && <Etiqueta>Partido {e.partidoId}</Etiqueta>}
                    <Etiqueta tono="lima">Versión de llave {e.version}</Etiqueta>
                  </div>
                </div>
                <p className="mt-2 text-sm"><b>Motivo:</b> {e.motivo}</p>
                <Diff e={e} />
              </Tarjeta>
            </li>
          ))}
        </ol>
      )}

      {totalPaginas > 1 && (
        <nav aria-label="Páginas" className="mt-5 flex items-center justify-between gap-3 text-sm font-bold">
          {pagina.pagina > 1 ? <Link href={enlace(pagina.pagina - 1)} className="min-h-11 py-3 text-real underline">← Anteriores</Link> : <span />}
          <span>Página {pagina.pagina} de {totalPaginas}</span>
          {pagina.pagina < totalPaginas ? <Link href={enlace(pagina.pagina + 1)} className="min-h-11 py-3 text-real underline">Siguientes →</Link> : <span />}
        </nav>
      )}
    </>
  );
}
