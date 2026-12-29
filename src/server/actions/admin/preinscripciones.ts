"use server";

import "server-only";
import { z } from "zod";
import { claveAleatoria, usuarioSugerido } from "@/lib/admin/credenciales";
import { nombreEquipo } from "@/lib/formato";
import type { Resultado } from "@/lib/resultado";
import { esquemaJugadorV2 } from "@/lib/schemas";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import { hashearClave } from "../../auth/login";
import { puedeEditarEdicion } from "../../services/ediciones-fase";
import { encontrarParecidas, necesitaPromoverPrimero, normalizarNombre, siguienteSufijo } from "../../services/empresas";
import { registrar } from "../../services/auditoria";
import { minimoParaAprobar } from "@/lib/admin/minimos";
import { obtenerMinimosAprobacion } from "../../adapters/panel/minimos";
import { accion, invalidar } from "./base";

const PANEL = ["ADMIN", "MESA_TECNICA"] as const;
const listaJugadores = z.array(esquemaJugadorV2);

/**
 * Aprueba una inscripción en una sola transacción: empresa (nueva o
 * reutilizada), un equipo por categoría con sufijo A/B/C automático y sus
 * jugadores. `empresaId` del formulario: «nueva» o el id de una existente.
 */
export async function aprobarPreinscripcion(id: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const eleccion = String(fd.get("empresaId") ?? "");
    const pre = await db.preinscripcion.findUnique({ where: { id } });
    if (!pre) return { ok: false, mensaje: "No encontramos esa inscripción." };
    if (pre.situacion === "APROBADA") return { ok: false, mensaje: "Esta inscripción ya está aprobada." };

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

    if (pre.equipoId) {
      await db.$transaction(async (tx) => {
        await tx.equipo.update({
          where: { id: pre.equipoId! },
          data: { situacion: "APROBADO" },
        });
        await tx.jugador.updateMany({
          where: { equipoId: pre.equipoId!, estado: "PENDIENTE" },
          data: { estado: "APROBADO" },
        });
        await tx.preinscripcion.update({
          where: { id },
          data: { situacion: "APROBADA", revisadaEn: new Date(), nota: null },
        });
        await registrar(
          sesion,
          "preinscripcion.aprobar",
          "Preinscripcion",
          id,
          { empresaId: pre.empresaId, equipoReutilizadoId: pre.equipoId },
          tx,
        );
      });
      invalidar(TAGS.ediciones, TAGS.empresas, TAGS.portada, TAGS.edicion(pre.edicionId), TAGS.tabla(pre.edicionId));
      return { ok: true, mensaje: "Equipo aprobado. Ya tenía su acceso creado al preinscribirse." };
    }

    const jugadores = listaJugadores.safeParse(pre.jugadores ?? []);
    const categorias = await db.categoria.findMany({ where: { codigo: { in: pre.categorias } }, select: { id: true, codigo: true } });
    if (categorias.length === 0) return { ok: false, mensaje: "La inscripción no tiene categorías válidas." };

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
              apellido: j.apellido,
              cedula: j.cedula || null,
              fechaNacimiento: j.fechaNacimiento ? new Date(`${j.fechaNacimiento}T00:00:00.000Z`) : null,
              celular: j.celular,
              correo: j.correo,
              instagram: j.instagram || null,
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

export type EntradaAprobarAtomica = {
  preinscripcionId: number;
  /** «nueva» o el id de una empresa existente. Vacío si no había parecidas. */
  empresaId?: string;
  /** Cédulas aprobadas jugador por jugador. */
  aprobados: string[];
  /** Jugadores rechazados con motivo opcional (se guardan como RECHAZADO + notaRechazo). */
  rechazados: { cedula?: string; nombre: string; nota: string }[];
  /** true cuando Admin/Mesa confirmó explícitamente aprobar por debajo del mínimo. */
  confirmarBajoMinimo?: boolean;
};

export type CredencialCreada = {
  equipoId: number;
  equipo: string;
  categoria: string;
  usuario: string;
  clave: string;
};

/**
 * Acción ATÓMICA de aprobación con revisión jugador por jugador y credenciales:
 * empresa + equipos + jugadores (APROBADO/RECHAZADO + notaRechazo) + Usuario(EQUIPO) en bcrypt.
 * Si falla cualquier paso, hace rollback completo: nunca queda un equipo aprobado sin acceso.
 * La clave en claro viaja únicamente en la respuesta (nunca se guarda ni se registra en auditoría).
 */
export async function aprobarPreinscripcionConRevisionYCredenciales(
  e: EntradaAprobarAtomica,
): Promise<Resultado & { credenciales?: CredencialCreada[] }> {
  const res = await accion(PANEL, async (sesion) => {
    const pre = await db.preinscripcion.findUnique({ where: { id: e.preinscripcionId } });
    if (!pre) return { ok: false, mensaje: "No encontramos esa inscripción." };
    if (pre.situacion === "APROBADA") return { ok: false, mensaje: "Esta inscripción ya está aprobada." };

    const [edicion, cfg, empresas, categorias] = await Promise.all([
      db.edicion.findUnique({ where: { id: pre.edicionId }, select: { situacion: true, formato: true } }),
      db.configuracionWeb.findUnique({ where: { id: 1 }, select: { minJugadoresParaAprobar: true } }),
      db.empresa.findMany({ select: { id: true, nombre: true, marca: true } }),
      db.categoria.findMany({ where: { codigo: { in: pre.categorias } }, select: { id: true, codigo: true } }),
    ]);
    if (!edicion) return { ok: false, mensaje: "No encontramos la edición de esta inscripción." };
    if (!puedeEditarEdicion(sesion.rol, edicion.situacion)) {
      return { ok: false, mensaje: "La parada está finalizada: es solo lectura para Mesa técnica." };
    }
    // Aviso con confirmación explícita: si faltan jugadores y no se confirmó, pide confirmar.
    const minimo = minimoParaAprobar(await obtenerMinimosAprobacion(), edicion.formato, cfg?.minJugadoresParaAprobar ?? 0);
    const bajoMinimo = e.aprobados.length < minimo;
    if (bajoMinimo && !e.confirmarBajoMinimo) {
      return {
        ok: false,
        mensaje: `El mínimo recomendado es de ${minimo} jugadores aprobados (tiene ${e.aprobados.length}). Confirma si deseas aprobar esta inscripción de todas formas.`,
      };
    }

    const eleccion = String(e.empresaId ?? "");
    const parecidas = encontrarParecidas(pre.empresa, pre.marca, empresas);
    const exacta = parecidas.find((em) => normalizarNombre(em.nombre) === normalizarNombre(pre.empresa));
    if (!eleccion && parecidas.length > 0 && !exacta) {
      return { ok: false, mensaje: "Hay empresas parecidas. Elige una de la lista o marca «Crear empresa nueva»." };
    }
    const reutilizar =
      eleccion && eleccion !== "nueva" ? Number(eleccion) : !eleccion && exacta ? exacta.id : null;
    if (reutilizar !== null && !empresas.some((em) => em.id === reutilizar)) {
      return { ok: false, mensaje: "La empresa elegida no existe." };
    }
    if (categorias.length === 0) return { ok: false, mensaje: "La inscripción no tiene categorías válidas." };

    // Flujo S0b: si ya existe un Equipo PREINSCRITO enlazado, reutilizar equipo, usuario y jugadores vivos.
    if (pre.equipoId) {
      const equipoExistente = await db.equipo.findUnique({
        where: { id: pre.equipoId },
        select: {
          id: true,
          empresaId: true,
          usuarioId: true,
          jugadores: { select: { id: true, nombre: true, cedula: true, estado: true } },
        },
      });
      if (!equipoExistente) {
        return { ok: false, mensaje: "No encontramos el equipo preinscrito enlazado a esta solicitud." };
      }

      const aprobadosSet = new Set(e.aprobados.map((c) => c.trim()).filter(Boolean));
      const rechazadosPorCedula = new Map<string, string>();
      const rechazadosPorNombre = new Map<string, string>();
      for (const r of e.rechazados) {
        if (r.cedula?.trim()) rechazadosPorCedula.set(r.cedula.trim(), r.nota.trim());
        rechazadosPorNombre.set(normalizarNombre(r.nombre), r.nota.trim());
      }

      await db.$transaction(async (tx) => {
        await tx.equipo.update({
          where: { id: equipoExistente.id },
          data: { situacion: "APROBADO" },
        });

        let aprobadosCount = 0;
        let rechazadosCount = 0;
        for (const j of equipoExistente.jugadores) {
          const ced = j.cedula?.trim() ?? "";
          const nomNorm = normalizarNombre(j.nombre);
          const esRechazado = (ced && rechazadosPorCedula.has(ced)) || rechazadosPorNombre.has(nomNorm);
          const esAprobado = ced ? aprobadosSet.has(ced) : false;

          if (esRechazado) {
            const notaRechazo = (ced ? rechazadosPorCedula.get(ced) : undefined) || rechazadosPorNombre.get(nomNorm) || null;
            await tx.jugador.update({
              where: { id: j.id },
              data: { estado: "RECHAZADO", notaRechazo },
            });
            rechazadosCount++;
          } else if (esAprobado) {
            await tx.jugador.update({
              where: { id: j.id },
              data: { estado: "APROBADO", notaRechazo: null },
            });
            aprobadosCount++;
          }
          // Los que no fueron revisados explícitamente se conservan en su estado actual (nunca se pierden).
        }

        await tx.preinscripcion.update({
          where: { id: pre.id },
          data: { situacion: "APROBADA", revisadaEn: new Date(), nota: null },
        });

        await registrar(
          sesion,
          "preinscripcion.aprobar",
          "Preinscripcion",
          pre.id,
          {
            empresaId: equipoExistente.empresaId,
            equipoReutilizadoId: equipoExistente.id,
            jugadoresAprobados: aprobadosCount,
            jugadoresRechazados: rechazadosCount,
            ...(bajoMinimo ? { bajoMinimo: true, minimoRequerido: minimo } : {}),
          },
          tx,
        );
      });

      invalidar(TAGS.ediciones, TAGS.empresas, TAGS.portada, TAGS.edicion(pre.edicionId), TAGS.tabla(pre.edicionId));
      return {
        ok: true,
        mensaje: "Equipo aprobado. Conservó su nómina y el acceso creado al preinscribirse.",
        credenciales: [],
      } as Resultado;
    }

    const jugadoresParsed = listaJugadores.safeParse(pre.jugadores ?? []);
    const aprobadosSet = new Set(e.aprobados.map((c) => c.trim()));
    const rechazadosPorCedula = new Map<string, string>();
    const rechazadosPorNombre = new Map<string, string>();
    for (const r of e.rechazados) {
      if (r.cedula?.trim()) rechazadosPorCedula.set(r.cedula.trim(), r.nota.trim());
      rechazadosPorNombre.set(normalizarNombre(r.nombre), r.nota.trim());
    }

    const credenciales: CredencialCreada[] = await db.$transaction(async (tx) => {
      const empresa = reutilizar
        ? await tx.empresa.findUniqueOrThrow({ where: { id: reutilizar }, select: { id: true, nombre: true, marca: true } })
        : await tx.empresa.create({
            data: {
              nombre: pre.empresa,
              marca: pre.marca,
              sector: pre.sector,
              contacto: pre.contacto,
              whatsapp: pre.whatsapp,
              correo: pre.correo,
            },
            select: { id: true, nombre: true, marca: true },
          });

      const creados: { id: number; codigo: string; sufijo: string }[] = [];
      for (const cat of categorias) {
        const previos = await tx.equipo.findMany({
          where: { edicionId: pre.edicionId, categoriaId: cat.id, empresaId: empresa.id, situacion: { not: "RETIRADO" } },
          select: { id: true, sufijo: true },
        });
        const sufijos = previos.map((p) => p.sufijo);
        if (necesitaPromoverPrimero(sufijos)) {
          await tx.equipo.update({ where: { id: previos[0].id }, data: { sufijo: "A" } });
        }
        const sufijo = siguienteSufijo(sufijos);
        const equipo = await tx.equipo.create({
          data: {
            empresaId: empresa.id,
            edicionId: pre.edicionId,
            categoriaId: cat.id,
            sufijo,
            capitan: pre.contacto,
            situacion: "APROBADO",
          },
          select: { id: true, sufijo: true },
        });
        creados.push({ id: equipo.id, codigo: cat.codigo, sufijo: equipo.sufijo });
      }

      if (jugadoresParsed.success) {
        for (const j of jugadoresParsed.data) {
          const ced = j.cedula?.trim() ?? "";
          const nomNorm = normalizarNombre(j.nombre);
          const esAprobado = aprobadosSet.has(ced);
          const esRechazado = rechazadosPorCedula.has(ced) || rechazadosPorNombre.has(nomNorm);
          // Jugadores sin revisar (ni aprobados ni rechazados) no entran a la nómina.
          if (!esAprobado && !esRechazado) continue;

          const destino = creados.find((c) => c.codigo === j.categoria) ?? creados[0];
          const declarada = categorias.find((c) => c.codigo === j.categoria);
          const notaRechazo = esRechazado
            ? (rechazadosPorCedula.get(ced) || rechazadosPorNombre.get(nomNorm) || null)
            : null;
          await tx.jugador.create({
            data: {
              equipoId: destino.id,
              nombre: j.nombre,
              apellido: j.apellido,
              cedula: j.cedula || null,
              fechaNacimiento: j.fechaNacimiento ? new Date(`${j.fechaNacimiento}T00:00:00.000Z`) : null,
              celular: j.celular,
              correo: j.correo,
              instagram: j.instagram || null,
              categoriaDeclaradaId: declarada?.id ?? null,
              estado: esAprobado ? "APROBADO" : "RECHAZADO",
              notaRechazo: esAprobado ? null : notaRechazo,
            },
          });
        }
      }

      const credsOut: CredencialCreada[] = [];
      for (const eq of creados) {
        const base = usuarioSugerido({
          marca: empresa.marca,
          empresa: empresa.nombre,
          sufijo: eq.sufijo,
          categoria: eq.codigo,
        });
        let usuarioElegido: string | null = null;
        for (let intento = 0; intento < 10; intento++) {
          const candidato = intento === 0 ? base : `${base}-${intento + 1}`;
          const existe = await tx.usuario.findUnique({ where: { usuario: candidato }, select: { id: true } });
          if (!existe) {
            usuarioElegido = candidato;
            break;
          }
        }
        if (!usuarioElegido) {
          throw new Error(`No encontramos un nombre de usuario libre para ${empresa.nombre} (${eq.codigo}).`);
        }

        const clave = claveAleatoria(12);
        const passwordHash = await hashearClave(clave);
        const u = await tx.usuario.create({
          data: { usuario: usuarioElegido, passwordHash, rol: "EQUIPO", correo: pre.correo || null },
          select: { id: true, usuario: true },
        });
        await tx.equipo.update({ where: { id: eq.id }, data: { usuarioId: u.id } });

        credsOut.push({
          equipoId: eq.id,
          equipo: nombreEquipo({ empresa, sufijo: eq.sufijo }),
          categoria: eq.codigo,
          usuario: u.usuario,
          clave,
        });
      }

      await tx.preinscripcion.update({
        where: { id: pre.id },
        data: { situacion: "APROBADA", empresaId: empresa.id, revisadaEn: new Date(), nota: null },
      });

      await registrar(
        sesion,
        "preinscripcion.aprobar",
        "Preinscripcion",
        pre.id,
        {
          empresaId: empresa.id,
          equipos: creados.length,
          jugadoresAprobados: aprobadosSet.size,
          jugadoresRechazados: e.rechazados.length,
          ...(bajoMinimo ? { bajoMinimo: true, minimoRequerido: minimo } : {}),
        },
        tx,
      );

      return credsOut;
    });

    invalidar(TAGS.ediciones, TAGS.empresas, TAGS.portada, TAGS.edicion(pre.edicionId), TAGS.tabla(pre.edicionId));
    return {
      ok: true,
      mensaje: "Equipo aprobado. Se generaron sus credenciales.",
      credenciales,
    } as Resultado;
  });

  return res as Resultado & { credenciales?: CredencialCreada[] };
}

export async function devolverPreinscripcion(id: number, _prev: Resultado | null, fd: FormData) {
  return accion(PANEL, async (sesion) => {
    const nota = String(fd.get("nota") ?? "").trim();
    if (nota.length < 3) return { ok: false, errores: { nota: "Escribe qué hay que corregir" } };
    const pre = await db.preinscripcion.findUnique({ where: { id }, select: { situacion: true } });
    if (!pre) return { ok: false, mensaje: "No encontramos esa inscripción." };
    if (pre.situacion === "APROBADA") return { ok: false, mensaje: "Ya está aprobada: no se puede devolver." };
    await db.preinscripcion.update({ where: { id }, data: { situacion: "DEVUELTA", nota, revisadaEn: new Date() } });
    await registrar(sesion, "preinscripcion.devolver", "Preinscripcion", id, { nota });
    invalidar();
    return { ok: true, mensaje: "Devuelta con tu nota." };
  });
}
