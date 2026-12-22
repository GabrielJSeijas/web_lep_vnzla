"use server";

import type { Posicion, RondaEliminatoria, SituacionEdicion } from "@prisma/client";
import type { Resultado } from "@/lib/resultado";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import {
  asignarBloqueYCancha,
  calcularHorasSerie,
  planificarAsignacionSeries,
  type SeriePlanificable,
} from "../../services/bloques-horarios";
import { puedeEditarEdicion, puedeTransicionarFaseEdicion } from "../../services/ediciones-fase";
import {
  archivarBorradorEliminatoria,
  evaluarEdicionResultadoDAG,
  generarBorradorEliminatoria,
  generarSiguienteRondaEliminatoria,
  publicarEliminatoria as publicarEliminatoriaService,
  reabrirLlaveEliminatoria,
  restaurarVersionLlave,
} from "../../services/eliminatorias";
import { registrarEventoPartido } from "../../services/eventos";
import {
  descartarBorradorGruposBloque,
  generarBorradorGrupos,
  generarBorradorGruposBloque,
  publicarGrupos,
  publicarGruposBloque,
  reasignarCruceBorradorMismaJornada,
  recalcularGruposAfectados,
  type CategoriaGruposBloqueEntrada,
  type GrupoConfiguracionEntrada,
} from "../../services/grupos";
import { validarAlineacionSerie, validarMarcador, type SetMarcador } from "../../services/marcador";
import { accion, invalidar } from "./base";

const ROLES_OPERATIVOS = ["ADMIN", "MESA_TECNICA"] as const;

/**
 * Transiciona `Edicion.situacion` según la matriz estricta por rol (DEC-08):
 * - Fase 1 -> Fase 2: solo ADMIN.
 * - Fase 2 -> Fase 3: ADMIN o MESA_TECNICA.
 * - Salir de FINALIZADA: solo ADMIN.
 */
export async function cambiarFaseEdicion(params: {
  edicionId: number;
  hacia: SituacionEdicion;
  motivo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const edicion = await db.edicion.findUnique({
      where: { id: params.edicionId },
      select: { id: true, situacion: true },
    });
    if (!edicion) return { ok: false, mensaje: "La edición no existe." };

    const permitida = puedeTransicionarFaseEdicion(sesion.rol, edicion.situacion, params.hacia);
    if (!permitida.ok) return { ok: false, mensaje: permitida.error };

    await db.$transaction(async (tx) => {
      await tx.edicion.update({
        where: { id: edicion.id },
        data: { situacion: params.hacia },
      });

      await registrarEventoPartido(tx, {
        edicionId: edicion.id,
        partidoId: null,
        tipo: "CAMBIO_FASE_EDICION",
        usuarioId: sesion.id,
        usuario: sesion.usuario,
        motivo: params.motivo?.trim() || `Transición ${edicion.situacion} → ${params.hacia}`,
        valorAnterior: { situacion: edicion.situacion },
        valorNuevo: { situacion: params.hacia },
      });
    });

    invalidar(TAGS.ediciones, TAGS.partidos, TAGS.tabla(edicion.id), TAGS.portada);
    return { ok: true, mensaje: `Edición actualizada a ${params.hacia}.` };
  });
}

/**
 * Guarda o corrige el marcador de un partido (RF-04 / RF-07 / DEC-05 / DEC-08).
 * - Valida `FINALIZADA` para `MESA_TECNICA`.
 * - Persiste alineación 2+2 en `PartidoJugador` (si se envía) aplicando la regla dura
 *   anti-repetición dentro de la misma `serieId`.
 * - En duelo normal sin alineación completa, guarda igualmente y reporta `sinAlineacion`.
 */
export async function guardarMarcador(params: {
  partidoId: number;
  sets?: SetMarcador[];
  wo?: boolean;
  ganadorId?: number | null;
  motivo?: string;
  jugadoresLocalIds?: number[];
  jugadoresVisitanteIds?: number[];
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const partido = await db.partido.findUnique({
      where: { id: params.partidoId },
      include: {
        edicion: { select: { id: true, situacion: true } },
        sets: { orderBy: { numero: "asc" } },
        siguientePartido: { select: { id: true, situacion: true } },
      },
    });

    if (!partido || !partido.esVigente) {
      return { ok: false, mensaje: "El partido no existe o no está vigente." };
    }

    if (!puedeEditarEdicion(sesion.rol, partido.edicion.situacion)) {
      return {
        ok: false,
        mensaje: "La edición está FINALIZADA: solo lectura para Mesa Técnica.",
      };
    }

    let nuevoGanadorId: number | null = null;
    let nuevaSituacion: "JUGADO" | "WO" = "JUGADO";
    let setsAGuardar: SetMarcador[] = [];

    if (params.wo) {
      if (params.ganadorId !== partido.localId && params.ganadorId !== partido.visitanteId) {
        return { ok: false, mensaje: "Para un W.O. debes indicar el equipo ganador." };
      }
      nuevoGanadorId = params.ganadorId;
      nuevaSituacion = "WO";
    } else {
      const sets = params.sets ?? [];
      const validacion = validarMarcador(sets);
      if (!validacion.ok) return { ok: false, mensaje: validacion.error };
      nuevoGanadorId = validacion.ganador === "local" ? partido.localId : partido.visitanteId;
      setsAGuardar = sets;
    }

    const decisionDAG = evaluarEdicionResultadoDAG({
      ganadorAnteriorId: partido.ganadorId,
      ganadorNuevoId: nuevoGanadorId,
      hijo: partido.siguientePartido,
    });
    if (decisionDAG.accion === "EXIGIR_REAPERTURA") {
      return { ok: false, mensaje: decisionDAG.razon };
    }

    const enviaAlineacion =
      params.jugadoresLocalIds !== undefined || params.jugadoresVisitanteIds !== undefined;
    const localIds = params.jugadoresLocalIds ?? [];
    const visIds = params.jugadoresVisitanteIds ?? [];
    let sinAlineacion = false;

    if (enviaAlineacion) {
      const hermanos = partido.serieId
        ? await db.partido.findMany({
            where: {
              edicionId: partido.edicionId,
              categoriaId: partido.categoriaId,
              serieId: partido.serieId,
              esVigente: true,
              id: { not: partido.id },
            },
            select: {
              id: true,
              ordenEnSerie: true,
              alineacion: { select: { jugadorId: true } },
            },
          })
        : [];

      const valAlin = validarAlineacionSerie({
        partidoId: partido.id,
        ordenEnSerie: partido.ordenEnSerie,
        jugadoresLocalIds: localIds,
        jugadoresVisitanteIds: visIds,
        duelosPrevios: hermanos.map((h) => ({
          partidoId: h.id,
          ordenEnSerie: h.ordenEnSerie,
          jugadoresIds: h.alineacion.map((a) => a.jugadorId),
        })),
        esWO: params.wo,
      });
      if (!valAlin.ok) {
        return { ok: false, mensaje: valAlin.error };
      }
      sinAlineacion = valAlin.sinAlineacion;
    }

    const esCorreccion = partido.situacion === "JUGADO" || partido.situacion === "WO";
    const tipoEvento = esCorreccion ? "CORRECCION_RESULTADO" : "CARGA_RESULTADO";

    await db.$transaction(async (tx) => {
      await tx.partidoSet.deleteMany({ where: { partidoId: partido.id } });
      if (setsAGuardar.length > 0) {
        await tx.partidoSet.createMany({
          data: setsAGuardar.map((s, idx) => ({
            partidoId: partido.id,
            numero: idx + 1,
            juegosLocal: s.local,
            juegosVisitante: s.visitante,
            superTiebreak: idx === 2,
          })),
        });
      }

      if (enviaAlineacion && partido.localId !== null && partido.visitanteId !== null) {
        const localIdEquipo = partido.localId;
        const visitanteIdEquipo = partido.visitanteId;
        await tx.partidoJugador.deleteMany({ where: { partidoId: partido.id } });
        const filasAlin = [
          ...localIds.map((jugadorId) => ({
            partidoId: partido.id,
            jugadorId,
            equipoId: localIdEquipo,
            lado: "LOCAL" as const,
          })),
          ...visIds.map((jugadorId) => ({
            partidoId: partido.id,
            jugadorId,
            equipoId: visitanteIdEquipo,
            lado: "VISITANTE" as const,
          })),
        ];
        if (filasAlin.length > 0) {
          await tx.partidoJugador.createMany({ data: filasAlin });
        }
      }

      await tx.partido.update({
        where: { id: partido.id },
        data: {
          situacion: nuevaSituacion,
          ganadorId: nuevoGanadorId,
        },
      });

      await registrarEventoPartido(tx, {
        edicionId: partido.edicionId,
        categoriaId: partido.categoriaId,
        partidoId: partido.id,
        tipo: tipoEvento,
        version: partido.versionLlave,
        usuarioId: sesion.id,
        usuario: sesion.usuario,
        motivo: params.motivo?.trim() || (esCorreccion ? "Corrección de resultado" : "Carga de resultado"),
        valorAnterior: {
          situacion: partido.situacion,
          ganadorId: partido.ganadorId,
          sets: partido.sets.map((s) => ({ local: s.juegosLocal, visitante: s.juegosVisitante })),
        },
        valorNuevo: {
          situacion: nuevaSituacion,
          ganadorId: nuevoGanadorId,
          sets: setsAGuardar,
          ...(enviaAlineacion ? { sinAlineacion, alineacionLocal: localIds.length, alineacionVisitante: visIds.length } : {}),
        },
      });
    });

    invalidar(TAGS.partidos, TAGS.tabla(partido.edicionId));
    return {
      ok: true,
      mensaje: sinAlineacion
        ? (esCorreccion ? "Resultado corregido (Sin alineación)." : "Resultado guardado (Sin alineación).")
        : (esCorreccion ? "Resultado corregido y ticket registrado." : "Resultado guardado."),
    };
  });
}

/**
 * Alta express desde el MatchDrawer (`¿No inscrito? Registrar →`).
 * Inserta directamente como `APROBADO`, detecta choque de cédula en la parada o
 * desajuste de categoría (devuelve alerta informativa sin bloquear) y emite el ticket
 * inmutable `ALTA_JUGADOR_EXPRESS` sin guardar la cédula en claro en el JSON del ticket.
 */
export async function registrarJugadorExpressAction(params: {
  edicionId: number;
  equipoId: number;
  nombre: string;
  cedula: string;
  posicion?: Posicion | null;
  categoriaDeclaradaId?: number | null;
}): Promise<Resultado & { jugadorId?: number; alertas?: string[] }> {
  const res = await accion(ROLES_OPERATIVOS, async (sesion): Promise<Resultado> => {
    const nombre = params.nombre.trim();
    const cedula = params.cedula.trim();
    if (nombre.length < 2) return { ok: false, errores: { nombre: "Indica el nombre completo" } };
    if (cedula.length < 5) return { ok: false, errores: { cedula: "Indica una cédula válida" } };

    const equipo = await db.equipo.findUnique({
      where: { id: params.equipoId },
      select: {
        id: true,
        edicionId: true,
        categoriaId: true,
        edicion: { select: { situacion: true } },
      },
    });
    if (!equipo || equipo.edicionId !== params.edicionId) {
      return { ok: false, mensaje: "No encontramos ese equipo en la parada." };
    }
    if (!puedeEditarEdicion(sesion.rol, equipo.edicion.situacion)) {
      return { ok: false, mensaje: "La edición está FINALIZADA: solo lectura para Mesa Técnica." };
    }

    const duplicado = await db.jugador.findFirst({
      where: {
        cedula,
        equipo: { edicionId: params.edicionId, situacion: { not: "RETIRADO" } },
      },
      select: {
        id: true,
        equipoId: true,
        equipo: { select: { sufijo: true, empresa: { select: { nombre: true, marca: true } } } },
      },
    });

    const alertas: string[] = [];
    if (duplicado) {
      const nomEq = `${duplicado.equipo.empresa.marca || duplicado.equipo.empresa.nombre}${duplicado.equipo.sufijo ? ` ${duplicado.equipo.sufijo}` : ""}`;
      alertas.push(`Cédula ya registrada en ${nomEq} en esta parada.`);
    }
    if (params.categoriaDeclaradaId && params.categoriaDeclaradaId !== equipo.categoriaId) {
      alertas.push("La categoría declarada difiere de la categoría del equipo.");
    }

    const jugador = await db.$transaction(async (tx) => {
      const creado = await tx.jugador.create({
        data: {
          equipoId: equipo.id,
          nombre,
          cedula,
          posicion: params.posicion ?? null,
          categoriaDeclaradaId: params.categoriaDeclaradaId ?? equipo.categoriaId,
          estado: "APROBADO",
        },
        select: { id: true, nombre: true, posicion: true, estado: true },
      });

      await registrarEventoPartido(tx, {
        edicionId: equipo.edicionId,
        categoriaId: equipo.categoriaId,
        partidoId: null,
        tipo: "ALTA_JUGADOR_EXPRESS",
        version: 1,
        usuarioId: sesion.id,
        usuario: sesion.usuario,
        motivo: alertas.length > 0 ? `Alta express con alerta: ${alertas.join(" ")}` : "Alta express desde MatchDrawer",
        valorNuevo: {
          jugadorId: creado.id,
          equipoId: equipo.id,
          nombre: creado.nombre,
          estado: "APROBADO",
          alertas,
        },
      });

      return creado;
    });

    invalidar(TAGS.ediciones, TAGS.edicion(equipo.edicionId));
    return {
      ok: true,
      mensaje: alertas.length > 0
        ? `Jugador registrado (${alertas.join(" ")})`
        : "Jugador registrado y aprobado en la nómina.",
      jugadorId: jugador.id,
      alertas,
    } as Resultado;
  });
  return res as Resultado & { jugadorId?: number; alertas?: string[] };
}

export async function generarBorradorGruposAction(params: {
  edicionId: number;
  categoriaId: number;
  equipoIds: number[];
  jornadas: number;
  grupo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async () => {
    const ed = await db.edicion.findUnique({ where: { id: params.edicionId }, select: { situacion: true } });
    if (!ed) return { ok: false, mensaje: "La edición no existe." };
    const res = await generarBorradorGrupos(params);
    if (res.creados === 0) {
      return { ok: false, mensaje: "No se generaron cruces (verifica equipos y jornadas)." };
    }
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: `Se crearon ${res.seriesCreadas} series (${res.creados} duelos) en borrador.` };
  });
}

export async function generarBorradorGruposBloqueAction(params: {
  edicionId: number;
  categorias: CategoriaGruposBloqueEntrada[];
  motivo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const ed = await db.edicion.findUnique({ where: { id: params.edicionId }, select: { situacion: true } });
    if (!ed) return { ok: false, mensaje: "La edición no existe." };
    if (!puedeEditarEdicion(sesion.rol, ed.situacion)) {
      return { ok: false, mensaje: "La edición está FINALIZADA: solo lectura para Mesa Técnica." };
    }
    const res = await generarBorradorGruposBloque({
      ...params,
      actor: { id: sesion.id, usuario: sesion.usuario },
    });
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: `Borrador generado: ${res.seriesCreadas} series (${res.partidosCreados} duelos).` };
  });
}

export async function recalcularGruposAfectadosAction(params: {
  edicionId: number;
  categoriaId: number;
  gruposAfectados: GrupoConfiguracionEntrada[];
  jornadas: number;
  motivo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const ed = await db.edicion.findUnique({ where: { id: params.edicionId }, select: { situacion: true } });
    if (!ed) return { ok: false, mensaje: "La edición no existe." };
    if (!puedeEditarEdicion(sesion.rol, ed.situacion)) {
      return { ok: false, mensaje: "La edición está FINALIZADA: solo lectura para Mesa Técnica." };
    }
    const res = await recalcularGruposAfectados({
      ...params,
      actor: { id: sesion.id, usuario: sesion.usuario },
    });
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: `Recalculados grupos ${res.gruposAfectados.join(", ")} (${res.seriesCreadas} series).` };
  });
}

export async function reasignarCruceBorrador(params: {
  partidoId: number;
  lado: "LOCAL" | "VISITANTE";
  equipoId: number;
  jornadaEsperada?: number;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const res = await reasignarCruceBorradorMismaJornada({
      ...params,
      actor: { id: sesion.id, usuario: sesion.usuario },
    });
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: "Cruce actualizado." };
  });
}

export async function reasignarCruceBorradorMismaJornadaAction(params: {
  partidoId: number;
  lado: "LOCAL" | "VISITANTE";
  equipoId: number;
  jornadaEsperada?: number;
}) {
  return reasignarCruceBorrador(params);
}

export async function publicarGruposAction(params: {
  edicionId: number;
  categoriaId: number;
  motivo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const ed = await db.edicion.findUnique({ where: { id: params.edicionId }, select: { situacion: true } });
    if (!ed) return { ok: false, mensaje: "La edición no existe." };
    if (!puedeEditarEdicion(sesion.rol, ed.situacion)) {
      return { ok: false, mensaje: "La edición está FINALIZADA: solo lectura para Mesa Técnica." };
    }
    const res = await publicarGrupos({
      edicionId: params.edicionId,
      categoriaId: params.categoriaId,
      actor: { id: sesion.id, usuario: sesion.usuario },
      motivo: params.motivo,
    });
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos, TAGS.tabla(params.edicionId));
    return { ok: true, mensaje: `Se publicaron ${res.publicados} cruces de fase de grupos.` };
  });
}

export async function publicarGruposBloqueAction(params: {
  edicionId: number;
  motivo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const ed = await db.edicion.findUnique({ where: { id: params.edicionId }, select: { situacion: true } });
    if (!ed) return { ok: false, mensaje: "La edición no existe." };
    if (!puedeEditarEdicion(sesion.rol, ed.situacion)) {
      return { ok: false, mensaje: "La edición está FINALIZADA: solo lectura para Mesa Técnica." };
    }
    const res = await publicarGruposBloque({
      edicionId: params.edicionId,
      actor: { id: sesion.id, usuario: sesion.usuario },
      motivo: params.motivo,
    });
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos, TAGS.tabla(params.edicionId));
    return { ok: true, mensaje: `Se publicaron ${res.publicados} duelos en ${res.categorias.length} categoría(s).` };
  });
}

export async function descartarBorrador(params: {
  edicionId: number;
  categoriaId?: number;
  fase: "GRUPOS" | "ELIMINATORIA";
  ronda?: RondaEliminatoria;
  motivo: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const motivo = params.motivo.trim();
    if (!motivo) return { ok: false, errores: { motivo: "El motivo es obligatorio." }, mensaje: "El motivo es obligatorio." };
    const ed = await db.edicion.findUnique({ where: { id: params.edicionId }, select: { situacion: true } });
    if (!ed) return { ok: false, mensaje: "La edición no existe." };
    if (!puedeEditarEdicion(sesion.rol, ed.situacion)) {
      return { ok: false, mensaje: "La edición está FINALIZADA: solo lectura para Mesa Técnica." };
    }
    const actor = { id: sesion.id, usuario: sesion.usuario };

    if (params.fase === "GRUPOS") {
      const res = await descartarBorradorGruposBloque({
        edicionId: params.edicionId,
        categoriaId: params.categoriaId,
        actor,
        motivo,
      });
      if (!res.ok) return { ok: false, mensaje: res.error };
      invalidar(TAGS.partidos);
      return { ok: true, mensaje: `Borrador descartado (${res.archivados} duelos archivados).` };
    }

    if (!params.categoriaId || !params.ronda) {
      const res = await db.partido.updateMany({
        where: {
          edicionId: params.edicionId,
          ...(params.categoriaId ? { categoriaId: params.categoriaId } : {}),
          fase: "ELIMINATORIA",
          estadoLlave: "BORRADOR",
          esVigente: true,
        },
        data: { estadoLlave: "ARCHIVADA", esVigente: false },
      });
      await registrarEventoPartido(db, {
        edicionId: params.edicionId,
        categoriaId: params.categoriaId ?? null,
        tipo: "DESCARTE_BORRADOR",
        usuarioId: sesion.id,
        usuario: sesion.usuario,
        motivo,
        valorNuevo: { fase: "ELIMINATORIA", archivados: res.count },
      });
      invalidar(TAGS.partidos);
      return { ok: true, mensaje: `Borrador de eliminatoria descartado (${res.count} duelos archivados).` };
    }

    const res = await archivarBorradorEliminatoria({
      edicionId: params.edicionId,
      categoriaId: params.categoriaId,
      ronda: params.ronda,
      actor,
      motivo,
    });
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: `Borrador de ${params.ronda} descartado (${res.archivados} duelos archivados).` };
  });
}

export async function descartarGruposBloqueAction(params: { edicionId: number; motivo: string }) {
  return descartarBorrador({ edicionId: params.edicionId, fase: "GRUPOS", motivo: params.motivo });
}

export async function guardarBloqueHorario(entrada: {
  id?: number;
  edicionId: number;
  sedeId: number;
  jornada: number;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  partidosPorBloque: number;
  orden: number;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const ed = await db.edicion.findUnique({ where: { id: entrada.edicionId }, select: { situacion: true } });
    if (!ed) return { ok: false, mensaje: "La edición no existe." };
    if (!puedeEditarEdicion(sesion.rol, ed.situacion)) {
      return { ok: false, mensaje: "La edición está FINALIZADA: solo lectura para Mesa Técnica." };
    }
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
  });
}

/**
 * Persiste atómicamente la configuración de bloques horarios y planifica todas las
 * series oficiales vigentes sobre `(bloqueHorarioId, cancha)` en PostgreSQL.
 * Conserva resultados (`JUGADO`/`WO`) intactos si se regenera la grilla.
 */
export async function planificarGrillaAction(params: {
  edicionId: number;
  sedeId: number;
  bloques: {
    jornada: number;
    fecha: string;
    horaInicio: string;
    horaFin: string;
    partidosPorBloque: number;
    orden: number;
  }[];
  canchas: string[];
  duracionPartidoMin: number;
  motivo?: string;
}): Promise<Resultado & { bloquesCreados?: number; seriesAsignadas?: number; seriesSinAsignar?: number }> {
  const res = await accion(ROLES_OPERATIVOS, async (sesion): Promise<Resultado> => {
    const ed = await db.edicion.findUnique({
      where: { id: params.edicionId },
      select: { id: true, situacion: true },
    });
    if (!ed) return { ok: false, mensaje: "La edición no existe." };
    if (!puedeEditarEdicion(sesion.rol, ed.situacion)) {
      return { ok: false, mensaje: "La edición está FINALIZADA: solo lectura para Mesa Técnica." };
    }
    if (params.bloques.length === 0 || params.canchas.length === 0) {
      return { ok: false, mensaje: "Define al menos un bloque horario y una cancha." };
    }

    const resumen = await db.$transaction(async (tx) => {
      // Desvincular FK de bloques previos en toda la edición para poder reemplazarlos limpiamente.
      await tx.partido.updateMany({
        where: { edicionId: params.edicionId, bloqueHorarioId: { not: null } },
        data: { bloqueHorarioId: null },
      });
      await tx.partido.updateMany({
        where: { edicionId: params.edicionId, esVigente: true, situacion: "PROGRAMADO" },
        data: { cancha: null, fecha: null, hora: null, estadoConflicto: null },
      });

      await tx.bloqueHorario.deleteMany({ where: { edicionId: params.edicionId } });

      const bloquesPlan: { id: number; jornada: number; partidosPorBloque: number; orden: number; fecha: Date; horaInicio: string }[] = [];
      const horasPorBloque = new Map<number, string>();
      const fechaPorBloque = new Map<number, Date>();

      for (const b of params.bloques) {
        const fechaDate = new Date(`${b.fecha}T00:00:00.000Z`);
        const creado = await tx.bloqueHorario.create({
          data: {
            edicionId: params.edicionId,
            sedeId: params.sedeId,
            jornada: b.jornada,
            fecha: fechaDate,
            horaInicio: b.horaInicio,
            horaFin: b.horaFin,
            partidosPorBloque: b.partidosPorBloque,
            orden: b.orden,
          },
          select: { id: true, jornada: true, partidosPorBloque: true, orden: true, fecha: true, horaInicio: true },
        });
        bloquesPlan.push(creado);
        horasPorBloque.set(creado.id, creado.horaInicio);
        fechaPorBloque.set(creado.id, creado.fecha);
      }

      const partidos = await tx.partido.findMany({
        where: {
          edicionId: params.edicionId,
          esVigente: true,
          estadoLlave: "OFICIAL",
          situacion: { not: "ANULADO" },
        },
        orderBy: [{ jornada: "asc" }, { ordenEnSerie: "asc" }, { id: "asc" }],
        select: {
          id: true,
          serieId: true,
          ordenEnSerie: true,
          jornada: true,
          localId: true,
          visitanteId: true,
        },
      });

      const mapaSeries = new Map<string, SeriePlanificable>();
      for (const p of partidos) {
        if (p.localId === null || p.visitanteId === null) continue;
        const sid = p.serieId ?? `p:${p.id}`;
        const existente = mapaSeries.get(sid);
        if (existente) {
          existente.duelos.push({ id: p.id, ordenEnSerie: p.ordenEnSerie });
        } else {
          mapaSeries.set(sid, {
            serieId: sid,
            jornada: p.jornada,
            localId: p.localId,
            visitanteId: p.visitanteId,
            duelos: [{ id: p.id, ordenEnSerie: p.ordenEnSerie }],
          });
        }
      }

      const plan = planificarAsignacionSeries(
        [...mapaSeries.values()],
        bloquesPlan,
        params.canchas,
        [],
        { horasPorBloque, duracionPartidoMin: params.duracionPartidoMin },
      );

      for (const a of plan.asignaciones) {
        const fecha = fechaPorBloque.get(a.bloqueHorarioId) ?? null;
        const horaBase = horasPorBloque.get(a.bloqueHorarioId) ?? "10:30";
        const serie = mapaSeries.get(a.serieId);
        if (!serie) continue;
        for (const d of serie.duelos) {
          await tx.partido.update({
            where: { id: d.id },
            data: {
              bloqueHorarioId: a.bloqueHorarioId,
              cancha: a.cancha,
              fecha,
              hora: calcularHorasSerie(horaBase, params.duracionPartidoMin, d.ordenEnSerie),
              estadoConflicto: null,
            },
          });
        }
      }

      await registrarEventoPartido(tx, {
        edicionId: params.edicionId,
        partidoId: null,
        tipo: "ASIGNACION_HORARIO",
        version: 1,
        usuarioId: sesion.id,
        usuario: sesion.usuario,
        motivo: params.motivo?.trim() || "Configuración y planificación automática de grilla",
        valorNuevo: {
          bloques: bloquesPlan.length,
          canchas: params.canchas.length,
          seriesAsignadas: plan.asignaciones.length,
          seriesSinAsignar: plan.sinAsignar.length,
        },
      });

      return {
        bloquesCreados: bloquesPlan.length,
        seriesAsignadas: plan.asignaciones.length,
        seriesSinAsignar: plan.sinAsignar.length,
      };
    });

    invalidar(TAGS.partidos, TAGS.tabla(params.edicionId));
    return {
      ok: true,
      mensaje: `Grilla guardada: ${resumen.seriesAsignadas} series ubicadas${resumen.seriesSinAsignar > 0 ? `, ${resumen.seriesSinAsignar} sin ubicar` : ""}.`,
      ...resumen,
    } as Resultado;
  });

  return res as Resultado & { bloquesCreados?: number; seriesAsignadas?: number; seriesSinAsignar?: number };
}

export async function asignarBloqueYCanchaAction(params: {
  partidoId: number;
  bloqueHorarioId: number | null;
  cancha: string | null;
  permitirExcepcion?: boolean;
  permitirConflictoPendiente?: boolean;
  duracionPartidoMin?: number;
  motivo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const p = await db.partido.findUnique({
      where: { id: params.partidoId },
      select: { edicion: { select: { situacion: true } } },
    });
    if (!p) return { ok: false, mensaje: "El partido no existe." };
    if (!puedeEditarEdicion(sesion.rol, p.edicion.situacion)) {
      return { ok: false, mensaje: "La edición está FINALIZADA: solo lectura para Mesa Técnica." };
    }
    const res = await asignarBloqueYCancha({
      ...params,
      actor: { id: sesion.id, usuario: sesion.usuario },
    });
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos);
    return {
      ok: true,
      mensaje:
        params.bloqueHorarioId === null
          ? "Serie movida a bandeja sin ubicar."
          : res.estadoConflicto === "CONFLICTO_PENDIENTE"
            ? "Serie ubicada con solapamiento pendiente."
            : res.estadoConflicto === "EXCEPCION_CONFIRMADA"
              ? "Excepción de conflicto confirmada."
              : "Bloque horario y cancha asignados.",
    };
  });
}

export async function generarBorradorEliminatoriaAction(params: {
  edicionId: number;
  categoriaId: number;
  ronda: RondaEliminatoria;
  rankingEquipoIds: number[];
  equiposPorGrupo?: { grupo: string; equipoIds: number[] }[];
  llavesPersonalizadas?: { localId: number; visitanteId: number }[];
  duelosPorSerie?: number;
  jornada?: number;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const ed = await db.edicion.findUnique({ where: { id: params.edicionId }, select: { situacion: true } });
    if (!ed) return { ok: false, mensaje: "La edición no existe." };
    if (!puedeEditarEdicion(sesion.rol, ed.situacion)) {
      return { ok: false, mensaje: "La edición está FINALIZADA: solo lectura para Mesa Técnica." };
    }
    const res = await generarBorradorEliminatoria(params);
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: `Borrador de ${params.ronda} creado (${res.partidos.length} duelos).` };
  });
}

export async function publicarEliminatoria(params: {
  edicionId: number;
  categoriaId: number;
  motivo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const ed = await db.edicion.findUnique({ where: { id: params.edicionId }, select: { situacion: true } });
    if (!ed) return { ok: false, mensaje: "La edición no existe." };
    if (!puedeEditarEdicion(sesion.rol, ed.situacion)) {
      return { ok: false, mensaje: "La edición está FINALIZADA: solo lectura para Mesa Técnica." };
    }
    const res = await publicarEliminatoriaService({
      edicionId: params.edicionId,
      categoriaId: params.categoriaId,
      actor: { id: sesion.id, usuario: sesion.usuario },
      motivo: params.motivo,
    });
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos, TAGS.tabla(params.edicionId));
    return { ok: true, mensaje: `Se publicaron ${res.publicados} duelos de eliminatoria.` };
  });
}

export async function archivarBorradorEliminatoriaAction(params: {
  edicionId: number;
  categoriaId: number;
  ronda: RondaEliminatoria;
  motivo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const res = await archivarBorradorEliminatoria({
      ...params,
      actor: { id: sesion.id, usuario: sesion.usuario },
    });
    invalidar(TAGS.partidos);
    return { ok: true, mensaje: `Se archivaron ${res.archivados} duelos en borrador.` };
  });
}

export async function reabrirLlaveEliminatoriaAction(params: {
  partidoId: number;
  motivo: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const res = await reabrirLlaveEliminatoria({
      partidoId: params.partidoId,
      motivo: params.motivo,
      actor: { id: sesion.id, usuario: sesion.usuario },
    });
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos, TAGS.tabla(res.partidos[0]?.edicionId ?? 0));
    return {
      ok: true,
      mensaje: `Llave reabierta (versión ${res.nuevaVersion}, ${res.archivados} duelos archivados).`,
    };
  });
}

export async function generarSiguienteRondaAction(params: {
  edicionId: number;
  categoriaId: number;
  rondaOrigen: "CUARTOS" | "SEMIFINAL";
  motivo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const ed = await db.edicion.findUnique({ where: { id: params.edicionId }, select: { situacion: true } });
    if (!ed) return { ok: false, mensaje: "La edición no existe." };
    if (!puedeEditarEdicion(sesion.rol, ed.situacion)) {
      return { ok: false, mensaje: "La edición está FINALIZADA: solo lectura para Mesa Técnica." };
    }
    const res = await generarSiguienteRondaEliminatoria({
      ...params,
      actor: { id: sesion.id, usuario: sesion.usuario },
    });
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos, TAGS.tabla(params.edicionId));
    return { ok: true, mensaje: `${res.rondaDestino === "FINAL" ? "Final" : "Semifinal"} abierta con los ganadores.` };
  });
}

export async function restaurarVersionLlaveAction(params: {
  edicionId: number;
  categoriaId: number;
  versionDestino: number;
  motivo?: string;
}) {
  return accion(ROLES_OPERATIVOS, async (sesion) => {
    const res = await restaurarVersionLlave({
      ...params,
      actor: { id: sesion.id, usuario: sesion.usuario },
    });
    if (!res.ok) return { ok: false, mensaje: res.error };
    invalidar(TAGS.partidos, TAGS.tabla(params.edicionId));
    return { ok: true, mensaje: `Versión ${res.version} restaurada (${res.restaurados} duelos).` };
  });
}
