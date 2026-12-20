"use server";

import "server-only";
import { nombreEquipo } from "@/lib/formato";
import type { Resultado } from "@/lib/resultado";
import { claveAleatoria } from "@/lib/admin/credenciales";
import { db } from "../../db";
import { crearCredencialEquipo, regenerarClaveEquipo } from "../../adapters/panel/credenciales";
import { cambiarEstadoJugador } from "../../adapters/panel/equipos";
import type { EstadoJugador, ResultadoConClaves } from "../../adapters/panel/tipos";
import { registrar } from "../../services/auditoria";
import { accion } from "../admin/base";
import { asignarEquipoManual, editarEquipo, retirarEquipo } from "../admin/equipos";
import { alternarUsuarioActivo } from "../admin/usuarios";
import type { Sesion } from "../../auth/guardas";

const PANEL = ["ADMIN", "MESA_TECNICA"] as const;

/** Defensa en el servidor: Mesa técnica no escribe en una parada finalizada (la interfaz solo oculta controles). */
async function soloLectura(sesion: Sesion, edicionId: number): Promise<Resultado | null> {
  if (sesion.rol !== "MESA_TECNICA") return null;
  const e = await db.edicion.findUnique({ where: { id: edicionId }, select: { situacion: true } });
  return e?.situacion === "FINALIZADA" ? { ok: false, mensaje: "La parada está finalizada: es solo lectura para Mesa técnica." } : null;
}

async function equipoDe(id: number) {
  return db.equipo.findUnique({
    where: { id },
    select: { id: true, edicionId: true, sufijo: true, usuarioId: true, usuario: { select: { usuario: true } }, categoria: { select: { codigo: true } }, empresa: { select: { nombre: true, marca: true } } },
  });
}

export async function guardarDatosEquipo(equipoId: number, d: { capitan: string; sufijo: string; posicionFinal: string }): Promise<Resultado> {
  const r = await accion(PANEL, async (sesion) => {
    const eq = await equipoDe(equipoId);
    if (!eq) return { ok: false, mensaje: "No encontramos ese equipo." };
    const bloqueo = await soloLectura(sesion, eq.edicionId);
    if (bloqueo) return bloqueo;
    const fd = new FormData();
    fd.set("capitan", d.capitan);
    fd.set("sufijo", d.sufijo);
    fd.set("posicionFinal", d.posicionFinal);
    return editarEquipo(equipoId, null, fd);
  });
  return r;
}

/** Retirar exige motivo. El motivo queda en la auditoría administrativa. */
export async function retirarConMotivo(equipoId: number, motivo: string): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    if (!motivo.trim()) return { ok: false, errores: { motivo: "Escribe el motivo" } };
    const eq = await equipoDe(equipoId);
    if (!eq) return { ok: false, mensaje: "No encontramos ese equipo." };
    const bloqueo = await soloLectura(sesion, eq.edicionId);
    if (bloqueo) return bloqueo;
    const r = await retirarEquipo(equipoId);
    // TODO(back): retirarEquipo no recibe motivo ni emite ticket; aquí solo queda en la auditoría administrativa.
    if (r.ok) await registrar(sesion, "equipo.retirar.motivo", "Equipo", equipoId, { motivo: motivo.trim() });
    return r;
  });
}

export async function resolverJugador(p: { equipoId: number; jugadorId: number; estado: EstadoJugador; nota: string; esAprobado: boolean }): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const eq = await equipoDe(p.equipoId);
    if (!eq) return { ok: false, mensaje: "No encontramos ese equipo." };
    const bloqueo = await soloLectura(sesion, eq.edicionId);
    if (bloqueo) return bloqueo;
    // Rechazar a un jugador ya aprobado exige motivo; en revisión inicial es opcional.
    if (p.esAprobado && p.estado === "RECHAZADO" && !p.nota.trim()) return { ok: false, errores: { motivo: "Escribe el motivo" } };
    const r = await cambiarEstadoJugador(p);
    if (r.ok) await registrar(sesion, "jugador.revision", "Equipo", p.equipoId, { jugadorId: p.jugadorId, estado: p.estado, nota: p.nota.trim() || undefined });
    return r;
  });
}

export async function regenerarClave(equipoId: number): Promise<ResultadoConClaves> {
  const r = await accion(PANEL, async (sesion) => {
    const eq = await equipoDe(equipoId);
    if (!eq?.usuarioId || !eq.usuario) return { ok: false, mensaje: "Este equipo no tiene usuario." };
    const bloqueo = await soloLectura(sesion, eq.edicionId);
    if (bloqueo) return bloqueo;
    const nueva = await regenerarClaveEquipo(eq.usuarioId, eq.usuario.usuario);
    if (!nueva.ok) return { ok: false, mensaje: nueva.mensaje };
    return {
      ok: true,
      mensaje: "Clave nueva generada. Las sesiones anteriores se cerraron.",
      credenciales: [{ equipoId, equipo: nombreEquipo(eq), categoria: eq.categoria.codigo, usuario: nueva.usuario, clave: nueva.clave }],
    } as Resultado;
  });
  return r as ResultadoConClaves;
}

export async function alternarAcceso(equipoId: number): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const eq = await equipoDe(equipoId);
    if (!eq?.usuarioId) return { ok: false, mensaje: "Este equipo no tiene usuario." };
    const bloqueo = await soloLectura(sesion, eq.edicionId);
    if (bloqueo) return bloqueo;
    return alternarUsuarioActivo(eq.usuarioId);
  });
}

export async function crearAcceso(equipoId: number): Promise<ResultadoConClaves> {
  const r = await accion(PANEL, async (sesion) => {
    const eq = await equipoDe(equipoId);
    if (!eq) return { ok: false, mensaje: "No encontramos ese equipo." };
    if (eq.usuarioId) return { ok: false, mensaje: "Este equipo ya tiene usuario." };
    const bloqueo = await soloLectura(sesion, eq.edicionId);
    if (bloqueo) return bloqueo;
    const c = await crearCredencialEquipo({ equipoId, equipo: nombreEquipo(eq), categoria: eq.categoria.codigo, empresa: eq.empresa.nombre, marca: eq.empresa.marca, sufijo: eq.sufijo });
    return c.ok ? ({ ok: true, mensaje: "Usuario creado.", credenciales: [c.credencial] } as Resultado) : { ok: false, mensaje: c.mensaje };
  });
  return r as ResultadoConClaves;
}

export type EntradaAsignar = {
  edicionId: number;
  empresaId: string; // id existente o «nueva»
  empresaNueva: string;
  categoriaId: number;
  capitan: string;
  credenciales: "auto" | "manual";
  usuario: string;
  clave: string;
};

/** Asigna un equipo sin inscripción. Con credenciales automáticas devuelve usuario y clave de un solo uso. */
export async function asignarSinInscripcion(e: EntradaAsignar): Promise<ResultadoConClaves> {
  const r = await accion(PANEL, async (sesion) => {
    const bloqueo = await soloLectura(sesion, e.edicionId);
    if (bloqueo) return bloqueo;
    const maxAntes = (await db.equipo.aggregate({ _max: { id: true } }))._max.id ?? 0;
    const fd = new FormData();
    fd.set("edicionId", String(e.edicionId));
    fd.set("categoriaId", String(e.categoriaId));
    if (e.empresaId && e.empresaId !== "nueva") fd.set("empresaId", e.empresaId);
    else fd.set("empresaNueva", e.empresaNueva);
    if (e.credenciales === "manual") {
      fd.set("usuario", e.usuario);
      fd.set("clave", e.clave);
    }
    const r = await asignarEquipoManual(null, fd);
    if (!r.ok) return r;
    const creado = await db.equipo.findFirst({
      where: { id: { gt: maxAntes }, edicionId: e.edicionId, categoriaId: e.categoriaId },
      orderBy: { id: "desc" },
      select: { id: true, sufijo: true, categoria: { select: { codigo: true } }, empresa: { select: { nombre: true, marca: true } } },
    });
    if (creado && e.capitan.trim()) await db.equipo.update({ where: { id: creado.id }, data: { capitan: e.capitan.trim() } });
    if (e.credenciales === "auto" && creado) {
      const c = await crearCredencialEquipo({ equipoId: creado.id, equipo: nombreEquipo(creado), categoria: creado.categoria.codigo, empresa: creado.empresa.nombre, marca: creado.empresa.marca, sufijo: creado.sufijo });
      if (c.ok) return { ok: true, mensaje: "Equipo asignado. Se generaron sus credenciales.", credenciales: [c.credencial] } as Resultado;
      return { ok: true, mensaje: `Equipo asignado, pero no se pudo crear su usuario: ${c.mensaje}` };
    }
    return r;
  });
  return r as ResultadoConClaves;
}

/** Clave sugerida para el modo manual. */
export async function sugerirClave(): Promise<string> {
  return claveAleatoria();
}
