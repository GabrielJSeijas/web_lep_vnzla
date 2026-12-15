/** Fecha de hoy en Venezuela (UTC−4, sin horario de verano) como AAAA-MM-DD. */
export function hoyVE(ahora = Date.now()) {
  return new Date(ahora - 4 * 3600_000).toISOString().slice(0, 10);
}

/** Date (@db.Date, medianoche UTC) → AAAA-MM-DD para inputs de fecha. */
export const aISO = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "");
