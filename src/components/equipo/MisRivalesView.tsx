"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { LogoEquipoEquilibrado } from "@/components/LogoEquipoEquilibrado";
import { VerSerieModal } from "@/components/equipo/VerSerieModal";
import {
  DrawerFixtureEquipo,
  type EquipoFixtureSeleccionado,
  type PartidoFixtureEquipo,
} from "@/components/jornadas/DrawerFixtureEquipo";
import {
  formatearHora12,
  ordenarRivales,
} from "@/lib/equipo/contratos";
import type {
  MiEquipo,
  RivalResumenEquipo,
  SerieDetalleEquipo,
} from "@/server/queries/equipo";

export interface MisRivalesViewProps {
  mi: MiEquipo;
  rivales: RivalResumenEquipo[];
  detallesPorPartidoId: Record<number, SerieDetalleEquipo>;
  fixturePorEquipo: Record<number, PartidoFixtureEquipo[]>;
}

export function MisRivalesView({
  mi,
  rivales,
  detallesPorPartidoId,
  fixturePorEquipo,
}: MisRivalesViewProps) {
  const [orden, setOrden] = useState<"posicion" | "cruce">("posicion");
  const [serieAbiertaId, setSerieAbiertaId] = useState<number | null>(null);
  const [equipoFixture, setEquipoFixture] =
    useState<EquipoFixtureSeleccionado | null>(null);

  const publicado = mi.edicion.estadoJornadas === "PUBLICADAS";
  const lista = useMemo(() => ordenarRivales(rivales, orden), [rivales, orden]);

  const serieAbierta =
    serieAbiertaId != null ? (detallesPorPartidoId[serieAbiertaId] ?? null) : null;

  function abrirRival(r: RivalResumenEquipo) {
    setEquipoFixture({
      id: r.equipoId,
      nombre: r.nombre,
      logoUrl: r.logoUrl,
      categoriaNombre: mi.categoria.nombre,
      grupo: r.grupo,
      multiplesGrupos: mi.multiplesGruposEnCategoria,
      partidos: fixturePorEquipo[r.equipoId] ?? [],
    });
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#a8cc12]">
            Fase de grupos
          </p>
          <h1 className="text-2xl font-black text-[#16296e]">Mis Rivales</h1>
          <p className="mt-0.5 text-sm text-[#3d4c75]">
            {mi.categoria.nombre}
            {mi.multiplesGruposEnCategoria ? ` · Grupo ${mi.grupo}` : ""} ·{" "}
            {rivales.length} rival{rivales.length === 1 ? "" : "es"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-xl border bg-white p-1"
            style={{ borderColor: "var(--lep-border, #e2e8f0)" }}
            role="group"
            aria-label="Ordenar rivales"
          >
            <button
              type="button"
              onClick={() => setOrden("posicion")}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-black transition ${
                orden === "posicion"
                  ? "bg-[#0f2147] text-white"
                  : "text-[#475569] hover:text-[#0f2147]"
              }`}
            >
              Por posición
            </button>
            <button
              type="button"
              onClick={() => setOrden("cruce")}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-black transition ${
                orden === "cruce"
                  ? "bg-[#0f2147] text-white"
                  : "text-[#475569] hover:text-[#0f2147]"
              }`}
            >
              Próximo cruce
            </button>
          </div>
          <Link
            href="/equipo"
            className="inline-flex min-h-9 items-center rounded-xl border bg-white px-3 text-xs font-black text-[#0f2147] hover:bg-slate-50"
            style={{ borderColor: "var(--lep-border-strong, #cbd5e1)" }}
          >
            ← Mi Equipo
          </Link>
        </div>
      </header>

      {!publicado ? (
        <section
          className="rounded-2xl border border-dashed bg-white p-6 text-center"
          style={{ borderColor: "var(--lep-border-strong, #cbd5e1)" }}
        >
          <p className="text-base font-black text-[#0f2147]">
            Los grupos aún no se han publicado
          </p>
          <p className="mt-1 text-sm text-[#64748b]">
            Cuando estén listos, aquí podrás revisar a cada rival de tu grupo y
            cuándo te toca enfrentarlos.
          </p>
        </section>
      ) : lista.length === 0 ? (
        <section
          className="rounded-2xl border border-dashed bg-white p-6 text-center"
          style={{ borderColor: "var(--lep-border-strong, #cbd5e1)" }}
        >
          <p className="text-sm text-[#64748b]">
            Todavía no hay otros equipos registrados en tu grupo.
          </p>
        </section>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2">
          {lista.map((r) => {
            const c = r.cruceConmigo;
            const tieneTb = c ? Boolean(detallesPorPartidoId[c.partidoId]?.tieneTiebreakDesempate) : false;
            return (
              <article
                key={r.equipoId}
                role="button"
                tabIndex={0}
                onClick={() => abrirRival(r)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    abrirRival(r);
                  }
                }}
                className={`flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 border-t-4 bg-white p-4 shadow-sm transition hover:shadow-md ${
                  c?.resultado === "PENDIENTE" ? "border-t-[#c3e72e]" : "border-t-[#16296e]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <LogoEquipoEquilibrado
                      nombre={r.nombre}
                      logoUrl={r.logoUrl}
                      tamano="lg"
                      sinBorde
                    />
                    <div className="min-w-0">
                      <p className="truncate text-base font-black text-[#0f2147]">
                        {r.nombre}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[#64748b]">
                        {r.pj} PJ · {r.pg}–{r.pp} ·{" "}
                        <span className="font-black text-[#0f2147]">
                          {r.puntos} pts
                        </span>
                      </p>
                      {r.retirado && (
                        <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#64748b]">
                          Retirado
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[#16296e] px-2.5 py-1 text-xs font-black tabular-nums text-white">
                    #{r.posicion}
                  </span>
                </div>

                <div
                  className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                  style={{ borderTopColor: "var(--lep-border, #e2e8f0)" }}
                >
                  {c ? (
                    c.resultado === "GANADO" ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSerieAbiertaId(c.partidoId);
                        }}
                        className="cursor-pointer rounded-full px-3 py-1 text-xs font-black tabular-nums transition hover:opacity-85"
                        style={{ background: "#eef3fb", color: "#0f2147" }}
                      >
                        Ganaste {c.marcador ?? ""}
                        {tieneTb ? " · ST" : ""} · Ver serie
                      </button>
                    ) : c.resultado === "PERDIDO" ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSerieAbiertaId(c.partidoId);
                        }}
                        className="cursor-pointer rounded-full bg-red-50 px-3 py-1 text-xs font-black tabular-nums text-[#c81e1e] transition hover:opacity-85"
                      >
                        Perdiste {c.marcador ?? ""}
                        {tieneTb ? " · ST" : ""} · Ver serie
                      </button>
                    ) : (
                      <span className="text-xs font-bold text-[#0f2147]">
                        J{c.jornada} · {formatearHora12(c.hora)}
                        <span className="font-medium text-[#64748b]">
                          {" "}
                          · {c.cancha ? `Cancha ${c.cancha}` : "Sin cancha aún"}
                        </span>
                      </span>
                    )
                  ) : (
                    <span className="text-xs font-medium text-[#64748b]">
                      No se cruzan en fase de grupos
                    </span>
                  )}
                  <span className="text-[11px] font-bold text-[#0f2147] underline underline-offset-2">
                    Ver partidos
                  </span>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <p className="text-center text-xs text-[#64748b]">
        ¿Buscas equipos de otros grupos o categorías?{" "}
        <Link
          href="/equipo/torneo"
          className="font-black text-[#0f2147] underline underline-offset-2"
        >
          Ver Torneo →
        </Link>
      </p>

      <VerSerieModal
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
