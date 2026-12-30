// Contratos del cierre de edición (Fase 3). Lógica pura: la usan la interfaz y los adaptadores.

export type BloqueoCierre = {
  clave: "PARTIDOS_PENDIENTES";
  texto: string;
};

export type AvisoCierre = {
  clave: "SIN_GRILLA_PUBLICADA" | "PODIO_INCOMPLETO";
  texto: string;
};

export type ResumenCierre = {
  edicionId: number;
  ciudad: string;
  bloqueos: BloqueoCierre[];
  avisos: AvisoCierre[];
};

export type PuestoPodio = { puesto: 1 | 2 | 3 | 4; equipo: string; logoUrl?: string };
export type PodioCategoria = { categoria: string; puestos: PuestoPodio[] };

export const ETIQUETA_PUESTO: Record<1 | 2 | 3 | 4, string> = {
  1: "Campeón",
  2: "Subcampeón",
  3: "Tercer lugar",
  4: "Cuarto lugar",
};

/** Texto que hay que escribir para confirmar el cierre. */
export const frasePara = (ciudad: string) => `FINALIZAR ${ciudad}`.toUpperCase();

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toUpperCase();

/** El cierre se confirma solo sin bloqueos y con la frase escrita igual (sin importar mayúsculas ni espacios de más). */
export function puedeConfirmarCierre(bloqueos: BloqueoCierre[], escrito: string, ciudad: string): boolean {
  return bloqueos.length === 0 && norm(escrito) === norm(frasePara(ciudad));
}

/** Pone a cada categoría sus puestos en orden y ordena categorías por nombre. */
export function armarPodio(
  filas: { categoria: string; puesto: number; equipo: string; logoUrl?: string | null }[],
): PodioCategoria[] {
  const porCat = new Map<string, PuestoPodio[]>();
  for (const f of filas) {
    if (f.puesto !== 1 && f.puesto !== 2 && f.puesto !== 3 && f.puesto !== 4) continue;
    const puesto: PuestoPodio = f.logoUrl
      ? { puesto: f.puesto, equipo: f.equipo, logoUrl: f.logoUrl }
      : { puesto: f.puesto, equipo: f.equipo };
    porCat.set(f.categoria, [...(porCat.get(f.categoria) ?? []), puesto]);
  }
  return [...porCat.entries()]
    .map(([categoria, puestos]) => ({ categoria, puestos: puestos.sort((a, b) => a.puesto - b.puesto) }))
    .sort((a, b) => a.categoria.localeCompare(b.categoria, "es"));
}

/** Resumen corto para la tarjeta pública: solo los campeones. TODO(decisión: D-01) */
export const resumenCampeones = (podio: PodioCategoria[]) =>
  podio
    .map((p) => ({ cat: p.categoria, campeon: p.puestos.find((x) => x.puesto === 1)?.equipo }))
    .filter((x) => x.campeon)
    .map((x) => `${x.cat}: ${x.campeon}`)
    .join(" · ");

/** Etiqueta del historial: pasar a FINALIZADA se muestra como cierre, no como un cambio de fase cualquiera. */
export const esCierreDeEdicion = (valorNuevo: unknown): boolean =>
  typeof valorNuevo === "object" && valorNuevo !== null && (valorNuevo as { situacion?: unknown }).situacion === "FINALIZADA";
