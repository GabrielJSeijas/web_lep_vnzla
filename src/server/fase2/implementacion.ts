import "server-only";
import type { AccionesFase2, ConsultasFase2 } from "@/lib/fase2/contratos";
import type { Sesion } from "../auth/guardas";
import { accionesMock, consultasMock } from "../mocks/fase2/motor";

export class Fase2NoDisponible extends Error {
  constructor() {
    super("Esta sección se activa cuando se integre el backend de la Fase 2.");
    this.name = "Fase2NoDisponible";
  }
}

export type ModoFase2 = "mock" | "no-disponible";

/**
 * Elige de dónde salen las acciones y consultas de la Fase 2.
 *  - FASE2_MOCKS=1: datos de prueba en memoria, sin escribir en la base.
 *  - Sin la variable: las reales. TODO(contrato Stefano): hoy no existen, así que
 *    las pantallas muestran que la sección no está disponible.
 * Los mocks nunca pueden estar activos en producción: falla a propósito.
 */
export function modoFase2(): ModoFase2 {
  if (process.env.FASE2_MOCKS === "1") {
    if (process.env.NODE_ENV === "production") {
      throw new Error("FASE2_MOCKS=1 no puede estar activo en producción. Quita la variable de entorno.");
    }
    return "mock";
  }
  return "no-disponible";
}

export function implementacion(): { acciones: (s: Sesion) => AccionesFase2; consultas: ConsultasFase2 } {
  if (modoFase2() === "mock") return { acciones: accionesMock, consultas: consultasMock };
  // TODO(contrato Stefano): aquí se devuelven las acciones y consultas reales.
  throw new Fase2NoDisponible();
}
