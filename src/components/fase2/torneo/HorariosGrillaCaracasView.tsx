"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { LogoEquipoEquilibrado } from "@/components/LogoEquipoEquilibrado";
import { useToast } from "@/components/admin/ToastProvider";
import { StatusBadge } from "@/components/admin/ui";
import { rutaGrupos, rutaJornadas } from "@/lib/admin/rutas";
import { claveBloqueHorario } from "@/lib/jornadas/auto-canchas";
import {
  horariosDeFormato,
  partidosPorSerieDe,
  type FormatoTorneo,
} from "@/lib/jornadas/formato-torneo";
import { etiquetaReglaPosicion } from "@/lib/jornadas/reglas-posicion";
import { asignarCanchasAutomaticoAction } from "@/server/actions/admin/armar-torneo";
import {
  ManejarSerieModal,
  type DueloSerieVista,
  type JugadorOpcion,
  type SerieParaManejar,
} from "./ManejarSerieModal";

export interface PartidoHorarioCaracas {
  id: number;
  categoriaId: number;
  categoriaNombre: string;
  grupo: string;
  multiplesGrupos: boolean;
  jornada: number;
  hora: string | null;
  cancha: string | null;
  fase: "GRUPOS" | "ELIMINATORIA";
  etiqueta: string | null;
  situacion: "PROGRAMADO" | "JUGADO" | "WO" | "ANULADO";
  localId: number | null;
  localNombre: string | null;
  localLogo: string | null;
  visitanteId: number | null;
  visitanteNombre: string | null;
  visitanteLogo: string | null;
  reglaLocal: string | null;
  reglaVisitante: string | null;
  ganadorId: number | null;
  duelos: DueloSerieVista[];
  tiebreak?: { local: number; visitante: number; ganadorId: number | null } | null;
}

export interface HorariosGrillaCaracasViewProps {
  edicionId: number;
  edicionNombre: string;
  formato?: FormatoTorneo;
  sedeNombre: string;
  totalCanchas: number;
  soloLectura: boolean;
  partidos: PartidoHorarioCaracas[];
  jugadoresPorEquipo: Record<number, JugadorOpcion[]>;
}

const BLOQUES_ORDEN = [
  { key: "10:30", label: "10:30 am" },
  { key: "14:00", label: "2:00 pm" },
  { key: "17:30", label: "5:30 pm" },
] as const;

function horaClave(hora: string | null): string {
  if (!hora) return "SIN_HORA";
  const m = /^(\d{1,2}):(\d{2})$/.exec(hora.trim());
  if (!m) return hora.trim();
  return `${String(Number(m[1])).padStart(2, "0")}:${m[2]}`;
}

export function HorariosGrillaCaracasView({
  edicionId,
  edicionNombre,
  formato = "CARACAS",
  sedeNombre,
  totalCanchas,
  soloLectura,
  partidos,
  jugadoresPorEquipo,
}: HorariosGrillaCaracasViewProps) {
  const router = useRouter();
  const toast = useToast();
  const [ocupado, iniciar] = useTransition();
  const bloquesOrden = useMemo(
    () => horariosDeFormato(formato).map((h) => ({ key: h.value, label: h.label })),
    [formato],
  );
  const partidosPorSerie = partidosPorSerieDe(formato);

  const numerosJornada = useMemo(
    () => [...new Set(partidos.map((p) => p.jornada))].sort((a, b) => a - b),
    [partidos],
  );
  const [jornadaSel, setJornadaSel] = useState<number>(numerosJornada[0] ?? 1);
  const [serieAbierta, setSerieAbierta] = useState<SerieParaManejar | null>(null);

  const canchas = useMemo(
    () => Array.from({ length: Math.max(1, totalCanchas) }, (_, i) => String(i + 1)),
    [totalCanchas],
  );

  const partidosJornada = useMemo(
    () => partidos.filter((p) => p.jornada === jornadaSel),
    [partidos, jornadaSel],
  );

  const sinCanchaJornada = useMemo(
    () => partidosJornada.filter((p) => !p.cancha?.trim()).length,
    [partidosJornada],
  );
  const sinCanchaTotal = useMemo(
    () => partidos.filter((p) => !p.cancha?.trim()).length,
    [partidos],
  );

  const bloques = useMemo(() => {
    const baseKeys = new Set<string>(bloquesOrden.map((b) => b.key));
    const extras = [
      ...new Set(
        partidosJornada
          .map((p) => horaClave(p.hora))
          .filter((k) => !baseKeys.has(k)),
      ),
    ].sort();

    return [
      ...bloquesOrden.map((b) => ({
        key: b.key as string,
        label: b.label as string,
        items: partidosJornada.filter((p) => horaClave(p.hora) === b.key),
      })),
      ...extras.map((k) => ({
        key: k,
        label: k === "SIN_HORA" ? "Sin hora" : k,
        items: partidosJornada.filter((p) => horaClave(p.hora) === k),
      })),
    ].filter((b) => b.items.length > 0);
  }, [partidosJornada, bloquesOrden]);

  function autoAsignar(soloEstaJornada: boolean) {
    iniciar(async () => {
      const r = await asignarCanchasAutomaticoAction({
        edicionId,
        ...(soloEstaJornada ? { jornada: jornadaSel } : {}),
      });
      if (r.ok) {
        toast.ok(r.mensaje ?? "Canchas asignadas.");
        router.refresh();
      } else {
        toast.error(r.mensaje ?? "No se pudieron asignar las canchas.");
      }
    });
  }

  function abrirSerie(p: PartidoHorarioCaracas) {
    if (p.localId == null || p.visitanteId == null) return;
    setSerieAbierta({
      partidoBaseId: p.id,
      formato,
      categoriaNombre: p.categoriaNombre,
      grupo: p.grupo,
      multiplesGrupos: p.multiplesGrupos,
      jornada: p.jornada,
      cancha: p.cancha,
      fase: p.fase,
      etiqueta: p.etiqueta,
      localId: p.localId,
      localNombre: p.localNombre ?? `Equipo ${p.localId}`,
      localLogo: p.localLogo,
      visitanteId: p.visitanteId,
      visitanteNombre: p.visitanteNombre ?? `Equipo ${p.visitanteId}`,
      visitanteLogo: p.visitanteLogo,
      duelos: p.duelos,
      tiebreak: p.tiebreak ? { local: p.tiebreak.local, visitante: p.tiebreak.visitante } : null,
    });
  }

  function resumenSerie(p: PartidoHorarioCaracas): { texto: string | null; ganador: number | null; completa: boolean } {
    if (p.localId == null || p.visitanteId == null) {
      return { texto: null, ganador: null, completa: false };
    }
    let gLocal = 0;
    let gVis = 0;
    let jugados = 0;
    for (const d of p.duelos) {
      if (d.situacion === "JUGADO" || d.situacion === "WO") {
        jugados += 1;
        if (d.ganadorId === p.localId) gLocal += 1;
        else if (d.ganadorId === p.visitanteId) gVis += 1;
      }
    }
    if (jugados === 0) return { texto: null, ganador: null, completa: false };
    const ganador =
      gLocal > gVis
        ? p.localId
        : gVis > gLocal
          ? p.visitanteId
          : (p.tiebreak?.ganadorId ?? null);
    const conTb = gLocal === 1 && gVis === 1 && p.tiebreak != null;
    return {
      texto: conTb ? `1–1 (ST)` : `${gLocal}–${gVis}`,
      ganador,
      completa:
        jugados >= partidosPorSerie &&
        (partidosPorSerie === 3 || gLocal !== gVis || p.tiebreak != null),
    };
  }

  function renderCard(p: PartidoHorarioCaracas, etiquetaCancha?: string) {
    const localLabel =
      p.localNombre ??
      etiquetaReglaPosicion(p.reglaLocal, { multiplesGrupos: p.multiplesGrupos });
    const visLabel =
      p.visitanteNombre ??
      etiquetaReglaPosicion(p.reglaVisitante, { multiplesGrupos: p.multiplesGrupos });
    const listoParaJugar = p.localId != null && p.visitanteId != null;
    const res = resumenSerie(p);
    const textoCancha = etiquetaCancha ?? (p.cancha ? `Cancha ${p.cancha}` : "Sin cancha");

    return (
      <div
        key={p.id}
        className="flex h-full min-h-[152px] flex-col justify-between gap-3 rounded-xl border bg-white p-3.5 shadow-2xs"
        style={{
          borderColor: res.completa ? "var(--lep-navy, #0f2147)" : "var(--lep-border)",
        }}
      >
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="text-[11px] font-black uppercase tracking-wide"
                style={{ color: "var(--lep-navy)" }}
              >
                {textoCancha}
              </span>
              <Link
                href={`${rutaGrupos(edicionId)}${rutaGrupos(edicionId).includes("?") ? "&" : "?"}cat=${p.categoriaId}`}
                className="rounded px-2 py-0.5 text-[10.5px] font-black uppercase underline underline-offset-2 transition-opacity hover:opacity-80"
                style={{
                  background: "var(--lep-lime)",
                  color: "var(--lep-navy)",
                }}
              >
                {p.categoriaNombre}
              </Link>
            </div>
            {p.fase === "ELIMINATORIA" ? (
              <span
                className="text-[10.5px] font-black"
                style={{ color: "var(--lep-navy)" }}
              >
                {p.etiqueta ?? "Elim."}
              </span>
            ) : p.multiplesGrupos ? (
              <span
                className="text-[10.5px] font-black"
                style={{ color: "var(--lep-navy)" }}
              >
                Grupo {p.grupo}
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center justify-items-center gap-2 py-1">
            {p.localId ? (
              <LogoEquipoEquilibrado
                nombre={localLabel}
                logoUrl={p.localLogo}
                tamano="cancha"
                destacado={res.ganador != null && res.ganador === p.localId}
                sinBorde
              />
            ) : (
              <span className="inline-flex h-12 w-full max-w-[96px] items-center justify-center rounded-lg border border-dashed bg-[var(--lep-surface-muted)] px-1 text-center text-[10px] font-bold italic leading-tight text-[var(--lep-text-muted)]">
                {localLabel}
              </span>
            )}
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-black uppercase text-[var(--lep-text-muted)]">
                vs
              </span>
              {res.texto && (
                <span
                  className="mt-0.5 rounded-full px-1.5 py-0 text-[9.5px] font-black tabular-nums"
                  style={{ background: "#eef3fb", color: "var(--lep-navy, #0f2147)" }}
                >
                  {res.texto}
                </span>
              )}
            </div>
            {p.visitanteId ? (
              <LogoEquipoEquilibrado
                nombre={visLabel}
                logoUrl={p.visitanteLogo}
                tamano="cancha"
                destacado={res.ganador != null && res.ganador === p.visitanteId}
                sinBorde
              />
            ) : (
              <span className="inline-flex h-12 w-full max-w-[96px] items-center justify-center rounded-lg border border-dashed bg-[var(--lep-surface-muted)] px-1 text-center text-[10px] font-bold italic leading-tight text-[var(--lep-text-muted)]">
                {visLabel}
              </span>
            )}
          </div>
        </div>

        <div
          className="flex items-center justify-center border-t pt-2"
          style={{ borderTopColor: "var(--lep-border)" }}
        >
          <button
            type="button"
            disabled={!listoParaJugar}
            onClick={() => abrirSerie(p)}
            className="w-full cursor-pointer rounded-md px-2 py-1.5 text-[11px] font-extrabold text-[var(--lep-navy)] disabled:cursor-not-allowed disabled:opacity-40"
            style={{
              background: res.completa ? "#eef2f6" : "var(--lep-lime)",
            }}
          >
            Manejar serie
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-5 px-4 py-6 sm:px-7">
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--lep-navy)]">
            Horarios y Resultados · {edicionNombre}
          </h1>
          <p className="mt-1 text-sm text-[var(--lep-text-muted)]">
            Asigna canchas por jornada y maneja cada serie ({partidosPorSerie} partidos y alineaciones) · {sedeNombre} ({totalCanchas} canchas).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={rutaJornadas(edicionId)}
            className="rounded-lg border px-3.5 py-2 text-xs font-bold text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
            style={{
              borderColor: "var(--lep-border-strong)",
              background: "var(--lep-surface)",
            }}
          >
            Ver Jornadas
          </Link>
          <Link
            href={rutaGrupos(edicionId)}
            className="rounded-lg border px-3.5 py-2 text-xs font-bold text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
            style={{
              borderColor: "var(--lep-border-strong)",
              background: "var(--lep-surface)",
            }}
          >
            Ver Grupos
          </Link>
          {!soloLectura && (
            <button
              type="button"
              disabled={ocupado || sinCanchaTotal === 0}
              onClick={() => autoAsignar(false)}
              className="cursor-pointer rounded-lg px-3.5 py-2 text-xs font-extrabold text-[var(--lep-navy)] disabled:cursor-not-allowed disabled:opacity-50"
              style={{ background: "var(--lep-lime)" }}
            >
              Asignar canchas automáticamente
            </button>
          )}
        </div>
      </div>

      {/* Selector de Jornada */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {numerosJornada.map((j) => {
            const sel = j === jornadaSel;
            const pend = partidos.filter((p) => p.jornada === j && !p.cancha?.trim()).length;
            return (
              <button
                key={j}
                type="button"
                onClick={() => setJornadaSel(j)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-bold transition-colors"
                style={
                  sel
                    ? {
                        background: "var(--lep-navy)",
                        borderColor: "var(--lep-navy)",
                        color: "#fff",
                      }
                    : {
                        background: "var(--lep-surface)",
                        borderColor: "var(--lep-border-strong)",
                        color: "var(--lep-navy)",
                      }
                }
              >
                Jornada {j}
                {pend > 0 && (
                  <span
                    className="rounded-full px-1.5 py-0 text-[10px] font-black"
                    style={
                      sel
                        ? { background: "var(--lep-lime)", color: "var(--lep-navy)" }
                        : { background: "#fee2e2", color: "#c81e1e" }
                    }
                  >
                    {pend}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <StatusBadge tono={sinCanchaJornada === 0 ? "activo" : "neutro"}>
          {sinCanchaJornada === 0
            ? `Jornada ${jornadaSel}: todas en cancha`
            : `Jornada ${jornadaSel}: ${sinCanchaJornada} sin cancha`}
        </StatusBadge>
      </div>

      {/* Bloques horarios × Canchas */}
      <div className="space-y-5">
        {bloques.map((bloque) => {
          const sinCancha = bloque.items.filter((p) => !p.cancha?.trim());

          return (
            <section
              key={claveBloqueHorario(jornadaSel, bloque.key)}
              className="overflow-hidden rounded-2xl border"
              style={{
                background: "var(--lep-surface)",
                borderColor: "var(--lep-border)",
              }}
            >
              <header
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                style={{ background: "var(--lep-navy)" }}
              >
                <div className="flex items-center gap-2.5">
                  <h2 className="text-sm font-black uppercase tracking-wider text-white">
                    Bloque {bloque.label}
                  </h2>
                  <span
                    className="rounded-full px-2 py-0.5 text-[10.5px] font-black"
                    style={{
                      background: "var(--lep-lime)",
                      color: "var(--lep-navy)",
                    }}
                  >
                    {bloque.items.length} series
                  </span>
                </div>
                {sinCancha.length > 0 && !soloLectura && (
                  <button
                    type="button"
                    disabled={ocupado}
                    onClick={() => autoAsignar(true)}
                    className="cursor-pointer rounded-md bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/25"
                  >
                    Ubicar faltantes en cancha
                  </button>
                )}
              </header>

              <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                {canchas.map((c) => {
                  const partidoEnCancha = bloque.items.find(
                    (p) => (p.cancha?.trim() || null) === c,
                  );
                  if (partidoEnCancha) {
                    return renderCard(partidoEnCancha, `Cancha ${c}`);
                  }
                  return (
                    <div
                      key={c}
                      className="flex min-h-[152px] flex-col justify-between rounded-xl border border-dashed p-3.5"
                      style={{
                        background: "var(--lep-surface-muted)",
                        borderColor: "var(--lep-border-strong)",
                      }}
                    >
                      <span className="text-[11px] font-black uppercase tracking-wide text-[var(--lep-navy)]">
                        Cancha {c}
                      </span>
                      <span className="text-center text-xs font-semibold text-[var(--lep-text-muted)]">
                        Libre
                      </span>
                      <span aria-hidden />
                    </div>
                  );
                })}
              </div>

              {sinCancha.length > 0 && (
                <div
                  className="border-t bg-amber-50/60 p-4"
                  style={{ borderTopColor: "var(--lep-border)" }}
                >
                  <p className="mb-2.5 text-xs font-extrabold text-[var(--lep-navy)]">
                    Sin cancha asignada ({sinCancha.length})
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                    {sinCancha.map((p) => renderCard(p))}
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Modal Manejar Serie (3 partidos + alineaciones de 6 jugadores por equipo) */}
      {serieAbierta && (
        <ManejarSerieModal
          serie={serieAbierta}
          jugadoresLocal={jugadoresPorEquipo[serieAbierta.localId] ?? []}
          jugadoresVisitante={jugadoresPorEquipo[serieAbierta.visitanteId] ?? []}
          soloLectura={soloLectura}
          onCerrar={() => setSerieAbierta(null)}
        />
      )}
    </div>
  );
}
