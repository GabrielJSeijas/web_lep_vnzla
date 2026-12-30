/**
 * Fotos de «Quiénes somos»: una o varias (con varias se ve como mosaico).
 * TODO(asset): fotos de jornada reales; copiarlas a public/img/ y agregarlas aquí (con 2 o 3 se ve como mosaico).
 */
export const FOTOS_QUIENES_SOMOS: string[] = ["/img/temp/quienes-somos.jpg"];

/**
 * Fotos de «Lepworking» (carrusel circular).
 * TODO(asset: H27): reemplazar con fotos de networking aprobadas por Tony (nombre de empresa, no persona).
 */
export const FOTOS_LEPWORKING: { src: string | null; alt: string; etiqueta: string }[] = [
  { src: null, alt: "Empresas conectando antes del torneo", etiqueta: "Antes · Conoce las marcas" },
  { src: null, alt: "Networking durante la jornada", etiqueta: "Durante · Comparte en cancha" },
  { src: null, alt: "Relaciones comerciales después de la parada", etiqueta: "Después · Quedan las relaciones" },
];

// Fotos del evento. TODO cliente: pedir las originales.
// Para las que faltan, copiar el archivo a public/img/ y poner aquí la ruta
// (por ejemplo "/img/heroe.jpg"); mientras sean null se ve el fondo marino.
export const FOTOS: Record<
  "heroe" | "lepworking" | "cierre" | "quienesSomos" | "tarjetaInscribe" | "tarjetaPatrocina",
  string | null
> = {
  heroe: null, // TODO foto del héroe
  lepworking: null, // TODO foto del opening
  cierre: null, // TODO foto del cierre
  quienesSomos: "/img/temp/quienes-somos.jpg", // TODO temporal (recorte del borrador)
  tarjetaInscribe: "/img/temp/tarjeta-inscribe.jpg", // TODO temporal
  tarjetaPatrocina: "/img/temp/tarjeta-patrocina.jpg", // TODO temporal
};
