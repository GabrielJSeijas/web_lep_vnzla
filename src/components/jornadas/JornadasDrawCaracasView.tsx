"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/admin/ui";
import { LogoEquipoEquilibrado } from "@/components/LogoEquipoEquilibrado";
import {
  DrawerFixtureEquipo,
  type EquipoFixtureSeleccionado,
  type PartidoFixtureEquipo,
} from "@/components/jornadas/DrawerFixtureEquipo";
import { rutaGrilla, rutaGrupos } from "@/lib/admin/rutas";
import {
  horariosDeFormato,
  type FormatoTorneo,
} from "@/lib/jornadas/formato-torneo";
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
  formato?: FormatoTorneo;
  categorias: CategoriaDrawCaracas[];
  partidos: PartidoDrawCaracas[];
}

const BLOQUES_HORA_ORDEN = [
  { key: "10:30", label: "Bloque 10:30 am" },
  { key: "14:00", label: "Bloque 2:00 pm" },
  { key: "17:30", label: "Bloque 5:30 pm" },
] as const;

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
  if (!hora) return "Sin hora";
  const m = /^(\d{1,2}):(\d{2})$/.exec(hora.trim());
  if (!m) return hora;
  const h24 = Number(m[1]);
  const min = m[2];
  const suf = h24 >= 12 ? "pm" : "am";
  const h12 = h24 % 12 || 12;
  return `${h12}:${min} ${suf}`;
}

function normalizarHoraClave(hora: string | null): string {
  if (!hora) return "SIN_HORA";
  const m = /^(\d{1,2}):(\d{2})$/.exec(hora.trim());
  if (!m) return hora.trim();
  return `${String(Number(m[1])).padStart(2, "0")}:${m[2]}`;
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
      <span className="inline-flex h-11 w-full max-w-[96px] items-center justify-center rounded-lg border border-dashed bg-[var(--lep-surface-muted)] px-1.5 text-center text-[10.5px] font-bold italic leading-tight text-[var(--lep-text-muted)]">
        {label}
      </span>
    );
  }
  return (
    <LogoEquipoEquilibrado
      nombre={nombre}
      logoUrl={logo}
      tamano="lg"
      destacado={esGanador}
      sinBorde
    />
  );
}

export function JornadasDrawCaracasView({
  edicionId,
  edicionNombre,
  formato = "CARACAS",
  categorias,
  partidos,
}: JornadasDrawCaracasViewProps) {
  const bloquesOrden = useMemo(
    () => horariosDeFormato(formato).map((h) => ({ key: h.value, label: `Bloque ${h.label}` })),
    [formato],
  );
  // 0 = Todas las categorías (una jornada agrupa todo el torneo)
  const [catFiltroId, setCatFiltroId] = useState<number>(0);
  const [equipoSel, setEquipoSel] = useState<EquipoFixtureSeleccionado | null>(null);

  const catPorId = useMemo(
    () => new Map(categorias.map((c) => [c.id, c])),
    [categorias],
  );

  function abrirFixtureEquipo(equipoId: number, nombre: string, logoUrl: string | null, categoriaId: number, grupo: string) {
    const cat = catPorId.get(categoriaId);
    const series: PartidoFixtureEquipo[] = [];
    for (const p of partidos) {
      if (p.localId === equipoId || p.visitanteId === equipoId) {
        const esLocal = p.localId === equipoId;
        series.push({
          id: p.id,
          jornada: p.jornada,
          hora: p.hora,
          cancha: p.cancha,
          fase: p.fase,
          etiqueta: p.etiqueta,
          rivalNombre: esLocal ? p.visitanteNombre : p.localNombre,
          rivalLogo: esLocal ? p.visitanteLogo : p.localLogo,
          marcador: null,
          resultado: p.ganadorId == null ? "PENDIENTE" : p.ganadorId === equipoId ? "GANADO" : "PERDIDO",
        });
      }
    }
    setEquipoSel({
      id: equipoId,
      nombre,
      logoUrl,
      categoriaNombre: cat?.nombre ?? `Cat ${categoriaId}`,
      grupo,
      multiplesGrupos: (cat?.grupos.length ?? 0) > 1,
      partidos: series,
    });
  }

  const partidosVisibles = useMemo(() => {
    if (catFiltroId === 0) return partidos;
    return partidos.filter((p) => p.categoriaId === catFiltroId);
  }, [partidos, catFiltroId]);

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

        const clavesBase = new Set<string>(bloquesOrden.map((b) => b.key));
        const clavesExtra = [
          ...new Set(
            items
              .map((i) => normalizarHoraClave(i.hora))
              .filter((k) => !clavesBase.has(k)),
          ),
        ].sort();

        const bloques = [
          ...bloquesOrden.map((b) => ({
            key: b.key as string,
            label: b.label as string,
            items: items.filter((i) => normalizarHoraClave(i.hora) === b.key),
          })),
          ...clavesExtra.map((k) => ({
            key: k,
            label:
              k === "SIN_HORA"
                ? "Sin horario"
                : `Bloque ${formatearHora12(k)}`,
            items: items.filter((i) => normalizarHoraClave(i.hora) === k),
          })),
        ];

        return { numero, fecha, tieneElim, soloElim, total: items.length, bloques };
      });
  }, [partidosVisibles, bloquesOrden]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="text-sm text-[var(--lep-text-muted)]">
          Programación oficial de {edicionNombre} organizada por jornada y bloque horario. Cada jornada incluye todas las categorías del torneo.
        </p>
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
            href={rutaGrilla({
              edicion: edicionId,
              cat: catFiltroId || undefined,
            })}
            className="rounded-lg px-3.5 py-2 text-xs font-extrabold text-[var(--lep-navy)]"
            style={{ background: "var(--lep-lime)" }}
          >
            Ir a Horarios y Resultados
          </Link>
        </div>
      </div>

      {/* Filtro opcional por categoría (default: Todas) */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCatFiltroId(0)}
          className="cursor-pointer rounded-full border px-4 py-1.5 text-sm font-bold transition-colors"
          style={
            catFiltroId === 0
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
          Todas las categorías
        </button>
        {categorias.map((c) => {
          const sel = c.id === catFiltroId;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatFiltroId(c.id)}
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

      {/* Jornadas: 1 fila por jornada con 3 bloques horarios lado a lado */}
      {jornadas.length === 0 ? (
        <div
          className="rounded-2xl border border-dashed p-8 text-center text-sm text-[var(--lep-text-muted)]"
          style={{ borderColor: "var(--lep-border-strong)" }}
        >
          No hay partidos registrados para este filtro.
        </div>
      ) : (
        <div className="space-y-6">
          {jornadas.map((j) => (
            <section
              key={j.numero}
              className="overflow-hidden rounded-2xl border"
              style={{
                background: "var(--lep-surface)",
                borderColor: "var(--lep-border)",
              }}
            >
              <header
                className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5"
                style={{
                  background: j.soloElim
                    ? "var(--lep-navy)"
                    : "var(--lep-surface-muted)",
                  borderBottomColor: "var(--lep-border)",
                }}
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2
                    className="text-base font-black uppercase tracking-wide"
                    style={{
                      color: j.soloElim ? "#fff" : "var(--lep-navy)",
                    }}
                  >
                    Jornada {j.numero}
                    {j.fecha ? ` · ${formatearFechaCorta(j.fecha)}` : ""}
                  </h2>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={
                      j.soloElim
                        ? { background: "rgba(255,255,255,0.14)", color: "#fff" }
                        : {
                            background: "#eef2f6",
                            color: "var(--lep-text-muted)",
                          }
                    }
                  >
                    {j.total} partidos
                  </span>
                </div>
                {j.tieneElim && (
                  <span
                    className="rounded-full px-3 py-0.5 text-[11px] font-black"
                    style={{
                      background: "var(--lep-lime)",
                      color: "var(--lep-navy)",
                    }}
                  >
                    Fase final
                  </span>
                )}
              </header>

              <div className={`grid gap-4 p-4 ${j.bloques.length <= 2 ? "lg:grid-cols-2" : "lg:grid-cols-3"}`}>
                {j.bloques.map((bloque) => (
                  <div
                    key={bloque.key}
                    className="flex flex-col overflow-hidden rounded-xl border"
                    style={{
                      background: "var(--lep-surface-muted)",
                      borderColor: "var(--lep-border)",
                    }}
                  >
                    <div
                      className="flex items-center justify-between gap-2 border-b px-3.5 py-2.5"
                      style={{
                        background: "var(--lep-navy)",
                        borderBottomColor: "var(--lep-navy)",
                      }}
                    >
                      <h3 className="text-xs font-black uppercase tracking-wider text-white">
                        {bloque.label}
                      </h3>
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums"
                        style={{
                          background: "var(--lep-lime)",
                          color: "var(--lep-navy)",
                        }}
                      >
                        {bloque.items.length}
                      </span>
                    </div>

                    {bloque.items.length === 0 ? (
                      <p className="p-4 text-center text-xs text-[var(--lep-text-muted)]">
                        Sin partidos en este bloque.
                      </p>
                    ) : (
                      <ul
                        className="divide-y bg-white"
                        style={{ borderColor: "var(--lep-border)" }}
                      >
                        {bloque.items.map((p) => {
                          const cat = catPorId.get(p.categoriaId);
                          const multiplesGrupos = (cat?.grupos.length ?? 0) > 1;
                          return (
                            <li key={p.id} className="space-y-1.5 px-3 py-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className="rounded px-1.5 py-0.5 text-[10px] font-black uppercase text-white"
                                    style={{ background: "var(--lep-navy)" }}
                                  >
                                    {cat?.nombre ?? `Cat ${p.categoriaId}`}
                                  </span>
                                  {p.fase === "ELIMINATORIA" ? (
                                    <StatusBadge
                                      tono="activo"
                                      className="!px-2 !py-0 !text-[10px]"
                                    >
                                      {p.etiqueta ??
                                        (p.ronda === "FINAL"
                                          ? "Final"
                                          : p.ronda === "TERCER_PUESTO"
                                            ? "3.º y 4.º"
                                            : "Semifinal")}
                                    </StatusBadge>
                                  ) : multiplesGrupos ? (
                                    <span className="text-[10px] font-extrabold uppercase text-[var(--lep-text-muted)]">
                                      Grupo {p.grupo}
                                    </span>
                                  ) : null}
                                </div>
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

                              <div className="grid grid-cols-[1fr_auto_1fr] items-center justify-items-center gap-2 py-0.5">
                                {p.localId && p.localNombre ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      abrirFixtureEquipo(
                                        p.localId!,
                                        p.localNombre!,
                                        p.localLogo,
                                        p.categoriaId,
                                        p.grupo,
                                      )
                                    }
                                    title={`Ver partidos de ${p.localNombre}`}
                                    className="cursor-pointer rounded-lg transition-transform hover:scale-[1.03]"
                                  >
                                    <LadoEquipo
                                      nombre={p.localNombre}
                                      logo={p.localLogo}
                                      regla={p.reglaLocal}
                                      multiplesGrupos={multiplesGrupos}
                                      esGanador={
                                        p.ganadorId != null &&
                                        p.localId != null &&
                                        p.ganadorId === p.localId
                                      }
                                    />
                                  </button>
                                ) : (
                                  <LadoEquipo
                                    nombre={p.localNombre}
                                    logo={p.localLogo}
                                    regla={p.reglaLocal}
                                    multiplesGrupos={multiplesGrupos}
                                    esGanador={false}
                                  />
                                )}
                                <span className="text-[10px] font-black uppercase text-[var(--lep-text-muted)]">
                                  vs
                                </span>
                                {p.visitanteId && p.visitanteNombre ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      abrirFixtureEquipo(
                                        p.visitanteId!,
                                        p.visitanteNombre!,
                                        p.visitanteLogo,
                                        p.categoriaId,
                                        p.grupo,
                                      )
                                    }
                                    title={`Ver partidos de ${p.visitanteNombre}`}
                                    className="cursor-pointer rounded-lg transition-transform hover:scale-[1.03]"
                                  >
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
                                  </button>
                                ) : (
                                  <LadoEquipo
                                    nombre={p.visitanteNombre}
                                    logo={p.visitanteLogo}
                                    regla={p.reglaVisitante}
                                    multiplesGrupos={multiplesGrupos}
                                    esGanador={false}
                                  />
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <DrawerFixtureEquipo
        equipo={equipoSel}
        onCerrar={() => setEquipoSel(null)}
      />
    </div>
  );
}
