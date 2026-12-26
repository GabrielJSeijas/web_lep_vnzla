"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/admin/ui";
import { rutaGrilla, rutaGrupos } from "@/lib/admin/rutas";
import { etiquetaReglaPosicion } from "@/lib/jornadas/reglas-posicion";

export interface PartidoDrawCaracas {
  id: number;
  categoriaId: number;
  grupo: string;
  jornada: number;
  fecha: string | null;
  hora: string | null;
  cancha: string | null;
  fase: "GRUPOS" | "ELIMINATORIA";
  ronda: "SEMIFINAL" | "TERCER_PUESTO" | "FINAL" | null;
  etiqueta: string | null;
  situacion: "PROGRAMADO" | "JUGADO" | "WO" | "ANULADO";
  localNombre: string | null;
  localLogo: string | null;
  visitanteNombre: string | null;
  visitanteLogo: string | null;
  reglaLocal: string | null;
  reglaVisitante: string | null;
  ganadorNombre: string | null;
  localId: number | null;
  visitanteId: number | null;
  ganadorId: number | null;
}

export interface CategoriaDrawCaracas {
  id: number;
  nombre: string;
  grupos: string[];
}

export interface JornadasDrawCaracasViewProps {
  edicionId: number;
  edicionNombre: string;
  categorias: CategoriaDrawCaracas[];
  partidos: PartidoDrawCaracas[];
}

function iniciales(nombre: string): string {
  const p = nombre.trim().split(/\s+/).filter(Boolean);
  if (p.length >= 2) return `${p[0]![0] ?? ""}${p[1]![0] ?? ""}`.toUpperCase();
  return nombre.slice(0, 2).toUpperCase();
}

function formatearFechaCorta(iso: string | null): string | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(`${iso}T12:00:00Z`);
  return new Intl.DateTimeFormat("es-VE", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(d);
}

function formatearHora12(hora: string | null): string {
  if (!hora) return "Por definir";
  const m = /^(\d{1,2}):(\d{2})$/.exec(hora.trim());
  if (!m) return hora;
  const h24 = Number(m[1]);
  const min = m[2];
  const suf = h24 >= 12 ? "pm" : "am";
  const h12 = h24 % 12 || 12;
  return `${h12}:${min} ${suf}`;
}

function LadoEquipo({
  nombre,
  logo,
  regla,
  multiplesGrupos,
  esGanador,
}: {
  nombre: string | null;
  logo: string | null;
  regla: string | null;
  multiplesGrupos: boolean;
  esGanador: boolean;
}) {
  if (!nombre) {
    const label = etiquetaReglaPosicion(regla, { multiplesGrupos });
    return (
      <span className="truncate text-xs font-bold italic text-[var(--lep-text-muted)]">
        {label}
      </span>
    );
  }
  return (
    <div className="flex min-w-0 items-center gap-2">
      {logo ? (
        <img
          src={logo}
          alt={nombre}
          className="h-6 w-6 shrink-0 rounded border bg-white object-contain p-0.5"
          style={{ borderColor: "var(--lep-border)" }}
        />
      ) : (
        <span
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-[9px] font-black text-white"
          style={{ background: "var(--lep-navy)" }}
        >
          {iniciales(nombre)}
        </span>
      )}
      <span
        className={`truncate text-xs ${
          esGanador
            ? "font-black text-emerald-700"
            : "font-bold text-[var(--lep-navy)]"
        }`}
      >
        {nombre}
      </span>
    </div>
  );
}

export function JornadasDrawCaracasView({
  edicionId,
  edicionNombre,
  categorias,
  partidos,
}: JornadasDrawCaracasViewProps) {
  const [catId, setCatId] = useState<number>(categorias[0]?.id ?? 0);
  const [filtroGrupo, setFiltroGrupo] = useState<string>("TODOS");

  const catActiva = useMemo(
    () => categorias.find((c) => c.id === catId) ?? categorias[0],
    [categorias, catId],
  );

  const multiplesGrupos = (catActiva?.grupos.length ?? 0) > 1;

  const partidosVisibles = useMemo(() => {
    if (!catActiva) return [];
    return partidos.filter((p) => {
      if (p.categoriaId !== catActiva.id) return false;
      if (filtroGrupo === "TODOS") return true;
      if (filtroGrupo === "ELIMINATORIA") return p.fase === "ELIMINATORIA";
      return p.fase === "GRUPOS" ? p.grupo === filtroGrupo : true;
    });
  }, [partidos, catActiva, filtroGrupo]);

  const jornadas = useMemo(() => {
    const mapa = new Map<number, PartidoDrawCaracas[]>();
    for (const p of partidosVisibles) {
      const prev = mapa.get(p.jornada);
      if (prev) prev.push(p);
      else mapa.set(p.jornada, [p]);
    }
    return [...mapa.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([numero, items]) => {
        const fecha = items.find((i) => i.fecha)?.fecha ?? null;
        const tieneElim = items.some((i) => i.fase === "ELIMINATORIA");
        const soloElim = items.every((i) => i.fase === "ELIMINATORIA");
        return { numero, fecha, items, tieneElim, soloElim };
      });
  }, [partidosVisibles]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--lep-text-muted)]">
            Programación oficial de {edicionNombre} por categoría y jornada. Las canchas aparecen cuando mesa técnica las asigna.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={rutaGrupos(edicionId)}
            className="rounded-lg border px-3.5 py-2 text-xs font-bold text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
            style={{
              borderColor: "var(--lep-border-strong)",
              background: "var(--lep-surface)",
            }}
          >
            Ver Grupos y tablas
          </Link>
          <Link
            href={rutaGrilla({ edicion: edicionId, cat: catActiva?.id })}
            className="rounded-lg px-3.5 py-2 text-xs font-extrabold text-[var(--lep-navy)]"
            style={{ background: "var(--lep-lime)" }}
          >
            Asignar canchas y resultados
          </Link>
        </div>
      </div>

      {/* Selector de categoría */}
      <div className="flex flex-wrap gap-2">
        {categorias.map((c) => {
          const sel = c.id === catActiva?.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCatId(c.id);
                setFiltroGrupo("TODOS");
              }}
              className="cursor-pointer rounded-full border px-4 py-1.5 text-sm font-bold transition-colors"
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
              {c.nombre}
            </button>
          );
        })}
      </div>

      {/* Sub-filtro por grupo (incluye Eliminatorias compartidas) */}
      {catActiva && multiplesGrupos && (
        <div className="flex flex-wrap gap-1.5">
          {["TODOS", ...catActiva.grupos, "ELIMINATORIA"].map((g) => {
            const sel = filtroGrupo === g;
            const label =
              g === "TODOS"
                ? "Todos los grupos"
                : g === "ELIMINATORIA"
                  ? "Solo eliminatorias"
                  : `Grupo ${g}`;
            return (
              <button
                key={g}
                type="button"
                onClick={() => setFiltroGrupo(g)}
                className="cursor-pointer rounded-lg border px-3 py-1 text-xs font-bold transition-colors"
                style={
                  sel
                    ? {
                        background: "var(--lep-lime)",
                        borderColor: "var(--lep-lime)",
                        color: "var(--lep-navy)",
                      }
                    : {
                        background: "var(--lep-surface-muted)",
                        borderColor: "var(--lep-border)",
                        color: "var(--lep-text-muted)",
                      }
                }
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {/* Tarjetas por Jornada */}
      {jornadas.length === 0 ? (
        <div
          className="rounded-2xl border border-dashed p-8 text-center text-sm text-[var(--lep-text-muted)]"
          style={{ borderColor: "var(--lep-border-strong)" }}
        >
          No hay partidos registrados para este filtro.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {jornadas.map((j) => (
            <section
              key={j.numero}
              className="flex flex-col overflow-hidden rounded-2xl border"
              style={{
                background: "var(--lep-surface)",
                borderColor: "var(--lep-border)",
              }}
            >
              <header
                className="flex items-center justify-between gap-2 border-b px-4 py-3"
                style={{
                  background: j.soloElim ? "var(--lep-navy)" : "var(--lep-surface-muted)",
                  borderBottomColor: "var(--lep-border)",
                }}
              >
                <div className="min-w-0">
                  <h2
                    className="text-sm font-black"
                    style={{
                      color: j.soloElim ? "#fff" : "var(--lep-navy)",
                    }}
                  >
                    Jornada {j.numero}
                    {j.fecha ? ` · ${formatearFechaCorta(j.fecha)}` : ""}
                  </h2>
                  {j.soloElim && multiplesGrupos && (
                    <p className="text-[11px] font-semibold text-white/75">
                      Cruce de grupos · Fase final
                    </p>
                  )}
                </div>
                {j.tieneElim && (
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-black"
                    style={{
                      background: "var(--lep-lime)",
                      color: "var(--lep-navy)",
                    }}
                  >
                    Finales
                  </span>
                )}
              </header>

              <ul className="divide-y" style={{ borderColor: "var(--lep-border)" }}>
                {j.items.map((p) => (
                  <li key={p.id} className="space-y-1.5 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {p.fase === "ELIMINATORIA" ? (
                          <StatusBadge tono="activo">
                            {p.etiqueta ??
                              (p.ronda === "FINAL"
                                ? "Final"
                                : p.ronda === "TERCER_PUESTO"
                                  ? "3.º y 4.º"
                                  : "Semifinal")}
                          </StatusBadge>
                        ) : multiplesGrupos ? (
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--lep-text-muted)]">
                            Grupo {p.grupo}
                          </span>
                        ) : null}
                        {p.cancha ? (
                          <span
                            className="rounded-full border px-2 py-0.5 text-[10px] font-bold text-[var(--lep-navy)]"
                            style={{
                              background: "var(--lep-surface-muted)",
                              borderColor: "var(--lep-border-strong)",
                            }}
                          >
                            Cancha {p.cancha}
                          </span>
                        ) : null}
                      </div>
                      <span className="shrink-0 text-[11px] font-black tabular-nums text-[var(--lep-navy)]">
                        {formatearHora12(p.hora)}
                      </span>
                    </div>

                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                      <LadoEquipo
                        nombre={p.localNombre}
                        logo={p.localLogo}
                        regla={p.reglaLocal}
                        multiplesGrupos={multiplesGrupos}
                        esGanador={
                          p.ganadorId != null && p.localId != null && p.ganadorId === p.localId
                        }
                      />
                      <span className="text-[10px] font-black uppercase text-[var(--lep-text-muted)]">
                        vs
                      </span>
                      <div className="flex justify-end">
                        <LadoEquipo
                          nombre={p.visitanteNombre}
                          logo={p.visitanteLogo}
                          regla={p.reglaVisitante}
                          multiplesGrupos={multiplesGrupos}
                          esGanador={
                            p.ganadorId != null &&
                            p.visitanteId != null &&
                            p.ganadorId === p.visitanteId
                          }
                        />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
