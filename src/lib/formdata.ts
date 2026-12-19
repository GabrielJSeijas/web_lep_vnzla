// FormData → objeto para validar en el navegador con los mismos esquemas Zod
// del servidor. Es la misma conversión que hace formAObjeto en
// src/server/actions/admin/base.ts (que solo corre en el servidor).

/** Los campos repetidos (casillas) llegan como lista. */
export function formAObjeto(fd: FormData, listas: string[] = []) {
  const o: Record<string, unknown> = {};
  for (const k of new Set(fd.keys())) o[k] = listas.includes(k) ? fd.getAll(k) : fd.get(k);
  for (const k of listas) o[k] ??= [];
  return o;
}
