"use server";

import "server-only";
import { TAGS } from "@/lib/tags";
import type { Resultado } from "@/lib/resultado";
import { esquemaPartido } from "@/lib/schemas";
import { db } from "../../db";
import { MARCADOR_WO } from "../../services/standings";
import { validarMarcador } from "../../services/marcador";
import { registrar } from "../../services/auditoria";
import { accion, formAObjeto, invalidar, MENSAJE_GUARDADO, validar } from "./base";

const PANEL = ["ADMIN", "MESA_TECNICA"] as const;

const tagsDePartido = (edicionId: number) => [
  TAGS.partidos, TAGS.portada, TAGS.edicion(edicionId), TAGS.tabla(edicionId),
];

/** id = 0 programa un partido nuevo; si no, reprograma uno que aún no se juega. */
export async function guardarPartido(id: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const v = validar(esquemaPartido, { ...formAObjeto(fd), esFinal: fd.get("esFinal") === "on" });
    if (!v.ok) return v.resultado;
    const p = v.datos;

    // Los dos equipos deben ser de esta edición y categoría, y estar aprobados.
    const equipos = await db.equipo.findMany({
      where: { id: { in: [p.localId, p.visitanteId] }, edicionId: p.edicionId, categoriaId: p.categoriaId, situacion: "APROBADO" },
      select: { id: true },
    });
    if (equipos.length !== 2) {
      return { ok: false, mensaje: "Los dos equipos tienen que ser de esta edición y categoría, y estar aprobados." };
    }

    const mismoMomento = { edicionId: p.edicionId, fecha: p.fecha, hora: p.hora, situacion: { not: "ANULADO" as const }, NOT: id ? { id } : undefined };
    if (await db.partido.findFirst({ where: { ...mismoMomento, cancha: p.cancha }, select: { id: true } })) {
      return { ok: false, errores: { cancha: "Esa cancha ya tiene un partido a esa hora" } };
    }
    if (
      await db.partido.findFirst({
        where: { ...mismoMomento, OR: [{ localId: { in: [p.localId, p.visitanteId] } }, { visitanteId: { in: [p.localId, p.visitanteId] } }] },
        select: { id: true },
      })
    ) {
      return { ok: false, mensaje: "Uno de los equipos ya juega a esa hora." };
    }

    if (id) {
      const actual = await db.partido.findUnique({ where: { id }, select: { situacion: true } });
      if (actual?.situacion !== "PROGRAMADO") return { ok: false, mensaje: "Solo se reprograman partidos pendientes." };
    }
    const partido = id
      ? await db.partido.update({ where: { id }, data: p })
      : await db.partido.create({ data: p });
    await registrar(sesion, id ? "partido.reprogramar" : "partido.programar", "Partido", partido.id);
    invalidar(...tagsDePartido(p.edicionId));
    return MENSAJE_GUARDADO;
  });
}

/** Carga o corrige un marcador: valida las reglas del pádel y calcula el ganador. */
export async function cargarResultado(partidoId: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const partido = await db.partido.findUnique({
      where: { id: partidoId },
      select: { edicionId: true, situacion: true },
    });
    if (!partido) return { ok: false, mensaje: "No encontramos ese partido." };
    if (partido.situacion === "ANULADO") return { ok: false, mensaje: "El partido está anulado. Restáuralo primero." };

    const numero = (k: string) => {
      const t = String(fd.get(k) ?? "").trim();
      return t === "" ? null : Number(t);
    };
    const sets: { local: number; visitante: number }[] = [];
    for (const n of [1, 2, 3]) {
      const l = numero(`s${n}l`);
      const v = numero(`s${n}v`);
      if (l === null && v === null) continue;
      if (l === null || v === null || Number.isNaN(l) || Number.isNaN(v)) {
        return { ok: false, mensaje: `Completa los dos lados del ${n === 3 ? "super tie-break" : `set ${n}`}.` };
      }
      sets.push({ local: l, visitante: v });
    }
    const r = validarMarcador(sets);
    if (!r.ok) return { ok: false, mensaje: r.error };

    const p = await db.partido.findUniqueOrThrow({ where: { id: partidoId }, select: { localId: true, visitanteId: true } });
    const ganadorId = r.ganador === "local" ? p.localId : p.visitanteId;

    await db.$transaction(async (tx) => {
      await tx.partidoSet.deleteMany({ where: { partidoId } });
      await tx.partidoSet.createMany({
        data: sets.map((s, i) => ({
          partidoId, numero: i + 1, juegosLocal: s.local, juegosVisitante: s.visitante, superTiebreak: i === 2,
        })),
      });
      await tx.partido.update({ where: { id: partidoId }, data: { situacion: "JUGADO", ganadorId } });
      await registrar(
        sesion,
        partido.situacion === "PROGRAMADO" ? "partido.resultado" : "partido.corregir",
        "Partido", partidoId, { sets: sets.map((s) => `${s.local}-${s.visitante}`).join(" ") }, tx,
      );
    });
    invalidar(...tagsDePartido(partido.edicionId));
    return { ok: true, mensaje: partido.situacion === "PROGRAMADO" ? "Resultado guardado." : "Marcador corregido." };
  });
}

/** Anular nunca borra: el partido queda tachado y fuera de la tabla. */
export async function anularPartido(partidoId: number): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const p = await db.partido.findUnique({ where: { id: partidoId }, select: { edicionId: true } });
    if (!p) return { ok: false, mensaje: "No encontramos ese partido." };
    await db.partido.update({ where: { id: partidoId }, data: { situacion: "ANULADO", ganadorId: null } });
    await registrar(sesion, "partido.anular", "Partido", partidoId);
    invalidar(...tagsDePartido(p.edicionId));
    return { ok: true, mensaje: "Partido anulado." };
  });
}

export async function restaurarPartido(partidoId: number): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const p = await db.partido.findUnique({ where: { id: partidoId }, select: { edicionId: true, situacion: true } });
    if (!p) return { ok: false, mensaje: "No encontramos ese partido." };
    if (p.situacion !== "ANULADO") return { ok: true, mensaje: "El partido no está anulado." };
    await db.partido.update({ where: { id: partidoId }, data: { situacion: "PROGRAMADO" } });
    await registrar(sesion, "partido.restaurar", "Partido", partidoId);
    invalidar(...tagsDePartido(p.edicionId));
    return { ok: true, mensaje: "Partido restaurado como pendiente." };
  });
}

/** W.O.: gana quien se presentó, con el marcador técnico configurado en standings. */
export async function registrarWO(partidoId: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const p = await db.partido.findUnique({
      where: { id: partidoId },
      select: { edicionId: true, localId: true, visitanteId: true, situacion: true },
    });
    if (!p) return { ok: false, mensaje: "No encontramos ese partido." };
    if (p.situacion === "ANULADO") return { ok: false, mensaje: "El partido está anulado. Restáuralo primero." };
    const presente = Number(fd.get("presenteId"));
    if (presente !== p.localId && presente !== p.visitanteId) {
      return { ok: false, mensaje: "Elige qué equipo se presentó." };
    }
    await db.$transaction(async (tx) => {
      await tx.partidoSet.deleteMany({ where: { partidoId } });
      await tx.partido.update({ where: { id: partidoId }, data: { situacion: "WO", ganadorId: presente } });
      await registrar(sesion, "partido.wo", "Partido", partidoId, { presente, marcador: MARCADOR_WO }, tx);
    });
    invalidar(...tagsDePartido(p.edicionId));
    return { ok: true, mensaje: "W.O. registrado." };
  });
}
