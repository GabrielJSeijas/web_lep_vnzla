// Lógica pura compartida para el flujo de preinscripción viva (S0b).
// Sin dependencias de servidor: se usa en /equipo, /admin y pruebas unitarias.

export const NIVELES_CATEGORIA_PADEL = [
  { valor: "PRIMERA", etiqueta: "1.ª" },
  { valor: "SEGUNDA", etiqueta: "2.ª" },
  { valor: "TERCERA", etiqueta: "3.ª" },
  { valor: "CUARTA", etiqueta: "4.ª" },
  { valor: "QUINTA", etiqueta: "5.ª" },
  { valor: "SEXTA", etiqueta: "6.ª" },
  { valor: "SEPTIMA", etiqueta: "7.ª" },
] as const;

export type NivelCategoriaPadelValor = (typeof NIVELES_CATEGORIA_PADEL)[number]["valor"];

export const VALORES_NIVEL_PADEL = NIVELES_CATEGORIA_PADEL.map((n) => n.valor) as [
  NivelCategoriaPadelValor,
  ...NivelCategoriaPadelValor[],
];

export function etiquetaNivelPadel(valor: string | null | undefined): string | null {
  if (!valor) return null;
  return NIVELES_CATEGORIA_PADEL.find((n) => n.valor === valor)?.etiqueta ?? null;
}

/**
 * Regla de las 2 vistas del portal `/equipo`:
 * - Solo cuando el equipo está APROBADO y la edición ya pasó a EN_JUEGO (o FINALIZADA)
 *   se habilitan las vistas de Torneo y Mis Rivales.
 * - En cualquier otro caso, el equipo solo ve y edita su propia ficha de inscripción.
 */
export function puedeVerTorneoEquipo(
  situacionEquipo: string,
  situacionEdicion: string,
): boolean {
  return (
    situacionEquipo === "APROBADO" &&
    (situacionEdicion === "EN_JUEGO" || situacionEdicion === "FINALIZADA")
  );
}

/** Mientras la edición no haya pasado a EN_JUEGO/FINALIZADA (y no esté retirado), el equipo edita su ficha. */
export function puedeEditarMiInscripcion(
  situacionEquipo: string,
  situacionEdicion: string,
): boolean {
  if (situacionEquipo === "RETIRADO") return false;
  return situacionEdicion !== "EN_JUEGO" && situacionEdicion !== "FINALIZADA";
}

export interface ItemFaltanteInscripcion {
  clave: string;
  etiqueta: string;
  seccion: "logo" | "empresa" | "facturacion" | "delegado" | "capitan" | "jugadores";
}

export interface DatosChecklistInscripcion {
  logoUrl?: string | null;
  empresa?: string | null;
  marca?: string | null;
  instagramEmpresa?: string | null;
  facturacionRazonSocial?: string | null;
  facturacionRif?: string | null;
  facturacionDireccion?: string | null;
  facturacionNombre?: string | null;
  delegadoNombre?: string | null;
  delegadoCargo?: string | null;
  delegadoCorreo?: string | null;
  delegadoTelefono?: string | null;
  capitanNombre?: string | null;
  capitanCorreo?: string | null;
  capitanTelefono?: string | null;
  minimoJugadores: number;
  jugadores: {
    nombre?: string | null;
    cedula?: string | null;
    fechaNacimiento?: string | Date | null;
    celular?: string | null;
    categoriaFederacion?: string | null;
  }[];
}

export interface ResumenChecklistInscripcion {
  completo: boolean;
  completados: number;
  total: number;
  faltantes: ItemFaltanteInscripcion[];
}

function tieneTexto(v: string | null | undefined): boolean {
  return Boolean(v && v.trim().length > 0);
}

/**
 * Calcula qué datos faltan en una preinscripción/equipo para mostrarle un checklist claro
 * al capitán/delegado en `/equipo` (y reutilizable en Preinscripciones G6).
 */
export function calcularChecklistInscripcion(
  datos: DatosChecklistInscripcion,
): ResumenChecklistInscripcion {
  const checks: { ok: boolean; item: ItemFaltanteInscripcion }[] = [
    {
      ok: tieneTexto(datos.logoUrl),
      item: { clave: "logoUrl", etiqueta: "Logo del equipo o empresa", seccion: "logo" },
    },
    {
      ok: tieneTexto(datos.empresa),
      item: { clave: "empresa", etiqueta: "Nombre de la empresa", seccion: "empresa" },
    },
    {
      ok: tieneTexto(datos.marca),
      item: { clave: "marca", etiqueta: "Nombre del equipo / marca", seccion: "empresa" },
    },
    {
      ok: tieneTexto(datos.instagramEmpresa),
      item: { clave: "instagramEmpresa", etiqueta: "Instagram de la empresa", seccion: "empresa" },
    },
    {
      ok: tieneTexto(datos.facturacionRazonSocial),
      item: { clave: "facturacionRazonSocial", etiqueta: "Razón social de facturación", seccion: "facturacion" },
    },
    {
      ok: tieneTexto(datos.facturacionRif),
      item: { clave: "facturacionRif", etiqueta: "RIF", seccion: "facturacion" },
    },
    {
      ok: tieneTexto(datos.facturacionDireccion),
      item: { clave: "facturacionDireccion", etiqueta: "Dirección fiscal", seccion: "facturacion" },
    },
    {
      ok: tieneTexto(datos.facturacionNombre),
      item: { clave: "facturacionNombre", etiqueta: "Contacto de facturación", seccion: "facturacion" },
    },
    {
      ok: tieneTexto(datos.delegadoNombre) && tieneTexto(datos.delegadoCorreo) && tieneTexto(datos.delegadoTelefono),
      item: { clave: "delegado", etiqueta: "Datos completos del delegado", seccion: "delegado" },
    },
    {
      ok: tieneTexto(datos.delegadoCargo),
      item: { clave: "delegadoCargo", etiqueta: "Cargo del delegado", seccion: "delegado" },
    },
    {
      ok: tieneTexto(datos.capitanNombre) && tieneTexto(datos.capitanCorreo) && tieneTexto(datos.capitanTelefono),
      item: { clave: "capitan", etiqueta: "Datos completos del capitán", seccion: "capitan" },
    },
  ];

  const minimo = Math.max(0, datos.minimoJugadores);
  checks.push({
    ok: datos.jugadores.length >= minimo,
    item: {
      clave: "jugadoresMinimo",
      etiqueta: `Al menos ${minimo} jugador${minimo === 1 ? "" : "es"} cargado${minimo === 1 ? "" : "s"} (tienes ${datos.jugadores.length})`,
      seccion: "jugadores",
    },
  });

  const sinCedula = datos.jugadores.filter((j) => !tieneTexto(j.cedula)).length;
  checks.push({
    ok: datos.jugadores.length > 0 && sinCedula === 0,
    item: {
      clave: "jugadoresCedula",
      etiqueta:
        datos.jugadores.length === 0
          ? "Cédula de los jugadores"
          : `Falta la cédula de ${sinCedula} jugador${sinCedula === 1 ? "" : "es"}`,
      seccion: "jugadores",
    },
  });

  const sinFecha = datos.jugadores.filter((j) => !j.fechaNacimiento).length;
  if (datos.jugadores.length > 0) {
    checks.push({
      ok: sinFecha === 0,
      item: {
        clave: "jugadoresFecha",
        etiqueta: `Falta fecha de nacimiento de ${sinFecha} jugador${sinFecha === 1 ? "" : "es"}`,
        seccion: "jugadores",
      },
    });
  }

  const sinCelular = datos.jugadores.filter((j) => !tieneTexto(j.celular)).length;
  if (datos.jugadores.length > 0) {
    checks.push({
      ok: sinCelular === 0,
      item: {
        clave: "jugadoresCelular",
        etiqueta: `Falta teléfono de contacto de ${sinCelular} jugador${sinCelular === 1 ? "" : "es"}`,
        seccion: "jugadores",
      },
    });
  }

  const sinCatFed = datos.jugadores.filter((j) => !tieneTexto(j.categoriaFederacion)).length;
  if (datos.jugadores.length > 0) {
    checks.push({
      ok: sinCatFed === 0,
      item: {
        clave: "jugadoresCategoriaFed",
        etiqueta: `Falta categoría de Federación de ${sinCatFed} jugador${sinCatFed === 1 ? "" : "es"}`,
        seccion: "jugadores",
      },
    });
  }

  const faltantes = checks.filter((c) => !c.ok).map((c) => c.item);
  const total = checks.length;
  const completados = total - faltantes.length;

  return {
    completo: faltantes.length === 0,
    completados,
    total,
    faltantes,
  };
}
