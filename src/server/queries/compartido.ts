import "server-only";
import type { Prisma } from "@prisma/client";
import manifiesto from "../../../public/logos/empresas/manifest.json";

export const selectEdicion = {
  id: true,
  ciudad: true,
  numero: true,
  fechaInicio: true,
  fechaFin: true,
  situacion: true,
  formato: true,
  precioJugador: true,
  minimoEquipo: true,
  minimoJugadores: true,
  partidosGarantizados: true,
  partidosFinal: true,
  sede: {
    select: {
      nombre: true,
      slug: true,
      logoUrl: true,
      direccion: true,
      url: true,
      mapaUrl: true,
      canchas: true,
      estacionamiento: true,
      contacto: true,
    },
  },
} satisfies Prisma.EdicionSelect;

type FilaEdicion = Prisma.EdicionGetPayload<{ select: typeof selectEdicion }>;

/** Decimal → number, para poder pasar la edición a componentes cliente. */
export function plana<T extends FilaEdicion>(e: T) {
  return {
    ...e,
    precioJugador: e.precioJugador.toNumber(),
    minimoEquipo: e.minimoEquipo.toNumber(),
  };
}

export type EdicionPublica = ReturnType<typeof plana<FilaEdicion>>;

// Logos cuyo nombre está sin confirmar: no se escribe el nombre en pantalla.
const sinConfirmar = new Set(
  manifiesto.filter((m) => m.nombre.includes("(verificar")).map((m) => m.archivo),
);

export type Logo = {
  id: number;
  nombre: string;
  logoUrl: string | null;
  confirmado: boolean;
};

export function logo(
  id: number,
  empresa: { nombre: string; marca: string | null },
  logoUrl: string | null,
): Logo {
  return {
    id,
    nombre: empresa.marca || empresa.nombre,
    logoUrl,
    confirmado: !(logoUrl && sinConfirmar.has(logoUrl)),
  };
}

export const selectEquipoPartido = {
  id: true,
  sufijo: true,
  empresa: { select: { nombre: true, marca: true } },
} satisfies Prisma.EquipoSelect;

export const selectPartido = {
  id: true,
  fecha: true,
  hora: true,
  cancha: true,
  situacion: true,
  ganadorId: true,
  categoria: { select: { nombre: true } },
  local: { select: selectEquipoPartido },
  visitante: { select: selectEquipoPartido },
  sets: {
    orderBy: { numero: "asc" },
    select: { juegosLocal: true, juegosVisitante: true },
  },
} satisfies Prisma.PartidoSelect;

export type PartidoPublico = Prisma.PartidoGetPayload<{ select: typeof selectPartido }>;
