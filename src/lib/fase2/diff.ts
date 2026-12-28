import type { Json } from "./tipos";

/** Claves que nunca se muestran en el historial (datos privados). */
const PRIVADAS = /^(cedula|correo|whatsapp|contacto)$/i;

export type FilaDiff = {
  clave: string;
  etiqueta: string;
  antes: string | null;
  despues: string | null;
  cambio: "nuevo" | "cambiado" | "quitado" | "igual";
};

const ETIQUETAS: Record<string, string> = {
  bloqueHorarioId: "Bloque horario",
  cancha: "Cancha",
  hora: "Hora",
  fecha: "Fecha",
  estadoLlave: "Estado de la llave",
  versionLlave: "Versión de la llave",
  version: "Versión",
  sets: "Sets",
  marcador: "Marcador",
  ganadorId: "Equipo ganador (n.º)",
  situacion: "Situación",
  cruces: "Cruces",
  jornadas: "Jornadas",
  ronda: "Ronda",
  conflicto: "Conflicto",
  LOCAL: "Equipo local (n.º)",
  VISITANTE: "Equipo visitante (n.º)",
};

const humanizar = (clave: string) => {
  const ultima = clave.split(".").at(-1)!;
  return ETIQUETAS[ultima] ?? ultima.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
};

const texto = (v: Json | undefined): string | null => {
  if (v === undefined || v === null) return null;
  if (Array.isArray(v)) return v.map((x) => texto(x) ?? "—").join(", ");
  if (typeof v === "boolean") return v ? "Sí" : "No";
  return String(v);
};

/** Aplana objetos anidados a «clave.sub» y oculta lo privado. */
function aplanar(v: Json | null | undefined, prefijo = "", salida: Map<string, Json> = new Map(), ocultas = { n: 0 }) {
  if (v && typeof v === "object" && !Array.isArray(v)) {
    for (const [k, valor] of Object.entries(v)) {
      if (PRIVADAS.test(k)) {
        ocultas.n++;
        continue;
      }
      aplanar(valor, prefijo ? `${prefijo}.${k}` : k, salida, ocultas);
    }
  } else if (prefijo) {
    salida.set(prefijo, v ?? null);
  }
  return { salida, ocultas };
}

/**
 * Diferencia clave por clave entre payloadAnterior y payloadNuevo, sin conocer
 * la forma de cada tipo de ticket. Devuelve primero lo que cambió.
 */
export function diffPayload(anterior: Json | null, nuevo: Json | null) {
  const a = aplanar(anterior);
  const n = aplanar(nuevo);
  const claves = [...new Set([...a.salida.keys(), ...n.salida.keys()])];
  const filas: FilaDiff[] = claves.map((clave) => {
    const antes = texto(a.salida.get(clave));
    const despues = texto(n.salida.get(clave));
    const cambio: FilaDiff["cambio"] =
      antes === null && despues !== null ? "nuevo" : antes !== null && despues === null ? "quitado" : antes === despues ? "igual" : "cambiado";
    return { clave, etiqueta: humanizar(clave), antes, despues, cambio };
  });
  filas.sort((x, y) => Number(x.cambio === "igual") - Number(y.cambio === "igual"));
  return { filas, datosOcultos: a.ocultas.n + n.ocultas.n > 0 };
}
