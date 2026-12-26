/** Identificador estable de serie de 3 duelos (D1, D2, D3). */
export function construirSerieId(params: {
  fase?: "GRUPOS" | "ELIMINATORIA";
  edicionId: number;
  categoriaId: number;
  etiqueta: string;
  jornada: number;
  localId: number;
  visitanteId: number;
  version?: number;
}): string {
  const prefijo = params.fase === "ELIMINATORIA" ? "e" : "g";
  const ver = params.version && params.version > 1 ? `:v${params.version}` : "";
  const etq = params.etiqueta.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "A";
  return `${prefijo}:${params.edicionId}:${params.categoriaId}:${etq}:j${params.jornada}:${params.localId}-${params.visitanteId}${ver}`;
}
