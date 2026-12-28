// Funciones puras de presentación. Las cifras de inscripción salen siempre de
// la edición; aquí solo se redactan.

export type Formato = "INTERIOR" | "CARACAS";
export type Situacion =
  | "PROXIMAMENTE"
  | "INSCRIPCIONES_ABIERTAS"
  | "EN_JUEGO"
  | "FINALIZADA";

export type DatosFormato = {
  formato: Formato;
  precioJugador: number;
  minimoEquipo: number;
  minimoJugadores: number;
  partidosGarantizados: number;
  partidosFinal: number;
};

export const lineaBCV =
  "Se factura a la empresa en bolívares a la tasa del BCV";

/** Días y horario dependen del formato (guía, sección 5). */
export const CALENDARIO_FORMATO: Record<
  Formato,
  { nombre: string; dias: string; hora: string; horario: string }
> = {
  INTERIOR: {
    nombre: "Formato en las regiones",
    dias: "Cinco días, de martes a sábado",
    hora: "desde las 5:30 de la tarde",
    horario: "Dos bloques de dos horas desde las 5:30 p. m.",
  },
  CARACAS: {
    nombre: "Formato Caracas",
    dias: "Siete sábados seguidos",
    hora: "desde las 10:30 de la mañana",
    horario: "Tres bloques: 10:30 a. m. a 2:00 p. m., 2:00 a 5:30 p. m. y 5:30 a 9:00 p. m.",
  },
};

/** Un bloque de juego: horas «HH:MM» de 24 h. */
export type BloqueHorario = { inicio: string; fin: string };

const aMinutos = (h: string) => {
  const [hh = "0", mm = "0"] = h.split(":");
  return Number(hh) * 60 + Number(mm);
};

function hora12(h: string, conSufijo = true) {
  const min = aMinutos(h);
  const hh = Math.floor(min / 60);
  const mm = String(min % 60).padStart(2, "0");
  const sufijo = hh >= 12 ? "p. m." : "a. m.";
  return `${hh % 12 || 12}:${mm}${conSufijo ? ` ${sufijo}` : ""}`;
}

const mismaMitad = (a: string, b: string) => aMinutos(a) >= 720 === aMinutos(b) >= 720;

/**
 * Línea de horario de una parada, armada con sus bloques.
 * Caracas: «Tres bloques: 10:30 a. m. a 2:00 p. m., 2:00 a 5:30 p. m. y 5:30 a 9:00 p. m.»
 * Regiones: «Dos bloques de dos horas desde las 5:30 p. m.»
 */
export function formatearBloques(formato: Formato, bloques: readonly BloqueHorario[]): string {
  if (bloques.length === 0) return CALENDARIO_FORMATO[formato].horario;
  const palabra = bloques.length === 1 ? "Un bloque" : `${mayuscula(enPalabras(bloques.length))} bloques`;
  if (formato === "CARACAS") {
    const tramos = bloques.map((b) =>
      `${hora12(b.inicio, !mismaMitad(b.inicio, b.fin))} a ${hora12(b.fin)}`,
    );
    const lista = tramos.length > 1 ? `${tramos.slice(0, -1).join(", ")} y ${tramos.at(-1)}` : tramos[0];
    return `${palabra}: ${lista}`;
  }
  const horas = (aMinutos(bloques[0]!.fin) - aMinutos(bloques[0]!.inicio)) / 60;
  return `${palabra} de ${enPalabras(horas)} ${horas === 1 ? "hora" : "horas"} desde las ${hora12(bloques[0]!.inicio)}`;
}

/** «Caracas · 4.ª edición». Única fuente de esta etiqueta: mapa, página de Caracas y listas de formularios. */
export function etiquetaParada(e: { ciudad: string; numero: number }) {
  return `${e.ciudad} · ${e.numero}.ª edición`;
}

/** «18 partidos garantizados, 6 más si llegas a la final» */
export function lineaPartidos(e: Pick<DatosFormato, "partidosGarantizados" | "partidosFinal">) {
  return `${e.partidosGarantizados} partidos garantizados, ${e.partidosFinal} más si llegas a la final`;
}

// Las fechas son @db.Date: medianoche UTC. Se formatean en UTC.
function partes(fecha: Date, mes: "long" | "short") {
  const p = new Intl.DateTimeFormat("es-VE", {
    day: "numeric",
    month: mes,
    timeZone: "UTC",
  }).formatToParts(fecha);
  return {
    dia: p.find((x) => x.type === "day")!.value,
    mes: p.find((x) => x.type === "month")!.value.replace(".", ""),
  };
}

export function fechaLarga(fecha: Date) {
  const { dia, mes } = partes(fecha, "long");
  return `${dia} de ${mes}`;
}

const mismoMes = (a: Date, b: Date) =>
  a.getUTCMonth() === b.getUTCMonth() &&
  a.getUTCFullYear() === b.getUTCFullYear();

export function rangoFechas(inicio: Date, fin: Date) {
  return mismoMes(inicio, fin)
    ? `${partes(inicio, "long").dia} al ${fechaLarga(fin)}`
    : `${fechaLarga(inicio)} al ${fechaLarga(fin)}`;
}

/** Versión corta para el mapa: «23–27 feb». */
export function rangoCorto(inicio: Date, fin: Date) {
  const a = partes(inicio, "short");
  const b = partes(fin, "short");
  return mismoMes(inicio, fin)
    ? `${a.dia}–${b.dia} ${b.mes}`
    : `${a.dia} ${a.mes}–${b.dia} ${b.mes}`;
}

const UNIDADES = [
  "cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho",
  "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis",
  "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiuno", "veintidós",
  "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete",
  "veintiocho", "veintinueve", "treinta",
];

export function enPalabras(n: number) {
  return UNIDADES[n] ?? String(n);
}

const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** «Todo incluido: 85 $ por jugador». Costo todo incluido en todas las ediciones (diseñadora, 26-12). */
export function precioPorJugador(e: Pick<DatosFormato, "precioJugador">) {
  return `Todo incluido: ${e.precioJugador}\u00a0$ por jugador`;
}

export function textoPrecio(e: DatosFormato) {
  return `${precioPorJugador(e)}, mínimo ${e.minimoEquipo}\u00a0$ por equipo. ${lineaBCV}.`;
}

export function textoJuego(e: DatosFormato) {
  const c = CALENDARIO_FORMATO[e.formato];
  return (
    `${c.dias}, ${c.hora}. ` +
    `${mayuscula(enPalabras(e.partidosGarantizados))} partidos garantizados y ` +
    `${enPalabras(e.partidosFinal)} más si llegas a la final. ` +
    `Mínimo ${enPalabras(e.minimoJugadores)} jugadores por equipo.`
  );
}

/** Párrafo completo de «Cómo se juega aquí». */
export function textoFormato(e: DatosFormato) {
  return `${textoJuego(e)} ${textoPrecio(e)}`;
}

/** Microcopy bajo el botón de inscripción. */
export function microcopyInscripcion(e: DatosFormato) {
  return `${precioPorJugador(e)}. ${lineaBCV}`;
}

export function etiquetaSituacion(situacion: Situacion) {
  return {
    PROXIMAMENTE: "Próximamente",
    INSCRIPCIONES_ABIERTAS: "Inscripciones abiertas",
    EN_JUEGO: "En juego",
    FINALIZADA: "Finalizada",
  }[situacion];
}

export function nombreEquipo(e: {
  sufijo: string;
  empresa: { nombre: string; marca: string | null };
}) {
  const base = e.empresa.marca || e.empresa.nombre;
  return e.sufijo ? `${base} ${e.sufijo}` : base;
}

/** «Anzoátegui · La Marina Sport Club · 23 al 27 de febrero» */
export function etiquetaEdicion(e: {
  estado: { nombre: string; slug?: string };
  ciudad?: string;
  numero?: number;
  sede?: { nombre: string } | null;
  fechaInicio: Date;
  fechaFin: Date;
}) {
  // Caracas tiene dos ediciones en la temporada: la lista debe distinguirlas.
  const lugar =
    e.estado.slug === "caracas" && e.ciudad && e.numero ? etiquetaParada({ ciudad: e.ciudad, numero: e.numero }) : e.estado.nombre;
  return [lugar, e.sede?.nombre ?? "Sede por confirmar", rangoFechas(e.fechaInicio, e.fechaFin)].join(" · ");
}

/** «https://www.instagram.com/club/» → «instagram.com/club» */
export function enlaceCorto(url: string) {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/[?#].*$/, "").replace(/\/$/, "");
}
