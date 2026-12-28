// Generación de credenciales de equipo: puro y sin servidor para poder probarlo.

const ALFABETO_CLAVE = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin 0/O/1/l/I

/** Clave aleatoria legible de `largo` caracteres (mínimo 10, que es lo que exige el servidor). */
export function claveAleatoria(largo = 12): string {
  const n = Math.max(10, largo);
  const bytes = new Uint32Array(n);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALFABETO_CLAVE[b % ALFABETO_CLAVE.length]).join("");
}

/** Texto → solo minúsculas, números y guiones (lo que acepta el usuario). */
export function slugUsuario(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Usuario sugerido: marca o empresa + letra del equipo + categoría. Ej. «andina-a-6a». */
export function usuarioSugerido(p: { marca: string | null; empresa: string; sufijo: string; categoria: string }): string {
  const base = slugUsuario(p.marca || p.empresa).slice(0, 18) || "equipo";
  const partes = [base, slugUsuario(p.sufijo), slugUsuario(p.categoria)].filter(Boolean);
  const u = partes.join("-");
  return u.length >= 3 ? u : `equipo-${u}`;
}

/** Mensaje de WhatsApp con las credenciales (la clave solo viaja en este texto, nunca se guarda). */
export function mensajeCredenciales(p: { equipo: string; usuario: string; clave: string; url: string }) {
  return `¡Equipo aprobado en la LEP! Ya puedes entrar al portal de ${p.equipo}.\nUsuario: ${p.usuario}\nClave: ${p.clave}\nEntra en ${p.url}`;
}
