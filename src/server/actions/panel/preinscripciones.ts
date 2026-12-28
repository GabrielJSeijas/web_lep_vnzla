"use server";

import "server-only";
import type { Resultado } from "@/lib/resultado";
import type { ResultadoConClaves } from "../../adapters/panel/tipos";
import {
  aprobarPreinscripcionConRevisionYCredenciales,
  devolverPreinscripcion,
} from "../admin/preinscripciones";

export type EntradaAprobar = {
  preinscripcionId: number;
  /** «nueva» o el id de una empresa existente. Vacío si no había parecidas. */
  empresaId: string;
  /** Cédulas aprobadas una por una. */
  aprobados: string[];
  /** Motivo opcional de cada jugador rechazado. */
  rechazados: { cedula?: string; nombre: string; nota: string }[];
  /** true cuando se confirmó aprobar por debajo del mínimo recomendado. */
  confirmarBajoMinimo?: boolean;
};

/**
 * Aprueba la inscripción en una única transacción atómica:
 * empresa + equipos + jugadores (APROBADO/RECHAZADO + notaRechazo) + credenciales de acceso.
 */
export async function aprobarConRevision(e: EntradaAprobar): Promise<ResultadoConClaves> {
  return (await aprobarPreinscripcionConRevisionYCredenciales({
    preinscripcionId: e.preinscripcionId,
    empresaId: e.empresaId,
    aprobados: e.aprobados,
    rechazados: e.rechazados,
    confirmarBajoMinimo: e.confirmarBajoMinimo,
  })) as ResultadoConClaves;
}

export async function devolverConNota(preinscripcionId: number, nota: string): Promise<Resultado> {
  const fd = new FormData();
  fd.set("nota", nota);
  return devolverPreinscripcion(preinscripcionId, null, fd);
}
