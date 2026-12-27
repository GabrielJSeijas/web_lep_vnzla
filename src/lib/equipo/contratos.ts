// Helpers puros de presentación para el portal cliente /equipo.
// Los tipos de dominio y las consultas viven en src/server/queries/equipo.ts.

import type { RivalResumenEquipo, SerieResumenEquipo } from "@/server/queries/equipo";

export interface JugadorNominaEquipo {
  id: number;
  nombre: string;
  estado: "PENDIENTE" | "APROBADO" | "RECHAZADO";
  notaRechazo: string | null;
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
