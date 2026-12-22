// Datos que el cliente todavía tiene que confirmar, y listas editables.

/** TODO cliente: titular definitivo de la portada. */
/** TODO cliente: RIF de la liga. */
export const RIF = "Pendiente";

/** TODO cliente: dirección exacta de La Marina (se guarda en Sede.direccion). */
export const DIRECCION_PENDIENTE = "Dirección exacta por confirmar";

export const TEMPORADA = 2027;

export const SECTORES = [
  "Alimentos y bebidas",
  "Automotriz",
  "Banca y seguros",
  "Comercio y distribución",
  "Construcción e inmobiliaria",
  "Educación",
  "Energía y petróleo",
  "Logística y transporte",
  "Salud y farmacia",
  "Servicios profesionales",
  "Tecnología y telecomunicaciones",
  "Turismo y hotelería",
  "Otro",
] as const;

export const COMO_SUPO = [
  "Instagram",
  "Un conocido",
  "La web",
  "Un patrocinante",
  "Otro",
] as const;

export const NIVELES_PATROCINIO = [
  { valor: "CIRCUITO", etiqueta: "Patrocinante del circuito" },
  { valor: "REGIONAL", etiqueta: "Patrocinante regional" },
  { valor: "ALIADO", etiqueta: "Aliado de producto o servicio" },
] as const;

export const NAVEGACION = [
  { href: "/#temporada", texto: "Temporada 2027" },
  { href: "/inscripcion", texto: "Inscríbete" },
  { href: "/patrocinio", texto: "Patrocina" },
  { href: "/bases", texto: "Fórmula LEP" },
  { href: "/#quienes-somos", texto: "Quiénes somos" },
  { href: "/bolsa", texto: "Refuerzos" },
] as const;

export const PREGUNTA_REFUERZOS =
  "¿Eres un equipo buscando un refuerzo de jugador o eres un jugador tratando de reforzar un equipo empresarial?";

/** Ediciones ya jugadas. TODO(confirmar): orden, fechas, sede y campeones con la liga. */
export const EDICIONES_ANTERIORES = [
  { ciudad: "Caracas", titulo: "Primera edición en Caracas" },
  { ciudad: "Caracas", titulo: "Segunda edición en Caracas" },
] as const;

/**
 * Preinscripción con la planilla oficial (G10). Apagada en producción hasta que
 * el servidor guarde los campos nuevos (S1 a S3): recoger datos que no se
 * guardan no es opción. Se enciende en desarrollo o con NEXT_PUBLIC_PREINSCRIPCION_V2=1.
 */
export const PREINSCRIPCION_V2 =
  process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_PREINSCRIPCION_V2 === "1";

/** Tope de jugadores por equipo en la planilla nueva. TODO(decisión: D-19) */
export const MAX_JUGADORES = 14;

/** TODO(confirmar): D-8, ¿se pide el Instagram de cada jugador? */
export const INSTAGRAM_JUGADOR = true;

/**
 * Logo vectorizado para el backing. TODO(confirmar): D-4, obligatoriedad, formatos
 * y tamaño máximo los decide Tony; solo se cambian aquí.
 */
export const LOGO_VECTORIZADO = {
  obligatorio: false,
  extensiones: [".svg", ".ai", ".eps", ".pdf"],
  maxMB: 10,
} as const;
