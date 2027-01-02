export const COOKIE_PARADA_ACTIVA = "lep_parada_activa";

export const RUTAS_GLOBALES = [
  "/admin/ediciones",
  "/admin/sedes",
  "/admin/empresas",
  "/admin/carruseles",
  "/admin/patrocinio",
  "/admin/avisos",
  "/admin/usuarios",
  "/admin/cifras",
  "/admin/configuracion",
] as const;

export function esRutaGlobal(pathname: string): boolean {
  return RUTAS_GLOBALES.some(
    (ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`),
  );
}

function conQuery(
  base: string,
  params: Record<string, string | number | boolean | undefined | null>,
): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "" || value === false) {
      continue;
    }
    qs.set(key, value === true ? "1" : String(value));
  }
  const str = qs.toString();
  return str ? `${base}?${str}` : base;
}

export function rutaResumen(edicionId?: string | number): string {
  return conQuery("/admin", { edicion: edicionId });
}

export function rutaPreinscripciones(
  opts: { estado?: string; id?: string | number; edicion?: string | number } = {},
): string {
  return conQuery("/admin/preinscripciones", opts);
}

export function rutaEquipos(
  opts: {
    equipoId?: string | number;
    filtro?: "pendientes" | "retirados" | "todos";
    edicion?: string | number;
  } = {},
): string {
  return conQuery("/admin/equipos", opts);
}

export function rutaBolsa(
  opts: {
    tab?: "revisar" | "publicadas" | "caducadas";
    edicion?: string | number;
  } = {},
): string {
  return conQuery("/admin/refuerzos", opts);
}

export function rutaArmarTorneo(edicionId?: string | number): string {
  return conQuery("/admin/armar-torneo", { edicion: edicionId });
}

export function rutaJornadas(edicionId?: string | number): string {
  return conQuery("/admin/jornadas", { edicion: edicionId });
}

export function rutaTorneoInteligente(tieneGrillaOficial: boolean): string {
  return tieneGrillaOficial ? "/admin/fase2/horarios" : "/admin/fase2/grupos";
}

export function rutaGrupos(edicionId?: string | number): string {
  return conQuery("/admin/fase2/grupos", { edicion: edicionId });
}

export function rutaGrilla(
  opts: {
    fecha?: string;
    cat?: string | number;
    grp?: string;
    estado?: string;
    serieId?: string | number;
    partidoId?: string | number;
    sinUbicar?: boolean;
    conflictos?: boolean;
    equipoId?: string | number;
    edicion?: string | number;
  } = {},
): string {
  return conQuery("/admin/fase2/horarios", opts);
}

export function rutaTablas(
  opts: {
    cat?: string | number;
    grp?: string;
    vista?: "grupo" | "todos";
    edicion?: string | number;
  } = {},
): string {
  return conQuery("/admin/resultados", opts);
}

export function rutaEliminatorias(
  opts: {
    cat?: string | number;
    llaveId?: string | number;
    edicion?: string | number;
  } = {},
): string {
  return conQuery("/admin/fase2/eliminatorias", opts);
}

export function rutaHistorial(
  opts: {
    parada?: string | number | "todas";
    partidoId?: string | number;
    llaveId?: string | number;
    cat?: string | number;
    edicion?: string | number;
  } = {},
): string {
  return conQuery("/admin/historial", opts);
}