import "server-only";
import { nombreEquipo } from "@/lib/formato";
import { normalizarGrupo } from "@/lib/jornadas/armar-torneo-tipos";
import { ETIQUETA_TIEBREAK_DESEMPATE } from "@/lib/jornadas/formato-torneo";
import { resolverReglaPosicion } from "@/lib/jornadas/reglas-posicion";
import { db } from "../../db";
import { computeStandings } from "../../services/standings";

/**
 * Recalcula y rellena automáticamente `localId` / `visitanteId` de los partidos
 * PROGRAMADO con `reglaLocal` / `reglaVisitante` cuando sus partidos previos
 * ya finalizaron. Reutiliza `computeStandings` (única fuente de verdad).
 *
 * - Para un partido de GRUPOS con regla `POS:<grupo>:<pos>` en la jornada J:
 *   exige que no quede ningún partido fijo anterior (`jornada < J`) en `PROGRAMADO`.
 * - Para un partido de ELIMINATORIA con regla `POS:<grupo>:<pos>`:
 *   exige que no quede ningún partido de fase `GRUPOS` de `<grupo>` en `PROGRAMADO`.
 * - Para `GANADOR:SEMI<n>` / `PERDEDOR:SEMI<n>`:
 *   toma las semifinales de la categoría ordenadas por `ordenEnSerie, id`.
 * - Nunca sobrescribe partidos ya disputados (`situacion !== "PROGRAMADO"`).
 */
export async function resolverReglasPorPosicion(
  edicionId: number,
  categoriaId: number,
): Promise<number> {
  const [equiposDb, partidosDb] = await Promise.all([
    db.equipo.findMany({
      where: { edicionId, categoriaId, situacion: { in: ["APROBADO", "RETIRADO"] } },
      select: {
        id: true,
        grupo: true,
        situacion: true,
        sufijo: true,
        empresa: { select: { nombre: true, marca: true } },
      },
    }),
    db.partido.findMany({
      where: { edicionId, categoriaId, esVigente: true },
      orderBy: [{ jornada: "asc" }, { ordenEnSerie: "asc" }, { id: "asc" }],
      select: {
        id: true,
        grupo: true,
        jornada: true,
        fase: true,
        ronda: true,
        ordenEnSerie: true,
        serieId: true,
        localId: true,
        visitanteId: true,
        ganadorId: true,
        situacion: true,
        etiqueta: true,
        reglaLocal: true,
        reglaVisitante: true,
        sets: { select: { juegosLocal: true, juegosVisitante: true } },
      },
    }),
  ]);

  const partidosConRegla = partidosDb.filter(
    (p) =>
      p.situacion === "PROGRAMADO" &&
      (p.reglaLocal != null || p.reglaVisitante != null),
  );
  if (partidosConRegla.length === 0) return 0;

  // Mapear resultados de semifinales por clave "SEMI1", "SEMI2", ...
  const resultadosPorClave: Record<string, { ganadorId: number; perdedorId: number }> = {};
  const semis = partidosDb
    .filter((p) => p.fase === "ELIMINATORIA" && p.ronda === "SEMIFINAL")
    .sort((a, b) => a.ordenEnSerie - b.ordenEnSerie || a.id - b.id);

  semis.forEach((s, idx) => {
    if (s.ganadorId != null && s.localId != null && s.visitanteId != null) {
      const perdedorId = s.ganadorId === s.localId ? s.visitanteId : s.localId;
      resultadosPorClave[`SEMI${idx + 1}`] = { ganadorId: s.ganadorId, perdedorId };
    }
  });

  const grupos = [...new Set(equiposDb.map((e) => normalizarGrupo(e.grupo)))];

  function calcularTablaGrupo(grupo: string, soloAntesDeJornada?: number): {
    completo: boolean;
    ordenados: number[];
  } {
    const partidosGrupo = partidosDb.filter(
      (p) =>
        p.fase === "GRUPOS" &&
        normalizarGrupo(p.grupo) === grupo &&
        (soloAntesDeJornada === undefined || p.jornada < soloAntesDeJornada),
    );
    const relevantes =
      soloAntesDeJornada !== undefined
        ? partidosGrupo.filter((p) => !p.reglaLocal && !p.reglaVisitante)
        : partidosGrupo;

    const hayPendientes = relevantes.some((p) => p.situacion === "PROGRAMADO");
    if (relevantes.length === 0 || hayPendientes) {
      return { completo: false, ordenados: [] };
    }

    const eqsGrupo = equiposDb
      .filter((e) => normalizarGrupo(e.grupo) === grupo)
      .map((e) => ({
        id: e.id,
        nombre: nombreEquipo(e),
        retirado: e.situacion === "RETIRADO",
      }));

    const filas = computeStandings(
      eqsGrupo,
      partidosGrupo
        .filter((p) => p.localId != null && p.visitanteId != null)
        .map((p) => ({
          serieId: p.serieId ?? undefined,
          jornada: p.jornada,
          localId: p.localId!,
          visitanteId: p.visitanteId!,
          situacion: p.situacion,
          ganadorId: p.ganadorId,
          esTiebreakDesempate: p.etiqueta === ETIQUETA_TIEBREAK_DESEMPATE,
          sets: p.sets.map((s) => ({
            juegosLocal: s.juegosLocal,
            juegosVisitante: s.juegosVisitante,
          })),
        })),
    );

    return { completo: true, ordenados: filas.map((f) => f.equipoId) };
  }

  let actualizados = 0;

  for (const p of partidosConRegla) {
    const posicionesPorGrupo: Record<string, number[]> = {};
    const gruposCompletos = new Set<string>();
    const topeJornada = p.fase === "GRUPOS" ? p.jornada : undefined;

    for (const g of grupos) {
      const r = calcularTablaGrupo(g, topeJornada);
      if (r.completo) {
        gruposCompletos.add(g);
        posicionesPorGrupo[g] = r.ordenados;
      }
    }

    const contexto = { posicionesPorGrupo, gruposCompletos, resultadosPorClave };
    const nuevoLocalId = p.reglaLocal
      ? resolverReglaPosicion(p.reglaLocal, contexto)
      : p.localId;
    const nuevoVisitanteId = p.reglaVisitante
      ? resolverReglaPosicion(p.reglaVisitante, contexto)
      : p.visitanteId;

    const cambioLocal = p.reglaLocal != null && nuevoLocalId != null && nuevoLocalId !== p.localId;
    const cambioVis =
      p.reglaVisitante != null && nuevoVisitanteId != null && nuevoVisitanteId !== p.visitanteId;

    if (cambioLocal || cambioVis) {
      await db.partido.update({
        where: { id: p.id },
        data: {
          localId: p.reglaLocal != null ? (nuevoLocalId ?? p.localId) : p.localId,
          visitanteId:
            p.reglaVisitante != null ? (nuevoVisitanteId ?? p.visitanteId) : p.visitanteId,
        },
      });
      actualizados += 1;
    }
  }

  return actualizados;
}
