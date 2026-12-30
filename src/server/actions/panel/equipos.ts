"use server";

import "server-only";
import { nombreEquipo } from "@/lib/formato";
import type { Resultado } from "@/lib/resultado";
import { claveAleatoria } from "@/lib/admin/credenciales";
import { esquemaJugadorAdmin } from "@/lib/schemas/admin-equipo";
import { TAGS } from "@/lib/tags";
import { db } from "../../db";
import { crearCredencialEquipo, regenerarClaveEquipo } from "../../adapters/panel/credenciales";
import { cambiarEstadoJugador } from "../../adapters/panel/equipos";
import type { EstadoJugador, ResultadoConClaves } from "../../adapters/panel/tipos";
import { registrar } from "../../services/auditoria";
import { ErrorAlmacenamiento, guardarArchivo } from "../../storage";
import { accion, invalidar } from "../admin/base";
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

export async function guardarDatosEquipo(equipoId: number, d: { marca?: string; capitan: string; sufijo: string; posicionFinal: string }): Promise<Resultado> {
  const r = await accion(PANEL, async (sesion) => {
    const eq = await equipoDe(equipoId);
    if (!eq) return { ok: false, mensaje: "No encontramos ese equipo." };
    const bloqueo = await soloLectura(sesion, eq.edicionId);
    if (bloqueo) return bloqueo;
    const fd = new FormData();
    if (d.marca !== undefined) fd.set("marca", d.marca);
    fd.set("capitan", d.capitan);
    fd.set("sufijo", d.sufijo);
    fd.set("posicionFinal", d.posicionFinal);
    return editarEquipo(equipoId, null, fd);
  });
  return r;
}

/** Retirar exige motivo. Se ejecuta atómicamente con ticket `RETIRO_EQUIPO` y auditoría. */
export async function retirarConMotivo(equipoId: number, motivo: string): Promise<Resultado> {
  const motivoLimpio = motivo.trim();
  if (!motivoLimpio) return { ok: false, errores: { motivo: "Escribe el motivo" } };
  return retirarEquipo(equipoId, motivoLimpio);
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

function invalidarEquipo(edicionId: number) {
  invalidar(TAGS.ediciones, TAGS.empresas, TAGS.portada, TAGS.partidos, TAGS.edicion(edicionId), TAGS.tabla(edicionId));
}

function erroresDeZod(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) out[i.path.join(".")] ??= i.message;
  return out;
}

/** Alta de jugador desde el panel Admin/Mesa técnica (permite datos incompletos como cédula faltante). */
export async function crearJugadorAdmin(equipoId: number, datos: unknown): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const eq = await equipoDe(equipoId);
    if (!eq) return { ok: false, mensaje: "No encontramos ese equipo." };
    const bloqueo = await soloLectura(sesion, eq.edicionId);
    if (bloqueo) return bloqueo;

    const v = esquemaJugadorAdmin.safeParse(datos);
    if (!v.success) {
      return { ok: false, errores: erroresDeZod(v.error.issues), mensaje: "Revisa los datos del jugador." };
    }
    const d = v.data;

    const creado = await db.jugador.create({
      data: {
        equipoId: eq.id,
        nombre: d.nombre,
        apellido: d.apellido,
        cedula: d.cedula,
        fechaNacimiento: d.fechaNacimiento ? new Date(`${d.fechaNacimiento}T00:00:00.000Z`) : null,
        celular: d.celular,
        correo: d.correo,
        instagram: d.instagram,
        categoriaDeclaradaId: d.categoriaDeclaradaId ?? null,
        categoriaFederacion: d.categoriaFederacion,
        categoriaLep: d.categoriaLep,
        estado: d.estado,
        notaRechazo: d.estado === "RECHAZADO" ? d.notaRechazo : null,
      },
      select: { id: true },
    });

    // Nunca guardar `cedula` ni `categoriaLep` en el JSON de auditoría.
    await registrar(sesion, "jugador.crearAdmin", "Equipo", eq.id, {
      jugadorId: creado.id,
      estado: d.estado,
      tieneCedula: Boolean(d.cedula),
      tieneCategoriaLep: Boolean(d.categoriaLep),
    });
    invalidarEquipo(eq.edicionId);
    return { ok: true, mensaje: "Jugador agregado al equipo." };
  });
}

/** Edición completa de jugador desde Admin/Mesa técnica (incluye cambiar de equipo dentro de la parada y categoriaLep). */
export async function editarJugadorAdmin(equipoId: number, jugadorId: number, datos: unknown): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const eq = await equipoDe(equipoId);
    if (!eq) return { ok: false, mensaje: "No encontramos ese equipo." };
    const bloqueo = await soloLectura(sesion, eq.edicionId);
    if (bloqueo) return bloqueo;

    const actual = await db.jugador.findFirst({
      where: { id: jugadorId, equipoId: eq.id },
      select: { id: true, equipoId: true },
    });
    if (!actual) return { ok: false, mensaje: "No encontramos ese jugador en el equipo." };

    const v = esquemaJugadorAdmin.safeParse(datos);
    if (!v.success) {
      return { ok: false, errores: erroresDeZod(v.error.issues), mensaje: "Revisa los datos del jugador." };
    }
    const d = v.data;

    let nuevoEquipoId = eq.id;
    if (d.equipoDestinoId && d.equipoDestinoId !== eq.id) {
      const destino = await db.equipo.findFirst({
        where: { id: d.equipoDestinoId, edicionId: eq.edicionId },
        select: { id: true },
      });
      if (!destino) return { ok: false, mensaje: "El equipo destino no pertenece a esta parada." };
      nuevoEquipoId = destino.id;
    }

    await db.jugador.update({
      where: { id: actual.id },
      data: {
        equipoId: nuevoEquipoId,
        nombre: d.nombre,
        apellido: d.apellido,
        cedula: d.cedula,
        fechaNacimiento: d.fechaNacimiento ? new Date(`${d.fechaNacimiento}T00:00:00.000Z`) : null,
        celular: d.celular,
        correo: d.correo,
        instagram: d.instagram,
        categoriaDeclaradaId: d.categoriaDeclaradaId ?? null,
        categoriaFederacion: d.categoriaFederacion,
        categoriaLep: d.categoriaLep,
        estado: d.estado,
        notaRechazo: d.estado === "RECHAZADO" ? d.notaRechazo : null,
      },
    });

    // Nunca guardar `cedula` ni `categoriaLep` en el JSON de auditoría.
    await registrar(sesion, "jugador.editarAdmin", "Equipo", nuevoEquipoId, {
      jugadorId: actual.id,
      cambioEquipo: nuevoEquipoId !== eq.id,
      equipoAnteriorId: nuevoEquipoId !== eq.id ? eq.id : undefined,
      estado: d.estado,
      tieneCedula: Boolean(d.cedula),
      tieneCategoriaLep: Boolean(d.categoriaLep),
    });
    invalidarEquipo(eq.edicionId);
    return {
      ok: true,
      mensaje: nuevoEquipoId !== eq.id ? "Jugador actualizado y movido de equipo." : "Jugador actualizado.",
    };
  });
}

/**
 * Quita un jugador del equipo desde el panel Admin/Mesa técnica (con auditoría).
 * Si ya tiene partidos registrados en `PartidoJugador`, no lo borra: lo pasa a
 * `RECHAZADO` («Rechazados en historial») para conservar sus partidos previos
 * y sacarlo de las nuevas alineaciones.
 */
export async function eliminarJugadorAdmin(equipoId: number, jugadorId: number): Promise<Resultado> {
  return accion(PANEL, async (sesion) => {
    const eq = await equipoDe(equipoId);
    if (!eq) return { ok: false, mensaje: "No encontramos ese equipo." };
    const bloqueo = await soloLectura(sesion, eq.edicionId);
    if (bloqueo) return bloqueo;

    const actual = await db.jugador.findFirst({
      where: { id: jugadorId, equipoId: eq.id },
      select: { id: true },
    });
    if (!actual) return { ok: false, mensaje: "No encontramos ese jugador en el equipo." };

    const partidosPrevios = await db.partidoJugador.count({
      where: { jugadorId: actual.id },
    });

    if (partidosPrevios > 0) {
      await db.jugador.update({
        where: { id: actual.id },
        data: {
          estado: "RECHAZADO",
          notaRechazo: "Dado de baja de la nómina",
        },
      });
      await registrar(sesion, "jugador.eliminarAdmin", "Equipo", eq.id, {
        jugadorId: actual.id,
        modo: "baja_con_historial",
        partidosPrevios,
      });
      invalidarEquipo(eq.edicionId);
      return {
        ok: true,
        mensaje:
          "El jugador tiene partidos cargados: pasó a «Rechazados en historial» para conservar sus resultados y dejar de aparecer en nuevas alineaciones.",
      };
    }

    await db.jugador.deleteMany({
      where: { id: actual.id, equipoId: eq.id },
    });

    await registrar(sesion, "jugador.eliminarAdmin", "Equipo", eq.id, {
      jugadorId: actual.id,
      modo: "eliminado",
      partidosPrevios: 0,
    });
    invalidarEquipo(eq.edicionId);
    return { ok: true, mensaje: "Jugador eliminado de la nómina." };
  });
}

/** Sube o reemplaza el logo de un equipo usando el helper compartido de S0. */
export async function subirLogoEquipoAdmin(equipoId: number, fd: FormData): Promise<Resultado & { logoUrl?: string }> {
  const r = await accion(PANEL, async (sesion) => {
    const eq = await equipoDe(equipoId);
    if (!eq) return { ok: false, mensaje: "No encontramos ese equipo." };
    const bloqueo = await soloLectura(sesion, eq.edicionId);
    if (bloqueo) return bloqueo;

    const archivo = fd.get("logo");
    if (!(archivo instanceof File) || archivo.size === 0) {
      return { ok: false, mensaje: "Selecciona un archivo PNG, JPG, WebP o PDF." };
    }

    try {
      const guardado = await guardarArchivo(archivo, { carpeta: "logos/equipos" });
      await db.equipo.update({
        where: { id: eq.id },
        data: { logoUrl: guardado.url, logoOriginalUrl: guardado.url },
      });
      await registrar(sesion, "equipo.subirLogo", "Equipo", eq.id, {
        proveedor: guardado.proveedor,
        contentType: guardado.contentType,
        bytes: guardado.bytes,
      });
      invalidarEquipo(eq.edicionId);
      return { ok: true, mensaje: "Logo actualizado.", logoUrl: guardado.url } as Resultado;
    } catch (e) {
      const msg =
        e instanceof ErrorAlmacenamiento ? e.message : "No pudimos subir el archivo. Intenta de nuevo.";
      return { ok: false, mensaje: msg };
    }
  });
  return r as Resultado & { logoUrl?: string };
}
