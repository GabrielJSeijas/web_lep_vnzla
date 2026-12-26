// Lógica pura de la revisión de inscripciones y equipos (W-04, W-05).
// Sin dependencias de servidor: se prueba en vitest y se usa en la interfaz.

export type DecisionJugador = "pendiente" | "aprobado" | "rechazado";
export type Decisiones = Record<string, DecisionJugador>;

export type JugadorRevisable = { cedula: string; alertas: string[] };

export function contarDecisiones(jugadores: { cedula: string }[], decisiones: Decisiones) {
  let aprobados = 0;
  let rechazados = 0;
  for (const j of jugadores) {
    const d = decisiones[j.cedula] ?? "pendiente";
    if (d === "aprobado") aprobados++;
    else if (d === "rechazado") rechazados++;
  }
  return { aprobados, rechazados, sinRevisar: jugadores.length - aprobados - rechazados };
}

/** Cuántos aprobados faltan para llegar al mínimo (0 si no hay mínimo o ya se alcanzó). */
export const faltantesParaAprobar = (minimo: number, aprobados: number) => Math.max(0, minimo - aprobados);

/** Con mínimo 0 se puede aprobar aunque no haya jugadores aprobados. */
export const puedeAprobar = (minimo: number, aprobados: number) => faltantesParaAprobar(minimo, aprobados) === 0;

/** Filas sin decidir y sin alertas: las únicas que «Aprobar sin alertas» toca. */
export function cedulasSinAlertas(jugadores: JugadorRevisable[], decisiones: Decisiones) {
  return jugadores.filter((j) => j.alertas.length === 0 && (decisiones[j.cedula] ?? "pendiente") === "pendiente").map((j) => j.cedula);
}

/** Marca como aprobadas las filas sin alertas que siguen sin decidir. Nunca toca filas con alertas. */
export function aprobarSinAlertas(jugadores: JugadorRevisable[], decisiones: Decisiones): Decisiones {
  const siguiente = { ...decisiones };
  for (const c of cedulasSinAlertas(jugadores, decisiones)) siguiente[c] = "aprobado";
  return siguiente;
}

export type SituacionCola = "NUEVA" | "DEVUELTA" | "APROBADA";
export type FiltroCola = "todas" | "nueva" | "devuelta" | "aprobada";

const SITUACION_DE_FILTRO: Record<Exclude<FiltroCola, "todas">, SituacionCola> = {
  nueva: "NUEVA",
  devuelta: "DEVUELTA",
  aprobada: "APROBADA",
};

/** Filtro inicial al entrar: «nueva». Cualquier valor desconocido cae ahí. */
export function filtroColaDe(valor: string | undefined): FiltroCola {
  return valor === "todas" || valor === "devuelta" || valor === "aprobada" || valor === "nueva" ? valor : "nueva";
}

export const sinTildes = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export type ItemCola = {
  id: number;
  empresa: string;
  marca: string | null;
  contacto: string;
  situacion: SituacionCola;
  creadaEn: string; // ISO
  categorias: string[];
};

/** Filtra por situación y por texto (empresa, marca, contacto o categoría) y ordena de más nueva a más vieja. */
export function filtrarCola<T extends ItemCola>(items: T[], filtro: FiltroCola, texto: string): T[] {
  const q = sinTildes(texto.trim());
  return items
    .filter((i) => filtro === "todas" || i.situacion === SITUACION_DE_FILTRO[filtro])
    .filter((i) => !q || sinTildes([i.empresa, i.marca ?? "", i.contacto, ...i.categorias].join(" ")).includes(q))
    .sort((a, b) => b.creadaEn.localeCompare(a.creadaEn));
}

export function contarCola(items: ItemCola[]) {
  const c = { todas: items.length, nueva: 0, devuelta: 0, aprobada: 0 };
  for (const i of items) c[i.situacion === "NUEVA" ? "nueva" : i.situacion === "DEVUELTA" ? "devuelta" : "aprobada"]++;
  return c;
}

// ───────────── Equipos

export type SituacionEquipoVista = "APROBADO" | "RETIRADO" | "PREINSCRITO" | "DEVUELTO";
export type ItemEquipo = { id: number; nombre: string; situacion: SituacionEquipoVista; pendientes: number; categoriaId: number };
export type FiltroEquipos = { categoriaId?: number; soloPendientes?: boolean; verRetirados?: boolean; texto?: string };

/** Orden de la cola: con pendientes → aprobados (A-Z) → retirados. */
export function ordenarEquipos<T extends ItemEquipo>(equipos: T[]): T[] {
  const grupo = (e: T) => (e.situacion === "RETIRADO" ? 2 : e.pendientes > 0 ? 0 : 1);
  return [...equipos].sort((a, b) => grupo(a) - grupo(b) || a.nombre.localeCompare(b.nombre, "es"));
}

export function filtrarEquipos<T extends ItemEquipo>(equipos: T[], f: FiltroEquipos): T[] {
  const q = sinTildes((f.texto ?? "").trim());
  const visibles = equipos.filter((e) => {
    if (f.soloPendientes) return e.pendientes > 0 && e.situacion !== "RETIRADO";
    if (e.situacion === "RETIRADO" && !f.verRetirados) return false;
    return true;
  });
  return ordenarEquipos(
    visibles
      .filter((e) => f.categoriaId === undefined || e.categoriaId === f.categoriaId)
      .filter((e) => !q || sinTildes(e.nombre).includes(q)),
  );
}
