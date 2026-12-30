"use server";

import "server-only";
import { TAGS } from "@/lib/tags";
import type { Resultado } from "@/lib/resultado";
import { esquemaUsuario } from "@/lib/schemas";
import { db } from "../../db";
import { hashearClave } from "../../auth/login";
import { resolverReglasPorPosicion } from "../../adapters/armar-torneo/resolver";
import { cupoLleno } from "../../services/cupo";
import { puedeEditarEdicion } from "../../services/ediciones-fase";
import { necesitaPromoverPrimero, siguienteSufijo } from "../../services/empresas";
import { registrarEventoPartido } from "../../services/eventos";
import { registrar } from "../../services/auditoria";
import { accion, formAObjeto, invalidar, MENSAJE_GUARDADO, validar } from "./base";

const PANEL = ["ADMIN", "MESA_TECNICA"] as const;

function tagsDeEquipo(edicionId: number) {
  return [TAGS.ediciones, TAGS.empresas, TAGS.portada, TAGS.partidos, TAGS.edicion(edicionId), TAGS.tabla(edicionId)];
}

export async function editarEquipo(id: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const equipo = await db.equipo.findUnique({ where: { id }, select: { edicionId: true, categoriaId: true, empresaId: true } });
    if (!equipo) return { ok: false, mensaje: "No encontramos ese equipo." };

    const sufijo = String(fd.get("sufijo") ?? "").trim().toUpperCase();
    if (!/^[A-H]?$/.test(sufijo)) return { ok: false, errores: { sufijo: "Usa una letra de la A a la H, o déjalo en blanco" } };
    const pos = String(fd.get("posicionFinal") ?? "");
    const posicionFinal = pos ? Number(pos) : null;
    if (posicionFinal !== null && ![1, 2, 3].includes(posicionFinal)) {
      return { ok: false, errores: { posicionFinal: "Solo 1, 2 o 3" } };
    }
    const choque = await db.equipo.findFirst({
      where: { edicionId: equipo.edicionId, categoriaId: equipo.categoriaId, empresaId: equipo.empresaId, sufijo, NOT: { id } },
      select: { id: true },
    });
    if (choque) return { ok: false, errores: { sufijo: "Esa empresa ya tiene un equipo con esa letra en la categoría" } };

    const tieneMarca = fd.has("marca");
    const marcaRaw = String(fd.get("marca") ?? "").trim();
    if (marcaRaw.length > 120) {
      return { ok: false, errores: { marca: "El nombre del equipo es demasiado largo" } };
    }
    const marca = marcaRaw || null;

    await db.$transaction(async (tx) => {
      await tx.equipo.update({
        where: { id },
        data: { sufijo, capitan: String(fd.get("capitan") ?? "").trim() || null, posicionFinal },
      });
      if (tieneMarca) {
        await tx.empresa.update({
          where: { id: equipo.empresaId },
          data: { marca },
        });
      }
      await registrar(sesion, "equipo.editar", "Equipo", id, tieneMarca ? { actualizoMarca: true } : undefined, tx);
    });
    invalidar(...tagsDeEquipo(equipo.edicionId));
    return MENSAJE_GUARDADO;
  });
}

/**
 * Retirar equipo de forma atómica (exige motivo obligatorio):
 * marca `RETIRADO`, anula partidos `PROGRAMADO` (nunca los borra),
 * y emite ticket inmutable `RETIRO_EQUIPO` en `EventoPartido` + `Auditoria`.
 *
 * Nota para futuras altas desde el portal `/equipo/nomina`: deben fijar explícitamente
 * `estado: "PENDIENTE"` en `Jugador` (el `@default(APROBADO)` solo resguarda registros existentes).
 */
export async function retirarEquipo(id: number, motivo = ""): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const motivoLimpio = motivo.trim();
    if (!motivoLimpio) {
      return { ok: false, errores: { motivo: "Escribe el motivo" }, mensaje: "El motivo es obligatorio para retirar un equipo." };
    }
    const equipo = await db.equipo.findUnique({
      where: { id },
      select: {
        edicionId: true,
        categoriaId: true,
        situacion: true,
        edicion: { select: { situacion: true } },
      },
    });
    if (!equipo) return { ok: false, mensaje: "No encontramos ese equipo." };
    if (!puedeEditarEdicion(sesion.rol, equipo.edicion.situacion)) {
      return { ok: false, mensaje: "La parada está finalizada: es solo lectura para Mesa técnica." };
    }
    if (equipo.situacion === "RETIRADO") return { ok: true, mensaje: "Ya estaba retirado." };

    const partidosWO = await db.$transaction(async (tx) => {
      await tx.equipo.update({ where: { id }, data: { situacion: "RETIRADO" } });

      // Solo partidos PROGRAMADO de fase GRUPOS con ambos equipos fijos (sin reglas por
      // posición ni rondas eliminatorias: semifinales, 3.º/4.º o final).
      const pendientesFijos = await tx.partido.findMany({
        where: {
          edicionId: equipo.edicionId,
          esVigente: true,
          situacion: "PROGRAMADO",
          fase: "GRUPOS",
          ronda: null,
          reglaLocal: null,
          reglaVisitante: null,
          OR: [{ localId: id }, { visitanteId: id }],
        },
        select: { id: true, localId: true, visitanteId: true, etiqueta: true },
      });

      let convertidos = 0;
      for (const m of pendientesFijos) {
        if (m.etiqueta === "TIEBREAK_DESEMPATE") continue;
        if (m.localId === null || m.visitanteId === null) continue;
        const rivalId = m.localId === id ? m.visitanteId : m.localId;
        if (rivalId === id) continue;
        await tx.partido.update({
          where: { id: m.id },
          data: { situacion: "WO", ganadorId: rivalId },
        });
        convertidos++;
      }

      await registrarEventoPartido(tx, {
        edicionId: equipo.edicionId,
        categoriaId: equipo.categoriaId,
        partidoId: null,
        tipo: "RETIRO_EQUIPO",
        version: 1,
        usuarioId: sesion.id,
        usuario: sesion.usuario,
        motivo: motivoLimpio,
        valorAnterior: { situacion: equipo.situacion, equipoId: id },
        valorNuevo: { situacion: "RETIRADO", equipoId: id, partidosWO: convertidos },
      });
      await registrar(sesion, "equipo.retirar", "Equipo", id, { partidosWO: convertidos, motivo: motivoLimpio }, tx);
      return convertidos;
    });

    // Recalcular cualquier partido dependiente de posición usando la tabla actualizada (sin el retirado).
    await resolverReglasPorPosicion(equipo.edicionId, equipo.categoriaId);

    invalidar(...tagsDeEquipo(equipo.edicionId));
    return {
      ok: true,
      mensaje: `Equipo retirado de la tabla. Resultados previos conservados. Partidos pendientes pasados a W.O.: ${partidosWO}.`,
    };
  });
}

export async function crearUsuarioEquipo(equipoId: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const equipo = await db.equipo.findUnique({ where: { id: equipoId }, select: { usuarioId: true } });
    if (!equipo) return { ok: false, mensaje: "No encontramos ese equipo." };
    if (equipo.usuarioId) return { ok: false, mensaje: "Este equipo ya tiene usuario." };

    const v = validar(esquemaUsuario, { ...formAObjeto(fd), rol: "EQUIPO" });
    if (!v.ok) return v.resultado;
    if (await db.usuario.findUnique({ where: { usuario: v.datos.usuario }, select: { id: true } })) {
      return { ok: false, errores: { usuario: "Ese usuario ya existe" } };
    }
    const passwordHash = await hashearClave(v.datos.clave);
    const usuario = await db.$transaction(async (tx) => {
      const u = await tx.usuario.create({
        data: { usuario: v.datos.usuario, passwordHash, rol: "EQUIPO", correo: v.datos.correo || null },
      });
      await tx.equipo.update({ where: { id: equipoId }, data: { usuarioId: u.id } });
      await registrar(sesion, "equipo.crearUsuario", "Equipo", equipoId, { usuario: u.usuario }, tx);
      return u;
    });
    invalidar();
    return { ok: true, mensaje: `Usuario ${usuario.usuario} creado.` };
  });
}

/**
 * Asignación manual (sin inscripción): empresa existente o nueva, un equipo
 * en una categoría de la edición, y opcionalmente su credencial. Respeta el
 * cupo y las categorías de la edición, y calcula la letra A/B/C igual que al
 * aprobar una inscripción.
 */
export async function asignarEquipoManual(_prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const edicionId = Number(fd.get("edicionId"));
    const categoriaId = Number(fd.get("categoriaId"));
    const eleccion = String(fd.get("empresaId") ?? "");
    const nombreNuevo = String(fd.get("empresaNueva") ?? "").trim();
    if (!edicionId || !categoriaId) return { ok: false, mensaje: "Elige la edición y la categoría." };
    if (!eleccion && !nombreNuevo) return { ok: false, mensaje: "Elige una empresa o escribe el nombre de una nueva." };

    const [edicion, aprobados, enEdicion] = await Promise.all([
      db.edicion.findUnique({ where: { id: edicionId }, select: { cupoEquipos: true } }),
      db.equipo.count({ where: { edicionId, situacion: "APROBADO" } }),
      db.edicionCategoria.findUnique({ where: { edicionId_categoriaId: { edicionId, categoriaId } }, select: { categoriaId: true } }),
    ]);
    if (!edicion) return { ok: false, mensaje: "No encontramos esa edición." };
    if (!enEdicion) return { ok: false, mensaje: "Esa categoría no está en la edición." };
    if (cupoLleno(edicion.cupoEquipos, aprobados)) {
      return { ok: false, mensaje: "El cupo de esta edición está completo." };
    }

    const usuario = String(fd.get("usuario") ?? "").trim().toLowerCase();
    const clave = String(fd.get("clave") ?? "");
    let credencial: { usuario: string; clave: string; correo?: string } | null = null;
    if (usuario || clave) {
      const v = validar(esquemaUsuario, { usuario, clave, rol: "EQUIPO" });
      if (!v.ok) return v.resultado;
      if (await db.usuario.findUnique({ where: { usuario: v.datos.usuario }, select: { id: true } })) {
        return { ok: false, errores: { usuario: "Ese usuario ya existe" } };
      }
      credencial = { usuario: v.datos.usuario, clave: v.datos.clave };
    }
    const passwordHash = credencial ? await hashearClave(credencial.clave) : null;

    const resultado = await db.$transaction(async (tx) => {
      let empresaId: number;
      if (eleccion && eleccion !== "nueva") {
        empresaId = Number(eleccion);
        if (!(await tx.empresa.findUnique({ where: { id: empresaId }, select: { id: true } }))) return "La empresa elegida no existe.";
      } else {
        empresaId = (await tx.empresa.create({ data: { nombre: nombreNuevo, marca: String(fd.get("marca") ?? "").trim() || null, sector: "Otro" } })).id;
      }
      const previos = await tx.equipo.findMany({
        where: { edicionId, categoriaId, empresaId, situacion: { not: "RETIRADO" } },
        select: { id: true, sufijo: true },
      });
      const sufijos = previos.map((p) => p.sufijo);
      if (necesitaPromoverPrimero(sufijos)) await tx.equipo.update({ where: { id: previos[0].id }, data: { sufijo: "A" } });
      const equipo = await tx.equipo.create({
        data: { empresaId, edicionId, categoriaId, sufijo: siguienteSufijo(sufijos), situacion: "APROBADO" },
      });
      if (credencial && passwordHash) {
        const u = await tx.usuario.create({ data: { usuario: credencial.usuario, passwordHash, rol: "EQUIPO" } });
        await tx.equipo.update({ where: { id: equipo.id }, data: { usuarioId: u.id } });
      }
      await registrar(sesion, "equipo.asignarManual", "Equipo", equipo.id, { empresaId, edicionId, categoriaId, conUsuario: Boolean(credencial) }, tx);
      return null;
    });
    if (resultado) return { ok: false, mensaje: resultado };
    invalidar(...tagsDeEquipo(edicionId));
    return { ok: true, mensaje: credencial ? "Equipo asignado con su usuario." : "Equipo asignado." };
  });
}
