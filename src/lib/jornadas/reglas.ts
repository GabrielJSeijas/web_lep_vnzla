import type {
  AvisosJornadas, Bloque, Choque, EquipoLogo, Hueco, Jornada, LadoHueco, PartidoDeEquipo,
  RondaPartido, TableroJornadas,
} from "./tipos";

// Funciones puras: las usa la interfaz y las debe importar el servidor para aplicar las mismas reglas.

export const ETIQUETA_RONDA: Record<RondaPartido, string> = {
  GRUPOS: "Grupos",
  SEMIFINAL: "Semifinal",
  FINAL: "Final",
  TERCER_PUESTO: "3.º y 4.º puesto",
};

const equiposDe = (h: Hueco) => [h.local, h.visitante].filter((e): e is EquipoLogo => e !== null);

/** Una jornada es de grupos si tiene al menos un hueco de grupos. */
export const esJornadaDeGrupos = (j: Jornada) => j.bloques.some((b) => b.huecos.some((h) => h.ronda === "GRUPOS"));

/**
 * Se puede editar solo mientras las jornadas no se han publicado y la edición no ha terminado.
 * Los componentes y el servidor consultan esta función; nunca leen `estado` directamente.
 * TODO(decisión: D-24): si se publica jornada por jornada, aquí se mira la jornada recibida.
 */
export function puedeEditar(tablero: Pick<TableroJornadas, "estado">, _jornadaId?: string, edicionFinalizada = false): boolean {
  void _jornadaId;
  return tablero.estado === "BORRADOR" && !edicionFinalizada;
}

export function detectarChoques(jornada: Jornada): Choque[] {
  const choques: Choque[] = [];
  for (const b of jornada.bloques) {
    const porEquipo = new Map<string, Hueco[]>();
    for (const h of b.huecos) {
      const eq = equiposDe(h);
      if (h.local && h.visitante && h.local.id === h.visitante.id) {
        choques.push({
          tipo: "MISMO_EQUIPO_AMBOS_LADOS", jornadaId: jornada.id, bloqueId: b.id,
          equipoId: h.local.id, huecoIds: [h.id], justificado: Boolean(h.excepcion),
        });
        continue;
      }
      for (const e of eq) porEquipo.set(e.id, [...(porEquipo.get(e.id) ?? []), h]);
    }
    for (const [equipoId, huecos] of porEquipo) {
      if (huecos.length > 1) {
        choques.push({
          tipo: "EQUIPO_EN_DOS_HUECOS", jornadaId: jornada.id, bloqueId: b.id, equipoId,
          huecoIds: huecos.map((h) => h.id), justificado: huecos.every((h) => Boolean(h.excepcion)),
        });
      }
    }
  }
  return choques;
}

/** Qué choque causaría colocar `equipoId` en ese hueco; null si no hay. */
export function choqueAlColocar(
  tablero: TableroJornadas, jornadaId: string, huecoId: string, lado: LadoHueco, equipoId: string,
): "MISMO_EQUIPO_AMBOS_LADOS" | "EQUIPO_EN_DOS_HUECOS" | null {
  const j = tablero.jornadas.find((x) => x.id === jornadaId);
  const b = j?.bloques.find((x) => x.huecos.some((h) => h.id === huecoId));
  const h = b?.huecos.find((x) => x.id === huecoId);
  if (!j || !b || !h) return null;
  const otro = lado === "local" ? h.visitante : h.local;
  if (otro?.id === equipoId) return "MISMO_EQUIPO_AMBOS_LADOS";
  const actual = lado === "local" ? h.local : h.visitante;
  const yaEnBloque = b.huecos.some((x) => x.id !== huecoId && equiposDe(x).some((e) => e.id === equipoId));
  // Reemplazar al mismo equipo en su casilla no es choque.
  return yaEnBloque && actual?.id !== equipoId ? "EQUIPO_EN_DOS_HUECOS" : null;
}

function mapHueco(t: TableroJornadas, huecoId: string, f: (h: Hueco) => Hueco): TableroJornadas {
  return {
    ...t,
    jornadas: t.jornadas.map((j) => ({
      ...j,
      bloques: j.bloques.map((b) => ({ ...b, huecos: b.huecos.map((h) => (h.id === huecoId ? f(h) : h)) })),
    })),
  };
}

const sinExcepcion = (h: Hueco): Hueco => {
  const copia = { ...h };
  delete copia.excepcion;
  return copia;
};

/** Coloca un equipo. Si hay choque y no viene motivo, no cambia nada y lo avisa. */
export function colocarEquipo(
  t: TableroJornadas, jornadaId: string, huecoId: string, lado: LadoHueco, equipo: EquipoLogo, motivo?: string,
): { tablero: TableroJornadas; choque: ReturnType<typeof choqueAlColocar> } {
  const choque = choqueAlColocar(t, jornadaId, huecoId, lado, equipo.id);
  if (choque && !motivo?.trim()) return { tablero: t, choque };
  let tablero = mapHueco(t, huecoId, (h) => ({
    ...(choque ? { ...h, excepcion: { motivo: motivo!.trim() } } : sinExcepcion(h)),
    [lado]: equipo,
  }));
  if (choque === "EQUIPO_EN_DOS_HUECOS") {
    // El otro hueco donde ya estaba el equipo queda marcado con la misma excepción.
    const bloque = tablero.jornadas.find((j) => j.id === jornadaId)?.bloques.find((b) => b.huecos.some((h) => h.id === huecoId));
    for (const h of bloque?.huecos ?? []) {
      if (h.id !== huecoId && equiposDe(h).some((e) => e.id === equipo.id)) {
        tablero = mapHueco(tablero, h.id, (x) => ({ ...x, excepcion: { motivo: motivo!.trim() } }));
      }
    }
  }
  return { tablero, choque };
}

export function quitarEquipo(t: TableroJornadas, huecoId: string, lado: LadoHueco): TableroJornadas {
  return mapHueco(t, huecoId, (h) => ({ ...sinExcepcion(h), [lado]: null }));
}

/** Intercambia el contenido de dos casillas (misma jornada o distinta). */
export function intercambiarCasillas(
  t: TableroJornadas, a: { huecoId: string; lado: LadoHueco }, b: { huecoId: string; lado: LadoHueco },
): TableroJornadas {
  const hallar = (id: string) => t.jornadas.flatMap((j) => j.bloques.flatMap((x) => x.huecos)).find((h) => h.id === id);
  const ea = hallar(a.huecoId)?.[a.lado] ?? null;
  const eb = hallar(b.huecoId)?.[b.lado] ?? null;
  let r = mapHueco(t, a.huecoId, (h) => ({ ...sinExcepcion(h), [a.lado]: eb }));
  r = mapHueco(r, b.huecoId, (h) => ({ ...sinExcepcion(h), [b.lado]: ea }));
  return r;
}

/** Sube o baja las canchas de un bloque. Bajar solo quita canchas vacías. */
export function cambiarCanchas(
  t: TableroJornadas, jornadaId: string, bloqueId: string, delta: 1 | -1,
): { ok: true; tablero: TableroJornadas } | { ok: false; motivo: string } {
  const j = t.jornadas.find((x) => x.id === jornadaId);
  const b = j?.bloques.find((x) => x.id === bloqueId);
  if (!j || !b) return { ok: false, motivo: "No encontramos ese bloque." };
  if (delta === -1) {
    if (b.canchas <= 1) return { ok: false, motivo: "Un bloque necesita al menos una cancha." };
    const ultima = [...b.huecos].reverse().find((h) => h.cancha === b.canchas);
    if (ultima && (ultima.local || ultima.visitante)) return { ok: false, motivo: `La cancha ${b.canchas} tiene un partido. Quítalo primero.` };
  }
  const nuevo: Bloque =
    delta === 1
      ? {
          ...b, canchas: b.canchas + 1,
          huecos: [...b.huecos, { id: `${b.id}-c${b.canchas + 1}`, cancha: b.canchas + 1, ronda: b.huecos[0]?.ronda ?? "GRUPOS", local: null, visitante: null }],
        }
      : { ...b, canchas: b.canchas - 1, huecos: b.huecos.filter((h) => h.cancha !== b.canchas) };
  return {
    ok: true,
    tablero: { ...t, jornadas: t.jornadas.map((x) => (x.id === jornadaId ? { ...x, bloques: x.bloques.map((y) => (y.id === bloqueId ? nuevo : y)) } : x)) },
  };
}

/** Veces que juega cada equipo en una jornada. */
export function vecesPorEquipo(j: Jornada): Map<string, number> {
  const m = new Map<string, number>();
  for (const b of j.bloques) for (const h of b.huecos) for (const e of equiposDe(h)) m.set(e.id, (m.get(e.id) ?? 0) + 1);
  return m;
}

export function resumenAvisos(t: TableroJornadas): AvisosJornadas {
  const r: AvisosJornadas = { huecosVacios: 0, equiposSinPartido: [], equiposRepetidos: [], choquesSinMotivo: 0 };
  for (const j of t.jornadas) {
    for (const b of j.bloques) for (const h of b.huecos) if (!h.local || !h.visitante) r.huecosVacios += 1;
    r.choquesSinMotivo += detectarChoques(j).filter((c) => !c.justificado).length;
    if (!esJornadaDeGrupos(j)) continue; // en eliminatorias no todos juegan
    const veces = vecesPorEquipo(j);
    const sin = t.equipos.filter((e) => !veces.has(e.id)).map((e) => e.nombre);
    const rep = t.equipos.filter((e) => (veces.get(e.id) ?? 0) > 1).map((e) => e.nombre);
    if (sin.length) r.equiposSinPartido.push({ jornada: j.numero, equipos: sin });
    if (rep.length) r.equiposRepetidos.push({ jornada: j.numero, equipos: rep });
  }
  return r;
}

/** Lista por equipo: todos los equipos aparecen, aunque no tengan partidos. */
export function partidosPorEquipo(t: TableroJornadas): { equipo: EquipoLogo; partidos: PartidoDeEquipo[] }[] {
  const mapa = new Map<string, PartidoDeEquipo[]>(t.equipos.map((e) => [e.id, []]));
  for (const j of t.jornadas) {
    for (const b of j.bloques) {
      for (const h of b.huecos) {
        for (const [yo, rival] of [[h.local, h.visitante], [h.visitante, h.local]] as const) {
          if (!yo) continue;
          const lista = mapa.get(yo.id) ?? [];
          lista.push({ jornada: j.numero, jornadaEtiqueta: j.etiqueta, bloque: b.orden, horario: b.horario, cancha: h.cancha, ronda: h.ronda, rival });
          mapa.set(yo.id, lista);
        }
      }
    }
  }
  return t.equipos.map((equipo) => ({
    equipo,
    partidos: (mapa.get(equipo.id) ?? []).sort((x, y) => x.jornada - y.jornada || x.bloque - y.bloque || x.cancha - y.cancha),
  }));
}

export function inicialesDe(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return "?";
  if (palabras.length === 1) return palabras[0].slice(0, 2).toUpperCase();
  return (palabras[0][0] + palabras[1][0]).toUpperCase();
}

/** Color estable derivado del id, en tonos sobrios del azul de la LEP. */
export function colorDe(id: string): string {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `hsl(${215 + (h % 40)} ${40 + (h % 25)}% ${28 + (h % 14)}%)`;
}

type ConfigTablero = {
  edicionId: string;
  formato: "CARACAS" | "REGIONES";
  equipos: EquipoLogo[];
  canchas: number;
};

/** Tablero vacío por defecto: 3 bloques por día. Caracas: 6 jornadas de grupos + 1 de eliminatorias. */
export function tableroVacio({ edicionId, formato, equipos, canchas }: ConfigTablero): TableroJornadas {
  const huecos = (idBase: string, n: number, ronda: RondaPartido): Hueco[] =>
    Array.from({ length: n }, (_, i) => ({ id: `${idBase}-c${i + 1}`, cancha: i + 1, ronda, local: null, visitante: null }));
  const bloquesGrupos = (jId: string): Bloque[] =>
    [1, 2, 3].map((orden) => ({ id: `${jId}-b${orden}`, orden, horario: null, canchas, huecos: huecos(`${jId}-b${orden}`, canchas, "GRUPOS") }));
  const grupos = formato === "CARACAS" ? 6 : 5;
  const jornadas: Jornada[] = Array.from({ length: grupos }, (_, i) => ({
    id: `j${i + 1}`, numero: i + 1, fecha: null,
    etiqueta: formato === "CARACAS" ? `Jornada ${i + 1}` : `Día ${i + 1}`, bloques: bloquesGrupos(`j${i + 1}`),
  }));
  const id = `j${grupos + 1}`;
  const elim = (orden: number, ronda: RondaPartido, n: number, etiquetas: string[]): Bloque => ({
    id: `${id}-b${orden}`, orden, horario: null, canchas: n,
    huecos: huecos(`${id}-b${orden}`, n, ronda).map((h, i) => ({ ...h, etiqueta: etiquetas[i] ?? "Por definir" })),
  });
  jornadas.push({
    id, numero: grupos + 1, fecha: null, etiqueta: "Semifinales y final",
    bloques: [
      elim(1, "SEMIFINAL", 2, ["Semifinal 1", "Semifinal 2"]),
      elim(2, "TERCER_PUESTO", 1, ["3.º y 4.º puesto"]),
      elim(3, "FINAL", 1, ["Final"]),
    ],
  });
  return { edicionId, formato, estado: "BORRADOR", publicadoEn: null, jornadas, equipos };
}
