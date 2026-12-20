"use server";

import "server-only";
import type { Resultado } from "@/lib/resultado";
import { esquemaMinJugadores } from "@/lib/schemas";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import { registrar } from "../../services/auditoria";
import { accion, invalidar } from "./base";

const ETAPAS = ["PRE_LEP", "IN_SEASON", "POST_LEP"] as const;

/** Etapa de la web: Mesa Técnica y ADMIN. */
export async function guardarEtapa(_prev: Resultado | null, fd: FormData) {
  return accion(["ADMIN", "MESA_TECNICA"], async (sesion) => {
    const etapa = String(fd.get("etapa") ?? "");
    if (!(ETAPAS as readonly string[]).includes(etapa)) return { ok: false, mensaje: "Elige una etapa." };
    const antes = await db.configuracionWeb.findUnique({ where: { id: 1 }, select: { etapa: true } });
    await db.configuracionWeb.upsert({
      where: { id: 1 },
      update: { etapa: etapa as (typeof ETAPAS)[number], actualizadoPor: sesion.usuario },
      create: { id: 1, etapa: etapa as (typeof ETAPAS)[number], actualizadoPor: sesion.usuario },
    });
    await registrar(sesion, "configuracion.etapa", "ConfiguracionWeb", 1, { de: antes?.etapa ?? "PRE_LEP", a: etapa });
    invalidar(TAGS.config, TAGS.portada, TAGS.ediciones);
    return { ok: true, mensaje: "Etapa actualizada." };
  });
}

/** Visibilidad de tablas y resultados: solo ADMIN. */
export async function guardarVisibilidad(_prev: Resultado | null, fd: FormData) {
  return accion(["ADMIN"], async (sesion) => {
    const v = String(fd.get("visibilidad") ?? "");
    if (v !== "publico" && v !== "privado") return { ok: false, mensaje: "Elige una opción." };
    const resultadosPublicos = v === "publico";
    await db.configuracionWeb.upsert({
      where: { id: 1 },
      update: { resultadosPublicos, actualizadoPor: sesion.usuario },
      create: { id: 1, resultadosPublicos, actualizadoPor: sesion.usuario },
    });
    await registrar(sesion, "configuracion.visibilidad", "ConfiguracionWeb", 1, { resultadosPublicos });
    invalidar(TAGS.config, TAGS.portada, TAGS.ediciones, TAGS.partidos);
    return { ok: true, mensaje: resultadosPublicos ? "Las tablas y resultados ahora son públicos." : "Las tablas y resultados ahora son solo para equipos." };
  });
}

/** Mínimo global de jugadores aprobados para aprobar una inscripción (no retroactivo): solo ADMIN. */
export async function guardarMinJugadoresParaAprobar(minimo: number): Promise<Resultado> {
  return accion(["ADMIN"], async (sesion) => {
    const v = esquemaMinJugadores.safeParse({ minJugadoresParaAprobar: minimo });
    if (!v.success) {
      return { ok: false, mensaje: "El mínimo debe ser un número entero desde 0." };
    }
    const valor = v.data.minJugadoresParaAprobar;
    const antes = await db.configuracionWeb.findUnique({
      where: { id: 1 },
      select: { minJugadoresParaAprobar: true },
    });
    await db.configuracionWeb.upsert({
      where: { id: 1 },
      update: { minJugadoresParaAprobar: valor, actualizadoPor: sesion.usuario },
      create: { id: 1, minJugadoresParaAprobar: valor, actualizadoPor: sesion.usuario },
    });
    await registrar(sesion, "configuracion.minJugadores", "ConfiguracionWeb", 1, {
      de: antes?.minJugadoresParaAprobar ?? 0,
      a: valor,
    });
    invalidar(TAGS.config);
    return {
      ok: true,
      mensaje: valor === 0
        ? "Sin mínimo de jugadores para aprobar inscripciones."
        : `Mínimo actualizado a ${valor} jugador(es) aprobado(s).`,
    };
  });
}
