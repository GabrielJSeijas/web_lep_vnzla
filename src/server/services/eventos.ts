import "server-only";
import type { Prisma, TipoEventoPartido } from "@prisma/client";
import { db } from "../db";

export type NuevoEventoPartido = {
  edicionId: number;
  categoriaId?: number | null;
  partidoId?: number | null;
  tipo: TipoEventoPartido;
  version?: number;
  usuarioId?: number | null;
  usuario: string;
  motivo?: string | null;
  valorAnterior?: Prisma.InputJsonValue | null;
  valorNuevo?: Prisma.InputJsonValue | null;
};

type DbLike = Pick<Prisma.TransactionClient, "eventoPartido">;

/**
 * Registra un evento/ticket inmutable en `EventoPartido` (append-only).
 * Ninguna acción de la aplicación debe ejecutar UPDATE ni DELETE sobre esta tabla.
 */
export async function registrarEventoPartido(
  cliente: DbLike,
  evento: NuevoEventoPartido,
) {
  return cliente.eventoPartido.create({
    data: {
      edicionId: evento.edicionId,
      categoriaId: evento.categoriaId ?? null,
      partidoId: evento.partidoId ?? null,
      tipo: evento.tipo,
      version: evento.version ?? 1,
      usuarioId: evento.usuarioId ?? null,
      usuario: evento.usuario,
      motivo: evento.motivo ?? null,
      valorAnterior: evento.valorAnterior ?? undefined,
      valorNuevo: evento.valorNuevo ?? undefined,
    },
  });
}

export type FiltroEventosPartido = {
  edicionId: number;
  categoriaId?: number;
  partidoId?: number;
  tipo?: TipoEventoPartido;
  page?: number;
  pageSize?: number;
};

/** Consulta paginada y filtrable del historial inmutable de eventos. */
export async function listarEventosPartido(filtro: FiltroEventosPartido) {
  const page = Math.max(1, filtro.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filtro.pageSize ?? 25));
  const where: Prisma.EventoPartidoWhereInput = {
    edicionId: filtro.edicionId,
    ...(filtro.categoriaId !== undefined ? { categoriaId: filtro.categoriaId } : {}),
    ...(filtro.partidoId !== undefined ? { partidoId: filtro.partidoId } : {}),
    ...(filtro.tipo ? { tipo: filtro.tipo } : {}),
  };

  const [total, items] = await Promise.all([
    db.eventoPartido.count({ where }),
    db.eventoPartido.findMany({
      where,
      orderBy: [{ creadoEn: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
