"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogoEquipoEquilibrado } from "@/components/LogoEquipoEquilibrado";
import { useToast } from "@/components/admin/ToastProvider";
import { StatusBadge } from "@/components/admin/ui";
import {
  partidosPorSerieDe,
  type FormatoTorneo,
} from "@/lib/jornadas/formato-torneo";
import {
  calcularGanadorDuelo,
  validarAlineacionSerie,
} from "@/lib/jornadas/serie-validacion";
import { guardarSerieCompletaAction } from "@/server/actions/admin/manejar-serie";

export interface JugadorOpcion {
  id: number;
  nombre: string;
}

export interface DueloSerieVista {
  orden: 1 | 2 | 3;
  situacion: "PROGRAMADO" | "JUGADO" | "WO" | "ANULADO";
  ganadorId: number | null;
  localJugadoresIds: number[];
  visitanteJugadoresIds: number[];
  sets: { local: number; visitante: number }[];
}

export interface SerieParaManejar {
  partidoBaseId: number;
  formato: FormatoTorneo;
  categoriaNombre: string;
  grupo: string;
  multiplesGrupos: boolean;
  jornada: number;
  cancha: string | null;
  fase: "GRUPOS" | "ELIMINATORIA";
  etiqueta: string | null;
  localId: number;
  localNombre: string;
  localLogo: string | null;
  visitanteId: number;
  visitanteNombre: string;
  visitanteLogo: string | null;
  duelos: DueloSerieVista[];
  tiebreak?: { local: number; visitante: number } | null;
  /** Nombres de jugadores ya alineados en esta serie que luego pasaron a baja/rechazado. */
  nombresHistoricos?: Record<number, string>;
}

type DueloEstado = {
  orden: 1 | 2 | 3;
  local: [string, string];
  visitante: [string, string];
  wo: boolean;
  ganadorWoId: number;
  sets: [
    { local: string; visitante: string },
    { local: string; visitante: string },
    { local: string; visitante: string },
  ];
};

function IconoMedalla() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      aria-label="Ganador del partido"
      className="shrink-0"
    >
      <path
        d="M7.5 3h9l-2 6h-5l-2-6Z"
        fill="#0f2147"
      />
      <circle cx="12" cy="14.5" r="6" fill="#c4f200" stroke="#0f2147" strokeWidth="1.75" />
      <path
        d="M12 11.4l.9 1.82 2 .29-1.45 1.41.34 2-1.79-.94-1.79.94.34-2-1.45-1.41 2-.29.9-1.82Z"
        fill="#0f2147"
      />
    </svg>
  );
}

function necesitaSupertie(sets: DueloEstado["sets"]): boolean {
  const s1 = sets[0];
  const s2 = sets[1];
  if (
    s1.local.trim() === "" ||
    s1.visitante.trim() === "" ||
    s2.local.trim() === "" ||
    s2.visitante.trim() === ""
  ) {
    return false;
  }
  const s1L = Number(s1.local);
  const s1V = Number(s1.visitante);
  const s2L = Number(s2.local);
  const s2V = Number(s2.visitante);
  if (s1L === s1V || s2L === s2V) return false;
  return (s1L > s1V && s2L < s2V) || (s1L < s1V && s2L > s2V);
}

function ganadorDeDuelo(
  d: DueloEstado,
  localId: number,
  visitanteId: number,
): number | null {
  if (d.wo) return d.ganadorWoId;
  const split = necesitaSupertie(d.sets);
  const activos = (split ? d.sets : d.sets.slice(0, 2))
    .filter((s) => s.local.trim() !== "" && s.visitante.trim() !== "")
    .map((s) => ({ local: Number(s.local), visitante: Number(s.visitante) }));
  if (activos.length < 2) return null;
  if (split && activos.length < 3) return null;
  return calcularGanadorDuelo(activos, localId, visitanteId);
}

function inicializarDuelos(serie: SerieParaManejar): DueloEstado[] {
  const maxDuelos = partidosPorSerieDe(serie.formato);
  const ordenes = maxDuelos === 2 ? ([1, 2] as const) : ([1, 2, 3] as const);
  return ordenes.map((orden) => {
    const d = serie.duelos.find((x) => x.orden === orden);
    return {
      orden,
      local: [
        d?.localJugadoresIds[0] ? String(d.localJugadoresIds[0]) : "",
        d?.localJugadoresIds[1] ? String(d.localJugadoresIds[1]) : "",
      ],
      visitante: [
        d?.visitanteJugadoresIds[0] ? String(d.visitanteJugadoresIds[0]) : "",
        d?.visitanteJugadoresIds[1] ? String(d.visitanteJugadoresIds[1]) : "",
      ],
      wo: d?.situacion === "WO",
      ganadorWoId: d?.ganadorId ?? serie.localId,
      sets: [
        {
          local: d?.sets[0] ? String(d.sets[0].local) : "",
          visitante: d?.sets[0] ? String(d.sets[0].visitante) : "",
        },
        {
          local: d?.sets[1] ? String(d.sets[1].local) : "",
          visitante: d?.sets[1] ? String(d.sets[1].visitante) : "",
        },
        {
          local: d?.sets[2] ? String(d.sets[2].local) : "",
          visitante: d?.sets[2] ? String(d.sets[2].visitante) : "",
        },
      ],
    };
  });
}

export function ManejarSerieModal({
  serie,
  jugadoresLocal,
  jugadoresVisitante,
  soloLectura,
  onCerrar,
}: {
  serie: SerieParaManejar;
  jugadoresLocal: JugadorOpcion[];
  jugadoresVisitante: JugadorOpcion[];
  soloLectura: boolean;
  onCerrar: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [ocupado, iniciar] = useTransition();
  const esInterior = serie.formato === "INTERIOR";
  const [duelos, setDuelos] = useState<DueloEstado[]>(() => inicializarDuelos(serie));
  const [tbLocal, setTbLocal] = useState<string>(
    serie.tiebreak ? String(serie.tiebreak.local) : "",
  );
  const [tbVisitante, setTbVisitante] = useState<string>(
    serie.tiebreak ? String(serie.tiebreak.visitante) : "",
  );
  const [motivo, setMotivo] = useState("");

  // IDs ya seleccionados en toda la serie por equipo (para evitar repetir jugador)
  const elegidosLocal = useMemo(() => {
    const s = new Set<string>();
    for (const d of duelos) {
      for (const id of d.local) if (id) s.add(id);
    }
    return s;
  }, [duelos]);

  const elegidosVis = useMemo(() => {
    const s = new Set<string>();
    for (const d of duelos) {
      for (const id of d.visitante) if (id) s.add(id);
    }
    return s;
  }, [duelos]);

  const marcadorSerie = useMemo(() => {
    let gLocal = 0;
    let gVis = 0;
    for (const d of duelos) {
      if (d.wo) {
        if (d.ganadorWoId === serie.localId) gLocal += 1;
        else if (d.ganadorWoId === serie.visitanteId) gVis += 1;
        continue;
      }
      const cargados = d.sets
        .filter((s) => s.local.trim() !== "" && s.visitante.trim() !== "")
        .map((s) => ({ local: Number(s.local), visitante: Number(s.visitante) }));
      if (cargados.length >= 2) {
        const g = calcularGanadorDuelo(cargados, serie.localId, serie.visitanteId);
        if (g === serie.localId) gLocal += 1;
        else if (g === serie.visitanteId) gVis += 1;
      }
    }
    return { gLocal, gVis };
  }, [duelos, serie.localId, serie.visitanteId]);

  function actualizarJugador(
    orden: 1 | 2 | 3,
    lado: "local" | "visitante",
    slot: 0 | 1,
    valor: string,
  ) {
    setDuelos((prev) =>
      prev.map((d) => {
        if (d.orden !== orden) return d;
        const nextPair = [...d[lado]] as [string, string];
        nextPair[slot] = valor;
        return { ...d, [lado]: nextPair };
      }),
    );
  }

  function actualizarSet(
    orden: 1 | 2 | 3,
    setIdx: 0 | 1 | 2,
    campo: "local" | "visitante",
    valor: string,
  ) {
    setDuelos((prev) =>
      prev.map((d) => {
        if (d.orden !== orden) return d;
        const nextSets = [...d.sets] as DueloEstado["sets"];
        nextSets[setIdx] = { ...nextSets[setIdx], [campo]: valor };
        return { ...d, sets: nextSets };
      }),
    );
  }

  const empataUnoAUno =
    esInterior && marcadorSerie.gLocal === 1 && marcadorSerie.gVis === 1;

  function guardar() {
    const payload = duelos.map((d) => {
      const split = necesitaSupertie(d.sets);
      const setsBase = split ? d.sets : d.sets.slice(0, 2);
      return {
        orden: d.orden,
        localJugadoresIds: d.local.filter(Boolean).map(Number),
        visitanteJugadoresIds: d.visitante.filter(Boolean).map(Number),
        sets: d.wo
          ? []
          : setsBase
              .filter((s) => s.local.trim() !== "" && s.visitante.trim() !== "")
              .map((s) => ({
                local: Number(s.local),
                visitante: Number(s.visitante),
              })),
        wo: d.wo,
        ganadorWoId: d.wo ? d.ganadorWoId : null,
      };
    });

    const check = validarAlineacionSerie(payload);
    if (!check.ok) {
      toast.error(check.error);
      return;
    }

    let tiebreakPayload: { local: number; visitante: number } | null = null;
    if (empataUnoAUno && (tbLocal.trim() !== "" || tbVisitante.trim() !== "")) {
      if (tbLocal.trim() === "" || tbVisitante.trim() === "") {
        toast.error("Completa ambos puntajes del supertie de desempate.");
        return;
      }
      const l = Number(tbLocal);
      const v = Number(tbVisitante);
      if (l === v) {
        toast.error("El supertie de desempate no puede quedar empatado.");
        return;
      }
      tiebreakPayload = { local: l, visitante: v };
    }

    iniciar(async () => {
      const r = await guardarSerieCompletaAction({
        partidoBaseId: serie.partidoBaseId,
        duelos: payload,
        tiebreak: tiebreakPayload,
        motivo: motivo.trim() || undefined,
      });
      if (r.ok) {
        toast.ok(r.mensaje ?? "Serie guardada.");
        router.refresh();
        onCerrar();
      } else {
        toast.error(r.mensaje ?? "No se pudo guardar la serie.");
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5"
      onClick={onCerrar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Manejar serie"
        className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border bg-white shadow-2xl"
        style={{ borderColor: "var(--lep-border)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera con logos equilibrados y marcador de la serie */}
        <header
          className="border-b px-5 py-4"
          style={{
            background: "var(--lep-surface-muted)",
            borderBottomColor: "var(--lep-border)",
          }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded px-2 py-0.5 text-[10.5px] font-black uppercase text-white"
                style={{ background: "var(--lep-navy)" }}
              >
                {serie.categoriaNombre}
              </span>
              <span className="text-xs font-bold text-[var(--lep-text-muted)]">
                Jornada {serie.jornada} ·{" "}
                {serie.fase === "ELIMINATORIA"
                  ? (serie.etiqueta ?? "Eliminatoria")
                  : serie.multiplesGrupos
                    ? `Grupo ${serie.grupo}`
                    : "Grupo"}
                {serie.cancha ? ` · Cancha ${serie.cancha}` : ""}
              </span>
            </div>
            <button
              type="button"
              onClick={onCerrar}
              className="cursor-pointer rounded-md px-2 py-1 text-xs font-bold text-[var(--lep-text-muted)] hover:bg-black/5"
            >
              Cerrar
            </button>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center justify-items-center gap-4">
            <LogoEquipoEquilibrado
              nombre={serie.localNombre}
              logoUrl={serie.localLogo}
              tamano="lg"
              sinBorde
            />

            <div className="flex flex-col items-center">
              <span
                className="rounded-xl px-4 py-1.5 text-lg font-black tabular-nums text-white"
                style={{ background: "var(--lep-navy)" }}
              >
                {marcadorSerie.gLocal} – {marcadorSerie.gVis}
              </span>
              <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--lep-text-muted)]">
                Serie ({esInterior ? "2 partidos" : "3 partidos"})
              </span>
            </div>

            <LogoEquipoEquilibrado
              nombre={serie.visitanteNombre}
              logoUrl={serie.visitanteLogo}
              tamano="lg"
              sinBorde
            />
          </div>
        </header>

        {/* Cuerpo: 3 partidos (6 jugadores por equipo, 2 por partido) */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          <p className="text-xs text-[var(--lep-text-muted)]">
            {esInterior ? (
              <>
                Selecciona los <strong>4 jugadores aprobados</strong> de cada equipo (2 por partido, sin repetir dentro de la serie) y carga el resultado de ambos encuentros (a 2 sets + supertie). Si la serie queda <strong>1–1</strong>, la <strong>Pareja 2</strong> juega un <strong>supertie de desempate</strong> que solo define al ganador de la serie (+3 pts → 4–1).
              </>
            ) : (
              <>
                Selecciona los <strong>6 jugadores aprobados</strong> de cada equipo (2 por partido, sin repetir jugador dentro de la serie) y carga el resultado de cada encuentro.
              </>
            )}
          </p>

          {duelos.map((d) => {
            const requiereSt = necesitaSupertie(d.sets);
            const ganadorDueloId = ganadorDeDuelo(d, serie.localId, serie.visitanteId);
            const ganaLocalDuelo = ganadorDueloId === serie.localId;
            const ganaVisDuelo = ganadorDueloId === serie.visitanteId;
            return (
            <section
              key={d.orden}
              className="rounded-2xl border p-4"
              style={{
                background: "var(--lep-surface)",
                borderColor: "var(--lep-border)",
              }}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-[var(--lep-navy)]">
                    Partido {d.orden}
                  </h3>
                  {d.wo && <StatusBadge tono="alerta">W.O.</StatusBadge>}
                </div>
                <label className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[var(--lep-navy)]">
                  <input
                    type="checkbox"
                    disabled={soloLectura}
                    checked={d.wo}
                    onChange={(e) => {
                      const marcado = e.target.checked;
                      setDuelos((prev) =>
                        prev.map((x) =>
                          x.orden === d.orden ? { ...x, wo: marcado } : x,
                        ),
                      );
                    }}
                  />
                  Marcar W.O.
                </label>
              </div>

              <div className="grid gap-4 lg:grid-cols-[1fr_230px_1fr] lg:items-start">
                {/* Alineación Local */}
                <div className="space-y-2 rounded-xl border bg-[var(--lep-surface-muted)] p-3" style={{ borderColor: "var(--lep-border)" }}>
                  <p className="flex items-center gap-1.5 truncate text-[11px] font-black uppercase tracking-wider text-[var(--lep-navy)]">
                    <span className="truncate">{serie.localNombre}</span>
                    {ganaLocalDuelo && <IconoMedalla />}
                  </p>
                  {([0, 1] as const).map((slot) => (
                    <select
                      key={slot}
                      aria-label={`Partido ${d.orden} ${serie.localNombre} jugador ${slot + 1}`}
                      disabled={soloLectura}
                      value={d.local[slot]}
                      onChange={(e) =>
                        actualizarJugador(d.orden, "local", slot, e.target.value)
                      }
                      className="w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--lep-navy)] disabled:opacity-50"
                      style={{ borderColor: "var(--lep-border-strong)" }}
                    >
                      <option value="">Jugador {slot + 1}…</option>
                      {d.local[slot] &&
                        !jugadoresLocal.some((j) => String(j.id) === d.local[slot]) && (
                          <option value={d.local[slot]}>
                            {serie.nombresHistoricos?.[Number(d.local[slot])] ?? `Jugador #${d.local[slot]}`} (baja)
                          </option>
                        )}
                      {jugadoresLocal.map((j) => {
                        const yaElegido =
                          elegidosLocal.has(String(j.id)) &&
                          d.local[slot] !== String(j.id);
                        return (
                          <option
                            key={j.id}
                            value={String(j.id)}
                            disabled={yaElegido}
                          >
                            {j.nombre}
                            {yaElegido ? " · Ya alineado" : ""}
                          </option>
                        );
                      })}
                    </select>
                  ))}
                </div>

                {/* Marcador del partido */}
                <div className="space-y-2 rounded-xl border bg-white p-3" style={{ borderColor: "var(--lep-border)" }}>
                  <p className="text-center text-[11px] font-black uppercase tracking-wider text-[var(--lep-text-muted)]">
                    Resultado
                  </p>
                  {d.wo ? (
                    <select
                      aria-label={`Ganador por W.O. Partido ${d.orden}`}
                      disabled={soloLectura}
                      value={d.ganadorWoId}
                      onChange={(e) => {
                        const gId = Number(e.target.value);
                        setDuelos((prev) =>
                          prev.map((x) =>
                            x.orden === d.orden ? { ...x, ganadorWoId: gId } : x,
                          ),
                        );
                      }}
                      className="w-full rounded-lg border bg-white px-2 py-1.5 text-xs font-bold text-[var(--lep-navy)]"
                      style={{ borderColor: "var(--lep-border-strong)" }}
                    >
                      <option value={serie.localId}>Gana {serie.localNombre}</option>
                      <option value={serie.visitanteId}>
                        Gana {serie.visitanteNombre}
                      </option>
                    </select>
                  ) : (
                    <div className="space-y-1.5">
                      {([0, 1, 2] as const).map((sIdx) => {
                        const bloqueadoSt = sIdx === 2 && !requiereSt;
                        return (
                          <div
                            key={sIdx}
                            className={`grid grid-cols-[1fr_50px_auto_50px] items-center gap-1.5 text-[11px] ${
                              bloqueadoSt ? "opacity-45" : ""
                            }`}
                          >
                            <span className="font-bold text-[var(--lep-navy)]">
                              {sIdx === 2 ? "ST" : `Set ${sIdx + 1}`}
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={30}
                              disabled={soloLectura || bloqueadoSt}
                              aria-label={`P${d.orden} ${sIdx === 2 ? "ST" : `Set ${sIdx + 1}`} local`}
                              value={bloqueadoSt ? "" : d.sets[sIdx].local}
                              onChange={(e) =>
                                actualizarSet(d.orden, sIdx, "local", e.target.value)
                              }
                              className="rounded border px-1.5 py-1 text-center font-bold text-[var(--lep-navy)] disabled:cursor-not-allowed disabled:bg-slate-100"
                              style={{ borderColor: "var(--lep-border-strong)" }}
                            />
                            <span className="font-black text-[var(--lep-text-muted)]">
                              -
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={30}
                              disabled={soloLectura || bloqueadoSt}
                              aria-label={`P${d.orden} ${sIdx === 2 ? "ST" : `Set ${sIdx + 1}`} visitante`}
                              value={bloqueadoSt ? "" : d.sets[sIdx].visitante}
                              onChange={(e) =>
                                actualizarSet(
                                  d.orden,
                                  sIdx,
                                  "visitante",
                                  e.target.value,
                                )
                              }
                              className="rounded border px-1.5 py-1 text-center font-bold text-[var(--lep-navy)] disabled:cursor-not-allowed disabled:bg-slate-100"
                              style={{ borderColor: "var(--lep-border-strong)" }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Alineación Visitante */}
                <div className="space-y-2 rounded-xl border bg-[var(--lep-surface-muted)] p-3" style={{ borderColor: "var(--lep-border)" }}>
                  <p className="flex items-center gap-1.5 truncate text-[11px] font-black uppercase tracking-wider text-[var(--lep-navy)]">
                    <span className="truncate">{serie.visitanteNombre}</span>
                    {ganaVisDuelo && <IconoMedalla />}
                  </p>
                  {([0, 1] as const).map((slot) => (
                    <select
                      key={slot}
                      aria-label={`Partido ${d.orden} ${serie.visitanteNombre} jugador ${slot + 1}`}
                      disabled={soloLectura}
                      value={d.visitante[slot]}
                      onChange={(e) =>
                        actualizarJugador(
                          d.orden,
                          "visitante",
                          slot,
                          e.target.value,
                        )
                      }
                      className="w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--lep-navy)] disabled:opacity-50"
                      style={{ borderColor: "var(--lep-border-strong)" }}
                    >
                      <option value="">Jugador {slot + 1}…</option>
                      {d.visitante[slot] &&
                        !jugadoresVisitante.some((j) => String(j.id) === d.visitante[slot]) && (
                          <option value={d.visitante[slot]}>
                            {serie.nombresHistoricos?.[Number(d.visitante[slot])] ?? `Jugador #${d.visitante[slot]}`} (baja)
                          </option>
                        )}
                      {jugadoresVisitante.map((j) => {
                        const yaElegido =
                          elegidosVis.has(String(j.id)) &&
                          d.visitante[slot] !== String(j.id);
                        return (
                          <option
                            key={j.id}
                            value={String(j.id)}
                            disabled={yaElegido}
                          >
                            {j.nombre}
                            {yaElegido ? " · Ya alineado" : ""}
                          </option>
                        );
                      })}
                    </select>
                  ))}
                </div>
              </div>
            </section>
            );
          })}

          {empataUnoAUno && (
            <section
              className="rounded-2xl border-2 p-4"
              style={{
                background: "#eef3fb",
                borderColor: "var(--lep-navy)",
              }}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-[var(--lep-navy)]">
                    Supertie de desempate de serie (1–1 · Pareja 2)
                  </h3>
                  <p className="text-xs text-[var(--lep-text-muted)]">
                    Lo juega la <strong>Pareja 2</strong>. Solo define quién gana la serie (<strong>+3 pts → 4–1</strong>); no suma partidos ni sets.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-[1fr_76px_auto_76px_1fr] items-center gap-2 text-xs">
                <span className="truncate text-right font-bold text-[var(--lep-navy)]">
                  {serie.localNombre}
                </span>
                <input
                  type="number"
                  min={0}
                  max={40}
                  disabled={soloLectura}
                  aria-label="Tie-break local"
                  value={tbLocal}
                  onChange={(e) => setTbLocal(e.target.value)}
                  className="rounded-lg border bg-white px-2 py-2 text-center text-sm font-black text-[var(--lep-navy)]"
                  style={{ borderColor: "var(--lep-border-strong)" }}
                />
                <span className="font-black text-[var(--lep-text-muted)]">-</span>
                <input
                  type="number"
                  min={0}
                  max={40}
                  disabled={soloLectura}
                  aria-label="Tie-break visitante"
                  value={tbVisitante}
                  onChange={(e) => setTbVisitante(e.target.value)}
                  className="rounded-lg border bg-white px-2 py-2 text-center text-sm font-black text-[var(--lep-navy)]"
                  style={{ borderColor: "var(--lep-border-strong)" }}
                />
                <span className="truncate font-bold text-[var(--lep-navy)]">
                  {serie.visitanteNombre}
                </span>
              </div>
            </section>
          )}

          {!soloLectura && (
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[var(--lep-navy)]">
                Nota o motivo (opcional)
              </label>
              <input
                type="text"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ej. Corrección de marcador o cambio de alineación"
                className="w-full rounded-lg border px-3 py-2 text-xs text-[var(--lep-navy)]"
                style={{ borderColor: "var(--lep-border-strong)" }}
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <footer
          className="flex items-center justify-end gap-2 border-t px-5 py-3.5"
          style={{
            background: "var(--lep-surface-muted)",
            borderTopColor: "var(--lep-border)",
          }}
        >
          <button
            type="button"
            onClick={onCerrar}
            className="cursor-pointer rounded-lg border bg-white px-4 py-2 text-xs font-bold text-[var(--lep-navy)]"
            style={{ borderColor: "var(--lep-border-strong)" }}
          >
            Cancelar
          </button>
          {empataUnoAUno && (
            <section
              className="rounded-2xl border-2 p-4"
              style={{
                background: "#eef3fb",
                borderColor: "var(--lep-navy)",
              }}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-[var(--lep-navy)]">
                    Supertie de desempate de serie (1–1 · Pareja 2)
                  </h3>
                  <p className="text-xs text-[var(--lep-text-muted)]">
                    Lo juega la <strong>Pareja 2</strong>. Solo define quién gana la serie (<strong>+3 pts → 4–1</strong>); no suma partidos ni sets.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-[1fr_76px_auto_76px_1fr] items-center gap-2 text-xs">
                <span className="truncate text-right font-bold text-[var(--lep-navy)]">
                  {serie.localNombre}
                </span>
                <input
                  type="number"
                  min={0}
                  max={40}
                  disabled={soloLectura}
                  aria-label="Tie-break local"
                  value={tbLocal}
                  onChange={(e) => setTbLocal(e.target.value)}
                  className="rounded-lg border bg-white px-2 py-2 text-center text-sm font-black text-[var(--lep-navy)]"
                  style={{ borderColor: "var(--lep-border-strong)" }}
                />
                <span className="font-black text-[var(--lep-text-muted)]">-</span>
                <input
                  type="number"
                  min={0}
                  max={40}
                  disabled={soloLectura}
                  aria-label="Tie-break visitante"
                  value={tbVisitante}
                  onChange={(e) => setTbVisitante(e.target.value)}
                  className="rounded-lg border bg-white px-2 py-2 text-center text-sm font-black text-[var(--lep-navy)]"
                  style={{ borderColor: "var(--lep-border-strong)" }}
                />
                <span className="truncate font-bold text-[var(--lep-navy)]">
                  {serie.visitanteNombre}
                </span>
              </div>
            </section>
          )}

          {!soloLectura && (
            <button
              type="button"
              disabled={ocupado}
              onClick={guardar}
              className="cursor-pointer rounded-lg px-5 py-2 text-xs font-extrabold text-[var(--lep-navy)] disabled:opacity-50"
              style={{ background: "var(--lep-lime)" }}
            >
              Guardar serie
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
