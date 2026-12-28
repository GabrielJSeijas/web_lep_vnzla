import { PanelHistorial, type EventoFila } from "@/components/admin/historial/PanelHistorial";
import { Titulo } from "@/components/admin/ui";
import { TIPOS_EVENTO } from "@/lib/fase2/tipos";
import { actoresHistorial, consultarHistorial } from "@/server/adapters/panel/historial";
import { resolverParadaActiva } from "@/server/adapters/panel/parada";
import { listarCategorias } from "@/server/queries/admin/panel";

export const metadata = { title: "Historial" };

// Pantalla de solo lectura: no importa ninguna acción de escritura (lo vigila historial.test.ts).

const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const entero = (v: string) => (/^\d+$/.test(v) ? Number(v) : undefined);
const fecha = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

export default async function Historial({ searchParams }: PageProps<"/admin/historial">) {
  const q = await searchParams;
  const { sesion, edicion } = await resolverParadaActiva(q);
  // «Todas las paradas» es solo para ADMIN: Mesa técnica siempre ve la parada activa.
  const todas = un(q.parada) === "todas" && sesion.rol === "ADMIN";
  const categorias = await listarCategorias();
  const cat = entero(un(q.cat));
  const partido = entero(un(q.partidoId)) ?? entero(un(q.llaveId)) ?? entero(un(q.partido));
  const tipo = TIPOS_EVENTO.find((t) => t === un(q.tipo));
  const usuario = entero(un(q.usuario));
  const desde = fecha(un(q.desde));
  const hasta = fecha(un(q.hasta));
  const pagina = entero(un(q.pagina)) ?? 1;
  const edicionId = todas ? undefined : edicion?.id;

  const [res, actores] = await Promise.all([
    consultarHistorial({ edicionId, categoriaId: cat, partidoId: partido, tipo, usuarioId: usuario, desde, hasta, pagina, porPagina: 15 }),
    actoresHistorial(edicionId),
  ]);

  const items: EventoFila[] = res.items.map((e) => ({
    id: e.id, partidoId: e.partidoId, edicionId: e.edicionId, ciudad: e.ciudad, categoria: e.categoria, tipo: e.tipo, version: e.version,
    usuario: e.usuario, rol: e.rol, motivo: e.motivo, payloadAnterior: e.payloadAnterior, payloadNuevo: e.payloadNuevo, creadoEn: e.creadoEn.toISOString(),
  }));

  return (
    <>
      <Titulo sub="Cada cambio de cruces, horarios y resultados queda registrado aquí. Solo se consulta.">Historial</Titulo>
      <PanelHistorial
        // Al cambiar de parada se reinician el detalle abierto y el buscador.
        key={`${edicionId ?? "todas"}`}
        items={items}
        total={res.total}
        pagina={res.pagina}
        porPagina={res.porPagina}
        actores={actores}
        categorias={categorias.map((c) => ({ id: c.id, nombre: c.nombre }))}
        catPorNombre={Object.fromEntries(categorias.map((c) => [c.nombre, c.id]))}
        filtros={{ parada: todas ? "todas" : "activa", cat, tipo, usuario, partido, desde, hasta }}
        paradaActiva={edicion ? `${edicion.ciudad} · ${edicion.numero}.ª ed.` : "Sin parada"}
        puedeVerTodas={sesion.rol === "ADMIN"}
      />
    </>
  );
}
