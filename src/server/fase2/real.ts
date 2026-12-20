import "server-only";
import type { Prisma, TipoEventoPartido as PrismaTipoEvento } from "@prisma/client";
import { CLAVE_CONFLICTO, type AccionesFase2, type ConsultasFase2 } from "@/lib/fase2/contratos";
import type {
  BloqueHorario as BloqueHorarioVista,
  EventoPartidoVista,
  Json,
  PartidoFase2,
  SituacionEdicion,
  TableroFase2,
  VersionLlave,
} from "@/lib/fase2/tipos";
import { TAGS } from "@/lib/tags";
import { revalidateTag } from "next/cache";
import { db } from "../db";
import type { Sesion } from "../auth/guardas";
import { asignarBloqueYCancha } from "../services/bloques-horarios";
import { puedeEditarEdicion, puedeTransicionarFaseEdicion } from "../services/ediciones-fase";
import {
  evaluarEdicionResultadoDAG,
  generarBorradorEliminatoria,
  reabrirLlaveEliminatoria,
  restaurarVersionLlave,
} from "../services/eliminatorias";
import { registrarEventoPartido } from "../services/eventos";
import { generarBorradorGrupos, publicarGrupos } from "../services/grupos";
import { validarMarcador } from "../services/marcador";
import { computeStandings } from "../services/standings";

const nombreEquipo = (e: { sufijo: string; empresa: { nombre: string; marca: string | null } } | null) =>
  e ? `${e.empresa.marca || e.empresa.nombre}${e.sufijo ? ` ${e.sufijo}` : ""}` : null;

const invalidar = (...tags: string[]) => {
  for (const t of tags) {
    try {
      revalidateTag(t, "max");
    } catch {
      // En scripts o fuera de contexto RSC se ignora.
    }
  }
};

export const consultasReal: ConsultasFase2 = {
  async listarEventos(filtro) {
    const pagina = Math.max(1, filtro.pagina ?? 1);
    const porPagina = Math.min(100, Math.max(1, filtro.porPagina ?? 25));
    const where: Prisma.EventoPartidoWhereInput = {
      ...(filtro.edicionId ? { edicionId: filtro.edicionId } : {}),
      ...(filtro.categoriaId
        ? { OR: [{ categoriaId: filtro.categoriaId }, { partido: { categoriaId: filtro.categoriaId } }] }
        : {}),
      ...(filtro.partidoId ? { partidoId: filtro.partidoId } : {}),
      ...(filtro.tipo ? { tipo: filtro.tipo as PrismaTipoEvento } : {}),
      ...(filtro.usuarioId ? { usuarioId: filtro.usuarioId } : {}),
      ...(filtro.desde || filtro.hasta
        ? {
            creadoEn: {
              ...(filtro.desde ? { gte: new Date(`${filtro.desde}T00:00:00-04:00`) } : {}),
              ...(filtro.hasta ? { lte: new Date(`${filtro.hasta}T23:59:59.999-04:00`) } : {}),
            },
          }
        : {}),
    };

    const [total, filas] = await Promise.all([
      db.eventoPartido.count({ where }),
      db.eventoPartido.findMany({
        where,
        orderBy: { creadoEn: "desc" },
        skip: (pagina - 1) * porPagina,
        take: porPagina,
      }),
    ]);

    const userIds = [...new Set(filas.map((f) => f.usuarioId).filter((id): id is number => id !== null))];
    const usuarios = userIds.length
      ? await db.usuario.findMany({ where: { id: { in: userIds } }, select: { id: true, rol: true } })
      : [];
    const rolPorId = new Map(usuarios.map((u) => [u.id, u.rol]));

    const items: EventoPartidoVista[] = filas.map((f) => ({
      id: f.id.toString(),
      partidoId: f.partidoId,
      edicionId: f.edicionId,
      tipo: f.tipo,
      version: f.version,
      usuarioId: f.usuarioId ?? 0,
      usuario: f.usuario,
      rol: (f.usuarioId ? rolPorId.get(f.usuarioId) : undefined) ?? "ADMIN",
      motivo: f.motivo ?? "",
      payloadAnterior: (f.valorAnterior ?? null) as Json | null,
      payloadNuevo: (f.valorNuevo ?? {}) as Json,
      creadoEn: f.creadoEn,
    }));

    return { items, total, pagina, porPagina };
  },

  async listarActores(edicionId) {
    const filas = await db.eventoPartido.findMany({
      where: edicionId ? { edicionId } : undefined,
      distinct: ["usuario"],
      select: { usuarioId: true, usuario: true },
      orderBy: { usuario: "asc" },
    });
    return filas.map((f) => ({ id: f.usuarioId ?? 0, usuario: f.usuario }));
  },

  async getTableroFase2(edicionId, categoriaId): Promise<TableroFase2 | null> {
    const [edicion, categoria, equiposDb, partidosDb] = await Promise.all([
      db.edicion.findUnique({ where: { id: edicionId }, select: { id: true, situacion: true } }),
      db.categoria.findUnique({ where: { id: categoriaId }, select: { id: true, nombre: true } }),
      db.equipo.findMany({
        where: { edicionId, categoriaId, situacion: "APROBADO" },
        orderBy: { id: "asc" },
        select: { id: true, sufijo: true, grupo: true, empresa: { select: { nombre: true, marca: true } } },
      }),
      db.partido.findMany({
        where: { edicionId, categoriaId },
        orderBy: [{ jornada: "asc" }, { ordenEnSerie: "asc" }, { id: "asc" }],
        include: {
          local: { select: { id: true, sufijo: true, empresa: { select: { nombre: true, marca: true } } } },
          visitante: { select: { id: true, sufijo: true, empresa: { select: { nombre: true, marca: true } } } },
          sets: { orderBy: { numero: "asc" } },
          alineacion: { orderBy: { id: "asc" }, select: { jugadorId: true, lado: true } },
        },
      }),
    ]);
    if (!edicion || !categoria) return null;

    const partidosIds = partidosDb.map((p) => p.id);
    const [excepcionesEventos, versionesEventos] = await Promise.all([
      partidosIds.length > 0
        ? db.eventoPartido.findMany({
            where: {
              edicionId,
              partidoId: { in: partidosIds },
              tipo: "EXCEPCION_CONFLICTO",
            },
            orderBy: [{ creadoEn: "desc" }, { id: "desc" }],
            select: { partidoId: true, motivo: true },
          })
        : [],
      db.eventoPartido.findMany({
        where: {
          edicionId,
          OR: [{ categoriaId }, { partido: { categoriaId } }],
          tipo: { in: ["CREACION_CRUCE", "REAPERTURA_LLAVE", "RESTAURACION_VERSION", "DESCARTE_BORRADOR"] },
        },
        orderBy: [{ creadoEn: "desc" }, { id: "desc" }],
        select: { version: true, usuario: true, motivo: true, creadoEn: true },
      }),
    ]);

    const excepcionPorPartido = new Map<number, string>();
    for (const ev of excepcionesEventos) {
      if (ev.partidoId !== null && !excepcionPorPartido.has(ev.partidoId) && ev.motivo) {
        excepcionPorPartido.set(ev.partidoId, ev.motivo);
      }
    }

    const metaVersion = new Map<number, { autor: string; motivo: string; creadaEn: Date }>();
    for (const ev of versionesEventos) {
      if (!metaVersion.has(ev.version)) {
        metaVersion.set(ev.version, {
          autor: ev.usuario,
          motivo: ev.motivo ?? "",
          creadaEn: ev.creadoEn,
        });
      }
    }

    const partidos: PartidoFase2[] = partidosDb.map((p) => ({
      id: p.id,
      edicionId: p.edicionId,
      categoriaId: p.categoriaId,
      grupo: p.grupo,
      serieId: p.serieId,
      ordenEnSerie: p.ordenEnSerie,
      fase: p.fase,
      ronda: p.ronda,
      jornada: p.jornada,
      versionLlave: p.versionLlave,
      estadoLlave: p.estadoLlave,
      esVigente: p.esVigente,
      siguientePartidoId: p.siguientePartidoId,
      slotSiguiente: p.slotSiguiente,
      bloqueHorarioId: p.bloqueHorarioId,
      estadoConflicto: p.estadoConflicto,
      excepcionMotivo: excepcionPorPartido.get(p.id) ?? null,
      fecha: p.fecha,
      hora: p.hora,
      cancha: p.cancha,
      situacion: p.situacion,
      local: { id: p.local.id, nombre: nombreEquipo(p.local) ?? `Equipo ${p.local.id}` },
      visitante: { id: p.visitante.id, nombre: nombreEquipo(p.visitante) ?? `Equipo ${p.visitante.id}` },
      ganadorId: p.ganadorId,
      sets: p.sets.map((s) => ({ local: s.juegosLocal, visitante: s.juegosVisitante })),
      jugadoresLocalIds: p.alineacion.filter((a) => a.lado === "LOCAL").map((a) => a.jugadorId),
      jugadoresVisitanteIds: p.alineacion.filter((a) => a.lado === "VISITANTE").map((a) => a.jugadorId),
    }));

    const mapaVersiones = new Map<number, VersionLlave>();
    for (const p of partidosDb) {
      if (p.fase !== "ELIMINATORIA") continue;
      if (!mapaVersiones.has(p.versionLlave)) {
        const meta = metaVersion.get(p.versionLlave);
        mapaVersiones.set(p.versionLlave, {
          version: p.versionLlave,
          estado: p.estadoLlave,
          vigente: p.esVigente,
          creadaEn: meta?.creadaEn ?? p.actualizadoEn,
          autor: meta?.autor,
          motivo: meta?.motivo,
        });
      } else if (p.esVigente) {
        mapaVersiones.get(p.versionLlave)!.vigente = true;
      }
    }

    return {
      situacionEdicion: edicion.situacion,
      categoria,
      equipos: equiposDb.map((e) => ({ id: e.id, nombre: nombreEquipo(e) ?? `Equipo ${e.id}`, grupo: e.grupo })),
      partidos,
      versiones: [...mapaVersiones.values()].sort((a, b) => b.version - a.version),
    };
  },

  async listarBloques(edicionId): Promise<BloqueHorarioVista[]> {
    const filas = await db.bloqueHorario.findMany({
      where: { edicionId },
      orderBy: [{ jornada: "asc" }, { orden: "asc" }, { id: "asc" }],
      include: { sede: { select: { nombre: true } } },
    });
    return filas.map((b) => ({
      id: b.id,
      edicionId: b.edicionId,
      sedeId: b.sedeId,
      sedeNombre: b.sede.nombre,
      jornada: b.jornada,
      fecha: b.fecha,
      horaInicio: b.horaInicio,
      horaFin: b.horaFin,
      partidosPorBloque: b.partidosPorBloque,
      orden: b.orden,
    }));
  },

  async situacionesEdicion(): Promise<Record<number, SituacionEdicion>> {
    const filas = await db.edicion.findMany({ select: { id: true, situacion: true } });
    return Object.fromEntries(filas.map((f) => [f.id, f.situacion]));
  },
};

export function accionesReal(sesion: Sesion): AccionesFase2 {
  const actor = { id: sesion.id, usuario: sesion.usuario };

  return {
    async generarBorradorGrupos({ edicionId, categoriaId, jornadas }) {
      const equipos = await db.equipo.findMany({
        where: { edicionId, categoriaId, situacion: "APROBADO" },
        select: { id: true },
        orderBy: { id: "asc" },
      });
      if (equipos.length < 2) {
        return { ok: false, mensaje: "Necesitas al menos 2 equipos aprobados en la categoría." };
      }
      const res = await generarBorradorGrupos({
        edicionId,
        categoriaId,
        equipoIds: equipos.map((e) => e.id),
        jornadas,
      });
      if (res.creados === 0) return { ok: false, mensaje: "No se generaron cruces." };
      invalidar(TAGS.partidos);
      return { ok: true, mensaje: `Se generaron ${res.creados} cruces en borrador.` };
    },

    async publicarGrupos({ edicionId, categoriaId }) {
      const res = await publicarGrupos({ edicionId, categoriaId, actor });
      if (!res.ok) return { ok: false, mensaje: res.error };
      invalidar(TAGS.partidos, TAGS.tabla(edicionId));
      return { ok: true, mensaje: `Se publicaron ${res.publicados} cruces de grupos.` };
    },

    async reasignarCruceBorrador({ partidoId, lado, equipoId }) {
      const p = await db.partido.findUnique({ where: { id: partidoId } });
      if (!p || p.estadoLlave !== "BORRADOR") {
        return { ok: false, mensaje: "Solo se pueden editar partidos en borrador." };
      }
      const data = lado === "LOCAL" ? { localId: equipoId } : { visitanteId: equipoId };
      if ((lado === "LOCAL" && equipoId === p.visitanteId) || (lado === "VISITANTE" && equipoId === p.localId)) {
        return { ok: false, mensaje: "Un equipo no puede enfrentarse a sí mismo." };
      }
      await db.partido.update({ where: { id: partidoId }, data });
      invalidar(TAGS.partidos);
      return { ok: true, mensaje: "Cruce actualizado." };
    },

    async descartarBorrador({ edicionId, categoriaId, fase, motivo }) {
      const m = motivo.trim();
      if (!m) return { ok: false, errores: { motivo: "Indica el motivo." } };
      const res = await db.partido.updateMany({
        where: { edicionId, categoriaId, fase, estadoLlave: "BORRADOR", esVigente: true },
        data: { estadoLlave: "ARCHIVADA", esVigente: false },
      });
      await registrarEventoPartido(db, {
        edicionId,
        tipo: "INVALIDACION_CASCADA",
        usuarioId: sesion.id,
        usuario: sesion.usuario,
        motivo: m,
        valorNuevo: { fase, archivados: res.count },
      });
      invalidar(TAGS.partidos);
      return { ok: true, mensaje: `Borrador archivado (${res.count} partidos).` };
    },

    async asignarBloqueYCancha({ partidoId, bloqueHorarioId, cancha, excepcion }) {
      const res = await asignarBloqueYCancha({
        partidoId,
        bloqueHorarioId,
        cancha,
        permitirExcepcion: Boolean(excepcion?.motivo?.trim()),
        motivo: excepcion?.motivo,
        actor,
      });
      if (!res.ok) {
        if ("conflicto" in res && res.conflicto) {
          return { ok: false, errores: { [CLAVE_CONFLICTO]: res.error }, mensaje: res.error };
        }
        return { ok: false, mensaje: res.error };
      }
      invalidar(TAGS.partidos);
      return { ok: true, mensaje: "Bloque horario y cancha asignados." };
    },

    async guardarBloqueHorario(entrada) {
      const fecha = new Date(`${entrada.fecha}T00:00:00.000Z`);
      if (entrada.id) {
        await db.bloqueHorario.update({
          where: { id: entrada.id },
          data: {
            sedeId: entrada.sedeId,
            jornada: entrada.jornada,
            fecha,
            horaInicio: entrada.horaInicio,
            horaFin: entrada.horaFin,
            partidosPorBloque: entrada.partidosPorBloque,
            orden: entrada.orden,
          },
        });
      } else {
        await db.bloqueHorario.create({
          data: {
            edicionId: entrada.edicionId,
            sedeId: entrada.sedeId,
            jornada: entrada.jornada,
            fecha,
            horaInicio: entrada.horaInicio,
            horaFin: entrada.horaFin,
            partidosPorBloque: entrada.partidosPorBloque,
            orden: entrada.orden,
          },
        });
      }
      invalidar(TAGS.partidos);
      return { ok: true, mensaje: "Bloque horario guardado." };
    },

    async guardarMarcador({ partidoId, sets, motivo }) {
      const partido = await db.partido.findUnique({
        where: { id: partidoId },
        include: {
          edicion: { select: { id: true, situacion: true } },
          sets: { orderBy: { numero: "asc" } },
          siguientePartido: { select: { id: true, situacion: true } },
        },
      });
      if (!partido || !partido.esVigente) return { ok: false, mensaje: "El partido no existe o no está vigente." };
      if (!puedeEditarEdicion(sesion.rol, partido.edicion.situacion)) {
        return { ok: false, mensaje: "La edición está FINALIZADA: solo lectura para Mesa Técnica." };
      }
      const validacion = validarMarcador(sets);
      if (!validacion.ok) return { ok: false, mensaje: validacion.error };
      const ganadorId = validacion.ganador === "local" ? partido.localId : partido.visitanteId;
      const decisionDAG = evaluarEdicionResultadoDAG({
        ganadorAnteriorId: partido.ganadorId,
        ganadorNuevoId: ganadorId,
        hijo: partido.siguientePartido,
      });
      if (decisionDAG.accion === "EXIGIR_REAPERTURA") return { ok: false, mensaje: decisionDAG.razon };

      const esCorreccion = partido.situacion === "JUGADO" || partido.situacion === "WO";
      await db.$transaction(async (tx) => {
        await tx.partidoSet.deleteMany({ where: { partidoId } });
        await tx.partidoSet.createMany({
          data: sets.map((s, idx) => ({
            partidoId,
            numero: idx + 1,
            juegosLocal: s.local,
            juegosVisitante: s.visitante,
            superTiebreak: idx === 2,
          })),
        });
        await tx.partido.update({ where: { id: partidoId }, data: { situacion: "JUGADO", ganadorId } });
        await registrarEventoPartido(tx, {
          edicionId: partido.edicionId,
          partidoId,
          tipo: esCorreccion ? "CORRECCION_RESULTADO" : "CARGA_RESULTADO",
          version: partido.versionLlave,
          usuarioId: sesion.id,
          usuario: sesion.usuario,
          motivo: motivo?.trim() || (esCorreccion ? "Corrección de resultado" : "Carga de resultado"),
          valorAnterior: {
            situacion: partido.situacion,
            ganadorId: partido.ganadorId,
            sets: partido.sets.map((s) => ({ local: s.juegosLocal, visitante: s.juegosVisitante })),
          },
          valorNuevo: { situacion: "JUGADO", ganadorId, sets },
        });
      });
      invalidar(TAGS.partidos, TAGS.tabla(partido.edicionId));
      return { ok: true, mensaje: esCorreccion ? "Resultado corregido." : "Resultado guardado." };
    },

    async generarBorradorEliminatoria({ edicionId, categoriaId, ronda }) {
      const [equipos, partidos] = await Promise.all([
        db.equipo.findMany({
          where: { edicionId, categoriaId, situacion: "APROBADO" },
          select: { id: true, sufijo: true, empresa: { select: { nombre: true, marca: true } } },
        }),
        db.partido.findMany({
          where: { edicionId, categoriaId, fase: "GRUPOS", esVigente: true },
          include: { sets: { orderBy: { numero: "asc" } } },
        }),
      ]);
      const tabla = computeStandings(
        equipos.map((e) => ({ id: e.id, nombre: nombreEquipo(e) ?? `Equipo ${e.id}` })),
        partidos.map((p) => ({
          localId: p.localId,
          visitanteId: p.visitanteId,
          jornada: p.jornada,
          situacion: p.situacion,
          ganadorId: p.ganadorId,
          sets: p.sets.map((s) => ({ juegosLocal: s.juegosLocal, juegosVisitante: s.juegosVisitante })),
        })),
      );
      const res = await generarBorradorEliminatoria({
        edicionId,
        categoriaId,
        ronda,
        rankingEquipoIds: tabla.map((f) => f.equipoId),
      });
      if (!res.ok) return { ok: false, mensaje: res.error };
      invalidar(TAGS.partidos);
      return { ok: true, mensaje: `Borrador de ${ronda} creado (${res.partidos.length} partidos).` };
    },

    async publicarEliminatoria({ edicionId, categoriaId }) {
      const res = await db.partido.updateMany({
        where: { edicionId, categoriaId, fase: "ELIMINATORIA", estadoLlave: "BORRADOR", esVigente: true },
        data: { estadoLlave: "OFICIAL" },
      });
      if (res.count === 0) return { ok: false, mensaje: "No hay borradores de eliminatoria para publicar." };
      invalidar(TAGS.partidos, TAGS.tabla(edicionId));
      return { ok: true, mensaje: `Se publicaron ${res.count} partidos de eliminatoria.` };
    },

    async reabrirLlaveEliminatoria({ partidoId, motivo }) {
      const res = await reabrirLlaveEliminatoria({ partidoId, motivo, actor });
      if (!res.ok) return { ok: false, mensaje: res.error };
      invalidar(TAGS.partidos);
      return { ok: true, mensaje: `Llave reabierta (versión ${res.nuevaVersion}).` };
    },

    async restaurarVersionLlave({ edicionId, categoriaId, version, motivo }) {
      const res = await restaurarVersionLlave({ edicionId, categoriaId, versionDestino: version, motivo, actor });
      if (!res.ok) return { ok: false, mensaje: res.error };
      invalidar(TAGS.partidos);
      return { ok: true, mensaje: `Versión ${res.version} restaurada.` };
    },

    async cambiarFaseEdicion({ edicionId, nueva, motivo }) {
      const edicion = await db.edicion.findUnique({ where: { id: edicionId }, select: { id: true, situacion: true } });
      if (!edicion) return { ok: false, mensaje: "La edición no existe." };
      const permitida = puedeTransicionarFaseEdicion(sesion.rol, edicion.situacion, nueva);
      if (!permitida.ok) return { ok: false, mensaje: permitida.error };
      await db.$transaction(async (tx) => {
        await tx.edicion.update({ where: { id: edicion.id }, data: { situacion: nueva } });
        await registrarEventoPartido(tx, {
          edicionId: edicion.id,
          tipo: "CAMBIO_FASE_EDICION",
          usuarioId: sesion.id,
          usuario: sesion.usuario,
          motivo: motivo.trim() || `Transición ${edicion.situacion} → ${nueva}`,
          valorAnterior: { situacion: edicion.situacion },
          valorNuevo: { situacion: nueva },
        });
      });
      invalidar(TAGS.ediciones, TAGS.partidos, TAGS.tabla(edicion.id), TAGS.portada);
      return { ok: true, mensaje: `Edición actualizada a ${nueva}.` };
    },
  };
}
