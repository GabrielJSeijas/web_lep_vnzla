"use client";

import Link from "next/link";
import { useState } from "react";
import type { CategoriaEliminatoria, SerieLlave } from "@/server/queries/eliminatorias";

function IconoTrofeo({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </svg>
  );
}

function SlotEquipo({
  id,
  nombre,
  logo,
  referencia,
  puntos,
  jugado,
  esGanador,
}: {
  id: number | null;
  nombre: string | null;
  logo: string | null;
  referencia: string;
  puntos: number;
  jugado: boolean;
  esGanador: boolean;
}) {
  return (
    <div
      className={`flex h-16 items-center justify-between gap-3 px-4 transition ${
        esGanador ? "bg-[#f6fce2]" : "bg-white"
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center justify-center">
        {id != null && logo ? (
          <img
            src={logo}
            alt={nombre ?? "Equipo"}
            title={nombre ?? undefined}
            className="max-h-11 w-auto max-w-[136px] object-contain"
            loading="lazy"
          />
        ) : id != null && nombre ? (
          <span className="truncate text-sm font-extrabold text-[#0f2147]">
            {nombre}
          </span>
        ) : (
          <span className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-bold tracking-wide text-slate-500 uppercase">
            {referencia || "Por definir"}
          </span>
        )}
      </div>

      {jugado ? (
        <span
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-display text-sm font-black tabular-nums ${
            esGanador
              ? "bg-[#0f2147] text-[#c3e72e]"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          {puntos}
        </span>
      ) : (
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-xs font-bold text-slate-300">
          –
        </span>
      )}
    </div>
  );
}

function TarjetaLlave({
  serie,
  destacada = false,
  etiquetaDefecto,
  refLocalDefecto = "Por definir",
  refVisDefecto = "Por definir",
  hrefAdmin,
}: {
  serie: SerieLlave | null;
  destacada?: boolean;
  etiquetaDefecto: string;
  refLocalDefecto?: string;
  refVisDefecto?: string;
  hrefAdmin?: string;
}) {
  const titulo = serie?.etiqueta ?? etiquetaDefecto;
  const jugado = (serie?.duelosJugados ?? 0) > 0;
  const ganaLocal = serie?.ganadorId != null && serie.ganadorId === serie.localId;
  const ganaVis = serie?.ganadorId != null && serie.ganadorId === serie.visitanteId;

  const cuerpo = (
    <div
      className={`overflow-hidden rounded-2xl bg-white shadow-[0_14px_34px_rgb(10_23_54/0.16)] ${
        destacada ? "ring-2 ring-[#c3e72e]" : "ring-1 ring-white/20"
      }`}
    >
      <div
        className={`flex items-center justify-between gap-2 px-4 py-2 ${
          destacada
            ? "bg-[#c3e72e] text-[#0f2147]"
            : "bg-[#0b193c] text-white"
        }`}
      >
        <span className="inline-flex items-center gap-1.5 text-[11px] font-black tracking-[0.14em] uppercase">
          {destacada && <IconoTrofeo className="size-3.5" />}
          {titulo}
        </span>
        {serie?.hora && (
          <span
            className={`text-[10px] font-bold tabular-nums ${
              destacada ? "text-[#0f2147]/80" : "text-white/70"
            }`}
          >
            {serie.hora}
            {serie.cancha ? ` · C${serie.cancha}` : ""}
          </span>
        )}
      </div>

      <div className="divide-y divide-slate-100">
        <SlotEquipo
          id={serie?.localId ?? null}
          nombre={serie?.localNombre ?? null}
          logo={serie?.localLogo ?? null}
          referencia={serie?.localRef || refLocalDefecto}
          puntos={serie?.gLocal ?? 0}
          jugado={jugado}
          esGanador={ganaLocal}
        />
        <SlotEquipo
          id={serie?.visitanteId ?? null}
          nombre={serie?.visitanteNombre ?? null}
          logo={serie?.visitanteLogo ?? null}
          referencia={serie?.visitanteRef || refVisDefecto}
          puntos={serie?.gVisitante ?? 0}
          jugado={jugado}
          esGanador={ganaVis}
        />
      </div>
    </div>
  );

  if (hrefAdmin && serie?.localId != null && serie?.visitanteId != null) {
    return (
      <Link
        href={hrefAdmin}
        className="block transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c3e72e]"
      >
        {cuerpo}
      </Link>
    );
  }
  return cuerpo;
}

export function LlavesEliminatoriasView({
  categorias,
  categoriaInicialId,
  edicionNombre,
  soloLectura = true,
  hrefHorariosBase,
}: {
  categorias: CategoriaEliminatoria[];
  categoriaInicialId?: number;
  edicionNombre?: string;
  soloLectura?: boolean;
  hrefHorariosBase?: string;
}) {
  const [catId, setCatId] = useState<number>(
    categorias.some((c) => c.categoriaId === categoriaInicialId)
      ? categoriaInicialId!
      : (categorias[0]?.categoriaId ?? 0),
  );

  if (categorias.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm font-semibold text-slate-600">
        Todavía no hay categorías configuradas en esta parada.
      </div>
    );
  }

  const activa = categorias.find((c) => c.categoriaId === catId) ?? categorias[0]!;
  const semi1 = activa.semifinales[0] ?? null;
  const semi2 = activa.semifinales[1] ?? null;

  const linkDe = (s: SerieLlave | null) =>
    !soloLectura && hrefHorariosBase && s
      ? `${hrefHorariosBase}${hrefHorariosBase.includes("?") ? "&" : "?"}jornada=${s.jornada}`
      : undefined;

  return (
    <div className="space-y-5">
      {/* Selector de categoría */}
      <div className="flex flex-wrap items-center gap-2">
        {categorias.map((c) => {
          const sel = c.categoriaId === activa.categoriaId;
          return (
            <button
              key={c.categoriaId}
              type="button"
              onClick={() => setCatId(c.categoriaId)}
              className={`cursor-pointer rounded-full border px-4 py-2 text-xs font-black tracking-[0.1em] uppercase transition ${
                sel
                  ? "border-[#0f2147] bg-[#0f2147] text-[#c3e72e] shadow-sm"
                  : "border-slate-300 bg-white text-[#0f2147] hover:bg-slate-50"
              }`}
            >
              {c.categoriaNombre}
            </button>
          );
        })}
      </div>

      {/* Cuadro fijo de llaves estilo broadcast LEP */}
      <section className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-[#0a1736] via-[#12265c] to-[#1a3b96] p-6 text-white shadow-[0_20px_50px_rgb(10_23_54/0.22)] md:p-8">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div
            className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)",
              backgroundSize: "26px 26px",
            }}
          />
          <div
            className="absolute inset-y-0 -right-24 w-[42%] bg-white/[0.03]"
            style={{ transform: "skewX(-18deg)" }}
          />
          <span
            className="pointer-events-none absolute -top-6 right-6 font-display text-[110px] leading-none font-black tracking-[-0.05em] text-transparent select-none md:text-[150px]"
            style={{ WebkitTextStroke: "2px rgba(195, 231, 46, 0.1)" }}
          >
            {activa.categoriaCodigo}
          </span>
        </div>

        {/* Cabecera */}
        <div className="relative mb-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-black tracking-[0.26em] text-[#c3e72e] uppercase">
              Fase final{edicionNombre ? ` · ${edicionNombre}` : ""}
            </p>
            <h2 className="mt-1 font-display text-3xl font-black tracking-tight text-white uppercase md:text-4xl">
              {activa.categoriaNombre}
            </h2>
          </div>
          {soloLectura && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold text-white/85">
              Solo lectura
            </span>
          )}
        </div>

        {/* Llave principal fija: Semifinales -> Final */}
        <div className="relative grid gap-6 lg:grid-cols-[1fr_56px_1fr] lg:items-center lg:gap-0">
          {/* Columna izquierda: Semifinales */}
          <div className="flex flex-col justify-between gap-6">
            <TarjetaLlave
              serie={semi1}
              etiquetaDefecto="Semifinal 1"
              refLocalDefecto="1.º Grupo A"
              refVisDefecto="2.º Grupo B"
              hrefAdmin={linkDe(semi1)}
            />
            <TarjetaLlave
              serie={semi2}
              etiquetaDefecto="Semifinal 2"
              refLocalDefecto="1.º Grupo B"
              refVisDefecto="2.º Grupo A"
              hrefAdmin={linkDe(semi2)}
            />
          </div>

          {/* Conectores SVG fijos apuntando directo a la Final */}
          <div className="hidden h-full lg:flex lg:items-center lg:justify-center" aria-hidden>
            <svg
              viewBox="0 0 56 320"
              className="h-[320px] w-14 overflow-visible"
              fill="none"
            >
              <path
                d="M0 78 H28 V160 H56"
                stroke="#c3e72e"
                strokeOpacity="0.7"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M0 242 H28 V160 H56"
                stroke="#c3e72e"
                strokeOpacity="0.7"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          {/* Columna derecha: únicamente la Final (centrada con las llaves) */}
          <div className="flex flex-col justify-center">
            <TarjetaLlave
              serie={activa.final}
              destacada
              etiquetaDefecto="Final"
              refLocalDefecto="Ganador Semi 1"
              refVisDefecto="Ganador Semi 2"
              hrefAdmin={linkDe(activa.final)}
            />
          </div>
        </div>

        {/* 3.º y 4.º puesto debajo de la Final */}
        <div className="relative mt-6 grid lg:grid-cols-[1fr_56px_1fr]">
          <div className="hidden lg:block" aria-hidden />
          <div className="hidden lg:block" aria-hidden />
          <TarjetaLlave
            serie={activa.tercerPuesto}
            etiquetaDefecto="3.º y 4.º puesto"
            refLocalDefecto="Perdedor Semi 1"
            refVisDefecto="Perdedor Semi 2"
            hrefAdmin={linkDe(activa.tercerPuesto)}
          />
        </div>
      </section>
    </div>
  );
}
