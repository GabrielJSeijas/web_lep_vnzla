import { parsearReglaPosicion, validarGruposPares, type ResumenGrupo } from "./reglas-posicion";

export type FaseArmado = "GRUPOS" | "ELIMINATORIA";
export type RondaArmado = "SEMIFINAL" | "TERCER_PUESTO" | "FINAL" | null;

export interface EquipoArmado {
  id: number;
  categoriaId: number;
  nombre: string;
  logoUrl: string | null;
  grupo: string;
}

export interface CategoriaArmado {
  id: number;
  nombre: string;
  codigo: string;
  orden: number;
}

export interface PartidoArmado {
  id?: number;
  categoriaId: number;
  grupo: string;
  jornada: number;
  fecha: string | null;
  hora: string | null;
  cancha?: string | null;
  fase: FaseArmado;
  ronda: RondaArmado;
  localId: number | null;
  visitanteId: number | null;
  reglaLocal: string | null;
  reglaVisitante: string | null;
  etiqueta: string | null;
}

export interface EstadoArmadoTorneo {
  edicionId: number;
  ciudad: string;
  formato: "CARACAS" | "INTERIOR";
  situacion: string;
  estadoJornadas: "BORRADOR" | "PUBLICADAS";
  totalCanchas?: number;
  horasBloques?: string[];
  publicadoEn: string | null;
  fechaInicio: string;
  fechaFin: string;
  categorias: CategoriaArmado[];
  equipos: EquipoArmado[];
  partidos: PartidoArmado[];
}

export interface AsignacionGrupoInput {
  equipoId: number;
  grupo: string;
}

export interface GuardarArmadoInput {
  grupos: AsignacionGrupoInput[];
  partidos: PartidoArmado[];
}

export function normalizarGrupo(raw: string): string {
  const g = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  return g || "A";
}

export function resumirGruposParaValidacion(
  equipos: { id: number; categoriaId: number; grupo: string }[],
  categorias: { id: number; nombre: string }[],
  asignaciones: AsignacionGrupoInput[],
): ResumenGrupo[] {
  const catNombre = new Map(categorias.map((c) => [c.id, c.nombre]));
  const grupoPorEquipo = new Map<number, string>();
  for (const e of equipos) grupoPorEquipo.set(e.id, normalizarGrupo(e.grupo));
  for (const a of asignaciones) {
    if (grupoPorEquipo.has(a.equipoId)) {
      grupoPorEquipo.set(a.equipoId, normalizarGrupo(a.grupo));
    }
  }

  const conteo = new Map<string, ResumenGrupo>();
  for (const e of equipos) {
    const grupo = grupoPorEquipo.get(e.id) ?? "A";
    const key = `${e.categoriaId}:${grupo}`;
    const prev = conteo.get(key);
    if (prev) {
      prev.cantidadEquipos += 1;
    } else {
      conteo.set(key, {
        categoriaId: e.categoriaId,
        categoriaNombre: catNombre.get(e.categoriaId) ?? `Categoría ${e.categoriaId}`,
        grupo,
        cantidadEquipos: 1,
      });
    }
  }

  return [...conteo.values()].sort((a, b) =>
    a.categoriaId === b.categoriaId
      ? a.grupo.localeCompare(b.grupo)
      : a.categoriaId - b.categoriaId,
  );
}

/**
 * Validación compartida (cliente y servidor) antes de publicar el torneo armado.
 */
export function validarArmadoParaPublicar(params: {
  equipos: { id: number; categoriaId: number; grupo: string }[];
  categorias: { id: number; nombre: string }[];
  input: GuardarArmadoInput;
  totalCanchas?: number;
}): { ok: boolean; errores: string[] } {
  const errores: string[] = [];
  const equipoCat = new Map(params.equipos.map((e) => [e.id, e.categoriaId]));

  // 1. Regla Caracas: todos los grupos deben ser pares y no vacíos
  const resumen = resumirGruposParaValidacion(
    params.equipos,
    params.categorias,
    params.input.grupos,
  );
  const valGrupos = validarGruposPares(resumen);
  errores.push(...valGrupos.errores);

  // 2. Validar partidos
  const vistoEnJornada = new Map<string, number>();

  for (let i = 0; i < params.input.partidos.length; i++) {
    const p = params.input.partidos[i]!;
    const idx = i + 1;

    const tieneLocal = p.localId != null || parsearReglaPosicion(p.reglaLocal) != null;
    const tieneVisitante =
      p.visitanteId != null || parsearReglaPosicion(p.reglaVisitante) != null;

    if (!tieneLocal || !tieneVisitante) {
      errores.push(
        `Partido #${idx} (Jornada ${p.jornada}): define ambos lados con un equipo o una regla por posición.`,
      );
      continue;
    }

    if (p.localId != null && p.visitanteId != null && p.localId === p.visitanteId) {
      errores.push(
        `Partido #${idx} (Jornada ${p.jornada}): un equipo no puede jugar contra sí mismo.`,
      );
    }

    if (p.reglaLocal && !parsearReglaPosicion(p.reglaLocal)) {
      errores.push(`Partido #${idx}: regla local inválida (${p.reglaLocal}).`);
    }
    if (p.reglaVisitante && !parsearReglaPosicion(p.reglaVisitante)) {
      errores.push(`Partido #${idx}: regla visitante inválida (${p.reglaVisitante}).`);
    }

    if (p.localId != null && equipoCat.get(p.localId) !== p.categoriaId) {
      errores.push(`Partido #${idx}: el equipo local no pertenece a la categoría indicada.`);
    }
    if (p.visitanteId != null && equipoCat.get(p.visitanteId) !== p.categoriaId) {
      errores.push(
        `Partido #${idx}: el equipo visitante no pertenece a la categoría indicada.`,
      );
    }

    // En fase de GRUPOS, cada equipo juega a lo sumo 1 partido por jornada.
    // En ELIMINATORIA un equipo sí puede jugar Semi y Final en la misma jornada.
    if (p.fase === "GRUPOS") {
      for (const eqId of [p.localId, p.visitanteId]) {
        if (eqId == null) continue;
        const key = `${p.categoriaId}:${p.jornada}:${eqId}`;
        if (vistoEnJornada.has(key)) {
          errores.push(
            `Equipo repetido en Jornada ${p.jornada}: un equipo no puede tener dos partidos de grupo en la misma jornada.`,
          );
        } else {
          vistoEnJornada.set(key, idx);
        }
      }
    }
  }

  // 3. Capacidad de canchas: por cada jornada y bloque horario, partidos <= canchas disponibles.
  if (params.totalCanchas != null && params.totalCanchas > 0) {
    const porBloque = new Map<string, { jornada: number; hora: string; cantidad: number }>();
    for (const p of params.input.partidos) {
      const hora = p.hora?.trim();
      if (!hora) continue;
      const key = `${p.jornada}|${hora.toLowerCase()}`;
      const prev = porBloque.get(key);
      if (prev) {
        prev.cantidad += 1;
      } else {
        porBloque.set(key, { jornada: p.jornada, hora, cantidad: 1 });
      }
    }
    for (const b of porBloque.values()) {
      if (b.cantidad > params.totalCanchas) {
        errores.push(
          `Jornada ${b.jornada} · ${b.hora}: hay ${b.cantidad} partidos, pero la sede solo tiene ${params.totalCanchas} ${params.totalCanchas === 1 ? "cancha disponible" : "canchas disponibles"}.`,
        );
      }
    }
  }

  return { ok: errores.length === 0, errores };
}

export function opcionesGruposBase(cantidad: number): string[] {
  const letras = "ABCDEFGHIJKL";
  return Array.from({ length: Math.max(1, Math.min(cantidad, letras.length)) }, (_, i) => letras[i]!);
}
