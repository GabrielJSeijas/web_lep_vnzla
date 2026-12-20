import "server-only";
import type { SituacionEquipo } from "@prisma/client";
import { nombreEquipo } from "@/lib/formato";
import type { Resultado } from "@/lib/resultado";
import { db } from "../../db";
import { almacenPrueba, hayPruebas, sembrarPendientes } from "./almacen-prueba";
import { NO_DISPONIBLE, type EstadoJugador, type JugadorEquipoVista } from "./tipos";

export type EquipoVista = {
  id: number;
  nombre: string;
  empresaId: number;
  categoriaId: number;
  categoria: string;
  codigoCategoria: string;
  sufijo: string;
  capitan: string | null;
  situacion: SituacionEquipo;
  posicionFinal: number | null;
  usuario: { id: number; usuario: string; activo: boolean } | null;
  /** WhatsApp de la empresa (privado: solo panel). */
  telefono: string | null;
  jugadores: JugadorEquipoVista[];
  pendientes: number;
};

/** Equipos de UNA parada con su nómina completa. Solo para el panel: incluye cédulas. */
export async function equiposDeParada(edicionId: number): Promise<EquipoVista[]> {
  const filas = await db.equipo.findMany({
    where: { edicionId },
    orderBy: [{ empresa: { nombre: "asc" } }, { sufijo: "asc" }],
    include: {
      empresa: { select: { nombre: true, marca: true, whatsapp: true } },
      categoria: { select: { id: true, nombre: true, codigo: true } },
      usuario: { select: { id: true, usuario: true, activo: true } },
      jugadores: { orderBy: { id: "asc" }, include: { categoriaDeclarada: { select: { codigo: true } } } },
    },
  });

  const pruebas = hayPruebas();
  const a = almacenPrueba();
  if (pruebas) {
    const primero = filas.find((f) => f.situacion === "APROBADO");
    sembrarPendientes(edicionId, primero ? { id: primero.id, categoria: primero.categoria.codigo } : undefined);
  }

  return filas.map((f) => {
    // TODO(back): Jugador.estado y notaRechazo. Hoy todo jugador guardado cuenta como aprobado.
    const reales: JugadorEquipoVista[] = f.jugadores.map((j) => {
      const sobre = pruebas ? a.sobreReales.get(j.id) : undefined;
      return {
        id: j.id,
        nombre: j.nombre,
        cedula: j.cedula,
        posicion: j.posicion,
        categoria: j.categoriaDeclarada?.codigo ?? null,
        estado: sobre?.estado ?? "APROBADO",
        notaRechazo: sobre?.notaRechazo ?? null,
        alertas: [],
      };
    });
    const extras: JugadorEquipoVista[] = pruebas
      ? a.extras.filter((x) => x.equipoId === f.id).map((x) => ({ id: x.id, nombre: x.nombre, cedula: x.cedula, posicion: x.posicion, categoria: x.categoria, estado: x.estado, notaRechazo: x.notaRechazo, alertas: x.alertas }))
      : [];
    const jugadores = [...reales, ...extras];
    return {
      id: f.id,
      nombre: nombreEquipo(f),
      empresaId: f.empresaId,
      categoriaId: f.categoriaId,
      categoria: f.categoria.nombre,
      codigoCategoria: f.categoria.codigo,
      sufijo: f.sufijo,
      capitan: f.capitan,
      situacion: f.situacion,
      posicionFinal: f.posicionFinal,
      usuario: f.usuario,
      telefono: f.empresa.whatsapp,
      jugadores,
      pendientes: jugadores.filter((j) => j.estado === "PENDIENTE").length,
    };
  });
}

/** Cantidad de jugadores PENDIENTE en equipos aprobados de la parada (KPI «Jugadores por revisar»). */
export async function jugadoresPorRevisar(edicionId: number): Promise<number> {
  if (!hayPruebas()) return 0; // TODO(back): sin Jugador.estado no hay forma de saberlo.
  return (await equiposDeParada(edicionId)).filter((e) => e.situacion === "APROBADO").reduce((n, e) => n + e.pendientes, 0);
}

/**
 * Aprobar o rechazar un jugador (pendiente, o ya aprobado con motivo).
 * TODO(back): Jugador.estado (PENDIENTE|APROBADO|RECHAZADO) y notaRechazo String?.
 * En modo real no se simula nada: devuelve un Resultado claro y la interfaz deshabilita el control.
 */
export async function cambiarEstadoJugador(p: { equipoId: number; jugadorId: number; estado: EstadoJugador; nota: string }): Promise<Resultado> {
  if (!hayPruebas()) return { ok: false, mensaje: NO_DISPONIBLE };
  const a = almacenPrueba();
  const extra = a.extras.find((x) => x.id === p.jugadorId && x.equipoId === p.equipoId);
  if (extra) {
    extra.estado = p.estado;
    extra.notaRechazo = p.estado === "RECHAZADO" ? p.nota.trim() || null : null;
    return { ok: true, mensaje: p.estado === "APROBADO" ? "Jugador aprobado." : "Jugador rechazado." };
  }
  const existe = await db.jugador.findFirst({ where: { id: p.jugadorId, equipoId: p.equipoId }, select: { id: true } });
  if (!existe) return { ok: false, mensaje: "No encontramos a ese jugador." };
  a.sobreReales.set(p.jugadorId, { estado: p.estado, notaRechazo: p.estado === "RECHAZADO" ? p.nota.trim() || null : null });
  return { ok: true, mensaje: p.estado === "APROBADO" ? "Jugador aprobado." : "Jugador rechazado." };
}

export async function opcionesParaAsignar(edicionId: number) {
  const [empresas, categorias] = await Promise.all([
    db.empresa.findMany({ orderBy: { nombre: "asc" }, select: { id: true, nombre: true, marca: true } }),
    db.edicionCategoria.findMany({ where: { edicionId }, select: { categoria: { select: { id: true, nombre: true, codigo: true, orden: true } } } }),
  ]);
  return {
    empresas: empresas.map((e) => ({ id: e.id, nombre: e.marca || e.nombre })),
    categorias: categorias.map((c) => c.categoria).sort((x, y) => x.orden - y.orden).map(({ id, nombre, codigo }) => ({ id, nombre, codigo })),
  };
}
