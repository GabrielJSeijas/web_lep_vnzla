import "server-only";

/** Minúsculas, sin tildes, sin signos ni formas legales: «C.A.» y «ca» se igualan. */
export function normalizarNombre(nombre: string) {
  return nombre
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\b(c\.?a\.?|s\.?a\.?|s\.?r\.?l\.?|c\.?a|ltda)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Coincidencia exacta tras normalizar, o una contiene a la otra (mínimo 4 letras). */
export function sonParecidos(a: string, b: string) {
  const x = normalizarNombre(a);
  const y = normalizarNombre(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [corto, largo] = x.length <= y.length ? [x, y] : [y, x];
  return corto.length >= 4 && largo.includes(corto);
}

export function encontrarParecidas<T extends { nombre: string; marca: string | null }>(
  nombre: string,
  marca: string | null | undefined,
  empresas: T[],
) {
  return empresas.filter(
    (e) =>
      sonParecidos(nombre, e.nombre) ||
      (marca ? sonParecidos(marca, e.marca ?? e.nombre) : false),
  );
}

/** Sufijo del siguiente equipo de la misma empresa en la misma categoría: "", A, B, C… */
export function siguienteSufijo(existentes: string[]) {
  if (existentes.length === 0) return "";
  // Un equipo sin sufijo cuenta como «A»: el siguiente es «B».
  const usados = new Set(existentes.map((s) => s || "A"));
  for (const letra of "ABCDEFGH") if (!usados.has(letra)) return letra;
  throw new Error("Demasiados equipos de la misma empresa en la categoría");
}

/** Al crear el segundo equipo, el primero (sin sufijo) pasa a ser «A». */
export const necesitaPromoverPrimero = (existentes: string[]) =>
  existentes.length === 1 && existentes[0] === "";
