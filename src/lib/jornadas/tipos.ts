// Contratos de la programación manual de partidos (apartado «Jornadas»).
// Los consume la interfaz y los implementa el servidor (adaptadores en src/server/adapters/jornadas).

export type EstadoJornadas = "BORRADOR" | "PUBLICADAS";
export type RondaPartido = "GRUPOS" | "SEMIFINAL" | "FINAL" | "TERCER_PUESTO";
export type LadoHueco = "local" | "visitante";

export type EquipoLogo = {
  id: string;
  /** Solo para texto alternativo, tooltip y la lista por equipo. */
  nombre: string;
  logoUrl: string | null;
  /** Se muestran cuando no hay logo. */
  iniciales: string;
};

/** Un partido posible en una cancha de un bloque. */
export type Hueco = {
  id: string;
  cancha: number;
  ronda: RondaPartido;
  local: EquipoLogo | null;
  visitante: EquipoLogo | null;
  /** Por ejemplo «Semifinal 1» o «Por definir». */
  etiqueta?: string;
  /** Presente cuando se aceptó un choque con motivo. */
  excepcion?: { motivo: string };
};

export type Bloque = {
  id: string;
  orden: number;
  /** null: «Por confirmar». */
  horario: string | null;
  canchas: number;
  huecos: Hueco[];
};

export type Jornada = {
  id: string;
  numero: number;
  fecha: string | null;
  etiqueta: string;
  bloques: Bloque[];
};

export type TableroJornadas = {
  edicionId: string;
  formato: "CARACAS" | "REGIONES";
  estado: EstadoJornadas;
  publicadoEn: string | null;
  jornadas: Jornada[];
  /** Todos los equipos aprobados de la edición. */
  equipos: EquipoLogo[];
};

export type Choque = {
  tipo: "EQUIPO_EN_DOS_HUECOS" | "MISMO_EQUIPO_AMBOS_LADOS";
  jornadaId: string;
  bloqueId: string;
  equipoId: string;
  huecoIds: string[];
  /** true cuando todos los huecos implicados tienen excepción con motivo. */
  justificado: boolean;
};

export type AvisosJornadas = {
  huecosVacios: number;
  equiposSinPartido: { jornada: number; equipos: string[] }[];
  equiposRepetidos: { jornada: number; equipos: string[] }[];
  choquesSinMotivo: number;
};

export type PartidoDeEquipo = {
  jornada: number;
  jornadaEtiqueta: string;
  bloque: number;
  horario: string | null;
  cancha: number;
  ronda: RondaPartido;
  rival: EquipoLogo | null;
};
