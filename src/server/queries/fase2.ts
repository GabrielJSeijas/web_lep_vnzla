import "server-only";
import type { FasePartido, Prisma, RondaEliminatoria } from "@prisma/client";
import type { ConsultasFase2 } from "@/lib/fase2/contratos";
import { db } from "../db";
import { implementacion, modoFase2 } from "../fase2/implementacion";
import { listarEventosPartido, type FiltroEventosPartido } from "../services/eventos";

export { modoFase2 };

export const listarEventos: ConsultasFase2["listarEventos"] = (f) => implementacion().consultas.listarEventos(f);
export const listarActores: ConsultasFase2["listarActores"] = (e) => implementacion().consultas.listarActores(e);
export const getTableroFase2: ConsultasFase2["getTableroFase2"] = (e, c) => implementacion().consultas.getTableroFase2(e, c);
export const listarBloques: ConsultasFase2["listarBloques"] = (e) => implementacion().consultas.listarBloques(e);
export const situacionesEdicion: ConsultasFase2["situacionesEdicion"] = () => implementacion().consultas.situacionesEdicion();

/** Devuelve `true` si la edición ya tiene al menos una serie/partido oficial con bloque horario asignado. */
export async function tieneGrillaOficial(edicionId: number): Promise<boolean> {
  const encontrado = await db.partido.findFirst({
    where: {
      edicionId,
      esVigente: true,
      estadoLlave: "OFICIAL",
      situacion: { not: "ANULADO" },
      bloqueHorarioId: { not: null },
    },
    select: { id: true },
  });
  return encontrado !== null;
}

/** Consulta paginada/filtrable de tickets inmutables (`EventoPartido`) para la UI. */
export async function getEventosPartido(filtro: FiltroEventosPartido) {
  return listarEventosPartido(filtro);
}

/** Proyección paginada de partidos vigentes (`esVigente = true`) para la UI. */
export async function getPartidosVigentes(filtro: {
  edicionId: number;
  categoriaId?: number;
  fase?: FasePartido;
  ronda?: RondaEliminatoria;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, filtro.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filtro.pageSize ?? 50));
  const where: Prisma.PartidoWhereInput = {
    edicionId: filtro.edicionId,
    esVigente: true,
    ...(filtro.categoriaId !== undefined ? { categoriaId: filtro.categoriaId } : {}),
    ...(filtro.fase ? { fase: filtro.fase } : {}),
    ...(filtro.ronda ? { ronda: filtro.ronda } : {}),
  };

  const [total, items] = await Promise.all([
    db.partido.count({ where }),
    db.partido.findMany({
      where,
      orderBy: [{ jornada: "asc" }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        edicionId: true,
        categoriaId: true,
        grupo: true,
        serieId: true,
        ordenEnSerie: true,
        jornada: true,
        localId: true,
        visitanteId: true,
        fecha: true,
        hora: true,
        cancha: true,
        esFinal: true,
        fase: true,
        ronda: true,
        versionLlave: true,
        estadoLlave: true,
        esVigente: true,
        siguientePartidoId: true,
        slotSiguiente: true,
        bloqueHorarioId: true,
        estadoConflicto: true,
        situacion: true,
        ganadorId: true,
        local: { select: { id: true, sufijo: true, empresa: { select: { nombre: true, marca: true } } } },
        visitante: { select: { id: true, sufijo: true, empresa: { select: { nombre: true, marca: true } } } },
        bloqueHorario: {
          select: {
            id: true,
            jornada: true,
            fecha: true,
            horaInicio: true,
            horaFin: true,
            partidosPorBloque: true,
            orden: true,
          },
        },
        sets: {
          orderBy: { numero: "asc" },
          select: { numero: true, juegosLocal: true, juegosVisitante: true, superTiebreak: true },
        },
        alineacion: {
          orderBy: { id: "asc" },
          select: { jugadorId: true, lado: true },
        },
      },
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

/** Bloques horarios configurados para una edición (ordenados por jornada y orden). */
export async function getBloquesHorarios(edicionId: number) {
  return db.bloqueHorario.findMany({
    where: { edicionId },
    orderBy: [{ jornada: "asc" }, { orden: "asc" }, { id: "asc" }],
  });
}
