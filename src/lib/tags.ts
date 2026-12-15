// Etiquetas de caché. Las lecturas públicas se etiquetan con estas y cada
// Server Action de escritura invalida solo las que afecta.
export const TAGS = {
  portada: "portada",
  ediciones: "ediciones",
  edicion: (id: number) => `edicion:${id}`,
  tabla: (edicionId: number) => `tabla:${edicionId}`,
  partidos: "partidos",
  bolsa: "bolsa",
  patrocinantes: "patrocinantes",
  empresas: "empresas",
  cifras: "cifras",
  sedes: "sedes",
  config: "config-web",
} as const;
