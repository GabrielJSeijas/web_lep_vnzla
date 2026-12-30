import { esCierreDeEdicion } from "../fase3/contratos";
import type { EstadoLlave, Rol, RondaEliminatoria, SituacionEdicion, TipoEventoPartido } from "./tipos";

export const ETIQUETA_TIPO: Record<TipoEventoPartido, string> = {
  CREACION_CRUCE: "Cruce creado",
  ASIGNACION_HORARIO: "Horario asignado",
  MOVIMIENTO_CANCHA: "Cancha o bloque movido",
  CARGA_RESULTADO: "Resultado cargado",
  CORRECCION_RESULTADO: "Resultado corregido",
  REAPERTURA_LLAVE: "Llave reabierta",
  INVALIDACION_CASCADA: "Partido invalidado en cascada",
  RESTAURACION_VERSION: "Versión restaurada",
  CAMBIO_FASE_EDICION: "Cambio de fase",
  EXCEPCION_CONFLICTO: "Excepción de conflicto",
  RETIRO_EQUIPO: "Equipo retirado",
  ALTA_JUGADOR_EXPRESS: "Alta express de jugador",
  DESCARTE_BORRADOR: "Borrador descartado",
};

/** Etiqueta de un evento: pasar la edición a FINALIZADA se muestra como cierre. */
export function etiquetaEvento(tipo: TipoEventoPartido, valorNuevo?: unknown): string {
  return tipo === "CAMBIO_FASE_EDICION" && esCierreDeEdicion(valorNuevo) ? "Cierre de edición" : ETIQUETA_TIPO[tipo];
}

export const ETIQUETA_ROL: Record<Rol, string> = {
  ADMIN: "Administrador",
  MESA_TECNICA: "Mesa técnica",
  EQUIPO: "Equipo",
  PATROCINANTE: "Patrocinante",
};

export const ETIQUETA_LLAVE: Record<EstadoLlave, string> = { BORRADOR: "Borrador", OFICIAL: "Oficial", ARCHIVADA: "Archivada" };

export const ETIQUETA_RONDA: Record<RondaEliminatoria, string> = { SEMIFINAL: "Semifinal", TERCER_PUESTO: "3.º y 4.º", FINAL: "Final" };

export const ETIQUETA_FASE: Record<SituacionEdicion, string> = {
  PROXIMAMENTE: "Próximamente",
  INSCRIPCIONES_ABIERTAS: "Inscripciones abiertas",
  INSCRIPCIONES_CERRADAS: "Inscripciones cerradas",
  EN_JUEGO: "En juego",
  FINALIZADA: "Finalizada",
};

/**
 * Solo oculta controles (Requerimientos_Fase_2.pdf, sección 3): una edición
 * finalizada es de solo lectura para Mesa técnica. Quien bloquea de verdad es el
 * servidor en cada acción.
 */
export const soloLecturaParaMesa = (rol: Rol, situacion: SituacionEdicion) => rol === "MESA_TECNICA" && situacion === "FINALIZADA";

/** Fecha y hora de Venezuela, para tickets y bloques. */
export const fechaHoraVE = (d: Date) =>
  new Intl.DateTimeFormat("es-VE", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Caracas" }).format(d);
