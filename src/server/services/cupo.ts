import "server-only";

/** Cupo lleno: hay cupo fijado y los equipos APROBADOS ya lo alcanzan. Sin cupo, nunca. */
export function cupoLleno(cupoEquipos: number | null, aprobados: number) {
  return cupoEquipos !== null && aprobados >= cupoEquipos;
}

export function mensajeCupoLleno(siguiente: { ciudad: string; fecha: string } | null) {
  return `Cupo completo para esta parada.${siguiente ? ` La próxima es ${siguiente.ciudad}, el ${siguiente.fecha}.` : ""}`;
}
