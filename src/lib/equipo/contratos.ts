// Contrato compartido para el portal /equipo (compatible con la parte de Gabriel).
// Incluye únicamente helpers puros sin acceso a base de datos ni datos sensibles.

import type { FormatoTorneo } from "@/lib/jornadas/formato-torneo";

export interface MiEquipo {
  id: number;
  nombre: string;
  sufijo: string;
  grupo: string;
  logoUrl: string | null;
  situacion: string;
  categoriaId: number;
  edicionId: number;
  posicionFinal: number | null;
  multiplesGruposEnCategoria: boolean;
  empresa: { nombre: string; marca: string | null; logoUrl: string | null };
  categoria: { id: number; nombre: string; codigo: string };
  edicion: {
    id: number;
    ciudad: string;
    numero: number;
    temporada: number;
    formato: FormatoTorneo;
    situacion: string;
    estadoJornadas: string;
    estado: { nombre: string };
  };
}

export interface JugadorNominaEquipo {
  id: number;
  nombre: string;
  estado: "PENDIENTE" | "APROBADO" | "RECHAZADO";
  notaRechazo: string | null;
}

export interface FilaGrupoEquipo {
  equipoId: number;
  nombre: string;
  logoUrl: string | null;
  posicion: number;
  pj: number;
  pg: number;
  pp: number;
  sg: number;
  sf: number;
  sc: number;
  gf: number;
  gc: number;
  puntos: number;
  retirado: boolean;
}

export interface GrupoConTablaEquipo {
  letra: string;
  filas: FilaGrupoEquipo[];
}

export interface CategoriaConGruposEquipo {
  id: number;
  nombre: string;
  codigo: string;
  multiplesGrupos: boolean;
  grupos: GrupoConTablaEquipo[];
}

export interface SerieResumenEquipo {
  partidoId: number;
  serieId: string | null;
  categoriaId: number;
  categoriaNombre: string;
  grupo: string;
  multiplesGrupos: boolean;
  jornada: number;
  fecha: string | null;
  hora: string | null;
  cancha: string | null;
  fase: "GRUPOS" | "ELIMINATORIA";
  ronda: "SEMIFINAL" | "TERCER_PUESTO" | "FINAL" | null;
  etiqueta: string | null;
  situacion: "PROGRAMADO" | "JUGADO" | "WO" | "ANULADO";
  localId: number | null;
  localNombre: string | null;
  localLogo: string | null;
  visitanteId: number | null;
  visitanteNombre: string | null;
  visitanteLogo: string | null;
  reglaLocal: string | null;
  reglaVisitante: string | null;
  ganadorId: number | null;
  marcador: string | null;
  tieneTiebreakDesempate: boolean;
  ganadorTiebreakId: number | null;
}

export interface DueloDetalleEquipo {
  orden: number;
  situacion: "PROGRAMADO" | "JUGADO" | "WO" | "ANULADO";
  ganadorId: number | null;
  localJugadores: string[];
  visitanteJugadores: string[];
  sets: {
    numero: number;
    juegosLocal: number;
    juegosVisitante: number;
    superTiebreak: boolean;
  }[];
}

export interface SerieDetalleEquipo extends SerieResumenEquipo {
  formato: FormatoTorneo;
  duelos: DueloDetalleEquipo[];
  tiebreakDesempate: {
    situacion: "PROGRAMADO" | "JUGADO" | "WO" | "ANULADO";
    ganadorId: number | null;
    juegosLocal: number | null;
    juegosVisitante: number | null;
  } | null;
}

export interface RivalResumenEquipo {
  equipoId: number;
  nombre: string;
  logoUrl: string | null;
  grupo: string;
  posicion: number;
  pj: number;
  pg: number;
  pp: number;
  puntos: number;
  retirado: boolean;
  cruceConmigo: {
    partidoId: number;
    jornada: number;
    hora: string | null;
    cancha: string | null;
    fase: "GRUPOS" | "ELIMINATORIA";
    etiqueta: string | null;
    resultado: "GANADO" | "PERDIDO" | "EMPATE" | "PENDIENTE";
    marcador: string | null;
    tieneTiebreakDesempate: boolean;
  } | null;
}

export function formatearHora12(hora: string | null | undefined): string {
  if (!hora || !hora.trim()) return "Hora por confirmar";
  const m = /^(\d{1,2}):(\d{2})$/.exec(hora.trim());
  if (!m) return hora;
  const h24 = Number(m[1]);
  const min = m[2];
  const suf = h24 >= 12 ? "pm" : "am";
  const h12 = h24 % 12 || 12;
  return `${h12}:${min} ${suf}`;
}

export function invertirMarcador(marcador: string | null): string | null {
  if (!marcador) return null;
  const partes = marcador.split(/[–-]/).map((s) => s.trim());
  if (partes.length !== 2) return marcador;
  return `${partes[1]}–${partes[0]}`;
}

export function marcadorParaEquipo(
  serie: Pick<SerieResumenEquipo, "localId" | "marcador">,
  equipoId: number,
): string | null {
  if (!serie.marcador) return null;
  return serie.localId === equipoId ? serie.marcador : invertirMarcador(serie.marcador);
}

export function obtenerResumenProximoYUltimo(
  series: SerieResumenEquipo[],
  miEquipoId: number,
): { proximo: SerieResumenEquipo | null; ultimo: SerieResumenEquipo | null } {
  const mias = series.filter(
    (s) =>
      s.situacion !== "ANULADO" &&
      (s.localId === miEquipoId || s.visitanteId === miEquipoId),
  );

  const ordenAsc = [...mias].sort(
    (a, b) => a.jornada - b.jornada || a.partidoId - b.partidoId,
  );
  const proximo = ordenAsc.find((s) => s.situacion === "PROGRAMADO") ?? null;

  const jugadas = ordenAsc.filter(
    (s) => s.situacion === "JUGADO" || s.situacion === "WO",
  );
  const ultimo = jugadas.length > 0 ? jugadas[jugadas.length - 1]! : null;

  return { proximo, ultimo };
}

export function armarRivalesDeMiGrupo(
  mi: Pick<MiEquipo, "id" | "categoriaId" | "grupo">,
  grupos: CategoriaConGruposEquipo[],
  series: SerieResumenEquipo[],
): RivalResumenEquipo[] {
  const cat = grupos.find((c) => c.id === mi.categoriaId);
  const grupo =
    cat?.grupos.find((g) => g.letra === mi.grupo) ?? cat?.grupos[0] ?? null;
  if (!grupo) return [];

  const misSeries = series.filter(
    (s) =>
      s.situacion !== "ANULADO" &&
      s.categoriaId === mi.categoriaId &&
      (s.localId === mi.id || s.visitanteId === mi.id),
  );

  return grupo.filas
    .filter((f) => f.equipoId !== mi.id)
    .map((fila) => {
      // Priorizar cruce de fase de grupos; si no existe, usar cruce eliminatorio.
      const cruces = misSeries.filter(
        (s) => s.localId === fila.equipoId || s.visitanteId === fila.equipoId,
      );
      const cruce =
        cruces.find((s) => s.fase === "GRUPOS") ??
        cruces[0] ??
        null;

      if (!cruce) {
        return {
          equipoId: fila.equipoId,
          nombre: fila.nombre,
          logoUrl: fila.logoUrl,
          grupo: grupo.letra,
          posicion: fila.posicion,
          pj: fila.pj,
          pg: fila.pg,
          pp: fila.pp,
          puntos: fila.puntos,
          retirado: fila.retirado,
          cruceConmigo: null,
        };
      }

      const cerrada = cruce.situacion === "JUGADO" || cruce.situacion === "WO";
      const resultado: "GANADO" | "PERDIDO" | "EMPATE" | "PENDIENTE" = !cerrada
        ? "PENDIENTE"
        : cruce.ganadorId === mi.id
          ? "GANADO"
          : cruce.ganadorId != null
            ? "PERDIDO"
            : "EMPATE";

      return {
        equipoId: fila.equipoId,
        nombre: fila.nombre,
        logoUrl: fila.logoUrl,
        grupo: grupo.letra,
        posicion: fila.posicion,
        pj: fila.pj,
        pg: fila.pg,
        pp: fila.pp,
        puntos: fila.puntos,
        retirado: fila.retirado,
        cruceConmigo: {
          partidoId: cruce.partidoId,
          jornada: cruce.jornada,
          hora: cruce.hora,
          cancha: cruce.cancha,
          fase: cruce.fase,
          etiqueta: cruce.etiqueta,
          resultado,
          marcador: cerrada ? marcadorParaEquipo(cruce, mi.id) : null,
          tieneTiebreakDesempate: cruce.tieneTiebreakDesempate,
        },
      };
    });
}

export function ordenarRivales(
  rivales: RivalResumenEquipo[],
  criterio: "posicion" | "cruce",
): RivalResumenEquipo[] {
  const copia = [...rivales];
  if (criterio === "posicion") {
    return copia.sort(
      (a, b) => a.posicion - b.posicion || a.nombre.localeCompare(b.nombre, "es"),
    );
  }
  return copia.sort((a, b) => {
    const peso = (r: RivalResumenEquipo) => {
      if (!r.cruceConmigo) return 3;
      return r.cruceConmigo.resultado === "PENDIENTE" ? 0 : 1;
    };
    const pa = peso(a);
    const pb = peso(b);
    if (pa !== pb) return pa - pb;
    if (a.cruceConmigo && b.cruceConmigo) {
      if (a.cruceConmigo.jornada !== b.cruceConmigo.jornada) {
        return a.cruceConmigo.jornada - b.cruceConmigo.jornada;
      }
    }
    return a.posicion - b.posicion;
  });
}

export function etiquetaEdicionCorta(edicion: {
  ciudad: string;
  numero: number;
}): string {
  const ord =
    edicion.numero === 1
      ? "1.ª"
      : edicion.numero === 2
        ? "2.ª"
        : edicion.numero === 3
          ? "3.ª"
          : `${edicion.numero}.ª`;
  return `${edicion.ciudad} · ${ord} edición`;
}
