import "server-only";
import type { Resultado } from "@/lib/resultado";
import { CLAVE_CONFLICTO, type AccionesFase2, type ConsultasFase2 } from "@/lib/fase2/contratos";
import type {
  BloqueHorario, EstadoLlave, EventoPartidoVista, FiltroEventos, Json, PartidoFase2, RondaEliminatoria,
  SituacionEdicion, TipoEventoPartido, VersionLlave,
} from "@/lib/fase2/tipos";
import { nombreEquipo } from "@/lib/formato";
import { db } from "../../db";
import type { Sesion } from "../../auth/guardas";
import { calcularTablas } from "../../queries/tablas";
import { generarCruces } from "../../services/cruces";
import { validarMarcador } from "../../services/marcador";

/**
 * Motor de datos de prueba de la Fase 2. NO escribe en la base: guarda todo en
 * la memoria del servidor y simula las reglas que en producción decide el
 * backend de Stefano (anti-choques, fases por rol, FINALIZADA, cascada de
 * llaves), solo para poder construir y probar las pantallas. Los equipos, las
 * categorías y las ediciones se leen de la base real.
 * TODO(contrato Stefano): se elimina cuando existan las acciones reales.
 */

type Fila = PartidoFase2 & { clave: string; creadoEn: Date };
type Almacen = {
  siguienteId: number;
  siguienteEvento: number;
  siguienteBloque: number;
  filas: Fila[];
  eventos: EventoPartidoVista[];
  bloques: BloqueHorario[];
  situaciones: Record<number, SituacionEdicion>;
};

const g = globalThis as unknown as { __fase2Mock?: Promise<Almacen> };

async function almacen(): Promise<Almacen> {
  g.__fase2Mock ??= (async () => {
    const a: Almacen = {
      siguienteId: 900_001, siguienteEvento: 1, siguienteBloque: 1,
      filas: [], eventos: [], bloques: [], situaciones: {},
    };
    await sembrarHistorial(a);
    return a;
  })();
  return g.__fase2Mock;
}

/** Algunos tickets de ejemplo para ver el historial sin tener que operar primero. */
async function sembrarHistorial(a: Almacen) {
  const ed = await db.edicion.findFirst({ orderBy: { fechaInicio: "asc" }, select: { id: true } });
  if (!ed) return;
  const ahora = Date.now();
  const hace = (min: number) => new Date(ahora - min * 60_000);
  const ej: [TipoEventoPartido, number | null, number, string, Json | null, Json, string, Rol2, number][] = [
    ["CREACION_CRUCE", null, 1, "Generación de borrador de grupos", null, { estadoLlave: "BORRADOR", cruces: 10, jornadas: 5 }, "mesa", "MESA_TECNICA", 600],
    ["ASIGNACION_HORARIO", 901, 1, "Primera asignación", { bloqueHorarioId: null, cancha: null }, { bloqueHorarioId: 3, cancha: "Cancha 2", hora: "10:30" }, "mesa", "MESA_TECNICA", 420],
    ["MOVIMIENTO_CANCHA", 901, 1, "La cancha 2 estaba en mantenimiento", { cancha: "Cancha 2" }, { cancha: "Cancha 4" }, "mesa", "MESA_TECNICA", 300],
    ["EXCEPCION_CONFLICTO", 902, 1, "Los dos equipos piden jugar juntos por viaje", { bloqueHorarioId: null }, { bloqueHorarioId: 3, cancha: "Cancha 4", conflicto: "El equipo ya juega en ese bloque" }, "admin", "ADMIN", 240],
    ["CARGA_RESULTADO", 903, 1, "Resultado del partido", null, { sets: ["6-3", "6-4"], ganadorId: 12 }, "mesa", "MESA_TECNICA", 120],
    ["CORRECCION_RESULTADO", 903, 1, "Error de digitación en el segundo set", { sets: ["6-3", "6-4"], ganadorId: 12 }, { sets: ["6-3", "4-6", "10-8"], ganadorId: 12 }, "mesa", "MESA_TECNICA", 90],
    ["REAPERTURA_LLAVE", 910, 2, "El árbitro anuló el resultado por alineación indebida", { versionLlave: 1, marcador: ["6-2", "6-1"] }, { versionLlave: 2 }, "admin", "ADMIN", 40],
    ["INVALIDACION_CASCADA", 911, 2, "Consecuencia de reabrir la semifinal 1", { versionLlave: 1, ganadorId: 12 }, { versionLlave: 2, ganadorId: null }, "admin", "ADMIN", 40],
    ["CAMBIO_FASE_EDICION", null, 1, "Se cierran las inscripciones y empieza el juego", { situacion: "INSCRIPCIONES_ABIERTAS" }, { situacion: "EN_JUEGO" }, "admin", "ADMIN", 700],
  ];
  const usuarios = await db.usuario.findMany({ where: { usuario: { in: ["admin", "mesa"] } }, select: { id: true, usuario: true } });
  const idDe = (n: string) => usuarios.find((u) => u.usuario === n)?.id ?? 0;
  for (const [tipo, partidoId, version, motivo, ant, nuevo, usuario, rol, min] of ej) {
    a.eventos.push({
      id: String(a.siguienteEvento++), partidoId, edicionId: ed.id, tipo, version, usuarioId: idDe(usuario),
      usuario, rol, motivo, payloadAnterior: ant, payloadNuevo: nuevo, creadoEn: hace(min),
    });
  }
}
type Rol2 = "ADMIN" | "MESA_TECNICA";

const ok = (mensaje: string): Resultado => ({ ok: true, mensaje });
const fallo = (mensaje: string, errores?: Record<string, string>): Resultado => ({ ok: false, mensaje, errores });
const MOTIVO_MIN = 10;
const motivoValido = (m: string | undefined) => (m ?? "").trim().length >= MOTIVO_MIN;
const ERROR_MOTIVO = { motivo: `Escribe el motivo (mínimo ${MOTIVO_MIN} caracteres)` };

async function equiposDe(edicionId: number, categoriaId: number) {
  const eq = await db.equipo.findMany({
    where: { edicionId, categoriaId, situacion: "APROBADO" },
    orderBy: [{ empresa: { nombre: "asc" } }, { sufijo: "asc" }],
    select: { id: true, sufijo: true, empresa: { select: { nombre: true, marca: true } } },
  });
  return eq.map((e) => ({ id: e.id, nombre: nombreEquipo(e) }));
}

async function situacionDe(a: Almacen, edicionId: number): Promise<SituacionEdicion | null> {
  if (a.situaciones[edicionId]) return a.situaciones[edicionId];
  const e = await db.edicion.findUnique({ where: { id: edicionId }, select: { situacion: true } });
  return e?.situacion ?? null;
}

/** Reglas de fase que en producción valida el backend: solo en juego, y FINALIZADA es de solo lectura para mesa. */
async function puedeOperar(a: Almacen, s: Sesion, edicionId: number): Promise<Resultado | null> {
  const sit = await situacionDe(a, edicionId);
  if (!sit) return fallo("No encontramos esa edición.");
  if (sit === "FINALIZADA" && s.rol === "MESA_TECNICA") {
    return fallo("La edición está finalizada: para Mesa técnica es solo lectura.");
  }
  if (sit !== "EN_JUEGO") return fallo("La edición tiene que estar En juego para operar la Fase 2.");
  return null;
}

function ticket(a: Almacen, s: Sesion, t: { edicionId: number; partidoId?: number | null; tipo: TipoEventoPartido; version?: number; motivo: string; antes?: Json | null; despues: Json }) {
  a.eventos.push({
    id: String(a.siguienteEvento++), partidoId: t.partidoId ?? null, edicionId: t.edicionId, tipo: t.tipo,
    version: t.version ?? 1, usuarioId: s.id, usuario: s.usuario, rol: s.rol, motivo: t.motivo,
    payloadAnterior: t.antes ?? null, payloadNuevo: t.despues, creadoEn: new Date(),
  });
}

const RONDAS: Record<RondaEliminatoria, { equipos: number; siguiente: RondaEliminatoria | null }> = {
  CUARTOS: { equipos: 8, siguiente: "SEMIFINAL" },
  SEMIFINAL: { equipos: 4, siguiente: "FINAL" },
  TERCER_PUESTO: { equipos: 2, siguiente: null },
  FINAL: { equipos: 2, siguiente: null },
};
const ORDEN_RONDAS: RondaEliminatoria[] = ["CUARTOS", "SEMIFINAL", "FINAL"];

/** Cruces por ranking: 1.º contra el último, etc. (1-8, 4-5, 2-7, 3-6 para que 1 y 2 se junten en la final). */
function emparejar(n: number): [number, number][] {
  if (n === 2) return [[0, 1]];
  if (n === 4) return [[0, 3], [1, 2]];
  return [[0, 7], [3, 4], [1, 6], [2, 5]];
}

/** El hijo de una fila en la llave se deduce de su clave: CUARTOS-i → SEMIFINAL-⌊i/2⌋ → FINAL-0. */
function claveHijo(f: Fila): { clave: string; slot: "LOCAL" | "VISITANTE" } | null {
  if (f.fase !== "ELIMINATORIA" || !f.ronda) return null;
  const sig = RONDAS[f.ronda].siguiente;
  const i = Number(f.clave.split("-")[1]);
  return sig ? { clave: `${sig}-${Math.floor(i / 2)}`, slot: i % 2 === 0 ? "LOCAL" : "VISITANTE" } : null;
}

const vigentes = (a: Almacen, edicionId: number, categoriaId: number, fase: "GRUPOS" | "ELIMINATORIA") =>
  a.filas.filter((f) => f.edicionId === edicionId && f.categoriaId === categoriaId && f.fase === fase && f.esVigente);

const hijoVigente = (a: Almacen, f: Fila) => {
  const h = claveHijo(f);
  return h ? a.filas.find((x) => x.edicionId === f.edicionId && x.categoriaId === f.categoriaId && x.esVigente && x.clave === h.clave) : undefined;
};

function resumen(a: Almacen, f: Fila): PartidoFase2 {
  const { clave, creadoEn, ...p } = f;
  void clave; void creadoEn;
  const hijo = f.esVigente ? hijoVigente(a, f) : undefined;
  return { ...p, siguientePartidoId: hijo?.id ?? null, slotSiguiente: hijo ? claveHijo(f)!.slot : null };
}

const nuevaFila = (a: Almacen, base: Omit<Fila, "id" | "creadoEn" | "siguientePartidoId" | "slotSiguiente" | "bloqueHorarioId" | "fecha" | "hora" | "cancha" | "situacion" | "ganadorId" | "sets">): Fila => ({
  ...base, id: a.siguienteId++, creadoEn: new Date(), siguientePartidoId: null, slotSiguiente: null,
  bloqueHorarioId: null, fecha: null, hora: null, cancha: null, situacion: "PROGRAMADO", ganadorId: null, sets: [],
});

const maxVersion = (a: Almacen, edicionId: number, categoriaId: number) =>
  Math.max(0, ...a.filas.filter((f) => f.edicionId === edicionId && f.categoriaId === categoriaId && f.fase === "ELIMINATORIA").map((f) => f.versionLlave));

export function accionesMock(s: Sesion): AccionesFase2 {
  return {
    async generarBorradorGrupos({ edicionId, categoriaId, jornadas }) {
      const a = await almacen();
      const bloqueo = await puedeOperar(a, s, edicionId);
      if (bloqueo) return bloqueo;
      if (!Number.isInteger(jornadas) || jornadas < 1) return fallo("Revisa las jornadas.", { jornadas: "Escribe cuántas jornadas se juegan (1 o más)" });
      if (vigentes(a, edicionId, categoriaId, "GRUPOS").length) {
        return fallo("Ya hay cruces de grupos. Descarta el borrador antes de generar otro.");
      }
      const equipos = await equiposDe(edicionId, categoriaId);
      if (equipos.length < 2) return fallo("Hacen falta al menos dos equipos aprobados en la categoría.");
      const nombres = new Map(equipos.map((e) => [e.id, e.nombre]));
      // Aproximación: todos contra todos recortado a J jornadas. El algoritmo híbrido es del backend.
      const cruces = generarCruces(equipos.map((e) => e.id)).filter((c) => c.jornada <= jornadas);
      for (const c of cruces) {
        a.filas.push(nuevaFila(a, {
          edicionId, categoriaId, fase: "GRUPOS", ronda: null, jornada: c.jornada, versionLlave: 1,
          estadoLlave: "BORRADOR", esVigente: true, clave: `G-${a.siguienteId}`,
          local: { id: c.localId, nombre: nombres.get(c.localId)! }, visitante: { id: c.visitanteId, nombre: nombres.get(c.visitanteId)! },
        }));
      }
      ticket(a, s, { edicionId, tipo: "CREACION_CRUCE", motivo: "Generación del borrador de grupos", despues: { estadoLlave: "BORRADOR", cruces: cruces.length, jornadas } });
      return ok(`Borrador creado con ${cruces.length} cruces. Revísalo y publícalo cuando esté listo.`);
    },

    async publicarGrupos({ edicionId, categoriaId }) {
      const a = await almacen();
      const bloqueo = await puedeOperar(a, s, edicionId);
      if (bloqueo) return bloqueo;
      const borrador = vigentes(a, edicionId, categoriaId, "GRUPOS").filter((f) => f.estadoLlave === "BORRADOR");
      if (!borrador.length) return fallo("No hay un borrador de grupos para publicar.");
      for (const f of borrador) f.estadoLlave = "OFICIAL";
      ticket(a, s, { edicionId, tipo: "CREACION_CRUCE", motivo: "Publicación de los grupos", antes: { estadoLlave: "BORRADOR" }, despues: { estadoLlave: "OFICIAL", cruces: borrador.length } });
      return ok("Grupos publicados. Ya se pueden asignar bloques y cargar marcadores.");
    },

    async reasignarCruceBorrador({ partidoId, lado, equipoId }) {
      const a = await almacen();
      const f = a.filas.find((x) => x.id === partidoId);
      if (!f) return fallo("No encontramos ese cruce.");
      const bloqueo = await puedeOperar(a, s, f.edicionId);
      if (bloqueo) return bloqueo;
      if (f.estadoLlave !== "BORRADOR" || !f.esVigente) return fallo("Solo se editan cruces que están en borrador.");
      const equipos = await equiposDe(f.edicionId, f.categoriaId);
      const nuevo = equipos.find((e) => e.id === equipoId);
      if (!nuevo) return fallo("Ese equipo no es de esta categoría.", { equipoId: "Elige un equipo de la categoría" });
      const otro = lado === "LOCAL" ? f.visitante : f.local;
      if (otro?.id === equipoId) return fallo("Los dos equipos tienen que ser distintos.", { equipoId: "Elige un equipo distinto al rival" });
      const mismaRonda = a.filas.filter((x) => x.id !== f.id && x.esVigente && x.edicionId === f.edicionId && x.categoriaId === f.categoriaId && x.fase === f.fase && x.estadoLlave === "BORRADOR" && (f.fase === "ELIMINATORIA" ? x.ronda === f.ronda : x.jornada === f.jornada));
      if (mismaRonda.some((x) => x.local?.id === equipoId || x.visitante?.id === equipoId)) {
        return fallo("Ese equipo ya juega en otro cruce de esta " + (f.fase === "GRUPOS" ? "jornada." : "ronda."), { equipoId: "Ya está en otro cruce de la misma " + (f.fase === "GRUPOS" ? "jornada" : "ronda") });
      }
      const antes = lado === "LOCAL" ? f.local : f.visitante;
      if (lado === "LOCAL") f.local = nuevo;
      else f.visitante = nuevo;
      ticket(a, s, { edicionId: f.edicionId, partidoId: f.id, tipo: "CREACION_CRUCE", version: f.versionLlave, motivo: "Ajuste manual del borrador", antes: { [lado]: antes?.id ?? null }, despues: { [lado]: nuevo.id } });
      return ok("Cruce actualizado.");
    },

    async descartarBorrador({ edicionId, categoriaId, fase, motivo }) {
      const a = await almacen();
      const bloqueo = await puedeOperar(a, s, edicionId);
      if (bloqueo) return bloqueo;
      if (!motivoValido(motivo)) return fallo("Falta el motivo.", ERROR_MOTIVO);
      const borrador = vigentes(a, edicionId, categoriaId, fase).filter((f) => f.estadoLlave === "BORRADOR");
      if (!borrador.length) return fallo("No hay un borrador para descartar.");
      for (const f of borrador) { f.estadoLlave = "ARCHIVADA"; f.esVigente = false; }
      ticket(a, s, { edicionId, tipo: "CREACION_CRUCE", version: Math.max(...borrador.map((f) => f.versionLlave)), motivo: motivo.trim(), antes: { estadoLlave: "BORRADOR", cruces: borrador.length }, despues: { estadoLlave: "ARCHIVADA" } });
      return ok("Borrador archivado. Puedes generar uno nuevo.");
    },

    async guardarBloqueHorario(e) {
      const a = await almacen();
      const bloqueo = await puedeOperar(a, s, e.edicionId);
      if (bloqueo) return bloqueo;
      const errores: Record<string, string> = {};
      if (!/^\d{4}-\d{2}-\d{2}$/.test(e.fecha)) errores.fecha = "Escribe la fecha del bloque";
      if (!/^\d{2}:\d{2}$/.test(e.horaInicio)) errores.horaInicio = "Escribe la hora como 10:30";
      if (!/^\d{2}:\d{2}$/.test(e.horaFin)) errores.horaFin = "Escribe la hora como 14:00";
      if (!errores.horaInicio && !errores.horaFin && e.horaFin <= e.horaInicio) errores.horaFin = "La hora de fin tiene que ser después del inicio";
      if (!Number.isInteger(e.jornada) || e.jornada < 1) errores.jornada = "Falta la jornada";
      if (!Number.isInteger(e.partidosPorBloque) || e.partidosPorBloque < 1) errores.partidosPorBloque = "Escribe cuántos partidos caben (1 o más)";
      const sede = Number.isInteger(e.sedeId) ? await db.sede.findUnique({ where: { id: e.sedeId }, select: { nombre: true } }) : null;
      if (!sede) errores.sedeId = "Elige la sede";
      if (Object.keys(errores).length || !sede) return { ok: false, errores };
      const dato = { edicionId: e.edicionId, sedeId: e.sedeId, sedeNombre: sede.nombre, jornada: e.jornada, fecha: new Date(`${e.fecha}T00:00:00.000Z`), horaInicio: e.horaInicio, horaFin: e.horaFin, partidosPorBloque: e.partidosPorBloque, orden: e.orden };
      const previo = e.id ? a.bloques.find((b) => b.id === e.id) : undefined;
      if (previo) Object.assign(previo, dato);
      else a.bloques.push({ id: a.siguienteBloque++, ...dato });
      return ok(previo ? "Bloque actualizado." : "Bloque creado.");
    },

    async asignarBloqueYCancha({ partidoId, bloqueHorarioId, cancha, excepcion }) {
      const a = await almacen();
      const f = a.filas.find((x) => x.id === partidoId);
      if (!f) return fallo("No encontramos ese partido.");
      const bloqueo = await puedeOperar(a, s, f.edicionId);
      if (bloqueo) return bloqueo;
      if (f.estadoLlave !== "OFICIAL" || !f.esVigente) return fallo("Publica los cruces antes de asignarles horario.");
      const bloque = a.bloques.find((b) => b.id === bloqueHorarioId && b.edicionId === f.edicionId);
      if (!bloque) return fallo("Elige un bloque de la edición.", { bloqueHorarioId: "Elige el bloque" });
      const sala = cancha.trim();
      if (!sala) return fallo("Falta la cancha.", { cancha: "Escribe la cancha" });

      const enBloque = a.filas.filter((x) => x.id !== f.id && x.esVigente && x.edicionId === f.edicionId && x.bloqueHorarioId === bloque.id && x.situacion !== "ANULADO");
      const conflicto = enBloque.some((x) => x.cancha?.toLowerCase() === sala.toLowerCase())
        ? `${sala} ya tiene un partido en ese bloque.`
        : [f.local?.id, f.visitante?.id].some((id) => id && enBloque.some((x) => x.local?.id === id || x.visitante?.id === id))
          ? "Uno de los equipos ya juega en ese bloque."
          : null;
      if (conflicto && !excepcion) return fallo(`Conflicto de horario: ${conflicto}`, { [CLAVE_CONFLICTO]: conflicto });
      if (conflicto && !motivoValido(excepcion?.motivo)) return fallo("Falta el motivo de la excepción.", ERROR_MOTIVO);

      const antes = { bloqueHorarioId: f.bloqueHorarioId, cancha: f.cancha, hora: f.hora };
      const movimiento = f.bloqueHorarioId !== null;
      f.bloqueHorarioId = bloque.id; f.cancha = sala; f.fecha = bloque.fecha; f.hora = bloque.horaInicio;
      ticket(a, s, {
        edicionId: f.edicionId, partidoId: f.id, version: f.versionLlave,
        tipo: conflicto ? "EXCEPCION_CONFLICTO" : movimiento ? "MOVIMIENTO_CANCHA" : "ASIGNACION_HORARIO",
        motivo: conflicto ? excepcion!.motivo.trim() : movimiento ? "Cambio de bloque o cancha" : "Primera asignación",
        antes: movimiento ? antes : null,
        despues: { bloqueHorarioId: bloque.id, cancha: sala, hora: bloque.horaInicio, ...(conflicto ? { conflicto } : {}) },
      });
      return ok(conflicto ? "Partido asignado con excepción. Quedó registrada." : "Partido asignado.");
    },

    async guardarMarcador({ partidoId, sets, motivo }) {
      const a = await almacen();
      const f = a.filas.find((x) => x.id === partidoId);
      if (!f) return fallo("No encontramos ese partido.");
      const bloqueo = await puedeOperar(a, s, f.edicionId);
      if (bloqueo) return bloqueo;
      if (f.estadoLlave !== "OFICIAL" || !f.esVigente) return fallo("Solo se cargan marcadores en partidos oficiales y vigentes.");
      if (!f.local || !f.visitante) return fallo("Todavía no están definidos los dos equipos.");
      const v = validarMarcador(sets);
      if (!v.ok) return fallo(v.error);
      const corrige = f.situacion === "JUGADO";
      if (corrige && !motivoValido(motivo)) return fallo("Para corregir un marcador escribe el motivo.", ERROR_MOTIVO);
      const ganadorId = v.ganador === "local" ? f.local.id : f.visitante.id;
      const hijo = hijoVigente(a, f);
      if (corrige && f.ganadorId !== ganadorId && hijo?.situacion === "JUGADO") {
        return fallo("Cambia el ganador y el partido siguiente ya se jugó. Usa «Reabrir desde esta ronda» para continuar.");
      }
      const antes = corrige ? { sets: f.sets.map((x) => `${x.local}-${x.visitante}`), ganadorId: f.ganadorId } : null;
      f.sets = sets; f.situacion = "JUGADO"; f.ganadorId = ganadorId;
      if (hijo) {
        const slot = claveHijo(f)!.slot;
        const ganador = f.ganadorId === f.local.id ? f.local : f.visitante;
        if (slot === "LOCAL") hijo.local = ganador; else hijo.visitante = ganador;
      }
      ticket(a, s, {
        edicionId: f.edicionId, partidoId: f.id, version: f.versionLlave, tipo: corrige ? "CORRECCION_RESULTADO" : "CARGA_RESULTADO",
        motivo: corrige ? motivo!.trim() : "Resultado del partido", antes,
        despues: { sets: sets.map((x) => `${x.local}-${x.visitante}`), ganadorId },
      });
      return ok(corrige ? "Marcador corregido." : "Marcador guardado.");
    },

    async generarBorradorEliminatoria({ edicionId, categoriaId, ronda }) {
      const a = await almacen();
      const bloqueo = await puedeOperar(a, s, edicionId);
      if (bloqueo) return bloqueo;
      if (vigentes(a, edicionId, categoriaId, "ELIMINATORIA").length) {
        return fallo("Ya hay una llave. Descarta el borrador o reábrela desde una ronda.");
      }
      const { equipos: n } = RONDAS[ronda] ?? {};
      if (!n) return fallo("Elige la ronda.", { ronda: "Elige la ronda" });
      const equipos = await equiposDe(edicionId, categoriaId);
      if (equipos.length < n) return fallo(`Para empezar en ${ronda === "CUARTOS" ? "cuartos" : ronda === "SEMIFINAL" ? "semifinales" : "la final"} hacen falta ${n} equipos aprobados.`, { ronda: `Hacen falta ${n} equipos` });
      // Ranking sugerido: la tabla actual. Si todavía no hay partidos, el orden de la lista.
      const tabla = (await calcularTablas(edicionId)).find((t) => t.categoriaId === categoriaId)?.filas.map((fl) => fl.equipoId) ?? [];
      const orden = [...equipos].sort((x, y) => {
        const i = tabla.indexOf(x.id), j = tabla.indexOf(y.id);
        return (i === -1 ? 999 : i) - (j === -1 ? 999 : j);
      }).slice(0, n);
      const version = maxVersion(a, edicionId, categoriaId) + 1;
      for (let r = ORDEN_RONDAS.indexOf(ronda), k = n; r < ORDEN_RONDAS.length; r++, k /= 2) {
        const rondaActual = ORDEN_RONDAS[r];
        for (let i = 0; i < k / 2; i++) {
          const par = r === ORDEN_RONDAS.indexOf(ronda) ? emparejar(n)[i] : null;
          a.filas.push(nuevaFila(a, {
            edicionId, categoriaId, fase: "ELIMINATORIA", ronda: rondaActual, jornada: 0, versionLlave: version,
            estadoLlave: "BORRADOR", esVigente: true, clave: `${rondaActual}-${i}`,
            local: par ? orden[par[0]] : null, visitante: par ? orden[par[1]] : null,
          }));
        }
      }
      ticket(a, s, { edicionId, tipo: "CREACION_CRUCE", version, motivo: "Generación del borrador de eliminatorias", despues: { estadoLlave: "BORRADOR", ronda, versionLlave: version } });
      return ok("Borrador de eliminatorias creado con los cruces sugeridos por ranking.");
    },

    async publicarEliminatoria({ edicionId, categoriaId }) {
      const a = await almacen();
      const bloqueo = await puedeOperar(a, s, edicionId);
      if (bloqueo) return bloqueo;
      const borrador = vigentes(a, edicionId, categoriaId, "ELIMINATORIA").filter((f) => f.estadoLlave === "BORRADOR");
      if (!borrador.length) return fallo("No hay un borrador de eliminatorias para publicar.");
      for (const f of borrador) f.estadoLlave = "OFICIAL";
      ticket(a, s, { edicionId, tipo: "CREACION_CRUCE", version: borrador[0].versionLlave, motivo: "Publicación de las eliminatorias", antes: { estadoLlave: "BORRADOR" }, despues: { estadoLlave: "OFICIAL" } });
      return ok("Eliminatorias publicadas.");
    },

    async reabrirLlaveEliminatoria({ partidoId, motivo }) {
      const a = await almacen();
      const f = a.filas.find((x) => x.id === partidoId);
      if (!f) return fallo("No encontramos ese partido.");
      const bloqueo = await puedeOperar(a, s, f.edicionId);
      if (bloqueo) return bloqueo;
      if (f.fase !== "ELIMINATORIA" || !f.esVigente || f.estadoLlave !== "OFICIAL") return fallo("Solo se reabren partidos vigentes de la llave oficial.");
      if (!motivoValido(motivo)) return fallo("Falta el motivo.", ERROR_MOTIVO);

      const arbol: Fila[] = [];
      for (let x: Fila | undefined = f; x; x = hijoVigente(a, x)) arbol.push(x);
      const version = maxVersion(a, f.edicionId, f.categoriaId) + 1;
      const base = { edicionId: f.edicionId, categoriaId: f.categoriaId };
      const padres = a.filas.filter((p) => p.esVigente && p.fase === "ELIMINATORIA" && p.edicionId === f.edicionId && p.categoriaId === f.categoriaId && !arbol.includes(p));

      for (const x of arbol) { x.estadoLlave = "ARCHIVADA"; x.esVigente = false; }
      for (const [i, x] of arbol.entries()) {
        const nueva = nuevaFila(a, { ...base, fase: "ELIMINATORIA", ronda: x.ronda, jornada: 0, versionLlave: version, estadoLlave: "OFICIAL", esVigente: true, clave: x.clave, local: x.local, visitante: x.visitante });
        if (i > 0) {
          // Un descendiente conserva solo los equipos que vienen de partidos que no se reabren.
          nueva.local = null; nueva.visitante = null;
          for (const p of padres) {
            const h = claveHijo(p);
            if (h?.clave === x.clave && p.ganadorId) {
              const ganador = p.ganadorId === p.local?.id ? p.local : p.visitante;
              if (h.slot === "LOCAL") nueva.local = ganador; else nueva.visitante = ganador;
            }
          }
        }
        a.filas.push(nueva);
      }
      ticket(a, s, { edicionId: f.edicionId, partidoId: f.id, version, tipo: "REAPERTURA_LLAVE", motivo: motivo.trim(), antes: { versionLlave: f.versionLlave, marcador: f.sets.map((x) => `${x.local}-${x.visitante}`) }, despues: { versionLlave: version } });
      for (const x of arbol.slice(1)) {
        ticket(a, s, { edicionId: f.edicionId, partidoId: x.id, version, tipo: "INVALIDACION_CASCADA", motivo: `Consecuencia de reabrir ${f.ronda?.toLowerCase()}: ${motivo.trim()}`, antes: { versionLlave: x.versionLlave, ganadorId: x.ganadorId }, despues: { versionLlave: version, ganadorId: null } });
      }
      return ok(`Llave reabierta. La versión ${version} quedó vigente y la anterior se archivó sin perder nada.`);
    },

    async restaurarVersionLlave({ edicionId, categoriaId, version, motivo }) {
      const a = await almacen();
      const bloqueo = await puedeOperar(a, s, edicionId);
      if (bloqueo) return bloqueo;
      if (!motivoValido(motivo)) return fallo("Falta el motivo.", ERROR_MOTIVO);
      const todas = a.filas.filter((f) => f.edicionId === edicionId && f.categoriaId === categoriaId && f.fase === "ELIMINATORIA" && f.estadoLlave !== "BORRADOR");
      if (!todas.some((f) => f.versionLlave === version)) return fallo("Esa versión no existe.", { version: "Elige una versión de la lista" });
      const actual = Math.max(...todas.filter((f) => f.esVigente).map((f) => f.versionLlave), 0);
      if (version === actual) return fallo("Esa versión ya es la vigente.");
      // Por cada posición de la llave, la fila más reciente que no pase de la versión pedida.
      const elegidas = new Map<string, Fila>();
      for (const f of todas) if (f.versionLlave <= version && (elegidas.get(f.clave)?.versionLlave ?? 0) < f.versionLlave) elegidas.set(f.clave, f);
      for (const f of todas) {
        const vigente = elegidas.get(f.clave) === f;
        f.esVigente = vigente;
        f.estadoLlave = vigente ? "OFICIAL" : "ARCHIVADA";
      }
      ticket(a, s, { edicionId, version, tipo: "RESTAURACION_VERSION", motivo: motivo.trim(), antes: { versionLlave: actual }, despues: { versionLlave: version } });
      return ok(`Versión ${version} restaurada. Las demás quedan archivadas.`);
    },

    async cambiarFaseEdicion({ edicionId, nueva, motivo }) {
      const a = await almacen();
      const actual = await situacionDe(a, edicionId);
      if (!actual) return fallo("No encontramos esa edición.");
      if (!motivoValido(motivo)) return fallo("Falta el motivo.", ERROR_MOTIVO);
      const aJuego = nueva === "EN_JUEGO" && (actual === "PROXIMAMENTE" || actual === "INSCRIPCIONES_ABIERTAS");
      const aFin = nueva === "FINALIZADA" && actual === "EN_JUEGO";
      if (!aJuego && !aFin) return fallo("Ese cambio de fase no se hace desde aquí.");
      if (aJuego && s.rol !== "ADMIN") return fallo("Solo el administrador pasa una edición a En juego.");
      a.situaciones[edicionId] = nueva;
      ticket(a, s, { edicionId, tipo: "CAMBIO_FASE_EDICION", motivo: motivo.trim(), antes: { situacion: actual }, despues: { situacion: nueva } });
      return ok(aFin ? "Edición finalizada. Mesa técnica queda en solo lectura." : "La edición pasó a En juego. Ya se puede generar cruces y horarios.");
    },
  };
}

export const consultasMock: ConsultasFase2 = {
  async listarEventos(f: FiltroEventos) {
    const a = await almacen();
    const desde = f.desde ? new Date(`${f.desde}T00:00:00-04:00`) : null;
    const hasta = f.hasta ? new Date(`${f.hasta}T23:59:59.999-04:00`) : null;
    const todos = a.eventos
      .filter((e) => (!f.edicionId || e.edicionId === f.edicionId) && (!f.partidoId || e.partidoId === f.partidoId)
        && (!f.tipo || e.tipo === f.tipo) && (!f.usuarioId || e.usuarioId === f.usuarioId)
        && (!desde || e.creadoEn >= desde) && (!hasta || e.creadoEn <= hasta))
      .sort((x, y) => y.creadoEn.getTime() - x.creadoEn.getTime());
    const porPagina = f.porPagina ?? 20;
    const pagina = Math.max(1, f.pagina ?? 1);
    return { items: todos.slice((pagina - 1) * porPagina, pagina * porPagina), total: todos.length, pagina, porPagina };
  },

  async listarActores(edicionId) {
    const a = await almacen();
    const m = new Map<number, string>();
    for (const e of a.eventos) if (!edicionId || e.edicionId === edicionId) m.set(e.usuarioId, e.usuario);
    return [...m].map(([id, usuario]) => ({ id, usuario })).sort((x, y) => x.usuario.localeCompare(y.usuario));
  },

  async getTableroFase2(edicionId, categoriaId) {
    const a = await almacen();
    const [situacion, categoria, equipos] = await Promise.all([
      situacionDe(a, edicionId), db.categoria.findUnique({ where: { id: categoriaId }, select: { id: true, nombre: true } }), equiposDe(edicionId, categoriaId),
    ]);
    if (!situacion || !categoria) return null;
    const filas = a.filas.filter((f) => f.edicionId === edicionId && f.categoriaId === categoriaId);
    const elim = filas.filter((f) => f.fase === "ELIMINATORIA");
    const tope = Math.max(0, ...elim.filter((f) => f.esVigente).map((f) => f.versionLlave));
    const versiones: VersionLlave[] = [...new Set(elim.filter((f) => f.estadoLlave !== "BORRADOR").map((f) => f.versionLlave))].sort((x, y) => x - y).map((version) => {
      const delaVersion = elim.filter((f) => f.versionLlave === version);
      const estado: EstadoLlave = delaVersion.some((f) => f.esVigente) ? "OFICIAL" : "ARCHIVADA";
      return { version, estado, vigente: version === tope, creadaEn: new Date(Math.min(...delaVersion.map((f) => f.creadoEn.getTime()))) };
    });
    return { situacionEdicion: situacion, categoria, equipos, partidos: filas.map((f) => resumen(a, f)), versiones };
  },

  async listarBloques(edicionId) {
    const a = await almacen();
    return a.bloques.filter((b) => b.edicionId === edicionId).sort((x, y) => x.jornada - y.jornada || x.orden - y.orden || x.horaInicio.localeCompare(y.horaInicio));
  },

  async situacionesEdicion() {
    const a = await almacen();
    const ediciones = await db.edicion.findMany({ select: { id: true, situacion: true } });
    return Object.fromEntries(ediciones.map((e) => [e.id, a.situaciones[e.id] ?? e.situacion]));
  },
};
