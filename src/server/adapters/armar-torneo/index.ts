import "server-only";
import type { Rol } from "@prisma/client";
import { nombreEquipo } from "@/lib/formato";
import {
  normalizarGrupo,
  validarArmadoParaPublicar,
  type CategoriaArmado,
  type EquipoArmado,
  type EstadoArmadoTorneo,
  type GuardarArmadoInput,
  type PartidoArmado,
} from "@/lib/jornadas/armar-torneo-tipos";
import { asignarCanchasAutomatico } from "@/lib/jornadas/auto-canchas";
import { parsearReglaPosicion } from "@/lib/jornadas/reglas-posicion";
import { db } from "../../db";
import { registrar } from "../../services/auditoria";

export type ActorArmarTorneo = {
  id?: number | null;
  usuario: string;
  rol: Rol;
};

function exigirAdmin(actor: ActorArmarTorneo) {
  if (actor.rol !== "ADMIN") {
    throw new Error("Solo el rol ADMIN puede usar Armar torneo.");
  }
}

function parsearFechaIso(iso: string | null | undefined): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  return new Date(`${iso}T00:00:00.000Z`);
}

function claveSerieDePartido(p: PartidoArmado, indice: number, ordenSemi: number): string {
  if (p.fase === "ELIMINATORIA") {
    if (p.ronda === "SEMIFINAL") return `C${p.categoriaId}-SEMI-${ordenSemi}`;
    if (p.ronda === "TERCER_PUESTO") return `C${p.categoriaId}-3RO`;
    if (p.ronda === "FINAL") return `C${p.categoriaId}-FINAL`;
  }
  return `C${p.categoriaId}-G${normalizarGrupo(p.grupo)}-J${p.jornada}-${indice + 1}`;
}

export async function obtenerEstadoArmadoTorneo(
  edicionId: number,
): Promise<EstadoArmadoTorneo | null> {
  const ed = await db.edicion.findUnique({
    where: { id: edicionId },
    select: {
      id: true,
      ciudad: true,
      formato: true,
      situacion: true,
      estadoJornadas: true,
      jornadasPublicadasEn: true,
      horasBloques: true,
      fechaInicio: true,
      fechaFin: true,
      sede: { select: { canchas: true } },
      categorias: {
        select: {
          categoria: {
            select: { id: true, nombre: true, codigo: true, orden: true },
          },
        },
      },
    },
  });
  if (!ed) return null;

  const [equiposDb, partidosDb, todasCategorias] = await Promise.all([
    db.equipo.findMany({
      where: { edicionId, situacion: "APROBADO" },
      orderBy: [{ categoriaId: "asc" }, { grupo: "asc" }, { empresa: { nombre: "asc" } }],
      select: {
        id: true,
        categoriaId: true,
        grupo: true,
        sufijo: true,
        logoUrl: true,
        empresa: { select: { nombre: true, marca: true, logoUrl: true } },
      },
    }),
    db.partido.findMany({
      where: { edicionId, esVigente: true },
      orderBy: [{ jornada: "asc" }, { fecha: "asc" }, { hora: "asc" }, { id: "asc" }],
      select: {
        id: true,
        categoriaId: true,
        grupo: true,
        jornada: true,
        fecha: true,
        hora: true,
        cancha: true,
        fase: true,
        ronda: true,
        localId: true,
        visitanteId: true,
        reglaLocal: true,
        reglaVisitante: true,
        etiqueta: true,
      },
    }),
    db.categoria.findMany({
      orderBy: [{ orden: "asc" }, { nombre: "asc" }],
      select: { id: true, nombre: true, codigo: true, orden: true },
    }),
  ]);

  const categoriasEdicion: CategoriaArmado[] =
    ed.categorias.length > 0
      ? ed.categorias
          .map((ec) => ec.categoria)
          .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre))
      : todasCategorias;

  const equipos: EquipoArmado[] = equiposDb.map((e) => ({
    id: e.id,
    categoriaId: e.categoriaId,
    nombre: nombreEquipo(e),
    logoUrl: e.logoUrl ?? e.empresa.logoUrl,
    grupo: normalizarGrupo(e.grupo),
  }));

  const partidos: PartidoArmado[] = partidosDb.map((p) => ({
    id: p.id,
    categoriaId: p.categoriaId,
    grupo: normalizarGrupo(p.grupo),
    jornada: p.jornada,
    fecha: p.fecha ? p.fecha.toISOString().slice(0, 10) : null,
    hora: p.hora,
    cancha: p.cancha,
    fase: p.fase === "ELIMINATORIA" ? "ELIMINATORIA" : "GRUPOS",
    ronda:
      p.ronda === "SEMIFINAL" || p.ronda === "TERCER_PUESTO" || p.ronda === "FINAL"
        ? p.ronda
        : null,
    localId: p.localId,
    visitanteId: p.visitanteId,
    reglaLocal: p.reglaLocal,
    reglaVisitante: p.reglaVisitante,
    etiqueta: p.etiqueta,
  }));

  return {
    edicionId: ed.id,
    ciudad: ed.ciudad,
    formato: ed.formato === "CARACAS" ? "CARACAS" : "INTERIOR",
    situacion: ed.situacion,
    estadoJornadas: ed.estadoJornadas,
    totalCanchas: ed.sede?.canchas && ed.sede.canchas > 0 ? ed.sede.canchas : 5,
    horasBloques: ed.horasBloques,
    publicadoEn: ed.jornadasPublicadasEn ? ed.jornadasPublicadasEn.toISOString() : null,
    fechaInicio: ed.fechaInicio.toISOString().slice(0, 10),
    fechaFin: ed.fechaFin.toISOString().slice(0, 10),
    categorias: categoriasEdicion,
    equipos,
    partidos,
  };
}

async function cargarContextoEdicion(edicionId: number, actor: ActorArmarTorneo) {
  exigirAdmin(actor);
  const ed = await db.edicion.findUnique({
    where: { id: edicionId },
    select: {
      id: true,
      ciudad: true,
      formato: true,
      situacion: true,
      estadoJornadas: true,
      sede: { select: { canchas: true } },
    },
  });
  if (!ed) throw new Error("La parada no existe.");
  if (ed.situacion === "FINALIZADA") {
    throw new Error("La parada ya está finalizada.");
  }
  if (ed.estadoJornadas === "PUBLICADAS") {
    throw new Error("El torneo ya está publicado. Usa Jornadas o Mesa técnica para consultarlo u operarlo.");
  }

  const equipos = await db.equipo.findMany({
    where: { edicionId, situacion: "APROBADO" },
    select: {
      id: true,
      categoriaId: true,
      grupo: true,
      categoria: { select: { nombre: true } },
    },
  });

  const categorias = [
    ...new Map(equipos.map((e) => [e.categoriaId, { id: e.categoriaId, nombre: e.categoria.nombre }])).values(),
  ];

  return { ed, equipos, categorias };
}

export async function publicarArmadoTorneo(
  edicionId: number,
  input: GuardarArmadoInput,
  actor: ActorArmarTorneo,
): Promise<void> {
  const { ed, equipos, categorias } = await cargarContextoEdicion(edicionId, actor);
  const totalCanchas = ed.sede?.canchas && ed.sede.canchas > 0 ? ed.sede.canchas : 5;

  const validacion = validarArmadoParaPublicar({
    equipos: equipos.map((e) => ({
      id: e.id,
      categoriaId: e.categoriaId,
      grupo: e.grupo,
    })),
    categorias,
    input,
    totalCanchas,
  });
  if (!validacion.ok) {
    throw new Error(validacion.errores[0] ?? "Revisa los datos antes de publicar.");
  }

  const equiposValidos = new Set(equipos.map((e) => e.id));

  await db.$transaction(async (tx) => {
    // 1. Actualizar grupos asignados manualmente
    for (const a of input.grupos) {
      if (!equiposValidos.has(a.equipoId)) continue;
      await tx.equipo.update({
        where: { id: a.equipoId },
        data: { grupo: normalizarGrupo(a.grupo) },
      });
    }

    // 2. Limpiar cualquier partido no oficial previo antes de publicar los oficiales
    await tx.partido.deleteMany({
      where: { edicionId, esVigente: true, estadoLlave: "BORRADOR" },
    });

    const creados: { id: number; jornada: number; hora: string | null; cancha: string | null }[] = [];
    const semiCountPorCat = new Map<number, number>();
    for (let idxPartido = 0; idxPartido < input.partidos.length; idxPartido++) {
      const p = input.partidos[idxPartido]!;
      const reglaLocal = p.reglaLocal && parsearReglaPosicion(p.reglaLocal) ? p.reglaLocal.trim().toUpperCase() : null;
      const reglaVisitante =
        p.reglaVisitante && parsearReglaPosicion(p.reglaVisitante)
          ? p.reglaVisitante.trim().toUpperCase()
          : null;

      let semiIdx = 1;
      if (p.fase === "ELIMINATORIA" && p.ronda === "SEMIFINAL") {
        semiIdx = (semiCountPorCat.get(p.categoriaId) ?? 0) + 1;
        semiCountPorCat.set(p.categoriaId, semiIdx);
      }

      const nuevo = await tx.partido.create({
        data: {
          edicionId,
          categoriaId: p.categoriaId,
          grupo: normalizarGrupo(p.grupo),
          serieId: claveSerieDePartido(p, idxPartido, semiIdx),
          ordenEnSerie: 1,
          jornada: Math.max(1, Math.floor(p.jornada)),
          fecha: parsearFechaIso(p.fecha),
          hora: p.hora?.trim() || null,
          cancha: null,
          fase: p.fase,
          ronda: p.fase === "ELIMINATORIA" ? p.ronda : null,
          esFinal: p.ronda === "FINAL",
          localId: reglaLocal ? null : (p.localId ?? null),
          visitanteId: reglaVisitante ? null : (p.visitanteId ?? null),
          reglaLocal,
          reglaVisitante,
          etiqueta: p.etiqueta?.trim() || (p.ronda === "SEMIFINAL" ? `Semifinal ${semiIdx}` : p.ronda === "TERCER_PUESTO" ? "3.º y 4.º puesto" : p.ronda === "FINAL" ? "Final" : null),
          estadoLlave: "OFICIAL",
          esVigente: true,
        },
        select: { id: true, jornada: true, hora: true, cancha: true },
      });
      creados.push(nuevo);
    }

    // 3. Auto-asignar canchas según las canchas disponibles de la sede
    const { cambios } = asignarCanchasAutomatico(creados, totalCanchas);
    for (const c of cambios) {
      await tx.partido.update({
        where: { id: c.id },
        data: { cancha: c.cancha },
      });
    }

    await tx.edicion.update({
      where: { id: edicionId },
      data: {
        situacion: "EN_JUEGO",
        estadoJornadas: "PUBLICADAS",
        jornadasPublicadasEn: new Date(),
        jornadasPublicadasPor: actor.usuario,
      },
    });
  });

  await registrar(
    { id: actor.id ?? 0, usuario: actor.usuario, rol: actor.rol },
    "ARMAR_TORNEO_PUBLICAR",
    "Edicion",
    edicionId,
    {
      modulo: "armar-torneo",
      gruposActualizados: input.grupos.length,
      partidos: input.partidos.length,
    },
  );
}
