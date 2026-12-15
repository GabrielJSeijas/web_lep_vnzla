/**
 * Cruces de una categoría: todos contra todos, repartidos en jornadas con el
 * método del círculo (cada equipo juega una vez por jornada; con número impar
 * descansa uno por jornada).
 * TODO(regla): confirmar con Andrea/Tony si la serie es todos contra todos,
 * a una vuelta, y cómo se arma la final. Es un supuesto de negocio.
 */
export type Cruce = { jornada: number; localId: number; visitanteId: number };
type Par = { localId: number; visitanteId: number };

const clavePar = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

export function generarCruces(equipoIds: number[], existentes: Par[] = []): Cruce[] {
  const ids: (number | null)[] = [...new Set(equipoIds)].sort((a, b) => a - b);
  if (ids.length < 2) return [];
  if (ids.length % 2) ids.push(null); // descanso
  const n = ids.length;
  const yaExisten = new Set(existentes.map((e) => clavePar(e.localId, e.visitanteId)));
  const cruces: Cruce[] = [];
  let rueda = [...ids];
  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < n / 2; i++) {
      const a = rueda[i];
      const b = rueda[n - 1 - i];
      if (a === null || b === null) continue;
      if (yaExisten.has(clavePar(a, b))) continue;
      // Alterna local y visitante entre jornadas.
      const [localId, visitanteId] = (r + i) % 2 === 0 ? [a, b] : [b, a];
      cruces.push({ jornada: r + 1, localId, visitanteId });
    }
    // Rotación: el primero queda fijo.
    rueda = [rueda[0], rueda[n - 1], ...rueda.slice(1, n - 1)];
  }
  return cruces;
}
