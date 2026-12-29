import "server-only";
import { rangoFechas } from "@/lib/formato";
import { calcularChecklistInscripcion, etiquetaNivelPadel } from "@/lib/equipo/preinscripcion";
import { FORMATOS } from "@/lib/formatos";
import type { SituacionCola } from "@/lib/admin/revision";
import { db } from "../../db";
import { avisoInterno } from "../../notificaciones/plantillas";
import { alertasDeCategoria } from "../../services/categorias";
import { encontrarParecidas } from "../../services/empresas";
import { almacenPrueba, hayPruebas } from "./almacen-prueba";

export type JugadorPreVista = {
  nombre: string;
  /** Privada: solo panel. */
  cedula: string;
  /** Categoría de federación (1.ª a 7.ª) que declaró el equipo; vacía si no la indicó. */
  categoriaFederacion: string;
  alertas: string[];
};

export type PreinscripcionVista = {
  id: number;
  edicionId: number;
  empresa: string;
  empresaId: number | null;
  marca: string | null;
  logoUrl: string | null;
  sector: string;
  categorias: string[];
  contacto: string;
  cargo: string | null;
  whatsapp: string;
  correo: string;
  comoSupo: string | null;
  origen: string | null;
  situacion: SituacionCola;
  nota: string | null;
  creadaEn: string;
  ciudad: string;
  fechas: string;
  jugadores: JugadorPreVista[];
  parecidas: { id: number; nombre: string; marca: string | null; equiposPorCategoria: Record<string, number> }[];
  /** Datos que aún faltan según el equipo preinscrito (en vivo). Vacío si está completo. */
  faltantes: string[];
  /** Equipo preinscrito enlazado al enviar el formulario (reutilizado al aprobar). */
  equipoPreinscritoId: number | null;
  /** Equipo de la empresa aprobada (para «Ver ficha en Equipos»). */
  equipoId: number | null;
  aviso: string;
  urlWhatsApp: string;
  urlGrupo: string;
};

/**
 * Mínimo de jugadores aprobados para aprobar una inscripción (`ConfiguracionWeb.minJugadoresParaAprobar`).
 * No retroactivo: default `0` si aún no existe la fila global.
 */
export async function minJugadoresParaAprobar(): Promise<number> {
  if (hayPruebas()) return almacenPrueba().minJugadores;
  const cfg = await db.configuracionWeb.findUnique({
    where: { id: 1 },
    select: { minJugadoresParaAprobar: true },
  });
  return cfg?.minJugadoresParaAprobar ?? 0;
}

export async function colaPreinscripciones(edicionId: number): Promise<PreinscripcionVista[]> {
  const [filas, edicion, empresas, equiposEdicion] = await Promise.all([
    db.preinscripcion.findMany({ where: { edicionId }, orderBy: { creadaEn: "desc" }, take: 300 }),
    db.edicion.findUnique({ where: { id: edicionId }, select: { ciudad: true, fechaInicio: true, fechaFin: true, formato: true } }),
    db.empresa.findMany({ select: { id: true, nombre: true, marca: true, logoUrl: true } }),
    db.equipo.findMany({
      where: { edicionId, situacion: { not: "RETIRADO" } },
      select: { id: true, empresaId: true, categoria: { select: { codigo: true } } },
    }),
  ]);
  if (!edicion) return [];
  // Equipos preinscritos enlazados: los datos faltantes se leen en vivo, no de la copia del formulario.
  const idsEquipo = filas.flatMap((p) => (p.equipoId ? [p.equipoId] : []));
  const equiposVivos = idsEquipo.length
    ? await db.equipo.findMany({
        where: { id: { in: idsEquipo } },
        select: {
          id: true,
          logoUrl: true,
          jugadores: { select: { nombre: true, cedula: true, fechaNacimiento: true, celular: true, categoriaFederacion: true } },
        },
      })
    : [];
  const vivoPorId = new Map(equiposVivos.map((q) => [q.id, q]));
  const minimoJugadores = FORMATOS[edicion.formato].minimoJugadores;
  const logosPorEmpresa = new Map(empresas.map((e) => [e.id, e.logoUrl]));

  const cedulas = [...new Set(filas.flatMap((p) => jugadoresDe(p.jugadores).map((j) => j.cedula)))];
  const enOtros = cedulas.length
    ? await db.jugador.findMany({
        where: { cedula: { in: cedulas }, equipo: { edicionId, situacion: { not: "RETIRADO" } } },
        select: { cedula: true, equipo: { select: { sufijo: true, empresa: { select: { nombre: true, marca: true } } } } },
      })
    : [];
  const otras = new Map<string, string>(
    enOtros
      .filter((r): r is typeof r & { cedula: string } => Boolean(r.cedula))
      .map((r) => [r.cedula, `${r.equipo.empresa.marca || r.equipo.empresa.nombre}${r.equipo.sufijo ? ` ${r.equipo.sufijo}` : ""}`]),
  );
  const fechas = rangoFechas(edicion.fechaInicio, edicion.fechaFin);

  return filas.map((p) => {
    const jugadores = jugadoresDe(p.jugadores);
    const aprobada = p.situacion === "APROBADA";
    // Una inscripción aprobada ya está en la base: sus jugadores se «repetirían» a sí mismos.
    const alertas = aprobada ? [] : alertasDeCategoria(p.categorias, jugadores, otras);
    const alertasDe = (nombre: string) => alertas.filter((a) => a.jugador === nombre).map((a) => a.mensaje);
    const parecidas = encontrarParecidas(p.empresa, p.marca, empresas).map((e) => {
      const equiposPorCategoria: Record<string, number> = {};
      for (const q of equiposEdicion) if (q.empresaId === e.id) equiposPorCategoria[q.categoria.codigo] = (equiposPorCategoria[q.categoria.codigo] ?? 0) + 1;
      return { id: e.id, nombre: e.nombre, marca: e.marca, equiposPorCategoria };
    });
    const vivo = p.equipoId ? vivoPorId.get(p.equipoId) : undefined;
    const faltantes =
      aprobada || !vivo
        ? []
        : calcularChecklistInscripcion({
            ...p,
            logoUrl: vivo.logoUrl ?? p.logoUrl,
            minimoJugadores,
            jugadores: vivo.jugadores,
          }).faltantes.map((f) => f.etiqueta);
    const aviso = avisoInterno({ empresa: p.empresa, ciudad: edicion.ciudad, categorias: p.categorias, contacto: `${p.contacto} ${p.whatsapp}` });
    const mensajeWa = `Hola ${p.contacto}, te escribimos de la Liga Empresarial de Pádel. Recibimos la inscripción de ${p.empresa} para la LEP ${edicion.ciudad}, del ${fechas}. ¿Confirmamos la categoría y coordinamos el pago?`;
    return {
      id: p.id,
      edicionId: p.edicionId,
      empresa: p.empresa,
      empresaId: p.empresaId,
      marca: p.marca,
      logoUrl: p.empresaId ? (logosPorEmpresa.get(p.empresaId) ?? null) : null,
      sector: p.sector,
      categorias: p.categorias,
      contacto: p.contacto,
      cargo: p.cargo,
      whatsapp: p.whatsapp,
      correo: p.correo,
      comoSupo: p.comoSupo,
      origen: p.origen,
      situacion: p.situacion,
      nota: p.nota,
      creadaEn: p.creadaEn.toISOString(),
      ciudad: edicion.ciudad,
      fechas,
      jugadores: jugadores.map((j) => ({ ...j, alertas: alertasDe(j.nombre) })),
      parecidas: p.empresaId ? [] : parecidas,
      faltantes,
      equipoPreinscritoId: p.equipoId,
      equipoId: aprobada && p.empresaId ? (equiposEdicion.find((q) => q.empresaId === p.empresaId)?.id ?? null) : null,
      aviso,
      urlWhatsApp: `https://wa.me/${p.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(mensajeWa)}`,
      urlGrupo: `https://wa.me/?text=${encodeURIComponent(aviso)}`,
    };
  });
}

function jugadoresDe(json: unknown): { nombre: string; cedula: string; categoria: string; categoriaFederacion: string }[] {
  if (!Array.isArray(json)) return [];
  return json.map((j) => {
    const o = (j ?? {}) as Record<string, unknown>;
    return { nombre: String(o.nombre ?? ""), cedula: String(o.cedula ?? ""), categoria: String(o.categoria ?? ""), categoriaFederacion: etiquetaNivelPadel(String(o.categoriaFederacion ?? "")) ?? "" };
  });
}
