"use client";

import { useState } from "react";
import type { EdicionPrevia } from "@/server/adapters/publico/ediciones-previas";

const LOGOS_EQUIPOS_EDICIONES: Record<string, string> = {
  "Perfect Smile": "/logos/ediciones/perfect-smile.webp",
  "Banco Plaza": "/logos/ediciones/banco-plaza.webp",
  "Automercado Santa Rosa": "/logos/ediciones/automercado-santa-rosa.webp",
  "Agua Vip": "/logos/ediciones/agua-vip.webp",
  "La Parada": "/logos/ediciones/la-parada.webp",
  "Raabta": "/logos/ediciones/raabta.webp",
  "Megalicor": "/logos/ediciones/mega-licor.webp",
  "Abside": "/logos/ediciones/abside.webp",
  "Purolomo": "/logos/ediciones/purolomo.webp",
  "Lubvenca": "/logos/ediciones/lubvenca.webp",
  "DeyDonuts": "/logos/ediciones/dey-donuts.webp",
  "Replay": "/logos/ediciones/replay.webp",
  "SPS": "/logos/ediciones/sps.webp",
  "Maxiautos": "/logos/ediciones/maxi-autos.webp",
  "Cima Constructora": "/logos/ediciones/cima.webp",
  "G-Network": "/logos/ediciones/g-network.webp",
  "Apuestas 07": "/logos/ediciones/a07-padel.webp",
  "SkyClean": "/logos/ediciones/skyclean.webp",
  "BAIC": "/logos/ediciones/baic.webp",
};

function LogoEquipo({
  equipo,
  grande = false,
}: {
  equipo: string;
  grande?: boolean;
}) {
  const logo = LOGOS_EQUIPOS_EDICIONES[equipo];
  if (!logo) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 text-center font-bold text-[#0f2147] ${
          grande ? "h-14 text-sm" : "h-10 text-xs"
        }`}
      >
        {equipo}
      </span>
    );
  }
  return (
    <img
      src={logo}
      alt={equipo}
      title={equipo}
      className={`w-auto object-contain ${
        grande ? "h-14 max-w-[160px]" : "h-9 max-w-[110px]"
      }`}
      loading="lazy"
    />
  );
}

export function EdicionesPreviasPodio({ lista }: { lista: EdicionPrevia[] }) {
  // Por defecto mostramos la edición más reciente (la última del arreglo).
  const [indice, setIndice] = useState(lista.length - 1);
  const actual = lista[indice];
  const numero = String(indice + 1).padStart(2, "0");

  const puedeAnterior = indice > 0;
  const puedeSiguiente = indice < lista.length - 1;

  return (
    <div className="mx-auto mt-10 max-w-5xl">
      {/* Cabecera de la edición activa con flechas */}
      <div className="relative flex flex-col items-center justify-between gap-4 overflow-hidden rounded-3xl bg-[#0f2147] px-6 py-5 text-white shadow-xl md:flex-row md:px-8">
        <span
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-24 -translate-y-1/2 font-display text-[130px] leading-none font-black tracking-[-0.06em] text-transparent select-none md:text-[150px]"
          style={{ WebkitTextStroke: "2px rgba(195, 231, 46, 0.14)" }}
        >
          {numero}
        </span>

        <div className="relative flex items-center gap-4">
          <button
            type="button"
            onClick={() => setIndice((i) => Math.max(0, i - 1))}
            disabled={!puedeAnterior}
            aria-label="Ver edición anterior"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-lg font-black text-white transition hover:bg-[#c3e72e] hover:text-[#0f2147] disabled:cursor-not-allowed disabled:opacity-30"
          >
            ←
          </button>

          <div>
            <p className="font-display text-xl font-black tracking-tight text-white md:text-2xl">
              {actual.titulo}
            </p>
            <p className="mt-0.5 text-xs font-medium text-white/70">
              {(actual.fechas ?? "Jugada").replace(/\s*\(solo sábados\)/i, "")}
            </p>
          </div>
        </div>

        <div className="relative flex items-center gap-5">
          {actual.lugar && (
            <div className="hidden border-r border-white/15 pr-5 text-right sm:block">
              <p className="text-[10px] font-black tracking-[0.2em] text-[#c3e72e] uppercase">
                Sede
              </p>
              <p className="text-sm font-extrabold text-white">{actual.lugar}</p>
            </div>
          )}

          <button
            type="button"
            onClick={() => setIndice((i) => Math.min(lista.length - 1, i + 1))}
            disabled={!puedeSiguiente}
            aria-label="Ver edición más reciente"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-lg font-black text-white transition hover:bg-[#c3e72e] hover:text-[#0f2147] disabled:cursor-not-allowed disabled:opacity-30"
          >
            →
          </button>
        </div>
      </div>

      {/* Podio real con escalones (2.º · 1.º · 3.º) */}
      {actual.podio.length > 0 && (
        <div
          className="mt-6 grid gap-5 md:grid-cols-3"
          aria-label={`Cuadro de honor de ${actual.titulo}`}
        >
          {actual.podio.map((cat) => {
            const primero = cat.puestos.find((p) => p.puesto === 1);
            const segundo = cat.puestos.find((p) => p.puesto === 2);
            const tercero = cat.puestos.find((p) => p.puesto === 3);
            return (
              <div
                key={cat.categoria}
                className="flex flex-col rounded-3xl bg-white p-5 shadow-[0_14px_34px_rgb(15_33_71/0.14)]"
              >
                <div className="border-b border-slate-100 pb-3 text-center">
                  <p className="font-display text-lg font-black tracking-tight text-[#0f2147] uppercase">
                    {cat.categoria}
                  </p>
                </div>

                <div className="mt-5 grid flex-1 grid-cols-3 items-end gap-2.5">
                  {/* 2.º */}
                  <div className="flex flex-col items-center">
                    <div className="mb-2.5 flex h-12 w-full items-center justify-center px-1.5">
                      {segundo && (
                        <img
                          src={LOGOS_EQUIPOS_EDICIONES[segundo.equipo] ?? ""}
                          alt={segundo.equipo}
                          title={segundo.equipo}
                          className={`max-h-9 w-auto max-w-full object-contain ${
                            LOGOS_EQUIPOS_EDICIONES[segundo.equipo] ? "" : "hidden"
                          }`}
                          loading="lazy"
                        />
                      )}
                      {segundo && !LOGOS_EQUIPOS_EDICIONES[segundo.equipo] && (
                        <span className="text-center text-[11px] leading-tight font-bold text-[#0f2147]">
                          {segundo.equipo}
                        </span>
                      )}
                    </div>
                    <div className="flex h-12 w-full items-center justify-center rounded-t-xl bg-[#0f2147] font-display text-base font-black text-[#c3e72e]">
                      2.º
                    </div>
                  </div>

                  {/* 1.º */}
                  <div className="flex flex-col items-center">
                    <div className="mb-2.5 flex h-14 w-full items-center justify-center px-1.5">
                      {primero && (
                        <img
                          src={LOGOS_EQUIPOS_EDICIONES[primero.equipo] ?? ""}
                          alt={primero.equipo}
                          title={primero.equipo}
                          className={`max-h-11 w-auto max-w-full object-contain ${
                            LOGOS_EQUIPOS_EDICIONES[primero.equipo] ? "" : "hidden"
                          }`}
                          loading="lazy"
                        />
                      )}
                      {primero && !LOGOS_EQUIPOS_EDICIONES[primero.equipo] && (
                        <span className="text-center text-xs leading-tight font-bold text-[#0f2147]">
                          {primero.equipo}
                        </span>
                      )}
                    </div>
                    <div className="flex h-20 w-full items-center justify-center rounded-t-xl bg-[#0f2147] font-display text-xl font-black text-[#c3e72e]">
                      1.º
                    </div>
                  </div>

                  {/* 3.º */}
                  <div className="flex flex-col items-center">
                    <div className="mb-2.5 flex h-12 w-full items-center justify-center px-1.5">
                      {tercero && (
                        <img
                          src={LOGOS_EQUIPOS_EDICIONES[tercero.equipo] ?? ""}
                          alt={tercero.equipo}
                          title={tercero.equipo}
                          className={`max-h-9 w-auto max-w-full object-contain ${
                            LOGOS_EQUIPOS_EDICIONES[tercero.equipo] ? "" : "hidden"
                          }`}
                          loading="lazy"
                        />
                      )}
                      {tercero && !LOGOS_EQUIPOS_EDICIONES[tercero.equipo] && (
                        <span className="text-center text-[11px] leading-tight font-bold text-[#0f2147]">
                          {tercero.equipo}
                        </span>
                      )}
                    </div>
                    <div className="flex h-9 w-full items-center justify-center rounded-t-xl bg-[#0f2147] font-display text-sm font-black text-[#c3e72e]">
                      3.º
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
