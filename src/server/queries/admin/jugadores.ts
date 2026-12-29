import "server-only";
import { nombreEquipo } from "@/lib/formato";
import {
  agruparJugadoresGlobal,
  type GrupoJugadorGlobal,
  type RegistroJugadorGlobal,
} from "@/lib/admin/jugadores-global";
import { db } from "../../db";

/**
 * Consulta PRIVADA exclusiva de ADMIN y MESA_TECNICA (vive bajo queries/admin/).
 * Incluye cédula y categoriaLep. Jamás llamar desde páginas públicas ni /equipo.
 */
export async function listarBaseGlobalJugadores(): Promise<{
  grupos: GrupoJugadorGlobal[];
  ediciones: { id: number; label: string }[];
  totalRegistros: number;
}> {
  const [filas, edicionesDb] = await Promise.all([
    db.jugador.findMany({
      orderBy: [{ nombre: "asc" }, { id: "asc" }],
      select: {
        id: true,
        nombre: true,
        apellido: true,
        cedula: true,
        categoriaFederacion: true,
        categoriaLep: true,
        equipoId: true,
        equipo: {
          select: {
            sufijo: true,
            edicionId: true,
            empresa: { select: { nombre: true, marca: true } },
            categoria: { select: { codigo: true } },
            edicion: { select: { ciudad: true, numero: true, temporada: true } },
          },
        },
      },
    }),
    db.edicion.findMany({
      orderBy: [{ temporada: "desc" }, { fechaInicio: "desc" }],
      select: { id: true, ciudad: true, numero: true, temporada: true },
    }),
  ]);

  const registros: RegistroJugadorGlobal[] = filas.map((j) => ({
    id: j.id,
    nombre: j.nombre,
    apellido: j.apellido,
    cedula: j.cedula,
    categoriaFederacion: j.categoriaFederacion,
    categoriaLep: j.categoriaLep,
    equipoId: j.equipoId,
    equipoNombre: nombreEquipo(j.equipo),
    categoriaCodigo: j.equipo.categoria.codigo,
    edicionId: j.equipo.edicionId,
    edicionLabel: `${j.equipo.edicion.ciudad} · Ed. ${j.equipo.edicion.numero} · ${j.equipo.edicion.temporada}`,
  }));

  return {
    grupos: agruparJugadoresGlobal(registros),
    ediciones: edicionesDb.map((e) => ({
      id: e.id,
      label: `${e.ciudad} · Ed. ${e.numero} · ${e.temporada}`,
    })),
    totalRegistros: registros.length,
  };
}
