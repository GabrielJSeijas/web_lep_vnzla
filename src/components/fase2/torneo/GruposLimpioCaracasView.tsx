"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/admin/ui";
import { rutaGrilla, rutaJornadas } from "@/lib/admin/rutas";
import {
  DrawerFixtureEquipo,
  type EquipoFixtureSeleccionado,
  type PartidoFixtureEquipo,
} from "@/components/jornadas/DrawerFixtureEquipo";

export interface FilaGrupoLimpio {
  equipoId: number;
  nombre: string;
  logoUrl: string | null;
  posicion: number;
  pj: number;
  pg: number;
  pp: number;
  sf: number;
  sc: number;
  gf: number;
  gc: number;
  puntos: number;
  retirado: boolean;
}

export interface GrupoLimpio {
  letra: string;
  filas: FilaGrupoLimpio[];
}

export interface CategoriaGruposLimpio {
  id: number;
  nombre: string;
  codigo: string;
  grupos: GrupoLimpio[];
}

export interface GruposLimpioCaracasViewProps {
  edicionId: number;
  edicionNombre: string;
  categorias: CategoriaGruposLimpio[];
  categoriaInicialId?: number;
  fixturePorEquipo?: Record<number, PartidoFixtureEquipo[]>;
}

function iniciales(nombre: string): string {
  const p = nombre.trim().split(/\s+/).filter(Boolean);
  if (p.length >= 2) return `${p[0]![0] ?? ""}${p[1]![0] ?? ""}`.toUpperCase();
  return nombre.slice(0, 2).toUpperCase();
}

export function GruposLimpioCaracasView({
  edicionId,
  edicionNombre,
  categorias,
  categoriaInicialId,
  fixturePorEquipo = {},
}: GruposLimpioCaracasViewProps) {
  const [catId, setCatId] = useState<number>(
    categoriaInicialId && categorias.some((c) => c.id === categoriaInicialId)
      ? categoriaInicialId
      : (categorias[0]?.id ?? 0),
  );
  const [equipoSel, setEquipoSel] = useState<EquipoFixtureSeleccionado | null>(null);
  const activa = useMemo(
    () => categorias.find((c) => c.id === catId) ?? categorias[0],
    [categorias, catId],
  );

  return (
    <div className="flex flex-1 flex-col">
      <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:px-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[var(--lep-navy)]">
              Grupos · {edicionNombre}
            </h1>
            <p className="mt-1 text-sm text-[var(--lep-text-muted)]">
              Tablas de cada grupo actualizadas automáticamente con cada resultado.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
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
              href={rutaGrilla({ edicion: edicionId })}
              className="rounded-lg px-3.5 py-2 text-xs font-extrabold text-[var(--lep-navy)]"
              style={{ background: "var(--lep-lime)" }}
            >
              Ir a Horarios y Resultados
            </Link>
          </div>
        </div>

        {/* Selector de categoría */}
        <div className="flex flex-wrap gap-2">
          {categorias.map((c) => {
            const sel = c.id === activa?.id;
            const totalEq = c.grupos.reduce((acc, g) => acc + g.filas.length, 0);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCatId(c.id)}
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
                {c.nombre} <span className="opacity-75">({totalEq})</span>
              </button>
            );
          })}
        </div>

        {/* Tablas por grupo */}
        {activa && (
          <div className={`grid gap-5 ${activa.grupos.length > 1 ? "lg:grid-cols-2" : ""}`}>
            {activa.grupos.map((grupo) => (
              <section
                key={grupo.letra}
                className="overflow-hidden rounded-2xl border"
                style={{
                  background: "var(--lep-surface)",
                  borderColor: "var(--lep-border)",
                }}
              >
                <div
                  className="flex items-center justify-between gap-2 border-b px-5 py-3.5"
                  style={{
                    background: "var(--lep-surface-muted)",
                    borderBottomColor: "var(--lep-border)",
                  }}
                >
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-black text-[var(--lep-navy)]">
                      {activa.nombre} · Grupo {grupo.letra}
                    </h2>
                    <StatusBadge tono="neutro">
                      {grupo.filas.length} equipos
                    </StatusBadge>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr
                        className="border-b text-[11px] font-bold uppercase tracking-wider text-[var(--lep-text-muted)]"
                        style={{ borderBottomColor: "var(--lep-border)" }}
                      >
                        <th className="py-2.5 pl-5 pr-2">#</th>
                        <th className="py-2.5 px-2">Equipo</th>
                        <th className="py-2.5 px-2 text-center">PJ</th>
                        <th className="py-2.5 px-2 text-center">PG</th>
                        <th className="py-2.5 px-2 text-center">PP</th>
                        <th className="py-2.5 px-2 text-center">Sets</th>
                        <th className="py-2.5 px-2 text-center">Games</th>
                        <th className="py-2.5 pl-2 pr-5 text-center">Pts</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grupo.filas.map((f) => (
                        <tr
                          key={f.equipoId}
                          onClick={() =>
                            setEquipoSel({
                              id: f.equipoId,
                              nombre: f.nombre,
                              logoUrl: f.logoUrl,
                              categoriaNombre: activa.nombre,
                              grupo: grupo.letra,
                              multiplesGrupos: activa.grupos.length > 1,
                              partidos: fixturePorEquipo[f.equipoId] ?? [],
                            })
                          }
                          title={`Ver partidos de ${f.nombre}`}
                          className="cursor-pointer border-b transition-colors last:border-b-0 hover:bg-[var(--lep-surface-muted)]"
                          style={{ borderBottomColor: "var(--lep-border)" }}
                        >
                          <td className="py-3 pl-5 pr-2 font-black text-[var(--lep-navy)]">
                            {f.posicion}
                          </td>
                          <td className="py-3 px-2">
                            <div className="flex items-center gap-2.5">
                              {f.logoUrl ? (
                                <img
                                  src={f.logoUrl}
                                  alt={f.nombre}
                                  className="h-7 w-7 shrink-0 rounded-md bg-white object-contain p-0.5 border"
                                  style={{ borderColor: "var(--lep-border)" }}
                                />
                              ) : (
                                <span
                                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[10px] font-black text-white"
                                  style={{ background: "var(--lep-navy)" }}
                                >
                                  {iniciales(f.nombre)}
                                </span>
                              )}
                              <span className="font-bold text-[var(--lep-navy)]">
                                {f.nombre}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-2 text-center tabular-nums text-[var(--lep-text-muted)]">
                            {f.pj}
                          </td>
                          <td className="py-3 px-2 text-center tabular-nums font-semibold text-emerald-700">
                            {f.pg}
                          </td>
                          <td className="py-3 px-2 text-center tabular-nums text-[var(--lep-text-muted)]">
                            {f.pp}
                          </td>
                          <td className="py-3 px-2 text-center tabular-nums text-[var(--lep-text-muted)]">
                            {f.sf}-{f.sc}
                          </td>
                          <td className="py-3 px-2 text-center tabular-nums text-[var(--lep-text-muted)]">
                            {f.gf}-{f.gc}
                          </td>
                          <td className="py-3 pl-2 pr-5 text-center tabular-nums font-black text-[var(--lep-navy)]">
                            {f.puntos}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <DrawerFixtureEquipo
        equipo={equipoSel}
        onCerrar={() => setEquipoSel(null)}
      />
    </div>
  );
}
