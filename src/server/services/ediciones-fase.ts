import type { Rol, RondaEliminatoria, SituacionEdicion } from "@prisma/client";

export type FaseOperativaEdicion = "PRE_TORNEO" | "EN_JUEGO" | "FINALIZADO";

/**
 * Deriva la fase operativa de una parada exclusivamente desde `Edicion.situacion`,
 * eliminando dependencias de un interruptor global único (RF-01 / DEC-09 / D-02).
 */
export function obtenerFaseOperativa(situacion: SituacionEdicion): FaseOperativaEdicion {
  switch (situacion) {
    case "PROXIMAMENTE":
    case "INSCRIPCIONES_ABIERTAS":
    case "INSCRIPCIONES_CERRADAS":
      return "PRE_TORNEO";
    case "EN_JUEGO":
      return "EN_JUEGO";
    case "FINALIZADA":
      return "FINALIZADO";
  }
}

export function esEdicionEnPreTorneo(situacion: SituacionEdicion): boolean {
  return obtenerFaseOperativa(situacion) === "PRE_TORNEO";
}

export function esEdicionEnJuego(situacion: SituacionEdicion): boolean {
  return obtenerFaseOperativa(situacion) === "EN_JUEGO";
}

export function esEdicionFinalizada(situacion: SituacionEdicion): boolean {
  return obtenerFaseOperativa(situacion) === "FINALIZADO";
}

/**
 * Determina si un usuario con `rol` puede modificar datos operativos (cruces, horarios,
 * marcadores) de una edición según su propia situación independiente (DEC-08).
 */
export function puedeEditarEdicion(rol: Rol, situacion: SituacionEdicion): boolean {
  if (rol === "ADMIN") return true;
  if (rol === "MESA_TECNICA") return situacion !== "FINALIZADA";
  return false;
}

const RONDAS_EDITABLES_FINALIZADA = new Set<RondaEliminatoria>(["SEMIFINAL", "TERCER_PUESTO", "FINAL"]);

/**
 * Regla E6: en una edición `FINALIZADA`, solo el `ADMIN` puede corregir resultados
 * y únicamente de `SEMIFINAL`, `TERCER_PUESTO` o `FINAL`.
 */
export function puedeEditarResultadoEnEdicion(
  rol: Rol,
  situacion: SituacionEdicion,
  ronda: RondaEliminatoria | null,
): boolean {
  if (situacion !== "FINALIZADA") return rol === "ADMIN" || rol === "MESA_TECNICA";
  return rol === "ADMIN" && ronda !== null && RONDAS_EDITABLES_FINALIZADA.has(ronda);
}

/**
 * Valida una transición de fase de una edición según rol (DEC-08):
 * - Fase 1 -> Fase 2 (`PROXIMAMENTE`/`INSCRIPCIONES_ABIERTAS` -> `EN_JUEGO`): solo `ADMIN`.
 * - Fase 2 -> Fase 3 (`EN_JUEGO` -> `FINALIZADA`): `ADMIN` o `MESA_TECNICA`.
 * - Cualquier otra transición (ej. reabrir `FINALIZADA` o saltar fases): solo `ADMIN`.
 */
export function puedeTransicionarFaseEdicion(
  rol: Rol,
  desde: SituacionEdicion,
  hacia: SituacionEdicion,
): { ok: true } | { ok: false; error: string } {
  if (desde === hacia) {
    return { ok: false, error: "La edición ya se encuentra en esa situación." };
  }

  const faseDesde = obtenerFaseOperativa(desde);
  const faseHacia = obtenerFaseOperativa(hacia);

  // Fase 1 -> Fase 2: solo ADMIN
  if (faseDesde === "PRE_TORNEO" && faseHacia === "EN_JUEGO") {
    if (rol !== "ADMIN") {
      return { ok: false, error: "Solo un ADMIN puede pasar una edición de Fase 1 a Fase 2." };
    }
    return { ok: true };
  }

  // Fase 2 -> Fase 3: ADMIN o MESA_TECNICA
  if (faseDesde === "EN_JUEGO" && faseHacia === "FINALIZADO") {
    if (rol !== "ADMIN" && rol !== "MESA_TECNICA") {
      return { ok: false, error: "No tienes permisos para finalizar esta edición." };
    }
    return { ok: true };
  }

  // Dentro de Fase 1 (PROXIMAMENTE <-> INSCRIPCIONES_ABIERTAS <-> INSCRIPCIONES_CERRADAS): ADMIN o MESA_TECNICA
  if (faseDesde === "PRE_TORNEO" && faseHacia === "PRE_TORNEO") {
    if (rol !== "ADMIN" && rol !== "MESA_TECNICA") {
      return { ok: false, error: "No tienes permisos para cambiar el estado de inscripciones." };
    }
    return { ok: true };
  }

  // Cualquier otra transición (ej. salir de FINALIZADA o saltar de Fase 1 a Fase 3)
  if (rol !== "ADMIN") {
    return {
      ok: false,
      error: "Solo un ADMIN puede realizar esta transición de fase o modificar una edición finalizada.",
    };
  }
  return { ok: true };
}
