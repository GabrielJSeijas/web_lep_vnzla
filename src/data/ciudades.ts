// Coordenadas de cada ciudad para el mapa, por slug de estado.
// `etiqueta` es el lado del punto donde va el nombre.
export type Ciudad = {
  /** Nombre del estado, para los metadatos (sin consultar la base). */
  nombre: string;
  lat: number;
  lng: number;
  etiqueta: "arriba" | "arribaIzquierda" | "abajo" | "izquierda" | "izquierdaLejos";
};

export const CIUDADES: Record<string, Ciudad> = {
  anzoategui: { nombre: "Anzoátegui", lat: 10.19, lng: -64.69, etiqueta: "abajo" },
  caracas: { nombre: "Caracas", lat: 10.49, lng: -66.88, etiqueta: "arribaIzquierda" },
  bolivar: { nombre: "Bolívar", lat: 8.3, lng: -62.72, etiqueta: "abajo" },
  zulia: { nombre: "Zulia", lat: 10.65, lng: -71.64, etiqueta: "izquierdaLejos" },
  carabobo: { nombre: "Carabobo", lat: 10.16, lng: -68.0, etiqueta: "abajo" },
  tachira: { nombre: "Táchira", lat: 7.77, lng: -72.23, etiqueta: "izquierda" },
  "nueva-esparta": { nombre: "Nueva Esparta", lat: 10.96, lng: -63.85, etiqueta: "arriba" },
};

export const SLUGS_ESTADOS = Object.keys(CIUDADES);

export const CIUDADES_ESPANA = [
  { nombre: "Madrid", lat: 40.42, lng: -3.7, etiqueta: "arriba" },
  { nombre: "Mallorca", lat: 39.62, lng: 2.98, etiqueta: "izquierda" },
] as const;
