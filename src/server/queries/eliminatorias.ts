import "server-only";
import { nombreEquipo } from "@/lib/formato";
import { etiquetaReglaPosicion } from "@/lib/jornadas/reglas-posicion";
import { db } from "../db";

export interface SerieLlave {
  id: number;
  serieId: string | null;
  etiqueta: string;
  ronda: "SEMIFINAL" | "TERCER_PUESTO" | "FINAL";
  jornada: number;
  hora: string | null;
  cancha: string | null;
  localId: number | null;
  localNombre: string | null;
  localLogo: string | null;
  localRef: string;
  visitanteId: number | null;
  visitanteNombre: string | null;
  visitanteLogo: string | null;
  visitanteRef: string;
  gLocal: number;
  gVisitante: number;
  duelosJugados: number;
  ganadorId: number | null;
  completa: boolean;
}

export interface CategoriaEliminatoria {
  categoriaId: number;
  categoriaNombre: string;
  categoriaCodigo: string;
  semifinales: SerieLlave[];
  tercerPuesto: SerieLlave | null;
  final: SerieLlave | null;
}

/**
 * Obtiene las llaves eliminatorias (Semifinales, 3.º puesto y Final) por categoría
 * para una edición dada. Consulta segura: solo `select`, sin datos privados y siempre
 * filtrada a `esVigente: true, estadoLlave: "OFICIAL"`.
 */
export async function getLlavesEliminatorias(
  edicionId: number,
): Promise<CategoriaEliminatoria[]> {
  const [ed, partidos] = await Promise.all([
    db.edicion.findUnique({
      where: { id: edicionId },
      select: {
        formato: true,
        categorias: {
          select: {
            categoria: { select: { id: true, nombre: true, codigo: true, orden: true } },
          },
        },
        equipos: {
          where: { situacion: "APROBADO" },
          select: { categoriaId: true, grupo: true },
        },
      },
    }),
    db.partido.findMany({
      where: {
        edicionId,
        esVigente: true,
        estadoLlave: "OFICIAL",
        fase: "ELIMINATORIA",
      },
      orderBy: [{ jornada: "asc" }, { ordenEnSerie: "asc" }, { id: "asc" }],
      select: {
        id: true,
        categoriaId: true,
        serieId: true,
        ordenEnSerie: true,
        ronda: true,
        etiqueta: true,
        jornada: true,
        hora: true,
        cancha: true,
        situacion: true,
        localId: true,
        visitanteId: true,
        reglaLocal: true,
        reglaVisitante: true,
        ganadorId: true,
        local: {
          select: {
            sufijo: true,
            logoUrl: true,
            empresa: { select: { nombre: true, marca: true, logoUrl: true } },
          },
        },
        visitante: {
          select: {
            sufijo: true,
            logoUrl: true,
            empresa: { select: { nombre: true, marca: true, logoUrl: true } },
          },
        },
      },
    }),
  ]);

  if (!ed) return [];

  const requeridos = ed.formato === "CARACAS" ? 3 : 2;
  const gruposPorCat = new Map<number, Set<string>>();
  for (const eq of ed.equipos) {
    const s = gruposPorCat.get(eq.categoriaId) ?? new Set<string>();
    s.add((eq.grupo ?? "A").trim().toUpperCase());
    gruposPorCat.set(eq.categoriaId, s);
  }

  // Agrupar duelos por serieId (cada serie = 1 cruce de eliminatoria)
  const seriesPorCat = new Map<number, Map<string, typeof partidos>>();
  for (const p of partidos) {
    if (p.ronda !== "SEMIFINAL" && p.ronda !== "TERCER_PUESTO" && p.ronda !== "FINAL") {
      continue;
    }
    const mapa = seriesPorCat.get(p.categoriaId) ?? new Map<string, typeof partidos>();
    const key = p.serieId ?? `p:${p.id}`;
    const arr = mapa.get(key) ?? [];
    arr.push(p);
    mapa.set(key, arr);
    seriesPorCat.set(p.categoriaId, mapa);
  }

  const categoriasOrdenadas = ed.categorias
    .map((ec) => ec.categoria)
    .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre));

  return categoriasOrdenadas.map((cat) => {
    const multiplesGrupos = (gruposPorCat.get(cat.id)?.size ?? 1) > 1;
    const mapa = seriesPorCat.get(cat.id);
    const semifinales: SerieLlave[] = [];
    let tercerPuesto: SerieLlave | null = null;
    let final: SerieLlave | null = null;

    if (mapa) {
      for (const duelos of mapa.values()) {
        const base = duelos[0]!;
        const ronda = base.ronda as "SEMIFINAL" | "TERCER_PUESTO" | "FINAL";
        let gLocal = 0;
        let gVisitante = 0;
        let duelosJugados = 0;
        let ganadorTiebreak: number | null = null;
        for (const d of duelos) {
          if (d.etiqueta === "TIEBREAK_DESEMPATE") {
            if (d.situacion === "JUGADO" || d.situacion === "WO") {
              ganadorTiebreak = d.ganadorId;
            }
            continue;
          }
          if (d.situacion === "JUGADO" || d.situacion === "WO") {
            duelosJugados += 1;
            if (base.localId != null && d.ganadorId === base.localId) gLocal += 1;
            else if (base.visitanteId != null && d.ganadorId === base.visitanteId) gVisitante += 1;
          }
        }
        const completa =
          duelosJugados >= requeridos &&
          (requeridos === 3 || gLocal !== gVisitante || ganadorTiebreak != null);
        const ganadorId =
          duelosJugados > 0
            ? gLocal > gVisitante
              ? base.localId
              : gVisitante > gLocal
                ? base.visitanteId
                : ganadorTiebreak
            : null;

        const serie: SerieLlave = {
          id: base.id,
          serieId: base.serieId,
          etiqueta:
            base.etiqueta ??
            (ronda === "FINAL"
              ? "Final"
              : ronda === "TERCER_PUESTO"
                ? "3.º y 4.º puesto"
                : "Semifinal"),
          ronda,
          jornada: base.jornada,
          hora: base.hora,
          cancha: base.cancha,
          localId: base.localId,
          localNombre: base.local ? nombreEquipo(base.local) : null,
          localLogo: base.local ? (base.local.logoUrl ?? base.local.empresa.logoUrl) : null,
          localRef: etiquetaReglaPosicion(base.reglaLocal, { multiplesGrupos }),
          visitanteId: base.visitanteId,
          visitanteNombre: base.visitante ? nombreEquipo(base.visitante) : null,
          visitanteLogo: base.visitante
            ? (base.visitante.logoUrl ?? base.visitante.empresa.logoUrl)
            : null,
          visitanteRef: etiquetaReglaPosicion(base.reglaVisitante, { multiplesGrupos }),
          gLocal,
          gVisitante,
          duelosJugados,
          ganadorId,
          completa,
        };

        if (ronda === "SEMIFINAL") semifinales.push(serie);
        else if (ronda === "TERCER_PUESTO") tercerPuesto = serie;
        else if (ronda === "FINAL") final = serie;
      }
    }

    semifinales.sort(
      (a, b) => a.etiqueta.localeCompare(b.etiqueta) || a.id - b.id,
    );

    return {
      categoriaId: cat.id,
      categoriaNombre: cat.nombre,
      categoriaCodigo: cat.codigo,
      semifinales,
      tercerPuesto,
      final,
    };
  });
}
