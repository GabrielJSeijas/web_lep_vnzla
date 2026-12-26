import "server-only";
import type { Rol, RondaEliminatoria } from "@prisma/client";
import { nombreEquipo } from "@/lib/formato";
import { detectarChoques, inicialesDe, resumenAvisos, tableroVacio } from "@/lib/jornadas/reglas";
import type { AvisosJornadas, Bloque, EquipoLogo, Hueco, Jornada, RondaPartido, TableroJornadas } from "@/lib/jornadas/tipos";
import { db } from "../../db";
import { registrar } from "../../services/auditoria";
import { registrarEventoPartido } from "../../services/eventos";

export type ActorJornadas = {
  id?: number | null;
  usuario: string;
  rol?: Rol;
};

/** Ya persistimos en PostgreSQL: Jornadas está disponible en todos los entornos. */
export const jornadasDisponibles = () => true;

const HORARIO_VACIO = "POR_CONFIRMAR";

function parsearHorario(horaInicio: string, horaFin: string): string | null {
  if (!horaInicio || horaInicio === HORARIO_VACIO) return null;
  return horaFin && horaFin !== HORARIO_VACIO ? `${horaInicio}–${horaFin}` : horaInicio;
}

function serializarHorario(horario: string | null): { horaInicio: string; horaFin: string } {
  if (!horario?.trim()) return { horaInicio: HORARIO_VACIO, horaFin: HORARIO_VACIO };
  const partes = horario.split(/[–-]/).map((s) => s.trim()).filter(Boolean);
  return { horaInicio: partes[0] ?? HORARIO_VACIO, horaFin: partes[1] ?? partes[0] ?? HORARIO_VACIO };
}

function rondaDePartido(ronda: RondaEliminatoria | null): RondaPartido {
  if (ronda === "SEMIFINAL" || ronda === "TERCER_PUESTO" || ronda === "FINAL") return ronda;
  return "GRUPOS";
}

function rondaElimDeHueco(ronda: RondaPartido): RondaEliminatoria | null {
  return ronda === "GRUPOS" ? null : ronda;
}

async function equiposAprobadosConCategoria(edicionId: number): Promise<{
  logos: EquipoLogo[];
  categoriaPorId: Map<number, number>;
  logoPorId: Map<string, EquipoLogo>;
}> {
  const filas = await db.equipo.findMany({
    where: { edicionId, situacion: "APROBADO" },
    orderBy: [{ empresa: { nombre: "asc" } }, { sufijo: "asc" }],
    select: {
      id: true,
      categoriaId: true,
      sufijo: true,
      logoUrl: true,
      empresa: { select: { nombre: true, marca: true, logoUrl: true } },
    },
  });
  const categoriaPorId = new Map<number, number>();
  const logoPorId = new Map<string, EquipoLogo>();
  const logos: EquipoLogo[] = filas.map((f) => {
    const nombre = nombreEquipo(f);
    const logo: EquipoLogo = {
      id: String(f.id),
      nombre,
      logoUrl: f.logoUrl ?? f.empresa.logoUrl,
      iniciales: inicialesDe(nombre),
    };
    categoriaPorId.set(f.id, f.categoriaId);
    logoPorId.set(logo.id, logo);
    return logo;
  });
  return { logos, categoriaPorId, logoPorId };
}

function rondaPorDefectoDeBloque(jornadaNumero: number, ultimaJornada: number, orden: number): RondaPartido {
  if (jornadaNumero !== ultimaJornada) return "GRUPOS";
  if (orden === 1) return "SEMIFINAL";
  if (orden === 2) return "TERCER_PUESTO";
  return "FINAL";
}

function etiquetaPorDefectoDeHueco(ronda: RondaPartido, cancha: number): string | undefined {
  if (ronda === "SEMIFINAL") return `Semifinal ${cancha}`;
  if (ronda === "TERCER_PUESTO") return "3.º y 4.º puesto";
  if (ronda === "FINAL") return "Final";
  return undefined;
}

export async function obtenerTableroJornadas(edicionId: number): Promise<TableroJornadas | null> {
  const ed = await db.edicion.findUnique({
    where: { id: edicionId },
    select: {
      formato: true,
      estadoJornadas: true,
      jornadasPublicadasEn: true,
      sede: { select: { canchas: true } },
    },
  });
  if (!ed) return null;

  const { logos, logoPorId } = await equiposAprobadosConCategoria(edicionId);
  const formato = ed.formato === "CARACAS" ? "CARACAS" : "REGIONES";
  const estado = ed.estadoJornadas;
  const publicadoEn = ed.jornadasPublicadasEn ? ed.jornadasPublicadasEn.toISOString() : null;

  const bloquesDb = await db.bloqueHorario.findMany({
    where: { edicionId },
    orderBy: [{ jornada: "asc" }, { orden: "asc" }, { id: "asc" }],
    select: { id: true, jornada: true, fecha: true, horaInicio: true, horaFin: true, partidosPorBloque: true, orden: true },
  });

  if (bloquesDb.length === 0) {
    const vacio = tableroVacio({
      edicionId: String(edicionId),
      formato,
      equipos: logos,
      canchas: ed.sede?.canchas ?? 5,
    });
    return { ...vacio, estado, publicadoEn };
  }

  const partidosDb = await db.partido.findMany({
    where: { edicionId, esVigente: true, bloqueHorarioId: { not: null } },
    orderBy: [{ id: "asc" }],
    select: {
      id: true,
      bloqueHorarioId: true,
      cancha: true,
      ronda: true,
      localId: true,
      visitanteId: true,
      etiqueta: true,
      motivoExcepcion: true,
    },
  });

  const partidoPorClave = new Map<string, (typeof partidosDb)[number]>();
  for (const p of partidosDb) {
    if (p.bloqueHorarioId === null || !p.cancha) continue;
    const key = `${p.bloqueHorarioId}:${p.cancha}`;
    if (!partidoPorClave.has(key)) partidoPorClave.set(key, p);
  }

  const ultimaJornada = Math.max(...bloquesDb.map((b) => b.jornada));
  const porJornada = new Map<number, typeof bloquesDb>();
  for (const b of bloquesDb) {
    const lista = porJornada.get(b.jornada) ?? [];
    lista.push(b);
    porJornada.set(b.jornada, lista);
  }

  const jornadas: Jornada[] = [...porJornada.entries()]
    .sort(([a], [b]) => a - b)
    .map(([numero, listaBloques]) => {
      const esElim = numero === ultimaJornada;
      const fecha = listaBloques[0]?.fecha ? listaBloques[0].fecha.toISOString().slice(0, 10) : null;
      const bloques: Bloque[] = listaBloques.map((b) => {
        const jId = `j${numero}`;
        const bId = `${jId}-b${b.orden}`;
        const canchas = Math.max(1, b.partidosPorBloque);
        const huecos: Hueco[] = Array.from({ length: canchas }, (_, i) => {
          const cancha = i + 1;
          const p = partidoPorClave.get(`${b.id}:${cancha}`);
          const ronda = p ? rondaDePartido(p.ronda) : rondaPorDefectoDeBloque(numero, ultimaJornada, b.orden);
          const local = p?.localId ? (logoPorId.get(String(p.localId)) ?? null) : null;
          const visitante = p?.visitanteId ? (logoPorId.get(String(p.visitanteId)) ?? null) : null;
          const etiqueta = p?.etiqueta ?? etiquetaPorDefectoDeHueco(ronda, cancha);
          return {
            id: `${bId}-c${cancha}`,
            cancha,
            ronda,
            local,
            visitante,
            ...(etiqueta ? { etiqueta } : {}),
            ...(p?.motivoExcepcion ? { excepcion: { motivo: p.motivoExcepcion } } : {}),
          };
        });
        return {
          id: bId,
          orden: b.orden,
          horario: parsearHorario(b.horaInicio, b.horaFin),
          canchas,
          huecos,
        };
      });
      return {
        id: `j${numero}`,
        numero,
        fecha,
        etiqueta: esElim ? "Semifinales y final" : formato === "CARACAS" ? `Jornada ${numero}` : `Día ${numero}`,
        bloques,
      };
    });

  return {
    edicionId: String(edicionId),
    formato,
    estado,
    publicadoEn,
    jornadas,
    equipos: logos,
  };
}

/**
 * Persiste el borrador completo del tablero de Jornadas en PostgreSQL.
 * Reglas:
 * - Solo se guardan filas `Partido` para huecos con 1 o 2 equipos (huecos vacíos no crean `Partido`).
 * - Si un hueco tiene ambos equipos, deben pertenecer a la misma categoría.
 * - Rechaza cualquier choque sin `excepcion.motivo`.
 * - Rechaza cambios si la edición está `PUBLICADAS` o `FINALIZADA`.
 */
export async function guardarBorradorJornadas(
  edicionId: number,
  tablero: TableroJornadas,
  actor: ActorJornadas = { usuario: "sistema" },
): Promise<void> {
  const ed = await db.edicion.findUnique({
    where: { id: edicionId },
    select: { sedeId: true, fechaInicio: true, situacion: true, estadoJornadas: true },
  });
  if (!ed) throw new Error("La edición no existe.");
  if (ed.situacion === "FINALIZADA") throw new Error("La edición está finalizada.");
  if (ed.estadoJornadas === "PUBLICADAS") throw new Error("Las jornadas ya están publicadas.");
  if (!ed.sedeId) throw new Error("Asigna una sede a la edición antes de guardar las jornadas.");

  for (const j of tablero.jornadas) {
    const sinMotivo = detectarChoques(j).filter((c) => !c.justificado);
    if (sinMotivo.length > 0) {
      throw new Error(`Hay ${sinMotivo.length} choque(s) sin motivo en ${j.etiqueta}.`);
    }
  }

  const { categoriaPorId } = await equiposAprobadosConCategoria(edicionId);

  // Validar categorías antes de abrir la transacción.
  for (const j of tablero.jornadas) {
    for (const b of j.bloques) {
      for (const h of b.huecos) {
        if (!h.local && !h.visitante) continue;
        const lId = h.local ? Number(h.local.id) : null;
        const vId = h.visitante ? Number(h.visitante.id) : null;
        const catL = lId !== null ? categoriaPorId.get(lId) : undefined;
        const catV = vId !== null ? categoriaPorId.get(vId) : undefined;
        if (lId !== null && catL === undefined) throw new Error("Uno de los equipos locales no está aprobado en esta edición.");
        if (vId !== null && catV === undefined) throw new Error("Uno de los equipos visitantes no está aprobado en esta edición.");
        if (catL !== undefined && catV !== undefined && catL !== catV) {
          throw new Error(`Los equipos de ${j.etiqueta} (cancha ${h.cancha}) pertenecen a categorías distintas.`);
        }
      }
    }
  }

  const sedeId = ed.sedeId;
  await db.$transaction(async (tx) => {
    const existentesBloques = await tx.bloqueHorario.findMany({
      where: { edicionId },
      select: { id: true, jornada: true, orden: true },
    });
    const bloqueIdPorClave = new Map<string, number>();
    for (const eb of existentesBloques) {
      bloqueIdPorClave.set(`${eb.jornada}:${eb.orden}`, eb.id);
    }

    // Borrar únicamente borradores sin resultados para re-sincronizar los huecos.
    await tx.partido.deleteMany({
      where: {
        edicionId,
        estadoLlave: "BORRADOR",
        situacion: "PROGRAMADO",
        sets: { none: {} },
      },
    });

    const bloquesConservados = new Set<number>();
    let partidosGuardados = 0;
    let excepciones = 0;

    for (const j of tablero.jornadas) {
      const fecha = j.fecha ? new Date(`${j.fecha}T00:00:00.000Z`) : ed.fechaInicio;
      for (const b of j.bloques) {
        const { horaInicio, horaFin } = serializarHorario(b.horario);
        const claveBloque = `${j.numero}:${b.orden}`;
        const existenteId = bloqueIdPorClave.get(claveBloque);

        let bloqueId: number;
        if (existenteId !== undefined) {
          await tx.bloqueHorario.update({
            where: { id: existenteId },
            data: { sedeId, fecha, horaInicio, horaFin, partidosPorBloque: Math.max(1, b.canchas) },
          });
          bloqueId = existenteId;
        } else {
          const creado = await tx.bloqueHorario.create({
            data: {
              edicionId,
              sedeId,
              jornada: j.numero,
              fecha,
              horaInicio,
              horaFin,
              partidosPorBloque: Math.max(1, b.canchas),
              orden: b.orden,
            },
            select: { id: true },
          });
          bloqueId = creado.id;
        }
        bloquesConservados.add(bloqueId);

        for (const h of b.huecos) {
          // Hueco sin equipos → no existe fila Partido en BD.
          if (!h.local && !h.visitante) continue;
          const localId = h.local ? Number(h.local.id) : null;
          const visitanteId = h.visitante ? Number(h.visitante.id) : null;
          const categoriaId = (localId !== null ? categoriaPorId.get(localId) : categoriaPorId.get(visitanteId!))!;
          const motivoExc = h.excepcion?.motivo?.trim() || null;
          if (motivoExc) excepciones++;

          await tx.partido.create({
            data: {
              edicionId,
              categoriaId,
              jornada: j.numero,
              localId,
              visitanteId,
              fecha: j.fecha ? fecha : null,
              cancha: String(h.cancha),
              etiqueta: h.etiqueta ?? null,
              esFinal: h.ronda === "FINAL",
              fase: h.ronda === "GRUPOS" ? "GRUPOS" : "ELIMINATORIA",
              ronda: rondaElimDeHueco(h.ronda),
              estadoLlave: "BORRADOR",
              esVigente: true,
              bloqueHorarioId: bloqueId,
              estadoConflicto: motivoExc ? "EXCEPCION_CONFIRMADA" : null,
              motivoExcepcion: motivoExc,
            },
          });
          partidosGuardados++;
        }
      }
    }

    const aEliminar = existentesBloques.map((b) => b.id).filter((id) => !bloquesConservados.has(id));
    if (aEliminar.length > 0) {
      await tx.bloqueHorario.deleteMany({ where: { id: { in: aEliminar } } });
    }

    await registrarEventoPartido(tx, {
      edicionId,
      partidoId: null,
      tipo: excepciones > 0 ? "EXCEPCION_CONFLICTO" : "ASIGNACION_HORARIO",
      version: 1,
      usuarioId: actor.id ?? null,
      usuario: actor.usuario,
      motivo: "Guardado de borrador de jornadas",
      valorNuevo: { jornadas: tablero.jornadas.length, partidosGuardados, excepciones },
    });

    await registrar(
      { id: actor.id ?? 0, usuario: actor.usuario, rol: actor.rol ?? "ADMIN" },
      "jornadas.guardar",
      "Edicion",
      edicionId,
      { jornadas: tablero.jornadas.length, partidosGuardados, excepciones },
      tx,
    );
  });
}

export async function publicarJornadas(
  edicionId: number,
  actor: ActorJornadas = { usuario: "sistema" },
): Promise<{ avisos: AvisosJornadas }> {
  const actual = await obtenerTableroJornadas(edicionId);
  if (!actual) throw new Error("La edición no existe.");
  const avisos = resumenAvisos(actual);
  if (avisos.choquesSinMotivo > 0) {
    throw new Error(`No se puede publicar: hay ${avisos.choquesSinMotivo} choque(s) sin motivo.`);
  }

  await db.$transaction(async (tx) => {
    const ed = await tx.edicion.findUnique({
      where: { id: edicionId },
      select: { situacion: true, estadoJornadas: true },
    });
    if (!ed) throw new Error("La edición no existe.");
    if (ed.situacion === "FINALIZADA") throw new Error("La edición está finalizada.");
    if (ed.estadoJornadas === "PUBLICADAS") throw new Error("Las jornadas ya están publicadas.");

    const promovidos = await tx.partido.updateMany({
      where: { edicionId, esVigente: true, estadoLlave: "BORRADOR" },
      data: { estadoLlave: "OFICIAL" },
    });

    await tx.edicion.update({
      where: { id: edicionId },
      data: {
        estadoJornadas: "PUBLICADAS",
        jornadasPublicadasEn: new Date(),
        jornadasPublicadasPor: actor.usuario,
      },
    });

    await registrarEventoPartido(tx, {
      edicionId,
      partidoId: null,
      tipo: "CREACION_CRUCE",
      version: 1,
      usuarioId: actor.id ?? null,
      usuario: actor.usuario,
      motivo: "Publicación oficial de jornadas",
      valorNuevo: { estadoJornadas: "PUBLICADAS", partidosOficiales: promovidos.count, avisos },
    });

    await registrar(
      { id: actor.id ?? 0, usuario: actor.usuario, rol: actor.rol ?? "ADMIN" },
      "jornadas.publicar",
      "Edicion",
      edicionId,
      { partidosOficiales: promovidos.count, huecosVacios: avisos.huecosVacios },
      tx,
    );
  });

  return { avisos };
}

/**
 * Ajuste post-publicación (reglas E10):
 * - Solo ADMIN, motivo obligatorio, edición no FINALIZADA.
 * - Solo permite mover bloque/cancha (o enviar a "por ubicar" con null) de un partido SIN resultado.
 * - Nunca modifica `localId`/`visitanteId` ni elimina la instancia del partido.
 */
export async function ajustarHorarioPostPublicacion(params: {
  partidoId: number;
  bloqueHorarioId: number | null;
  cancha: string | null;
  motivo: string;
  actor: ActorJornadas;
}): Promise<void> {
  if (params.actor.rol !== "ADMIN") {
    throw new Error("Solo el Administrador puede ajustar horarios después de publicar.");
  }
  const motivo = params.motivo.trim();
  if (!motivo) {
    throw new Error("Indica el motivo obligatorio del ajuste post-publicación.");
  }

  await db.$transaction(async (tx) => {
    const p = await tx.partido.findUnique({
      where: { id: params.partidoId },
      select: {
        id: true,
        edicionId: true,
        categoriaId: true,
        bloqueHorarioId: true,
        cancha: true,
        situacion: true,
        versionLlave: true,
        edicion: { select: { situacion: true, estadoJornadas: true } },
        _count: { select: { sets: true } },
      },
    });
    if (!p) throw new Error("El partido no existe.");
    if (p.edicion.situacion === "FINALIZADA") throw new Error("La edición está finalizada.");
    if (p.edicion.estadoJornadas !== "PUBLICADAS") {
      throw new Error("Las jornadas aún están en borrador: edítalas desde el tablero normal.");
    }
    if (p.situacion !== "PROGRAMADO" || p._count.sets > 0) {
      throw new Error("No se puede mover un partido que ya tiene resultado cargado.");
    }

    await tx.partido.update({
      where: { id: p.id },
      data: {
        bloqueHorarioId: params.bloqueHorarioId,
        cancha: params.bloqueHorarioId === null ? null : params.cancha,
      },
    });

    await registrarEventoPartido(tx, {
      edicionId: p.edicionId,
      categoriaId: p.categoriaId,
      partidoId: p.id,
      tipo: "MOVIMIENTO_CANCHA",
      version: p.versionLlave,
      usuarioId: params.actor.id ?? null,
      usuario: params.actor.usuario,
      motivo,
      valorAnterior: { bloqueHorarioId: p.bloqueHorarioId, cancha: p.cancha },
      valorNuevo: { bloqueHorarioId: params.bloqueHorarioId, cancha: params.bloqueHorarioId === null ? null : params.cancha },
    });

    await registrar(
      { id: params.actor.id ?? 0, usuario: params.actor.usuario, rol: "ADMIN" },
      "jornadas.ajuste_post_publicacion",
      "Partido",
      p.id,
      { motivo, bloqueHorarioId: params.bloqueHorarioId, cancha: params.cancha },
      tx,
    );
  });
}

/**
 * Reduce o amplía la cantidad de canchas de un bloque (regla 10 de E10).
 * Si se reduce, los partidos en canchas removidas NO se borran: se desasigna su
 * bloque/cancha (`bloqueHorarioId = null, cancha = null`) para que pasen a "por ubicar".
 */
export async function actualizarCanchasBloque(params: {
  bloqueHorarioId: number;
  nuevasCanchas: number;
  actor: ActorJornadas;
}): Promise<{ desubicados: number }> {
  const n = Math.max(1, Math.floor(params.nuevasCanchas));
  return db.$transaction(async (tx) => {
    const b = await tx.bloqueHorario.findUnique({
      where: { id: params.bloqueHorarioId },
      select: { id: true, edicionId: true, partidosPorBloque: true, edicion: { select: { situacion: true, estadoJornadas: true } } },
    });
    if (!b) throw new Error("El bloque horario no existe.");
    if (b.edicion.situacion === "FINALIZADA") throw new Error("La edición está finalizada.");
    if (b.edicion.estadoJornadas === "PUBLICADAS" && params.actor.rol !== "ADMIN") {
      throw new Error("Solo el Administrador puede ajustar canchas después de publicar.");
    }

    let desubicados = 0;
    if (n < b.partidosPorBloque) {
      const partidosEnBloque = await tx.partido.findMany({
        where: { bloqueHorarioId: b.id, esVigente: true },
        select: { id: true, cancha: true },
      });
      const idsADesubicar = partidosEnBloque
        .filter((p) => {
          const numCancha = Number(p.cancha);
          return Number.isFinite(numCancha) && numCancha > n;
        })
        .map((p) => p.id);

      if (idsADesubicar.length > 0) {
        const res = await tx.partido.updateMany({
          where: { id: { in: idsADesubicar } },
          data: { bloqueHorarioId: null, cancha: null },
        });
        desubicados = res.count;
      }
    }

    await tx.bloqueHorario.update({
      where: { id: b.id },
      data: { partidosPorBloque: n },
    });

    await registrar(
      { id: params.actor.id ?? 0, usuario: params.actor.usuario, rol: params.actor.rol ?? "ADMIN" },
      "jornadas.canchas_bloque",
      "BloqueHorario",
      b.id,
      { antes: b.partidosPorBloque, despues: n, desubicados },
      tx,
    );

    return { desubicados };
  });
}

/** La grilla que ve Torneo. null si todavía no se publicó. */
export async function obtenerGrillaPublicada(edicionId: number): Promise<TableroJornadas | null> {
  const ed = await db.edicion.findUnique({
    where: { id: edicionId },
    select: { estadoJornadas: true },
  });
  if (!ed || ed.estadoJornadas !== "PUBLICADAS") return null;
  return obtenerTableroJornadas(edicionId);
}
