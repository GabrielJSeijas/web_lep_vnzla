/** TODO(back): pasar el borrador al servidor; hasta entonces vive solo en este navegador y vence a los 7 días. */
export const CLAVE_BORRADOR_INSCRIPCION = "lep:preinscripcion:borrador:v2";
/** Claves anteriores: pudieron guardar cédulas. Se borran siempre. */
const CLAVES_ANTERIORES = ["lep:preinscripcion:borrador:v1"];
export const DIAS_VIGENCIA_BORRADOR = 7;

export type BorradorInscripcion = {
  campos: Record<string, string | boolean>;
  filas: number[];
  siguiente: number;
  guardadoEn: string;
};

const CAMPOS_EXCLUIDOS = new Set(["logo", "sitio_web", "facturacionRif"]);

/** Cédula y fecha de nacimiento nunca se guardan en el navegador (puede ser un equipo compartido). */
const esCampoSensible = (nombre: string) => /-(cedula|nacimiento)$/.test(nombre);

/** ¿Este campo se deja fuera del borrador? (archivo, trampa, RIF, cédula y fecha de nacimiento) */
export const esCampoExcluido = (nombre: string) => CAMPOS_EXCLUIDOS.has(nombre) || esCampoSensible(nombre);

export function serializarFormulario(
  form: HTMLFormElement,
  filas: number[],
  siguiente: number,
): BorradorInscripcion {
  const campos: Record<string, string | boolean> = {};
  for (const el of Array.from(form.elements)) {
    if (
      !(el instanceof HTMLInputElement) &&
      !(el instanceof HTMLSelectElement) &&
      !(el instanceof HTMLTextAreaElement)
    ) {
      continue;
    }
    const nombre = el.name;
    if (!nombre || esCampoExcluido(nombre)) continue;
    if (el instanceof HTMLInputElement && el.type === "file") continue;
    if (el instanceof HTMLInputElement && el.type === "checkbox") {
      campos[nombre] = el.checked;
    } else {
      campos[nombre] = el.value;
    }
  }
  return { campos, filas, siguiente, guardadoEn: new Date().toISOString() };
}

export function tieneDatosBorrador(b: BorradorInscripcion | null): boolean {
  if (!b) return false;
  if (b.filas.length > 0) return true;
  return Object.values(b.campos).some((v) =>
    typeof v === "boolean" ? v : v.trim().length > 0,
  );
}

export function parsearBorrador(raw: string | null): BorradorInscripcion | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<BorradorInscripcion>;
    if (
      !data ||
      typeof data !== "object" ||
      !data.campos ||
      typeof data.campos !== "object" ||
      !Array.isArray(data.filas) ||
      typeof data.siguiente !== "number"
    ) {
      return null;
    }
    const filas = data.filas.filter((n): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0);
    return {
      campos: data.campos,
      filas,
      siguiente: Math.max(data.siguiente, filas.length ? Math.max(...filas) + 1 : 0),
      guardadoEn: typeof data.guardadoEn === "string" ? data.guardadoEn : "",
    };
  } catch {
    return null;
  }
}

/** ¿Pasaron más de 7 días desde que se guardó? Un borrador sin fecha válida se considera vencido. */
export function borradorVencido(b: BorradorInscripcion, ahora: number = Date.now()): boolean {
  const t = Date.parse(b.guardadoEn);
  if (Number.isNaN(t)) return true;
  return ahora - t > DIAS_VIGENCIA_BORRADOR * 86_400_000;
}

/** Elimina los borradores de versiones anteriores (podían traer cédulas). */
export function borrarBorradoresViejos(): void {
  if (typeof window === "undefined") return;
  try {
    for (const k of CLAVES_ANTERIORES) window.localStorage.removeItem(k);
  } catch {
    // Ignorar errores de almacenamiento del navegador.
  }
}

export function leerBorrador(): BorradorInscripcion | null {
  if (typeof window === "undefined") return null;
  try {
    borrarBorradoresViejos();
    const b = parsearBorrador(window.localStorage.getItem(CLAVE_BORRADOR_INSCRIPCION));
    if (b && borradorVencido(b)) {
      window.localStorage.removeItem(CLAVE_BORRADOR_INSCRIPCION);
      return null;
    }
    return tieneDatosBorrador(b) ? b : null;
  } catch {
    return null;
  }
}

export function guardarBorrador(b: BorradorInscripcion): void {
  if (typeof window === "undefined") return;
  try {
    borrarBorradoresViejos();
    if (!tieneDatosBorrador(b)) {
      window.localStorage.removeItem(CLAVE_BORRADOR_INSCRIPCION);
      return;
    }
    window.localStorage.setItem(CLAVE_BORRADOR_INSCRIPCION, JSON.stringify(b));
  } catch {
    // Si localStorage está lleno o bloqueado, el formulario sigue funcionando normal.
  }
}

export function limpiarBorrador(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(CLAVE_BORRADOR_INSCRIPCION);
  } catch {
    // Ignorar errores de almacenamiento del navegador.
  }
}
