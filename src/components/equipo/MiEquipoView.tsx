"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { LogoEquipoEquilibrado } from "@/components/LogoEquipoEquilibrado";
import { DetalleSerieEquipoModal } from "@/components/equipo/DetalleSerieEquipoModal";
import {
  DrawerFixtureEquipo,
  type EquipoFixtureSeleccionado,
  type PartidoFixtureEquipo,
} from "@/components/jornadas/DrawerFixtureEquipo";
import {
  etiquetaEdicionCorta,
  formatearHora12,
  marcadorParaEquipo,
  obtenerResumenProximoYUltimo,
  type CategoriaConGruposEquipo,
  type JugadorNominaEquipo,
  type MiEquipo,
  type SerieDetalleEquipo,
  type SerieResumenEquipo,
} from "@/lib/equipo/contratos";
import { etiquetaReglaPosicion } from "@/lib/jornadas/reglas-posicion";

export interface MiEquipoViewProps {
  mi: MiEquipo;
  nomina: JugadorNominaEquipo[];
  grupos: CategoriaConGruposEquipo[];
  series: SerieResumenEquipo[];
  detallesPorPartidoId: Record<number, SerieDetalleEquipo>;
  fixturePorEquipo: Record<number, PartidoFixtureEquipo[]>;
}

const ESTADO_JUGADOR_ESTILO: Record<
  JugadorNominaEquipo["estado"],
  { label: string; bg: string; color: string }
> = {
  APROBADO: { label: "Aprobado", bg: "#eef3fb", color: "#0f2147" },
  PENDIENTE: { label: "Pendiente", bg: "#fef9c3", color: "#854d0e" },
  RECHAZADO: { label: "Rechazado", bg: "#fee2e2", color: "#991b1b" },
};

export function MiEquipoView({
  mi,
  nomina,
  grupos,
  series,
  detallesPorPartidoId,
  fixturePorEquipo,
}: MiEquipoViewProps) {
  const [serieAbiertaId, setSerieAbiertaId] = useState<number | null>(null);
  const [equipoFixture, setEquipoFixture] =
    useState<EquipoFixtureSeleccionado | null>(null);
  const [nominaAbiertaMovil, setNominaAbiertaMovil] = useState(false);

  const publicado = mi.edicion.estadoJornadas === "PUBLICADAS";

  const { proximo, ultimo } = useMemo(
    () => obtenerResumenProximoYUltimo(series, mi.id),
    [series, mi.id],
  );

  const miGrupo = useMemo(() => {
    const cat = grupos.find((c) => c.id === mi.categoriaId);
    const g =
      cat?.grupos.find((gr) => gr.letra === mi.grupo) ?? cat?.grupos[0] ?? null;
    return g ? { cat, grupo: g } : null;
  }, [grupos, mi.categoriaId, mi.grupo]);

  const miFila = useMemo(
    () => miGrupo?.grupo.filas.find((f) => f.equipoId === mi.id) ?? null,
    [miGrupo, mi.id],
  );

  const serieAbierta =
    serieAbiertaId != null ? (detallesPorPartidoId[serieAbiertaId] ?? null) : null;

  function abrirFixtureEquipo(
    equipoId: number,
    nombre: string,
    logoUrl: string | null,
    grupoLetra?: string,
  ) {
    setEquipoFixture({
      id: equipoId,
      nombre,
      logoUrl,
      categoriaNombre: mi.categoria.nombre,
      grupo: grupoLetra ?? mi.grupo,
      multiplesGrupos: mi.multiplesGruposEnCategoria,
      partidos: fixturePorEquipo[equipoId] ?? [],
    });
  }

  function datosRivalDe(s: SerieResumenEquipo) {
    const soyLocal = s.localId === mi.id;
    const id = soyLocal ? s.visitanteId : s.localId;
    const nombre = soyLocal
      ? (s.visitanteNombre ??
        etiquetaReglaPosicion(s.reglaVisitante, {
          multiplesGrupos: s.multiplesGrupos,
        }))
      : (s.localNombre ??
        etiquetaReglaPosicion(s.reglaLocal, {
          multiplesGrupos: s.multiplesGrupos,
        }));
    const logo = soyLocal ? s.visitanteLogo : s.localLogo;
    return { id, nombre, logo };
  }

  return (
    <div className="space-y-5">
      {/* Encabezado compacto del equipo */}
      <section
        className="flex flex-col gap-4 rounded-2xl border bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5"
        style={{ borderColor: "var(--lep-border, #e2e8f0)" }}
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <LogoEquipoEquilibrado
            nombre={mi.nombre}
            logoUrl={mi.logoUrl}
            tamano="lg"
            sinBorde
          />
          <div className="min-w-0">
            <h1 className="truncate text-xl font-black text-[#0f2147] sm:text-2xl">
              {mi.nombre}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
              <span
                className="rounded px-2 py-0.5 text-[10.5px] font-black uppercase"
                style={{
                  background: "var(--lep-lime, #c4f200)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                {mi.categoria.nombre}
              </span>
              {mi.multiplesGruposEnCategoria && (
                <span className="font-black text-[#0f2147]">
                  Grupo {mi.grupo}
                </span>
              )}
              <span className="font-medium text-[#64748b]">
                · {etiquetaEdicionCorta(mi.edicion)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {miFila && (
            <div
              className="rounded-xl px-3.5 py-2 text-center"
              style={{ background: "#eef3fb" }}
            >
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#475569]">
                Posición
              </p>
              <p className="text-lg font-black leading-tight text-[#0f2147]">
                {miFila.posicion}.º{" "}
                <span className="text-xs font-bold text-[#64748b]">
                  / {miGrupo?.grupo.filas.length ?? 0}
                </span>
              </p>
            </div>
          )}
          <Link
            href="/equipo/rivales"
            className="inline-flex min-h-10 items-center rounded-xl border bg-white px-3.5 text-xs font-black text-[#0f2147] transition hover:bg-[#f8fafc]"
            style={{ borderColor: "var(--lep-border-strong, #cbd5e1)" }}
          >
            Ver mis rivales →
          </Link>
        </div>
      </section>

      {/* Posición final cuando terminó la parada */}
      {mi.edicion.situacion === "FINALIZADA" && (
        <section
          className="rounded-2xl border p-4 sm:p-5"
          style={{
            background: "#eef3fb",
            borderColor: "#c7d5ec",
          }}
        >
          <p className="text-[11px] font-black uppercase tracking-wider text-[#0f2147]">
            Posición final · {mi.categoria.nombre}
          </p>
          {mi.posicionFinal ? (
            <p className="mt-1 text-3xl font-black text-[#0f2147]">
              {mi.posicionFinal}.º puesto
            </p>
          ) : (
            <p className="mt-1 text-sm font-medium text-[#334155]">
              La parada terminó. Tu posición final aparecerá aquí cuando la mesa
              técnica la confirme.
            </p>
          )}
        </section>
      )}

      {!publicado ? (
        <section
          className="rounded-2xl border border-dashed bg-white p-6 text-center"
          style={{ borderColor: "var(--lep-border-strong, #cbd5e1)" }}
        >
          <p className="text-base font-black text-[#0f2147]">
            El torneo aún no se ha publicado
          </p>
          <p className="mt-1 text-sm text-[#64748b]">
            Cuando la mesa técnica publique los grupos y jornadas, aquí verás tu
            próximo partido, tus resultados y la tabla actualizada.
          </p>
        </section>
      ) : (
        <>
          {/* Próximo encuentro y Última serie jugada */}
          <section className="grid gap-4 md:grid-cols-2">
            {/* Próximo encuentro */}
            <article
              role={proximo ? "button" : undefined}
              tabIndex={proximo ? 0 : undefined}
              onClick={() => proximo && setSerieAbiertaId(proximo.partidoId)}
              onKeyDown={(e) => {
                if (proximo && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  setSerieAbiertaId(proximo.partidoId);
                }
              }}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-sm transition sm:p-5 ${
                proximo ? "cursor-pointer hover:border-[#0f2147]/40 hover:shadow-md" : ""
              }`}
              style={{ borderColor: "var(--lep-border, #e2e8f0)" }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-[#0f2147]">
                  Próximo encuentro
                </span>
                {proximo && (
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10.5px] font-black"
                    style={{
                      background: "var(--lep-lime, #c4f200)",
                      color: "var(--lep-navy, #0f2147)",
                    }}
                  >
                    Jornada {proximo.jornada}
                  </span>
                )}
              </div>

              {proximo ? (
                (() => {
                  const rival = datosRivalDe(proximo);
                  return (
                    <>
                      <div className="flex items-center gap-3.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            if (rival.id == null) return;
                            e.stopPropagation();
                            abrirFixtureEquipo(rival.id, rival.nombre, rival.logo);
                          }}
                          disabled={rival.id == null}
                          className={`rounded-lg transition ${
                            rival.id != null ? "cursor-pointer hover:opacity-85" : "cursor-default"
                          }`}
                          aria-label={
                            rival.id != null
                              ? `Ver fixture de ${rival.nombre}`
                              : "Rival por definir"
                          }
                        >
                          <LogoEquipoEquilibrado
                            nombre={rival.nombre}
                            logoUrl={rival.logo}
                            tamano="lg"
                            sinBorde
                          />
                        </button>
                        <div className="min-w-0">
                          <p className="text-[10.5px] font-bold uppercase tracking-wide text-[#64748b]">
                            vs
                          </p>
                          <p className="truncate text-base font-black text-[#0f2147]">
                            {rival.nombre}
                          </p>
                          {proximo.fase === "ELIMINATORIA" && proximo.etiqueta && (
                            <p className="text-[11px] font-bold text-[#0f2147]">
                              {proximo.etiqueta}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs" style={{ borderTopColor: "var(--lep-border, #e2e8f0)" }}>
                        <span className="font-bold text-[#0f2147]">
                          {formatearHora12(proximo.hora)}
                          <span className="font-medium text-[#64748b]">
                            {" "}
                            · {proximo.cancha ? `Cancha ${proximo.cancha}` : "Cancha por confirmar"}
                          </span>
                        </span>
                        <span className="font-black text-[#0f2147] underline underline-offset-2">
                          Ver serie
                        </span>
                      </div>
                    </>
                  );
                })()
              ) : (
                <p className="py-4 text-sm text-[#64748b]">
                  No tienes partidos pendientes por jugar.
                </p>
              )}
            </article>

            {/* Última serie jugada */}
            <article
              role={ultimo ? "button" : undefined}
              tabIndex={ultimo ? 0 : undefined}
              onClick={() => ultimo && setSerieAbiertaId(ultimo.partidoId)}
              onKeyDown={(e) => {
                if (ultimo && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  setSerieAbiertaId(ultimo.partidoId);
                }
              }}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-sm transition sm:p-5 ${
                ultimo ? "cursor-pointer hover:border-[#0f2147]/40 hover:shadow-md" : ""
              }`}
              style={{ borderColor: "var(--lep-border, #e2e8f0)" }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-[#0f2147]">
                  Última serie jugada
                </span>
                {ultimo && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-bold text-[#475569]">
                    Jornada {ultimo.jornada}
                  </span>
                )}
              </div>

              {ultimo ? (
                (() => {
                  const rival = datosRivalDe(ultimo);
                  const gane = ultimo.ganadorId === mi.id;
                  const perdi =
                    ultimo.ganadorId != null && ultimo.ganadorId !== mi.id;
                  const marcadorMio = marcadorParaEquipo(ultimo, mi.id);

                  return (
                    <>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              if (rival.id == null) return;
                              e.stopPropagation();
                              abrirFixtureEquipo(rival.id, rival.nombre, rival.logo);
                            }}
                            disabled={rival.id == null}
                            className={`rounded-lg transition ${
                              rival.id != null ? "cursor-pointer hover:opacity-85" : "cursor-default"
                            }`}
                            aria-label={
                              rival.id != null
                                ? `Ver fixture de ${rival.nombre}`
                                : rival.nombre
                            }
                          >
                            <LogoEquipoEquilibrado
                              nombre={rival.nombre}
                              logoUrl={rival.logo}
                              tamano="lg"
                              sinBorde
                            />
                          </button>
                          <div className="min-w-0">
                            <p className="text-[10.5px] font-bold uppercase tracking-wide text-[#64748b]">
                              vs
                            </p>
                            <p className="truncate text-base font-black text-[#0f2147]">
                              {rival.nombre}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span
                            className="rounded-xl px-3 py-1 text-base font-black tabular-nums"
                            style={
                              gane
                                ? { background: "#eef3fb", color: "#0f2147" }
                                : perdi
                                  ? { background: "#fef2f2", color: "#c81e1e" }
                                  : { background: "#f1f5f9", color: "#0f2147" }
                            }
                          >
                            {marcadorMio ?? (gane ? "G" : perdi ? "P" : "—")}
                          </span>
                          <span
                            className="text-[10.5px] font-black uppercase"
                            style={{
                              color: gane
                                ? "#0f2147"
                                : perdi
                                  ? "#c81e1e"
                                  : "#64748b",
                            }}
                          >
                            {gane
                              ? "Ganada"
                              : perdi
                                ? "Perdida"
                                : "Finalizada"}
                            {ultimo.tieneTiebreakDesempate ? " · ST" : ""}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs" style={{ borderTopColor: "var(--lep-border, #e2e8f0)" }}>
                        <span className="font-medium text-[#64748b]">
                          {ultimo.cancha ? `Cancha ${ultimo.cancha}` : ""}
                          {ultimo.hora ? ` · ${formatearHora12(ultimo.hora)}` : ""}
                        </span>
                        <span className="font-black text-[#0f2147] underline underline-offset-2">
                          Ver duelos y sets
                        </span>
                      </div>
                    </>
                  );
                })()
              ) : (
                <p className="py-4 text-sm text-[#64748b]">
                  Todavía no has jugado series en esta parada.
                </p>
              )}
            </article>
          </section>

          {/* Tabla de mi grupo */}
          {miGrupo && (
            <section
              className="overflow-hidden rounded-2xl border bg-white shadow-sm"
              style={{ borderColor: "var(--lep-border, #e2e8f0)" }}
            >
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3.5 sm:px-5"
                style={{
                  background: "var(--lep-surface-muted, #f8fafc)",
                  borderBottomColor: "var(--lep-border, #e2e8f0)",
                }}
              >
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-black uppercase tracking-wide text-[#0f2147]">
                    {mi.multiplesGruposEnCategoria
                      ? `Tabla · Grupo ${miGrupo.grupo.letra}`
                      : `Tabla · ${mi.categoria.nombre}`}
                  </h2>
                </div>
                <Link
                  href={`/equipo/torneo?vista=grupos&cat=${mi.categoriaId}`}
                  className="text-xs font-black text-[#0f2147] underline underline-offset-2"
                >
                  Ver todos los grupos →
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] text-left text-sm">
                  <thead className="border-b text-[11px] font-black uppercase tracking-wider text-[#64748b]" style={{ borderBottomColor: "var(--lep-border, #e2e8f0)" }}>
                    <tr>
                      <th className="px-3 py-2.5 text-center">#</th>
                      <th className="px-3 py-2.5">Equipo</th>
                      <th className="px-2 py-2.5 text-center">PJ</th>
                      <th className="px-2 py-2.5 text-center">PG</th>
                      <th className="px-2 py-2.5 text-center">PP</th>
                      <th className="px-2 py-2.5 text-center">SF–SC</th>
                      <th className="hidden px-2 py-2.5 text-center sm:table-cell">
                        GF–GC
                      </th>
                      <th className="px-3 py-2.5 text-center">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {miGrupo.grupo.filas.map((f) => {
                      const esMio = f.equipoId === mi.id;
                      return (
                        <tr
                          key={f.equipoId}
                          onClick={() =>
                            abrirFixtureEquipo(
                              f.equipoId,
                              f.nombre,
                              f.logoUrl,
                              miGrupo.grupo.letra,
                            )
                          }
                          className={`cursor-pointer transition hover:bg-slate-50 ${
                            esMio ? "bg-[#eef3fb] font-bold" : ""
                          }`}
                        >
                          <td className="px-3 py-2.5 text-center text-xs font-black text-[#0f2147] tabular-nums">
                            {f.posicion}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2.5">
                              <LogoEquipoEquilibrado
                                nombre={f.nombre}
                                logoUrl={f.logoUrl}
                                tamano="sm"
                                sinBorde
                              />
                              <div className="flex min-w-0 items-center gap-1.5">
                                <span className="truncate font-bold text-[#0f2147]">
                                  {f.nombre}
                                </span>
                                {esMio && (
                                  <span
                                    className="shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-black uppercase"
                                    style={{
                                      background: "var(--lep-lime, #c4f200)",
                                      color: "var(--lep-navy, #0f2147)",
                                    }}
                                  >
                                    Tú
                                  </span>
                                )}
                                {f.retirado && (
                                  <span className="shrink-0 text-[10px] font-semibold text-[#94a3b8]">
                                    (retirado)
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-2 py-2.5 text-center tabular-nums text-[#334155]">
                            {f.pj}
                          </td>
                          <td className="px-2 py-2.5 text-center tabular-nums text-[#334155]">
                            {f.pg}
                          </td>
                          <td className="px-2 py-2.5 text-center tabular-nums text-[#334155]">
                            {f.pp}
                          </td>
                          <td className="px-2 py-2.5 text-center tabular-nums text-[#334155]">
                            {f.sf}–{f.sc}
                          </td>
                          <td className="hidden px-2 py-2.5 text-center tabular-nums text-[#64748b] sm:table-cell">
                            {f.gf}–{f.gc}
                          </td>
                          <td className="px-3 py-2.5 text-center font-black tabular-nums text-[#0f2147]">
                            {f.puntos}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="border-t px-4 py-2 text-[11px] text-[#64748b]" style={{ borderTopColor: "var(--lep-border, #e2e8f0)" }}>
                Toca cualquier equipo para ver sus partidos jornada a jornada.
              </p>
            </section>
          )}
        </>
      )}

      {/* Mi nómina (solo nombre y estado) */}
      <section
        id="nomina"
        className="scroll-mt-6 overflow-hidden rounded-2xl border bg-white shadow-sm"
        style={{ borderColor: "var(--lep-border, #e2e8f0)" }}
      >
        <button
          type="button"
          onClick={() => setNominaAbiertaMovil((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between gap-2 border-b px-4 py-3.5 text-left sm:cursor-default sm:px-5"
          style={{
            background: "var(--lep-surface-muted, #f8fafc)",
            borderBottomColor: "var(--lep-border, #e2e8f0)",
          }}
        >
          <h2 className="text-sm font-black uppercase tracking-wide text-[#0f2147]">
            Mi nómina{" "}
            <span className="ml-1 font-bold text-[#64748b]">
              ({nomina.length})
            </span>
          </h2>
          <span className="text-xs font-bold text-[#0f2147] sm:hidden">
            {nominaAbiertaMovil ? "Ocultar" : "Ver lista"}
          </span>
        </button>

        <div className={`${nominaAbiertaMovil ? "block" : "hidden"} sm:block`}>
          {nomina.length === 0 ? (
            <p className="p-5 text-sm text-[#64748b]">
              Todavía no hay jugadores cargados para tu equipo.
            </p>
          ) : (
            <ul className="grid divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0">
              {nomina.map((j) => {
                const st = ESTADO_JUGADOR_ESTILO[j.estado];
                return (
                  <li
                    key={j.id}
                    className="flex items-start justify-between gap-3 px-4 py-3 sm:border-b sm:border-slate-100 sm:px-5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#0f2147]">
                        {j.nombre}
                      </p>
                      {j.estado === "RECHAZADO" && j.notaRechazo && (
                        <p className="mt-0.5 text-xs text-[#991b1b]">
                          {j.notaRechazo}
                        </p>
                      )}
                    </div>
                    <span
                      className="shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-black"
                      style={{ background: st.bg, color: st.color }}
                    >
                      {st.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <DetalleSerieEquipoModal
        serie={serieAbierta}
        onCerrar={() => setSerieAbiertaId(null)}
      />
      <DrawerFixtureEquipo
        equipo={equipoFixture}
        onCerrar={() => setEquipoFixture(null)}
      />
    </div>
  );
}
