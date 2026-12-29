"use server";

import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import {
  puedeEditarMiInscripcion,
  VALORES_NIVEL_PADEL,
  type NivelCategoriaPadelValor,
} from "@/lib/equipo/preinscripcion";
import type { Resultado } from "@/lib/resultado";
import { cedulaVE, correo, telefonoVE } from "@/lib/schemas/comunes";
import { TAGS } from "@/lib/tags";
import { requireEquipo } from "../auth/guardas";
import { db } from "../db";
import { ErrorAlmacenamiento, guardarArchivo } from "../storage";

export interface JugadorMiInscripcion {
  id: number;
  nombre: string;
  apellido: string | null;
  cedula: string | null;
  fechaNacimiento: string | null;
  celular: string | null;
  instagram: string | null;
  categoriaFederacion: NivelCategoriaPadelValor | null;
  estado: "PENDIENTE" | "APROBADO" | "RECHAZADO";
  notaRechazo: string | null;
}

export interface MiInscripcionDatos {
  equipoId: number;
  preinscripcionId: number | null;
  edicionId: number;
  edicionLabel: string;
  edicionSituacion: string;
  equipoSituacion: string;
  preinscripcionSituacion: string | null;
  notaDevolucion: string | null;
  categoriaNombre: string;
  minimoJugadores: number;
  puedeEditar: boolean;
  logoUrl: string | null;
  empresa: string;
  marca: string;
  instagramEmpresa: string;
  facturacionRazonSocial: string;
  facturacionRif: string;
  facturacionDireccion: string;
  facturacionNombre: string;
  facturacionTelefono: string;
  delegadoNombre: string;
  delegadoCargo: string;
  delegadoCorreo: string;
  delegadoTelefono: string;
  capitanNombre: string;
  capitanCorreo: string;
  capitanTelefono: string;
  jugadores: JugadorMiInscripcion[];
}

function isoFecha(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

function optionalText(max = 120) {
  return z
    .string()
    .trim()
    .max(max, { error: "Es demasiado largo" })
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null));
}

const esquemaDatosInscripcion = z.object({
  empresa: z.string().trim().min(2, { error: "Escribe el nombre de tu empresa" }).max(120),
  marca: optionalText(120),
  instagramEmpresa: optionalText(60),
  facturacionRazonSocial: optionalText(160),
  facturacionRif: optionalText(30),
  facturacionDireccion: optionalText(240),
  facturacionNombre: optionalText(120),
  facturacionTelefono: optionalText(30),
  delegadoNombre: optionalText(120),
  delegadoCargo: optionalText(120),
  delegadoCorreo: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || correo.safeParse(v).success, { error: "Revisa el correo del delegado" }),
  delegadoTelefono: optionalText(30),
  capitanNombre: optionalText(120),
  capitanCorreo: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || correo.safeParse(v).success, { error: "Revisa el correo del capitán" }),
  capitanTelefono: optionalText(30),
});

const esquemaJugadorPropio = z.object({
  id: z.number().int().positive().optional(),
  nombre: z.string().trim().min(2, { error: "Escribe el nombre y apellido" }).max(120),
  apellido: optionalText(120),
  cedula: z
    .string()
    .trim()
    .optional()
    .transform((v) => {
      if (!v) return null;
      const r = cedulaVE.safeParse(v);
      return r.success ? r.data : "__INVALIDA__";
    })
    .refine((v) => v !== "__INVALIDA__", { error: "Revisa la cédula (ej. V-12345678)" }),
  fechaNacimiento: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), { error: "Revisa la fecha de nacimiento" }),
  celular: z
    .string()
    .trim()
    .optional()
    .transform((v) => {
      if (!v) return null;
      const r = telefonoVE.safeParse(v);
      return r.success ? r.data : v;
    }),
  instagram: optionalText(60),
  categoriaFederacion: z
    .enum(VALORES_NIVEL_PADEL)
    .nullable()
    .optional()
    .transform((v) => v ?? null),
});

async function cargarEquipoPropio(usuarioId: number) {
  return db.equipo.findUnique({
    where: { usuarioId },
    select: {
      id: true,
      edicionId: true,
      categoriaId: true,
      situacion: true,
      logoUrl: true,
      capitan: true,
      empresa: { select: { id: true, nombre: true, marca: true, logoUrl: true } },
      categoria: { select: { nombre: true } },
      edicion: {
        select: {
          ciudad: true,
          numero: true,
          temporada: true,
          situacion: true,
          minimoJugadores: true,
        },
      },
      preinscripcion: {
        select: {
          id: true,
          situacion: true,
          nota: true,
          empresa: true,
          marca: true,
          instagramEmpresa: true,
          facturacionRazonSocial: true,
          facturacionRif: true,
          facturacionDireccion: true,
          facturacionNombre: true,
          facturacionTelefono: true,
          delegadoNombre: true,
          delegadoCargo: true,
          delegadoCorreo: true,
          delegadoTelefono: true,
          capitanNombre: true,
          capitanCorreo: true,
          capitanTelefono: true,
          logoUrl: true,
        },
      },
      jugadores: {
        orderBy: { id: "asc" },
        // Select explícito: jamás incluir campos privados de administración/mesa técnica.
        select: {
          id: true,
          nombre: true,
          apellido: true,
          cedula: true,
          fechaNacimiento: true,
          celular: true,
          instagram: true,
          categoriaFederacion: true,
          estado: true,
          notaRechazo: true,
        },
      },
    },
  });
}

function invalidarPortal(edicionId: number) {
  revalidatePath("/equipo");
  revalidateTag(TAGS.ediciones, "max");
  revalidateTag(TAGS.edicion(edicionId), "max");
}

/** Carga los datos editables del propio equipo (resuelto SIEMPRE desde la sesión). */
export async function obtenerMiInscripcion(): Promise<MiInscripcionDatos | null> {
  const sesion = await requireEquipo();
  const eq = await cargarEquipoPropio(sesion.id);
  if (!eq) return null;

  const pre = eq.preinscripcion;
  return {
    equipoId: eq.id,
    preinscripcionId: pre?.id ?? null,
    edicionId: eq.edicionId,
    edicionLabel: `${eq.edicion.ciudad} · Edición ${eq.edicion.numero} · ${eq.edicion.temporada}`,
    edicionSituacion: eq.edicion.situacion,
    equipoSituacion: eq.situacion,
    preinscripcionSituacion: pre?.situacion ?? null,
    notaDevolucion: pre?.nota ?? null,
    categoriaNombre: eq.categoria.nombre,
    minimoJugadores: eq.edicion.minimoJugadores,
    puedeEditar: puedeEditarMiInscripcion(eq.situacion, eq.edicion.situacion),
    logoUrl: eq.logoUrl ?? pre?.logoUrl ?? eq.empresa.logoUrl ?? null,
    empresa: pre?.empresa ?? eq.empresa.nombre,
    marca: pre?.marca ?? eq.empresa.marca ?? "",
    instagramEmpresa: pre?.instagramEmpresa ?? "",
    facturacionRazonSocial: pre?.facturacionRazonSocial ?? "",
    facturacionRif: pre?.facturacionRif ?? "",
    facturacionDireccion: pre?.facturacionDireccion ?? "",
    facturacionNombre: pre?.facturacionNombre ?? "",
    facturacionTelefono: pre?.facturacionTelefono ?? "",
    delegadoNombre: pre?.delegadoNombre ?? "",
    delegadoCargo: pre?.delegadoCargo ?? "",
    delegadoCorreo: pre?.delegadoCorreo ?? "",
    delegadoTelefono: pre?.delegadoTelefono ?? "",
    capitanNombre: pre?.capitanNombre ?? eq.capitan ?? "",
    capitanCorreo: pre?.capitanCorreo ?? "",
    capitanTelefono: pre?.capitanTelefono ?? "",
    jugadores: eq.jugadores.map((j) => ({
      id: j.id,
      nombre: j.nombre,
      apellido: j.apellido,
      cedula: j.cedula,
      fechaNacimiento: isoFecha(j.fechaNacimiento),
      celular: j.celular,
      instagram: j.instagram,
      categoriaFederacion: j.categoriaFederacion,
      estado: j.estado,
      notaRechazo: j.notaRechazo,
    })),
  };
}

export async function actualizarDatosMiInscripcion(datos: unknown): Promise<Resultado> {
  const sesion = await requireEquipo();
  const eq = await cargarEquipoPropio(sesion.id);
  if (!eq) return { ok: false, mensaje: "No encontramos un equipo asociado a tu cuenta." };
  if (!puedeEditarMiInscripcion(eq.situacion, eq.edicion.situacion)) {
    return { ok: false, mensaje: "El torneo ya está en juego: los datos solo los puede editar la organización." };
  }

  const parsed = esquemaDatosInscripcion.safeParse(datos);
  if (!parsed.success) {
    const errores: Record<string, string> = {};
    for (const issue of parsed.error.issues) errores[issue.path.join(".")] ??= issue.message;
    return { ok: false, errores, mensaje: "Revisa los campos marcados." };
  }
  const d = parsed.data;

  await db.$transaction(async (tx) => {
    await tx.equipo.update({
      where: { id: eq.id },
      data: { capitan: d.capitanNombre ?? eq.capitan },
    });
    if (eq.preinscripcion) {
      await tx.preinscripcion.update({
        where: { id: eq.preinscripcion.id },
        data: {
          empresa: d.empresa,
          marca: d.marca,
          instagramEmpresa: d.instagramEmpresa,
          facturacionRazonSocial: d.facturacionRazonSocial,
          facturacionRif: d.facturacionRif,
          facturacionDireccion: d.facturacionDireccion,
          facturacionNombre: d.facturacionNombre,
          facturacionTelefono: d.facturacionTelefono,
          delegadoNombre: d.delegadoNombre,
          delegadoCargo: d.delegadoCargo,
          delegadoCorreo: d.delegadoCorreo,
          delegadoTelefono: d.delegadoTelefono,
          capitanNombre: d.capitanNombre,
          capitanCorreo: d.capitanCorreo,
          capitanTelefono: d.capitanTelefono,
        },
      });
    }
  });

  invalidarPortal(eq.edicionId);
  return { ok: true, mensaje: "Datos guardados." };
}

export async function subirLogoMiEquipo(fd: FormData): Promise<Resultado & { logoUrl?: string }> {
  const sesion = await requireEquipo();
  const eq = await cargarEquipoPropio(sesion.id);
  if (!eq) return { ok: false, mensaje: "No encontramos un equipo asociado a tu cuenta." };
  if (!puedeEditarMiInscripcion(eq.situacion, eq.edicion.situacion)) {
    return { ok: false, mensaje: "El torneo ya está en juego: el logo solo lo puede cambiar la organización." };
  }

  const archivo = fd.get("logo");
  if (!(archivo instanceof File) || archivo.size === 0) {
    return { ok: false, mensaje: "Selecciona un archivo de imagen o PDF." };
  }

  try {
    const guardado = await guardarArchivo(archivo, { carpeta: "logos/equipos" });
    await db.$transaction(async (tx) => {
      await tx.equipo.update({
        where: { id: eq.id },
        data: { logoUrl: guardado.url, logoOriginalUrl: guardado.url },
      });
      if (eq.preinscripcion) {
        await tx.preinscripcion.update({
          where: { id: eq.preinscripcion.id },
          data: { logoUrl: guardado.url, logoOriginalUrl: guardado.url },
        });
      }
    });
    invalidarPortal(eq.edicionId);
    return { ok: true, mensaje: "Logo actualizado.", logoUrl: guardado.url };
  } catch (e) {
    const msg =
      e instanceof ErrorAlmacenamiento ? e.message : "No pudimos subir el archivo. Intenta de nuevo.";
    return { ok: false, mensaje: msg };
  }
}

export async function guardarJugadorMiEquipo(datos: unknown): Promise<Resultado> {
  const sesion = await requireEquipo();
  const eq = await cargarEquipoPropio(sesion.id);
  if (!eq) return { ok: false, mensaje: "No encontramos un equipo asociado a tu cuenta." };
  if (!puedeEditarMiInscripcion(eq.situacion, eq.edicion.situacion)) {
    return { ok: false, mensaje: "El torneo ya está en juego: la nómina solo la edita la organización." };
  }

  const parsed = esquemaJugadorPropio.safeParse(datos);
  if (!parsed.success) {
    const errores: Record<string, string> = {};
    for (const issue of parsed.error.issues) errores[issue.path.join(".")] ??= issue.message;
    return { ok: false, errores, mensaje: "Revisa los datos del jugador." };
  }
  const d = parsed.data;
  const fechaNacimiento = d.fechaNacimiento ? new Date(`${d.fechaNacimiento}T00:00:00.000Z`) : null;

  if (d.id) {
    const existente = await db.jugador.findFirst({
      where: { id: d.id, equipoId: eq.id },
      select: { id: true },
    });
    if (!existente) return { ok: false, mensaje: "No encontramos ese jugador en tu equipo." };

    await db.jugador.update({
      where: { id: existente.id },
      data: {
        nombre: d.nombre,
        apellido: d.apellido,
        cedula: d.cedula,
        fechaNacimiento,
        celular: d.celular,
        instagram: d.instagram,
        categoriaFederacion: d.categoriaFederacion,
      },
    });
    invalidarPortal(eq.edicionId);
    return { ok: true, mensaje: "Jugador actualizado." };
  }

  // Toda alta enviada desde /equipo debe fijar estado: "PENDIENTE" explícitamente.
  await db.jugador.create({
    data: {
      equipoId: eq.id,
      nombre: d.nombre,
      apellido: d.apellido,
      cedula: d.cedula,
      fechaNacimiento,
      celular: d.celular,
      instagram: d.instagram,
      categoriaDeclaradaId: eq.categoriaId,
      categoriaFederacion: d.categoriaFederacion,
      estado: "PENDIENTE",
    },
  });

  invalidarPortal(eq.edicionId);
  return { ok: true, mensaje: "Jugador agregado." };
}

export async function eliminarJugadorMiEquipo(jugadorId: number): Promise<Resultado> {
  const sesion = await requireEquipo();
  const eq = await cargarEquipoPropio(sesion.id);
  if (!eq) return { ok: false, mensaje: "No encontramos un equipo asociado a tu cuenta." };
  if (!puedeEditarMiInscripcion(eq.situacion, eq.edicion.situacion)) {
    return { ok: false, mensaje: "El torneo ya está en juego: no puedes quitar jugadores." };
  }

  const eliminado = await db.jugador.deleteMany({
    where: { id: jugadorId, equipoId: eq.id },
  });
  if (eliminado.count === 0) return { ok: false, mensaje: "No encontramos ese jugador en tu equipo." };

  invalidarPortal(eq.edicionId);
  return { ok: true, mensaje: "Jugador eliminado de la nómina." };
}
