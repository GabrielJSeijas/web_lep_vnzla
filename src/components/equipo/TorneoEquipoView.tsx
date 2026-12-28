"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { LogoEquipoEquilibrado } from "@/components/LogoEquipoEquilibrado";
import {
  DrawerFixtureEquipo,
  type EquipoFixtureSeleccionado,
  type PartidoFixtureEquipo,
} from "@/components/jornadas/DrawerFixtureEquipo";
import { VerSerieModal } from "@/components/equipo/VerSerieModal";
import { LlavesEliminatoriasView } from "@/components/torneo/LlavesEliminatoriasView";
import type { CategoriaEliminatoria } from "@/server/queries/eliminatorias";
import { horariosDeFormato, type FormatoTorneo } from "@/lib/jornadas/formato-torneo";
import { etiquetaReglaPosicion } from "@/lib/jornadas/reglas-posicion";
import type {
  CategoriaConGruposEquipo,
  SerieDetalleEquipo,
  SerieResumenEquipo,
} from "@/server/queries/equipo";

export interface TorneoEquipoProps {
  miEquipoId: number;
  miCategoriaId: number;
  formato: FormatoTorneo;
  publicado: boolean;
  vista: "jornadas" | "grupos" | "eliminatorias";
  /** Categoría activa en la vista de grupos (ya validada en el servidor). */
  categoriaGrupos: number;
  categorias: { id: number; nombre: string }[];
  series: SerieResumenEquipo[];
  grupos: CategoriaConGruposEquipo[];
  detalles: Record<number, SerieDetalleEquipo>;
  fixture: Record<number, PartidoFixtureEquipo[]>;
  eliminatorias: CategoriaEliminatoria[];
}

const NAVY = "#16296e";

function SubPestana({ href, activa, texto }: { href: string; activa: boolean; texto: string }) {
  return (
    <Link
      href={href}
      aria-current={activa ? "page" : undefined}
      className={`flex min-h-11 flex-1 items-center justify-center rounded-lg border px-3 text-sm font-black transition sm:flex-none sm:px-6 ${
        activa
          ? "border-transparent bg-[#16296e] text-white shadow-sm"
          : "border-slate-300 bg-white text-[#16296e] hover:bg-slate-50"
      }`}
    >
      {texto}
    </Link>
  );
}

export function TorneoEquipoView(props: TorneoEquipoProps) {
  const { vista, publicado, categorias, series, grupos, detalles, fixture, formato, miEquipoId } = props;
  const [categoriaJ, setCategoriaJ] = useState(props.miCategoriaId);
  const [soloMios, setSoloMios] = useState(false);
  const [serieAbierta, setSerieAbierta] = useState<number | null>(null);
  const [equipoAbierto, setEquipoAbierto] = useState<EquipoFixtureSeleccionado | null>(null);

  const nombreCategoria = (id: number) => categorias.find((c) => c.id === id)?.nombre ?? "";

  function abrirEquipo(id: number | null, nombre: string | null, logo: string | null, s: { categoriaId: number; grupo: string; multiplesGrupos: boolean }) {
    if (id === null || nombre === null) return;
    setEquipoAbierto({
      id,
      nombre,
      logoUrl: logo,
      categoriaNombre: nombreCategoria(s.categoriaId),
      grupo: s.grupo,
      multiplesGrupos: s.multiplesGrupos,
      partidos: fixture[id] ?? [],
    });
  }

  const horarios = horariosDeFormato(formato);

  const porJornada = useMemo(() => {
    const filtradas = series.filter(
      (s) => s.categoriaId === categoriaJ && (!soloMios || s.localId === miEquipoId || s.visitanteId === miEquipoId),
    );
    const mapa = new Map<number, SerieResumenEquipo[]>();
    for (const s of filtradas) mapa.set(s.jornada, [...(mapa.get(s.jornada) ?? []), s]);
    return [...mapa].sort((a, b) => a[0] - b[0]);
  }, [series, categoriaJ, soloMios, miEquipoId]);

  const grupoActivo = grupos.find((g) => g.id === props.categoriaGrupos) ?? grupos[0] ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <SubPestana href="/equipo/torneo?vista=jornadas" activa={vista === "jornadas"} texto="Jornadas" />
        <SubPestana href={`/equipo/torneo?vista=grupos&cat=${props.categoriaGrupos}`} activa={vista === "grupos"} texto="Grupos" />
        <SubPestana href="/equipo/torneo?vista=eliminatorias" activa={vista === "eliminatorias"} texto="Eliminatorias" />
      </div>

      {!publicado ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm font-semibold text-slate-600">
          Los horarios y grupos de esta parada aún no se han publicado.
        </p>
      ) : vista === "eliminatorias" ? (
        <LlavesEliminatoriasView
          categorias={props.eliminatorias}
          categoriaInicialId={props.miCategoriaId}
          soloLectura
        />
      ) : vista === "jornadas" ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-bold text-slate-600 sm:max-w-xs">
              Categoría
              <select
                value={categoriaJ}
                onChange={(e) => setCategoriaJ(Number(e.target.value))}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold text-[#0f2147]"
              >
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 self-end text-sm font-bold text-[#0f2147]">
              <input
                type="checkbox"
                checked={soloMios}
                onChange={(e) => setSoloMios(e.target.checked)}
                className="h-5 w-5 accent-[#0f2147]"
              />
              Solo mis partidos
            </label>
          </div>

          {porJornada.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm font-semibold text-slate-600">
              {soloMios ? "No tienes partidos en esta categoría." : "Todavía no hay partidos en esta categoría."}
            </p>
          ) : (
            porJornada.map(([jornada, lista]) => {
              const valores = new Set(horarios.map((h) => h.value));
              const columnas = [
                ...horarios.map((h) => ({ clave: h.value, etiqueta: h.label, items: lista.filter((s) => s.hora === h.value) })),
                { clave: "otra", etiqueta: "Otra hora", items: lista.filter((s) => !s.hora || !valores.has(s.hora)) },
              ].filter((c) => c.items.length > 0);
              return (
                <div key={jornada} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <h2 className="flex items-center gap-2 bg-[#16296e] px-4 py-2.5 text-sm font-black uppercase tracking-wider text-white">
                    <span className="h-3.5 w-1 rounded-full bg-[#c3e72e]" aria-hidden />
                    Jornada {jornada}
                  </h2>
                  <div className={`grid gap-3 p-3 ${columnas.length > 2 ? "sm:grid-cols-3" : columnas.length === 2 ? "sm:grid-cols-2" : ""}`}>
                    {columnas.map((col) => (
                      <div key={col.clave} className="space-y-2">
                        <p className="rounded-lg bg-[#eef3fb] px-2.5 py-1 text-xs font-black text-[#16296e]">{col.etiqueta}</p>
                        {col.items.map((s) => (
                          <TarjetaSerie
                            key={s.partidoId}
                            s={s}
                            nombreCategoria={nombreCategoria(s.categoriaId)}
                            esMio={s.localId === miEquipoId || s.visitanteId === miEquipoId}
                            verGrupos={`/equipo/torneo?vista=grupos&cat=${s.categoriaId}`}
                            onSerie={() => setSerieAbierta(s.partidoId)}
                            onLogo={(lado) =>
                              lado === "L"
                                ? abrirEquipo(s.localId, s.localNombre, s.localLogo, s)
                                : abrirEquipo(s.visitanteId, s.visitanteNombre, s.visitanteLogo, s)
                            }
                          />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </section>
      ) : (
        <section className="space-y-4">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {grupos.map((c) => (
              <Link
                key={c.id}
                href={`/equipo/torneo?vista=grupos&cat=${c.id}`}
                aria-current={grupoActivo?.id === c.id ? "page" : undefined}
                className={`flex min-h-11 shrink-0 items-center rounded-lg border px-4 text-sm font-black ${
                  grupoActivo?.id === c.id
                    ? "border-transparent bg-[#c4f200] text-[#0f2147]"
                    : "border-slate-300 bg-white text-[#0f2147] hover:bg-slate-50"
                }`}
              >
                {c.nombre}
              </Link>
            ))}
          </div>

          {!grupoActivo ? (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm font-semibold text-slate-600">
              Todavía no hay grupos en esta parada.
            </p>
          ) : (
            grupoActivo.grupos.map((g) => (
              <div key={g.letra} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <h2 className="flex items-center gap-2 bg-[#16296e] px-4 py-2.5 text-sm font-black uppercase tracking-wide text-white">
                  <span className="h-3.5 w-1 rounded-full bg-[#c3e72e]" aria-hidden />
                  <span>{grupoActivo.nombre}</span>
                  {grupoActivo.multiplesGrupos ? (
                    <span className="ml-1 rounded bg-[#c3e72e] px-2 py-0.5 text-[11px] font-black text-[#0f2147]">
                      Grupo {g.letra}
                    </span>
                  ) : null}
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[420px] text-left text-sm">
                    <thead>
                      <tr className="text-[11px] font-black uppercase text-slate-500">
                        <th className="px-3 py-2">Equipo</th>
                        <th className="px-1 py-2 text-center">PJ</th>
                        <th className="px-1 py-2 text-center">PG</th>
                        <th className="px-1 py-2 text-center">PP</th>
                        <th className="px-1 py-2 text-center">SF-SC</th>
                        <th className="px-1 py-2 text-center">GF-GC</th>
                        <th className="px-3 py-2 text-center">Pts</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.filas.map((f) => {
                        const mio = f.equipoId === miEquipoId;
                        return (
                          <tr
                            key={f.equipoId}
                            onClick={() =>
                              setEquipoAbierto({
                                id: f.equipoId,
                                nombre: f.nombre,
                                logoUrl: f.logoUrl,
                                categoriaNombre: grupoActivo.nombre,
                                grupo: g.letra,
                                multiplesGrupos: grupoActivo.multiplesGrupos,
                                partidos: fixture[f.equipoId] ?? [],
                              })
                            }
                            className={`cursor-pointer border-t border-slate-100 hover:bg-slate-50 ${mio ? "bg-[#eef3fb]" : ""} ${f.retirado ? "opacity-60" : ""}`}
                          >
                            <td className="px-3 py-2">
                              <div className="flex items-center gap-2">
                                <span className="w-4 text-xs font-black text-slate-500">{f.posicion}</span>
                                <LogoEquipoEquilibrado nombre={f.nombre} logoUrl={f.logoUrl} tamano="sm" sinBorde />
                                <span className="min-w-0 truncate text-xs font-bold" style={{ color: NAVY }}>
                                  {f.nombre}
                                </span>
                                {mio && (
                                  <span className="rounded bg-[#0f2147] px-1.5 py-0.5 text-[10px] font-black text-white">Tú</span>
                                )}
                                {f.retirado && <span className="text-[10px] font-bold text-slate-500">Retirado</span>}
                              </div>
                            </td>
                            <td className="px-1 py-2 text-center tabular-nums">{f.pj}</td>
                            <td className="px-1 py-2 text-center tabular-nums">{f.pg}</td>
                            <td className="px-1 py-2 text-center tabular-nums">{f.pp}</td>
                            <td className="px-1 py-2 text-center tabular-nums">{f.sf}-{f.sc}</td>
                            <td className="px-1 py-2 text-center tabular-nums">{f.gf}-{f.gc}</td>
                            <td className="px-3 py-2 text-center font-black tabular-nums" style={{ color: NAVY }}>{f.puntos}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      <VerSerieModal serie={serieAbierta !== null ? (detalles[serieAbierta] ?? null) : null} onCerrar={() => setSerieAbierta(null)} />
      <DrawerFixtureEquipo equipo={equipoAbierto} onCerrar={() => setEquipoAbierto(null)} />
    </div>
  );
}

function TarjetaSerie({
  s,
  nombreCategoria,
  esMio,
  verGrupos,
  onSerie,
  onLogo,
}: {
  s: SerieResumenEquipo;
  nombreCategoria: string;
  esMio: boolean;
  verGrupos: string;
  onSerie: () => void;
  onLogo: (lado: "L" | "V") => void;
}) {
  const local = s.localNombre ?? etiquetaReglaPosicion(s.reglaLocal, { multiplesGrupos: s.multiplesGrupos });
  const visitante = s.visitanteNombre ?? etiquetaReglaPosicion(s.reglaVisitante, { multiplesGrupos: s.multiplesGrupos });
  return (
    <div
      className={`relative rounded-xl border p-2.5 ${esMio ? "border-[#16296e] bg-[#eef3fb] ring-2 ring-[#c3e72e]/70" : "border-slate-200 bg-white"}`}
    >
      <button
        type="button"
        onClick={onSerie}
        aria-label={`Ver serie: ${local} contra ${visitante}`}
        className="absolute inset-0 z-0 cursor-pointer rounded-xl"
      />
      <div className="pointer-events-none relative z-10">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <Link
            href={verGrupos}
            className="pointer-events-auto rounded bg-[#c4f200] px-2 py-0.5 text-[10px] font-black uppercase text-[#0f2147]"
          >
            {nombreCategoria}
          </Link>
          {s.multiplesGrupos && s.fase === "GRUPOS" && (
            <span className="text-[10px] font-black text-[#0f2147]">Grupo {s.grupo}</span>
          )}
          {s.fase === "ELIMINATORIA" && s.etiqueta && (
            <span className="text-[10px] font-black text-[#0f2147]">{s.etiqueta}</span>
          )}
          {s.cancha && <span className="text-[10px] font-semibold text-slate-500">Cancha {s.cancha}</span>}
          {esMio && <span className="ml-auto rounded bg-[#0f2147] px-1.5 py-0.5 text-[10px] font-black text-white">Mi partido</span>}
        </div>
        <div className="flex items-center justify-between gap-1">
          <button type="button" onClick={() => onLogo("L")} disabled={s.localId === null} className="pointer-events-auto min-h-11 cursor-pointer" aria-label={`Partidos de ${local}`}>
            <LogoEquipoEquilibrado nombre={local} logoUrl={s.localLogo} tamano="cancha" sinBorde />
          </button>
          <span className="shrink-0 px-1 text-center text-sm font-black tabular-nums text-[#0f2147]">
            {s.marcador ?? "vs"}
          </span>
          <button type="button" onClick={() => onLogo("V")} disabled={s.visitanteId === null} className="pointer-events-auto min-h-11 cursor-pointer" aria-label={`Partidos de ${visitante}`}>
            <LogoEquipoEquilibrado nombre={visitante} logoUrl={s.visitanteLogo} tamano="cancha" sinBorde />
          </button>
        </div>
        {(s.localId === null || s.visitanteId === null) && (
          <p className="mt-1 text-center text-[11px] font-bold text-slate-500">
            {local} vs {visitante}
          </p>
        )}
      </div>
    </div>
  );
}
