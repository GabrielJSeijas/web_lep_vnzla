"use server";

import "server-only";
import { z } from "zod";
import type { Resultado } from "@/lib/resultado";
import { esquemaJugador } from "@/lib/schemas";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import { encontrarParecidas, necesitaPromoverPrimero, normalizarNombre, siguienteSufijo } from "../../services/empresas";
import { registrar } from "../../services/auditoria";
import { accion, invalidar } from "./base";

const PANEL = ["ADMIN", "MESA_TECNICA"] as const;
const listaJugadores = z.array(esquemaJugador);

/**
 * Aprueba una preinscripción en una sola transacción: empresa (nueva o
 * reutilizada), un equipo por categoría con sufijo A/B/C automático y sus
 * jugadores. `empresaId` del formulario: «nueva» o el id de una existente.
 */
export async function aprobarPreinscripcion(id: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const eleccion = String(fd.get("empresaId") ?? "");
    const pre = await db.preinscripcion.findUnique({ where: { id } });
    if (!pre) return { ok: false, mensaje: "No encontramos esa preinscripción." };
    if (pre.situacion === "APROBADA") return { ok: false, mensaje: "Esta preinscripción ya está aprobada." };

    const empresas = await db.empresa.findMany({ select: { id: true, nombre: true, marca: true } });
    const parecidas = encontrarParecidas(pre.empresa, pre.marca, empresas);
    const exacta = parecidas.find((e) => normalizarNombre(e.nombre) === normalizarNombre(pre.empresa));

    // Hay coincidencias y nadie eligió: se pide decidir antes de crear un duplicado.
    if (!eleccion && parecidas.length > 0 && !exacta) {
      return { ok: false, mensaje: "Hay empresas parecidas. Elige una de la lista o marca «Crear empresa nueva»." };
    }
    const reutilizar =
      eleccion && eleccion !== "nueva" ? Number(eleccion) : !eleccion && exacta ? exacta.id : null;
    if (reutilizar !== null && !empresas.some((e) => e.id === reutilizar)) {
      return { ok: false, mensaje: "La empresa elegida no existe." };
    }

    const jugadores = listaJugadores.safeParse(pre.jugadores ?? []);
    const categorias = await db.categoria.findMany({ where: { codigo: { in: pre.categorias } }, select: { id: true, codigo: true } });
    if (categorias.length === 0) return { ok: false, mensaje: "La preinscripción no tiene categorías válidas." };

    const equiposCreados = await db.$transaction(async (tx) => {
      const empresaId =
        reutilizar ??
        (
          await tx.empresa.create({
            data: {
              nombre: pre.empresa,
              marca: pre.marca,
              sector: pre.sector,
              contacto: pre.contacto,
              whatsapp: pre.whatsapp,
              correo: pre.correo,
            },
          })
        ).id;

      const creados: { id: number; codigo: string }[] = [];
      for (const cat of categorias) {
        const previos = await tx.equipo.findMany({
          where: { edicionId: pre.edicionId, categoriaId: cat.id, empresaId, situacion: { not: "RETIRADO" } },
          select: { id: true, sufijo: true },
        });
        const sufijos = previos.map((p) => p.sufijo);
        if (necesitaPromoverPrimero(sufijos)) {
          await tx.equipo.update({ where: { id: previos[0].id }, data: { sufijo: "A" } });
        }
        const sufijo = siguienteSufijo(sufijos);
        const equipo = await tx.equipo.create({
          data: { empresaId, edicionId: pre.edicionId, categoriaId: cat.id, sufijo, capitan: pre.contacto, situacion: "APROBADO" },
        });
        creados.push({ id: equipo.id, codigo: cat.codigo });
      }

      if (jugadores.success) {
        for (const j of jugadores.data) {
          // Cada jugador va al equipo de su categoría; si no hay, al primero.
          const destino = creados.find((c) => c.codigo === j.categoria) ?? creados[0];
          const declarada = categorias.find((c) => c.codigo === j.categoria);
          await tx.jugador.create({
            data: {
              equipoId: destino.id,
              nombre: j.nombre,
              cedula: j.cedula,
              posicion: j.posicion,
              categoriaDeclaradaId: declarada?.id ?? null,
            },
          });
        }
      }

      await tx.preinscripcion.update({
        where: { id },
        data: { situacion: "APROBADA", empresaId, revisadaEn: new Date(), nota: null },
      });
      await registrar(sesion, "preinscripcion.aprobar", "Preinscripcion", id, { empresaId, equipos: creados.length }, tx);
      return creados;
    });

    invalidar(TAGS.ediciones, TAGS.empresas, TAGS.portada, TAGS.edicion(pre.edicionId), TAGS.tabla(pre.edicionId));
    return { ok: true, mensaje: `Aprobada. Se crearon ${equiposCreados.length} equipo(s).` };
  });
}

export async function devolverPreinscripcion(id: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const nota = String(fd.get("nota") ?? "").trim();
    if (nota.length < 3) return { ok: false, errores: { nota: "Escribe qué hay que corregir" } };
    const pre = await db.preinscripcion.findUnique({ where: { id }, select: { situacion: true } });
    if (!pre) return { ok: false, mensaje: "No encontramos esa preinscripción." };
    if (pre.situacion === "APROBADA") return { ok: false, mensaje: "Ya está aprobada: no se puede devolver." };
    await db.preinscripcion.update({ where: { id }, data: { situacion: "DEVUELTA", nota, revisadaEn: new Date() } });
    await registrar(sesion, "preinscripcion.devolver", "Preinscripcion", id, { nota });
    invalidar();
    return { ok: true, mensaje: "Devuelta con tu nota." };
  });
}
