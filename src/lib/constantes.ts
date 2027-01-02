// Datos que el cliente todavía tiene que confirmar, y listas editables.

/** TODO cliente: titular definitivo de la portada. */
/**
 * RIF de la liga. Mientras sea `null` el pie de página no muestra nada.
 * TODO(dato): escribir aquí el número cuando el cliente lo entregue.
 */
export const RIF: string | null = null;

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
  { href: "/refuerzos", texto: "Refuerzos" },
] as const;

export const PREGUNTA_REFUERZOS =
  "¿Eres un equipo buscando un refuerzo de jugador o eres un jugador tratando de reforzar un equipo empresarial?";

export type EdicionPreviaPlantilla = {
  estadoSlug: string;
  ciudad: string;
  titulo: string;
  /** Fecha redactada (ej. "Marzo – abril 2026"). Reemplazar con datos de Tony. */
  fechas: string | null;
  /** Lugar / sede (ej. "Club / sede, Caracas"). Reemplazar con datos de Tony. */
  lugar: string | null;
  /** Podio por categoría (1.º campeón, 2.º subcampeón, 3.º y 4.º). Reemplazar con datos de Tony. */
  podio: {
    categoria: string;
    puestos: { puesto: 1 | 2 | 3 | 4; equipo: string }[];
  }[];
};

/**
 * Ediciones previas ya jugadas (1 de 2025 y 2 de 2026).
 */
export const EDICIONES_ANTERIORES: readonly EdicionPreviaPlantilla[] = [
  {
    estadoSlug: "caracas",
    ciudad: "Caracas",
    titulo: "1.ª edición · Caracas · 2025",
    fechas: "27 de septiembre al 15 de noviembre de 2025 (solo sábados)",
    lugar: "Las Mercedes Pádel Club",
    podio: [
      {
        categoria: "6.ª Masculino",
        puestos: [
          { puesto: 1, equipo: "Perfect Smile" },
          { puesto: 2, equipo: "Banco Plaza" },
          { puesto: 3, equipo: "Automercado Santa Rosa" },
        ],
      },
      {
        categoria: "Suma 11 Masculino",
        puestos: [
          { puesto: 1, equipo: "Agua Vip" },
          { puesto: 2, equipo: "La Parada" },
          { puesto: 3, equipo: "SkyClean" },
        ],
      },
      {
        categoria: "Mixto Suma 11",
        puestos: [
          { puesto: 1, equipo: "Agua Vip" },
          { puesto: 2, equipo: "Raabta" },
          { puesto: 3, equipo: "Megalicor" },
        ],
      },
    ],
  },
  {
    estadoSlug: "caracas",
    ciudad: "Caracas",
    titulo: "2.ª edición · Caracas · 2026",
    fechas: "7 de marzo al 25 de abril de 2026 (solo sábados)",
    lugar: "Punto Pádel",
    podio: [
      {
        categoria: "6.ª Masculino",
        puestos: [
          { puesto: 1, equipo: "Banco Plaza" },
          { puesto: 2, equipo: "Abside" },
          { puesto: 3, equipo: "Purolomo" },
        ],
      },
      {
        categoria: "Suma 11 Masculino",
        puestos: [
          { puesto: 1, equipo: "Lubvenca" },
          { puesto: 2, equipo: "DeyDonuts" },
          { puesto: 3, equipo: "Camimpeg" },
        ],
      },
      {
        categoria: "Master 45",
        puestos: [
          { puesto: 1, equipo: "Automercado Santa Rosa" },
          { puesto: 2, equipo: "Replay" },
          { puesto: 3, equipo: "SPS" },
        ],
      },
    ],
  },
  {
    estadoSlug: "caracas",
    ciudad: "Caracas",
    titulo: "3.ª edición · Caracas · 2026",
    fechas: "26 de septiembre al 14 de noviembre de 2026 (solo sábados)",
    lugar: "Punto Pádel",
    podio: [
      {
        categoria: "6.ª Masculino",
        puestos: [
          { puesto: 1, equipo: "Maxiautos" },
          { puesto: 2, equipo: "Cima Constructora" },
          { puesto: 3, equipo: "G-Network" },
        ],
      },
      {
        categoria: "Suma 11 Masculino",
        puestos: [
          { puesto: 1, equipo: "Apuestas 07" },
          { puesto: 2, equipo: "Lubvenca" },
          { puesto: 3, equipo: "SkyClean" },
        ],
      },
      {
        categoria: "Master 45",
        puestos: [
          { puesto: 1, equipo: "Automercado Santa Rosa" },
          { puesto: 2, equipo: "Replay" },
          { puesto: 3, equipo: "BAIC" },
        ],
      },
    ],
  },
];

/** Tope de jugadores por equipo en la planilla nueva. TODO(decisión: D-19) */
export const MAX_JUGADORES = 14;

/** Instagram de cada jugador: se pide, pero es opcional. */
export const INSTAGRAM_JUGADOR = true;

/**
 * Logo de la empresa (opcional). Debe coincidir con lo que acepta `src/server/storage` (PNG, JPG,
 * WebP y PDF, hasta 5 MB). TODO(decisión: formatos, Stefano y Tony): la diseñadora pidió vectorizado
 * (AI, EPS, SVG o PDF); AI, EPS y SVG requieren habilitarlos en el almacenamiento antes de pedirlos aquí.
 */
export const LOGO_VECTORIZADO = {
  obligatorio: false,
  extensiones: [".pdf", ".png", ".jpg", ".jpeg", ".webp"],
  maxMB: 5,
} as const;
