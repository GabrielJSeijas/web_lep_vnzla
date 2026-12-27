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

      {/* Podio en 3 columnas amplias */}
      {actual.podio.length > 0 && (
        <div
          className="mt-6 grid gap-5 md:grid-cols-3"
          aria-label={`Cuadro de honor de ${actual.titulo}`}
        >
          {actual.podio.map((cat) => {
            const primero = cat.puestos.find((p) => p.puesto === 1);
            const resto = cat.puestos.filter((p) => p.puesto !== 1);
            return (
              <div
                key={cat.categoria}
                className="flex flex-col rounded-3xl bg-white p-5 shadow-[0_14px_34px_rgb(15_33_71/0.14)]"
              >
                <p className="text-center text-[11px] font-black tracking-[0.2em] text-[#1e45ae] uppercase">
                  {cat.categoria}
                </p>

                {primero && (
                  <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border-2 border-[#c3e72e] bg-[#f9fce8] px-4 py-5">
                    <span className="mb-2 rounded-full bg-[#0f2147] px-2.5 py-0.5 text-[10px] font-black tracking-[0.14em] text-[#c3e72e] uppercase">
                      1.º Campeón
                    </span>
                    <LogoEquipo equipo={primero.equipo} grande />
                  </div>
                )}

                {resto.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    {resto.map((p) => (
                      <div
                        key={p.puesto}
                        className="flex flex-col items-center justify-center rounded-xl border border-slate-100 bg-[#f8fafc] px-2 py-3"
                      >
                        <span className="mb-1.5 text-[10px] font-black tracking-[0.12em] text-slate-500 uppercase">
                          {p.puesto}.º
                        </span>
                        <LogoEquipo equipo={p.equipo} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
