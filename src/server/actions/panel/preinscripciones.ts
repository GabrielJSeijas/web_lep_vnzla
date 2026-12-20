"use server";

import "server-only";
import { nombreEquipo } from "@/lib/formato";
import type { Resultado } from "@/lib/resultado";
import { db } from "../../db";
import { crearCredencialEquipo } from "../../adapters/panel/credenciales";
import { minJugadoresParaAprobar } from "../../adapters/panel/preinscripciones";
import type { CredencialGenerada, ResultadoConClaves } from "../../adapters/panel/tipos";
import { registrar } from "../../services/auditoria";
import { aprobarPreinscripcion, devolverPreinscripcion } from "../admin/preinscripciones";
import { accion } from "../admin/base";

const PANEL = ["ADMIN", "MESA_TECNICA"] as const;

export type EntradaAprobar = {
  preinscripcionId: number;
  /** «nueva» o el id de una empresa existente. Vacío si no había parecidas. */
  empresaId: string;
  /** Cédulas aprobadas una por una. El resto (rechazadas o sin revisar) no entra a la nómina. */
  aprobados: string[];
  /** Motivo opcional de cada jugador rechazado, por nombre (no se guarda la cédula). */
  rechazados: { nombre: string; nota: string }[];
};

/**
 * Aprueba la inscripción con la revisión jugador por jugador y deja las credenciales de cada
 * equipo listas para mostrarse una sola vez. Usa `aprobarPreinscripcion` (real) y limpia de la
 * nómina a quien no quedó aprobado.
 * TODO(back): Jugador.estado / notaRechazo y una acción atómica «aprobar con revisión y credenciales».
 */
export async function aprobarConRevision(e: EntradaAprobar): Promise<ResultadoConClaves> {
  const r = await accion(PANEL, async (sesion) => {
    const pre = await db.preinscripcion.findUnique({ where: { id: e.preinscripcionId }, select: { edicionId: true, situacion: true, categorias: true } });
    if (!pre) return { ok: false, mensaje: "No encontramos esa inscripción." };
    const edicion = await db.edicion.findUnique({ where: { id: pre.edicionId }, select: { situacion: true } });
    if (sesion.rol === "MESA_TECNICA" && edicion?.situacion === "FINALIZADA") {
      return { ok: false, mensaje: "La parada está finalizada: es solo lectura para Mesa técnica." };
    }
    const minimo = await minJugadoresParaAprobar();
    if (e.aprobados.length < minimo) {
      return { ok: false, mensaje: `Faltan ${minimo - e.aprobados.length} jugador(es) aprobado(s) para llegar al mínimo de ${minimo}.` };
    }

    const maxAntes = (await db.equipo.aggregate({ _max: { id: true } }))._max.id ?? 0;
    const fd = new FormData();
    if (e.empresaId) fd.set("empresaId", e.empresaId);
    const aprobada = await aprobarPreinscripcion(e.preinscripcionId, null, fd);
    if (!aprobada.ok) return aprobada;

    const fresca = await db.preinscripcion.findUnique({ where: { id: e.preinscripcionId }, select: { empresaId: true } });
    const creados = await db.equipo.findMany({
      where: { edicionId: pre.edicionId, empresaId: fresca?.empresaId ?? -1, id: { gt: maxAntes } },
      select: { id: true, sufijo: true, categoria: { select: { codigo: true } }, empresa: { select: { nombre: true, marca: true } } },
    });
    if (creados.length > 0) {
      await db.jugador.deleteMany({ where: { equipoId: { in: creados.map((c) => c.id) }, cedula: { notIn: e.aprobados } } });
    }
    await registrar(sesion, "preinscripcion.revision", "Preinscripcion", e.preinscripcionId, {
      aprobados: e.aprobados.length,
      rechazados: e.rechazados.map((j) => ({ nombre: j.nombre, nota: j.nota })),
    });

    const credenciales: CredencialGenerada[] = [];
    const fallos: string[] = [];
    for (const c of creados) {
      const nombre = nombreEquipo(c);
      const cred = await crearCredencialEquipo({ equipoId: c.id, equipo: nombre, categoria: c.categoria.codigo, empresa: c.empresa.nombre, marca: c.empresa.marca, sufijo: c.sufijo });
      if (cred.ok) credenciales.push(cred.credencial);
      else fallos.push(`${nombre}: ${cred.mensaje}`);
    }
    // La clave viaja solo en esta respuesta: no se guarda ni se registra.
    return { ok: true, mensaje: fallos.length ? `Equipo aprobado. Faltó generar credenciales: ${fallos.join("; ")}` : "Equipo aprobado. Se generaron sus credenciales.", credenciales } as Resultado & { credenciales: CredencialGenerada[] };
  });
  return r as ResultadoConClaves;
}

export async function devolverConNota(preinscripcionId: number, nota: string): Promise<Resultado> {
  const fd = new FormData();
  fd.set("nota", nota);
  return devolverPreinscripcion(preinscripcionId, null, fd);
}
