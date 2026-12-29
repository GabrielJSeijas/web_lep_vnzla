// Tipos manuales de los campos que el backend todavía no tiene. Los nombres son
// los propuestos para Prisma; cuando existan, se reemplazan por los de @prisma/client.
// TODO(back): ver "Recomendaciones de Backend" en referencia/entrega-front-gabriel-ola1.md

/** Jugador.estado (propuesto). */
export type EstadoJugador = "PENDIENTE" | "APROBADO" | "RECHAZADO";

export type JugadorEquipoVista = {
  id: number;
  nombre: string;
  apellido?: string | null;
  /** Privada: solo panel. Nunca llega a una vista pública. Opcional en preinscripciones incompletas. */
  cedula: string | null;
  fechaNacimiento?: string | null;
  celular?: string | null;
  correo?: string | null;
  instagram?: string | null;
  categoriaDeclaradaId?: number | null;
  categoria: string | null;
  categoriaFederacion?: string | null;
  /** PRIVADA: solo ADMIN y MESA_TECNICA. Nunca exponer fuera del panel. */
  categoriaLep?: string | null;
  estado: EstadoJugador;
  /** Jugador.notaRechazo (propuesto). */
  notaRechazo: string | null;
  alertas: string[];
};

/** Mensaje estándar cuando un control depende de algo que el backend aún no tiene. */
export const NO_DISPONIBLE = "Disponible cuando el backend lo integre.";

export type CredencialGenerada = {
  equipoId: number;
  equipo: string;
  categoria: string;
  usuario: string;
  clave: string;
};

/** Resultado de una acción que puede devolver credenciales de un solo uso. */
export type ResultadoConClaves =
  | { ok: true; mensaje?: string; credenciales?: CredencialGenerada[] }
  | { ok: false; mensaje?: string; errores?: Record<string, string> };
