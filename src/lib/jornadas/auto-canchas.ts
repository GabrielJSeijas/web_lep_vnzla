// Lógica pura para asignar canchas automáticamente por bloque (jornada + hora)
// y evitar choques de cancha dentro del mismo bloque horario.

export interface PartidoParaCancha {
  id: number;
  jornada: number;
  hora: string | null;
  cancha: string | null;
}

export interface CambioCancha {
  id: number;
  cancha: string;
}

function claveHora(hora: string | null): string {
  if (!hora) return "SIN_HORA";
  const m = /^(\d{1,2}):(\d{2})$/.exec(hora.trim());
  if (!m) return hora.trim();
  return `${String(Number(m[1])).padStart(2, "0")}:${m[2]}`;
}

export function claveBloqueHorario(jornada: number, hora: string | null): string {
  return `${jornada}|${claveHora(hora)}`;
}

/**
 * Asigna automáticamente canchas libres (1..totalCanchas) dentro de cada bloque
 * (jornada + hora). Respeta cualquier cancha válida ya asignada y devuelve solo
 * los cambios necesarios más el conteo de partidos que no cupieron.
 */
export function asignarCanchasAutomatico(
  partidos: PartidoParaCancha[],
  totalCanchas: number,
): { cambios: CambioCancha[]; sinCancha: number } {
  const maxCanchas = Math.max(1, Math.floor(totalCanchas));
  const porBloque = new Map<string, PartidoParaCancha[]>();

  for (const p of partidos) {
    const k = claveBloqueHorario(p.jornada, p.hora);
    const prev = porBloque.get(k);
    if (prev) prev.push(p);
    else porBloque.set(k, [p]);
  }

  const cambios: CambioCancha[] = [];
  let sinCancha = 0;

  for (const lista of porBloque.values()) {
    const ocupadas = new Set<string>();
    const ordenados = [...lista].sort((a, b) => a.id - b.id);

    // 1. Respetar canchas ya ocupadas válidas
    const pendientes: PartidoParaCancha[] = [];
    for (const p of ordenados) {
      const c = p.cancha?.trim() || "";
      const num = Number(c);
      const valida = c !== "" && Number.isInteger(num) && num >= 1 && num <= maxCanchas;
      if (valida && !ocupadas.has(String(num))) {
        ocupadas.add(String(num));
      } else if (c === "") {
        pendientes.push(p);
      } else {
        // Cancha fuera de rango o repetida: se reasigna abajo
        pendientes.push(p);
      }
    }

    // 2. Asignar las libres en orden 1..maxCanchas
    for (const p of pendientes) {
      let asignada: string | null = null;
      for (let i = 1; i <= maxCanchas; i++) {
        const key = String(i);
        if (!ocupadas.has(key)) {
          asignada = key;
          ocupadas.add(key);
          break;
        }
      }
      if (asignada) {
        if (p.cancha !== asignada) {
          cambios.push({ id: p.id, cancha: asignada });
        }
      } else {
        sinCancha += 1;
      }
    }
  }

  return { cambios, sinCancha };
}

/**
 * Comprueba que asignar `nuevaCancha` a `partidoId` no choque con otro partido
 * en el mismo bloque (jornada + hora).
 */
export function validarCambioCancha(
  partidosDelBloque: PartidoParaCancha[],
  partidoId: number,
  nuevaCancha: string | null,
): { ok: true } | { ok: false; ocupadaPorId: number } {
  const limpia = nuevaCancha?.trim() || null;
  if (!limpia) return { ok: true };

  const conflicto = partidosDelBloque.find(
    (p) => p.id !== partidoId && (p.cancha?.trim() || null) === limpia,
  );
  if (conflicto) {
    return { ok: false, ocupadaPorId: conflicto.id };
  }
  return { ok: true };
}
