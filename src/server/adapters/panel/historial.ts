import "server-only";
import type { Prisma, TipoEventoPartido } from "@prisma/client";
import type { EventoPartidoVista, Json } from "@/lib/fase2/tipos";
import { db } from "../../db";
import { modoFase2 } from "../../fase2/implementacion";
import { getTableroFase2, listarActores, listarEventos } from "../../queries/fase2";

// Solo lectura: este adaptador nunca escribe. Filtra por categoría en SQL usando `EventoPartido.categoriaId`.

export type FiltroHistorial = {
  /** `undefined` = todas las paradas (solo ADMIN, lo valida la página). */
  edicionId?: number;
  categoriaId?: number;
  partidoId?: number;
  tipo?: TipoEventoPartido;
  usuarioId?: number;
  desde?: string;
  hasta?: string;
  pagina: number;
  porPagina: number;
};

export type EventoHistorial = EventoPartidoVista & { ciudad: string; categoria: string | null };
export type PaginaHistorial = { items: EventoHistorial[]; total: number; pagina: number; porPagina: number };

export async function consultarHistorial(f: FiltroHistorial): Promise<PaginaHistorial> {
  const ediciones = await db.edicion.findMany({ select: { id: true, ciudad: true } });
  const ciudad = new Map(ediciones.map((e) => [e.id, e.ciudad]));
  const categorias = new Map((await db.categoria.findMany({ select: { id: true, nombre: true } })).map((c) => [c.id, c.nombre]));

  if (modoFase2() === "mock") {
    // Datos de prueba en memoria: la categoría se resuelve con el tablero de esa parada.
    let ids: Set<number> | null = null;
    if (f.categoriaId && f.edicionId) {
      const t = await getTableroFase2(f.edicionId, f.categoriaId);
      ids = new Set((t?.partidos ?? []).map((p) => p.id));
    }
    const todos = await listarEventos({ ...f, pagina: 1, porPagina: 1000 });
    const items = todos.items.filter((e) => !ids || (e.partidoId !== null && ids.has(e.partidoId)));
    const ini = (f.pagina - 1) * f.porPagina;
    return {
      items: items.slice(ini, ini + f.porPagina).map((e) => ({ ...e, ciudad: ciudad.get(e.edicionId) ?? "—", categoria: f.categoriaId ? (categorias.get(f.categoriaId) ?? null) : null })),
      total: items.length,
      pagina: f.pagina,
      porPagina: f.porPagina,
    };
  }

  const where: Prisma.EventoPartidoWhereInput = {
    ...(f.edicionId ? { edicionId: f.edicionId } : {}),
    ...(f.partidoId ? { partidoId: f.partidoId } : {}),
    ...(f.tipo ? { tipo: f.tipo } : {}),
    ...(f.usuarioId ? { usuarioId: f.usuarioId } : {}),
    ...(f.categoriaId
      ? { OR: [{ categoriaId: f.categoriaId }, { partido: { categoriaId: f.categoriaId } }] }
      : {}),
    ...(f.desde || f.hasta
      ? {
          creadoEn: {
            ...(f.desde ? { gte: new Date(`${f.desde}T00:00:00-04:00`) } : {}),
            ...(f.hasta ? { lte: new Date(`${f.hasta}T23:59:59.999-04:00`) } : {}),
          },
        }
      : {}),
  };
  const [total, filas] = await Promise.all([
    db.eventoPartido.count({ where }),
    db.eventoPartido.findMany({
      where,
      orderBy: [{ creadoEn: "desc" }, { id: "desc" }],
      skip: (f.pagina - 1) * f.porPagina,
      take: f.porPagina,
      include: { partido: { select: { categoriaId: true } } },
    }),
  ]);
  const roles = new Map(
    (await db.usuario.findMany({ where: { id: { in: filas.map((x) => x.usuarioId).filter((i): i is number => i !== null) } }, select: { id: true, rol: true } })).map((u) => [u.id, u.rol]),
  );
  return {
    total,
    pagina: f.pagina,
    porPagina: f.porPagina,
    items: filas.map((x) => ({
      id: x.id.toString(),
      partidoId: x.partidoId,
      edicionId: x.edicionId,
      tipo: x.tipo,
      version: x.version,
      usuarioId: x.usuarioId ?? 0,
      usuario: x.usuario,
      rol: (x.usuarioId ? roles.get(x.usuarioId) : undefined) ?? "ADMIN",
      motivo: x.motivo ?? "",
      payloadAnterior: (x.valorAnterior ?? null) as Json | null,
      payloadNuevo: (x.valorNuevo ?? {}) as Json,
      creadoEn: x.creadoEn,
      ciudad: ciudad.get(x.edicionId) ?? "—",
      categoria: x.categoriaId
        ? (categorias.get(x.categoriaId) ?? null)
        : x.partido
          ? (categorias.get(x.partido.categoriaId) ?? null)
          : null,
    })),
  };
}

/** Quiénes aparecen en el historial (filtro por actor). */
export async function actoresHistorial(edicionId?: number) {
  const filas = await db.eventoPartido.findMany({
    where: edicionId ? { edicionId } : undefined,
    distinct: ["usuario"],
    select: { usuarioId: true, usuario: true },
    orderBy: { usuario: "asc" },
  });
  const reales = filas.filter((f) => f.usuarioId !== null).map((f) => ({ id: f.usuarioId as number, usuario: f.usuario }));
  if (modoFase2() !== "mock") return reales;
  const mem = await listarActores(edicionId);
  return [...new Map([...reales, ...mem].map((a) => [a.id, a])).values()];
}
