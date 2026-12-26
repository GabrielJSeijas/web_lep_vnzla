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
    nombre: "Formato Regiones",
    dias: "Cinco días, de martes a sábado",
    hora: "desde las 5:30 de la tarde",
    horario: "Desde las 5:30 p. m.",
  },
  CARACAS: {
    nombre: "Formato Caracas",
    dias: "Siete sábados seguidos",
    hora: "desde las 10:30 de la mañana",
    horario: "Desde las 10:30 a. m.",
  },
};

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

/** Caracas: «85 $ + IVA»; Regiones: «60 $, todo incluido». TODO(decisión: D-20) */
export function precioPorJugador(e: Pick<DatosFormato, "formato" | "precioJugador">) {
  return e.formato === "CARACAS"
    ? `${e.precioJugador} $ + IVA por jugador`
    : `${e.precioJugador} $ por jugador, todo incluido`;
}

export function textoPrecio(e: DatosFormato) {
  return `${precioPorJugador(e)}, mínimo ${e.minimoEquipo} $ por equipo. ${lineaBCV}.`;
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
  estado: { nombre: string };
  sede?: { nombre: string } | null;
  fechaInicio: Date;
  fechaFin: Date;
}) {
  return [e.estado.nombre, e.sede?.nombre ?? "Sede por confirmar", rangoFechas(e.fechaInicio, e.fechaFin)].join(" · ");
}

/** «https://www.instagram.com/club/» → «instagram.com/club» */
export function enlaceCorto(url: string) {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/[?#].*$/, "").replace(/\/$/, "");
}
