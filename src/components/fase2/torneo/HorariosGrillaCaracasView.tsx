"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { useToast } from "@/components/admin/ToastProvider";
import { StatusBadge } from "@/components/admin/ui";
import { rutaGrupos, rutaJornadas } from "@/lib/admin/rutas";
import { claveBloqueHorario } from "@/lib/jornadas/auto-canchas";
import { etiquetaReglaPosicion } from "@/lib/jornadas/reglas-posicion";
import {
  asignarCanchaPartidoAction,
  asignarCanchasAutomaticoAction,
} from "@/server/actions/admin/armar-torneo";
import { guardarMarcador } from "@/server/actions/admin/fase2";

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
  sets: { local: number; visitante: number }[];
}

export interface HorariosGrillaCaracasViewProps {
  edicionId: number;
  edicionNombre: string;
  sedeNombre: string;
  totalCanchas: number;
  soloLectura: boolean;
  partidos: PartidoHorarioCaracas[];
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

function iniciales(nombre: string): string {
  const p = nombre.trim().split(/\s+/).filter(Boolean);
  if (p.length >= 2) return `${p[0]![0] ?? ""}${p[1]![0] ?? ""}`.toUpperCase();
  return nombre.slice(0, 2).toUpperCase();
}

export function HorariosGrillaCaracasView({
  edicionId,
  edicionNombre,
  sedeNombre,
  totalCanchas,
  soloLectura,
  partidos,
}: HorariosGrillaCaracasViewProps) {
  const router = useRouter();
  const toast = useToast();
  const [ocupado, iniciar] = useTransition();

  const numerosJornada = useMemo(
    () => [...new Set(partidos.map((p) => p.jornada))].sort((a, b) => a - b),
    [partidos],
  );
  const [jornadaSel, setJornadaSel] = useState<number>(numerosJornada[0] ?? 1);

  // Modal de resultado
  const [editando, setEditando] = useState<PartidoHorarioCaracas | null>(null);
  const [esWo, setEsWo] = useState(false);
  const [ganadorWoId, setGanadorWoId] = useState<number | null>(null);
  const [sets, setSets] = useState<
    [{ local: string; visitante: string }, { local: string; visitante: string }, { local: string; visitante: string }]
  >([
    { local: "6", visitante: "0" },
    { local: "6", visitante: "0" },
    { local: "", visitante: "" },
  ]);
  const [motivo, setMotivo] = useState("");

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
    const baseKeys = new Set<string>(BLOQUES_ORDEN.map((b) => b.key));
    const extras = [
      ...new Set(
        partidosJornada
          .map((p) => horaClave(p.hora))
          .filter((k) => !baseKeys.has(k)),
      ),
    ].sort();

    return [
      ...BLOQUES_ORDEN.map((b) => ({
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
  }, [partidosJornada]);

  function abrirResultado(p: PartidoHorarioCaracas) {
    setEditando(p);
    setEsWo(p.situacion === "WO");
    setGanadorWoId(p.ganadorId ?? p.localId);
    setMotivo("");
    setSets([
      {
        local: p.sets[0] ? String(p.sets[0].local) : "",
        visitante: p.sets[0] ? String(p.sets[0].visitante) : "",
      },
      {
        local: p.sets[1] ? String(p.sets[1].local) : "",
        visitante: p.sets[1] ? String(p.sets[1].visitante) : "",
      },
      {
        local: p.sets[2] ? String(p.sets[2].local) : "",
        visitante: p.sets[2] ? String(p.sets[2].visitante) : "",
      },
    ]);
  }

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

  function cambiarCancha(partidoId: number, nuevaCancha: string) {
    iniciar(async () => {
      const r = await asignarCanchaPartidoAction({
        partidoId,
        cancha: nuevaCancha || null,
      });
      if (r.ok) {
        toast.ok(r.mensaje ?? "Cancha actualizada.");
        router.refresh();
      } else {
        toast.error(r.mensaje ?? "No se pudo cambiar la cancha.");
      }
    });
  }

  function guardarResultado() {
    if (!editando) return;
    iniciar(async () => {
      if (esWo) {
        const r = await guardarMarcador({
          partidoId: editando.id,
          wo: true,
          ganadorId: ganadorWoId,
          motivo: motivo.trim() || undefined,
        });
        if (r.ok) {
          toast.ok(r.mensaje ?? "W.O. registrado.");
          setEditando(null);
          router.refresh();
        } else {
          toast.error(r.mensaje ?? "No se pudo guardar el resultado.");
        }
        return;
      }

      const setsPayload = sets
        .filter((s) => s.local.trim() !== "" && s.visitante.trim() !== "")
        .map((s) => ({
          local: Number(s.local),
          visitante: Number(s.visitante),
        }));

      if (setsPayload.length < 2) {
        toast.error("Ingresa al menos los 2 primeros sets.");
        return;
      }

      const r = await guardarMarcador({
        partidoId: editando.id,
        sets: setsPayload,
        motivo: motivo.trim() || undefined,
      });
      if (r.ok) {
        toast.ok(r.mensaje ?? "Resultado guardado.");
        setEditando(null);
        router.refresh();
      } else {
        toast.error(r.mensaje ?? "No se pudo guardar el resultado.");
      }
    });
  }

  function renderCard(p: PartidoHorarioCaracas, ocupadasEnBloque: Map<string, number>) {
    const localLabel =
      p.localNombre ??
      etiquetaReglaPosicion(p.reglaLocal, { multiplesGrupos: p.multiplesGrupos });
    const visLabel =
      p.visitanteNombre ??
      etiquetaReglaPosicion(p.reglaVisitante, { multiplesGrupos: p.multiplesGrupos });
    const listoParaJugar = p.localId != null && p.visitanteId != null;
    const marcadorTexto =
      p.situacion === "WO"
        ? "W.O."
        : p.sets.length > 0
          ? p.sets.map((s) => `${s.local}-${s.visitante}`).join(" · ")
          : null;

    return (
      <div
        key={p.id}
        className="flex h-full flex-col justify-between gap-2 rounded-xl border bg-white p-2.5 shadow-2xs"
        style={{
          borderColor:
            p.situacion === "JUGADO" || p.situacion === "WO"
              ? "#10b981"
              : "var(--lep-border)",
        }}
      >
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <div className="flex flex-wrap items-center gap-1">
              <span
                className="rounded px-1.5 py-0.5 text-[10px] font-black uppercase text-white"
                style={{ background: "var(--lep-navy)" }}
              >
                {p.categoriaNombre}
              </span>
              <span className="text-[10px] font-bold text-[var(--lep-text-muted)]">
                {p.fase === "ELIMINATORIA"
                  ? (p.etiqueta ?? "Elim.")
                  : p.multiplesGrupos
                    ? `Grupo ${p.grupo}`
                    : "Grupo"}
              </span>
            </div>
            {marcadorTexto && (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-black text-emerald-700">
                {marcadorTexto}
              </span>
            )}
          </div>

          <div className="space-y-1 text-xs">
            <div className="flex items-center gap-1.5">
              {p.localLogo ? (
                <img
                  src={p.localLogo}
                  alt={localLabel}
                  className="h-4 w-4 shrink-0 rounded object-contain"
                />
              ) : (
                <span
                  className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-[7.5px] font-black text-white"
                  style={{ background: p.localId ? "var(--lep-navy)" : "#94a3b8" }}
                >
                  {p.localId ? iniciales(localLabel) : "?"}
                </span>
              )}
              <span
                className={`truncate ${
                  p.ganadorId != null && p.ganadorId === p.localId
                    ? "font-black text-emerald-700"
                    : p.localId
                      ? "font-bold text-[var(--lep-navy)]"
                      : "italic text-[var(--lep-text-muted)]"
                }`}
              >
                {localLabel}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {p.visitanteLogo ? (
                <img
                  src={p.visitanteLogo}
                  alt={visLabel}
                  className="h-4 w-4 shrink-0 rounded object-contain"
                />
              ) : (
                <span
                  className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-[7.5px] font-black text-white"
                  style={{ background: p.visitanteId ? "var(--lep-navy)" : "#94a3b8" }}
                >
                  {p.visitanteId ? iniciales(visLabel) : "?"}
                </span>
              )}
              <span
                className={`truncate ${
                  p.ganadorId != null && p.ganadorId === p.visitanteId
                    ? "font-black text-emerald-700"
                    : p.visitanteId
                      ? "font-bold text-[var(--lep-navy)]"
                      : "italic text-[var(--lep-text-muted)]"
                }`}
              >
                {visLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5 border-t pt-2" style={{ borderTopColor: "var(--lep-border)" }}>
          <select
            aria-label={`Cambiar cancha de ${localLabel} vs ${visLabel}`}
            disabled={soloLectura || ocupado}
            value={p.cancha ?? ""}
            onChange={(e) => cambiarCancha(p.id, e.target.value)}
            className="min-w-0 rounded-md border bg-[var(--lep-surface-muted)] px-1.5 py-1 text-[11px] font-bold text-[var(--lep-navy)] disabled:opacity-50"
            style={{ borderColor: "var(--lep-border-strong)" }}
          >
            <option value="">Sin cancha</option>
            {canchas.map((c) => {
              const ocupante = ocupadasEnBloque.get(c);
              const ocupadaPorOtro = ocupante != null && ocupante !== p.id;
              return (
                <option key={c} value={c} disabled={ocupadaPorOtro}>
                  Cancha {c}
                  {ocupadaPorOtro ? " (Ocupada)" : ""}
                </option>
              );
            })}
          </select>

          <button
            type="button"
            disabled={soloLectura || !listoParaJugar}
            onClick={() => abrirResultado(p)}
            className="cursor-pointer rounded-md px-2 py-1 text-[11px] font-extrabold text-[var(--lep-navy)] disabled:cursor-not-allowed disabled:opacity-40"
            style={{
              background:
                p.situacion === "JUGADO" || p.situacion === "WO"
                  ? "#eef2f6"
                  : "var(--lep-lime)",
            }}
          >
            {p.situacion === "JUGADO" || p.situacion === "WO"
              ? "Editar"
              : "Resultado"}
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
            Horarios · {edicionNombre}
          </h1>
          <p className="mt-1 text-sm text-[var(--lep-text-muted)]">
            Grilla automática por jornada usando los bloques horarios de Armar torneo · {sedeNombre} ({totalCanchas} canchas).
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

      {/* Selector de Jornada (sin fechas inventadas) */}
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

      {/* Grilla automática: Bloques horarios × Canchas */}
      <div className="space-y-5">
        {bloques.map((bloque) => {
          const ocupadas = new Map<string, number>();
          for (const p of bloque.items) {
            if (p.cancha?.trim()) ocupadas.set(p.cancha.trim(), p.id);
          }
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
                    {bloque.items.length} partidos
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

              {/* Columnas de Canchas */}
              <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                {canchas.map((c) => {
                  const partidoEnCancha = bloque.items.find(
                    (p) => (p.cancha?.trim() || null) === c,
                  );
                  return (
                    <div
                      key={c}
                      className="flex min-h-[140px] flex-col rounded-xl border p-2"
                      style={{
                        background: "var(--lep-surface-muted)",
                        borderColor: "var(--lep-border)",
                      }}
                    >
                      <div className="mb-2 flex items-center justify-between px-1">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[var(--lep-navy)]">
                          Cancha {c}
                        </span>
                      </div>
                      {partidoEnCancha ? (
                        <div className="flex-1">
                          {renderCard(partidoEnCancha, ocupadas)}
                        </div>
                      ) : (
                        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed text-[11px] text-[var(--lep-text-muted)]">
                          Libre
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Excedentes / Sin cancha */}
              {sinCancha.length > 0 && (
                <div
                  className="border-t bg-amber-50/60 p-4"
                  style={{ borderTopColor: "var(--lep-border)" }}
                >
                  <p className="mb-2.5 text-xs font-extrabold text-[var(--lep-navy)]">
                    Sin cancha asignada ({sinCancha.length})
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                    {sinCancha.map((p) => renderCard(p, ocupadas))}
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Modal simple para cargar o editar resultado */}
      {editando && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setEditando(null)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-2xl border bg-white p-5 shadow-xl"
            style={{ borderColor: "var(--lep-border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--lep-text-muted)]">
                Jornada {editando.jornada} · {editando.categoriaNombre}
              </p>
              <h3 className="mt-0.5 text-base font-black text-[var(--lep-navy)]">
                {editando.localNombre} vs {editando.visitanteNombre}
              </h3>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-[var(--lep-navy)]">
              <input
                type="checkbox"
                checked={esWo}
                onChange={(e) => setEsWo(e.target.checked)}
              />
              Marcar como W.O. (no presentación)
            </label>

            {esWo ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[var(--lep-navy)]">
                  Equipo ganador por W.O.
                </label>
                <select
                  value={ganadorWoId ?? ""}
                  onChange={(e) => setGanadorWoId(Number(e.target.value))}
                  className="w-full rounded-lg border px-3 py-2 text-sm font-bold text-[var(--lep-navy)]"
                  style={{ borderColor: "var(--lep-border-strong)" }}
                >
                  {editando.localId && (
                    <option value={editando.localId}>{editando.localNombre}</option>
                  )}
                  {editando.visitanteId && (
                    <option value={editando.visitanteId}>
                      {editando.visitanteNombre}
                    </option>
                  )}
                </select>
              </div>
            ) : (
              <div className="space-y-2">
                {([0, 1, 2] as const).map((idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-[1fr_70px_auto_70px] items-center gap-2 text-xs"
                  >
                    <span className="font-bold text-[var(--lep-navy)]">
                      {idx === 2 ? "Super TB (opc.)" : `Set ${idx + 1}`}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      aria-label={`Set ${idx + 1} ${editando.localNombre}`}
                      value={sets[idx].local}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSets((prev) => {
                          const next = [...prev] as typeof prev;
                          next[idx] = { ...next[idx], local: val };
                          return next;
                        });
                      }}
                      className="rounded-md border px-2 py-1.5 text-center font-bold text-[var(--lep-navy)]"
                      style={{ borderColor: "var(--lep-border-strong)" }}
                    />
                    <span className="font-black text-[var(--lep-text-muted)]">-</span>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      aria-label={`Set ${idx + 1} ${editando.visitanteNombre}`}
                      value={sets[idx].visitante}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSets((prev) => {
                          const next = [...prev] as typeof prev;
                          next[idx] = { ...next[idx], visitante: val };
                          return next;
                        });
                      }}
                      className="rounded-md border px-2 py-1.5 text-center font-bold text-[var(--lep-navy)]"
                      style={{ borderColor: "var(--lep-border-strong)" }}
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[var(--lep-navy)]">
                Nota o motivo (opcional)
              </label>
              <input
                type="text"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ej. Corrección de marcador"
                className="w-full rounded-lg border px-3 py-2 text-xs text-[var(--lep-navy)]"
                style={{ borderColor: "var(--lep-border-strong)" }}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditando(null)}
                className="cursor-pointer rounded-lg border px-4 py-2 text-xs font-bold text-[var(--lep-navy)]"
                style={{ borderColor: "var(--lep-border-strong)" }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={ocupado}
                onClick={guardarResultado}
                className="cursor-pointer rounded-lg px-4 py-2 text-xs font-extrabold text-[var(--lep-navy)] disabled:opacity-50"
                style={{ background: "var(--lep-lime)" }}
              >
                Guardar resultado
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
