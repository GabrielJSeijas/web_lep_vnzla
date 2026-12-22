import "server-only";
import type { Rol, RondaEliminatoria } from "@prisma/client";
import type { AvisoCierre, BloqueoCierre, ResumenCierre } from "@/lib/fase3/contratos";
import { db } from "../../db";
import { registrar } from "../../services/auditoria";
import { registrarEventoPartido } from "../../services/eventos";
import { obtenerGrillaPublicada } from "../jornadas";

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export type PartidoPodioEntrada = {
  categoriaId: number;
  ronda: RondaEliminatoria | null;
  localId: number | null;
  visitanteId: number | null;
  ganadorId: number | null;
};

/**
 * Calcula los puestos del podio (1.º, 2.º, 3.º y 4.º) por categoría a partir de
 * `FINAL` y `TERCER_PUESTO` resueltos.
 */
export function calcularPodioDesdeEliminatorias(
  partidos: PartidoPodioEntrada[],
): { equipoId: number; posicionFinal: 1 | 2 | 3 | 4 }[] {
  const resultado: { equipoId: number; posicionFinal: 1 | 2 | 3 | 4 }[] = [];
  const porCategoria = new Map<number, PartidoPodioEntrada[]>();
  for (const p of partidos) {
    if (!p.ganadorId || (p.ronda !== "FINAL" && p.ronda !== "TERCER_PUESTO")) continue;
    const lista = porCategoria.get(p.categoriaId) ?? [];
    lista.push(p);
    porCategoria.set(p.categoriaId, lista);
  }

  for (const [, lista] of porCategoria) {
    const final = lista.find((p) => p.ronda === "FINAL");
    if (final?.ganadorId) {
      resultado.push({ equipoId: final.ganadorId, posicionFinal: 1 });
      const segundo = final.localId === final.ganadorId ? final.visitanteId : final.localId;
      if (segundo && segundo !== final.ganadorId) {
        resultado.push({ equipoId: segundo, posicionFinal: 2 });
      }
    }
    const tercer = lista.find((p) => p.ronda === "TERCER_PUESTO");
    if (tercer?.ganadorId) {
      resultado.push({ equipoId: tercer.ganadorId, posicionFinal: 3 });
      const cuarto = tercer.localId === tercer.ganadorId ? tercer.visitanteId : tercer.localId;
      if (cuarto && cuarto !== tercer.ganadorId) {
        resultado.push({ equipoId: cuarto, posicionFinal: 4 });
      }
    }
  }

  return resultado;
}

/**
 * Lo que impide o advierte antes de cerrar una edición.
 * Bloquea: partidos vigentes sin resultado. Solo avisa: jornadas sin publicar y categorías sin podio completo.
 */
export async function obtenerResumenCierre(edicionId: number): Promise<ResumenCierre | null> {
  const ed = await db.edicion.findUnique({ where: { id: edicionId }, select: { ciudad: true } });
  if (!ed) return null;
  const [pendientes, aprobados, grilla] = await Promise.all([
    db.partido.count({ where: { edicionId, esVigente: true, situacion: "PROGRAMADO" } }),
    db.equipo.findMany({ where: { edicionId, situacion: "APROBADO" }, select: { categoriaId: true, posicionFinal: true } }),
    obtenerGrillaPublicada(edicionId),
  ]);
  const bloqueos: BloqueoCierre[] = [];
  if (pendientes > 0) {
    bloqueos.push({ clave: "PARTIDOS_PENDIENTES", texto: `Faltan ${plural(pendientes, "partido por cargar", "partidos por cargar")}. Cárgalos o anúlalos antes de finalizar.` });
  }
  const avisos: AvisoCierre[] = [];
  if (!grilla) avisos.push({ clave: "SIN_GRILLA_PUBLICADA", texto: "Las jornadas no se publicaron." });
  const categorias = new Set(aprobados.map((e) => e.categoriaId));
  const sinCampeon = [...categorias].filter((c) => !aprobados.some((e) => e.categoriaId === c && e.posicionFinal === 1));
  if (sinCampeon.length > 0) {
    avisos.push({ clave: "PODIO_INCOMPLETO", texto: `${plural(sinCampeon.length, "categoría no tiene", "categorías no tienen")} campeón marcado. Se calculará desde la Final o se marca en Equipos.` });
  }
  return { edicionId, ciudad: ed.ciudad, bloqueos, avisos };
}

/**
 * Cierre atómico de edición (Fase 3 / E6):
 * 1. Verifica que no existan bloqueos (partidos `PROGRAMADO`).
 * 2. Calcula y guarda el podio (`Equipo.posicionFinal`) desde `FINAL` y `TERCER_PUESTO`.
 * 3. Pasa la edición a `FINALIZADA` con `cerradaEn`, `cerradaPor` y `snapshotCierre`.
 * 4. Registra el cierre en `EventoPartido` y `Auditoria`.
 */
export async function cerrarEdicionAtomico(params: {
  edicionId: number;
  actor: { id: number; usuario: string; rol: Rol };
  motivo?: string;
}): Promise<{ ok: true; podiosActualizados: number } | { ok: false; error: string }> {
  const resumen = await obtenerResumenCierre(params.edicionId);
  if (!resumen) return { ok: false, error: "La edición no existe." };
  if (resumen.bloqueos.length > 0) {
    return { ok: false, error: resumen.bloqueos.map((b) => b.texto).join(" ") };
  }

  const cerradaEn = new Date();

  const podiosActualizados = await db.$transaction(async (tx) => {
    const ed = await tx.edicion.findUnique({ where: { id: params.edicionId }, select: { situacion: true } });
    const elim = await tx.partido.findMany({
      where: {
        edicionId: params.edicionId,
        esVigente: true,
        ronda: { in: ["FINAL", "TERCER_PUESTO"] },
        ganadorId: { not: null },
      },
      select: { categoriaId: true, ronda: true, localId: true, visitanteId: true, ganadorId: true },
    });

    const puestos = calcularPodioDesdeEliminatorias(elim);
    for (const p of puestos) {
      await tx.equipo.update({
        where: { id: p.equipoId },
        data: { posicionFinal: p.posicionFinal },
      });
    }

    const totalJugados = await tx.partido.count({
      where: { edicionId: params.edicionId, esVigente: true, situacion: { in: ["JUGADO", "WO"] } },
    });

    const snapshotCierre = {
      cerradaEn: cerradaEn.toISOString(),
      cerradaPor: params.actor.usuario,
      partidosJugados: totalJugados,
      podios: puestos,
      avisos: resumen.avisos.map((a) => a.clave),
    };

    await tx.edicion.update({
      where: { id: params.edicionId },
      data: {
        situacion: "FINALIZADA",
        cerradaEn,
        cerradaPor: params.actor.usuario,
        snapshotCierre,
      },
    });

    await registrarEventoPartido(tx, {
      edicionId: params.edicionId,
      partidoId: null,
      tipo: "CAMBIO_FASE_EDICION",
      usuarioId: params.actor.id,
      usuario: params.actor.usuario,
      motivo: params.motivo?.trim() || "Cierre oficial de edición",
      valorAnterior: { situacion: ed?.situacion ?? "EN_JUEGO" },
      valorNuevo: { situacion: "FINALIZADA", podiosActualizados: puestos.length, partidosJugados: totalJugados },
    });

    await registrar(
      params.actor,
      "edicion.finalizar",
      "Edicion",
      params.edicionId,
      { podiosActualizados: puestos.length, partidosJugados: totalJugados },
      tx,
    );

    return puestos.length;
  });

  return { ok: true, podiosActualizados };
}
