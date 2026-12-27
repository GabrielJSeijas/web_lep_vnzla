"use client";

import { useState } from "react";
import { ETIQUETA_PUESTO } from "@/lib/fase3/contratos";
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

export function EdicionesPreviasCarrusel({ lista }: { lista: EdicionPrevia[] }) {
  // Las más recientes siempre a la derecha; al inicio mostramos las últimas 2 (o todas si hay <= 2).
  const visibles = 2;
  const maxInicio = Math.max(0, lista.length - visibles);
  const [inicio, setInicio] = useState(maxInicio);

  const puedeIzquierda = inicio > 0;
  const puedeDerecha = inicio < maxInicio;
  const mostradas = lista.slice(inicio, inicio + visibles);

  return (
    <div className="mx-auto mt-10 flex max-w-5xl items-center gap-3 md:gap-5">
      <button
        type="button"
        onClick={() => setInicio((prev) => Math.max(0, prev - 1))}
        disabled={!puedeIzquierda}
        aria-label="Ver ediciones anteriores"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#0f2147] bg-white text-lg font-black text-[#0f2147] shadow-md transition hover:bg-[#0f2147] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
      >
        ←
      </button>

      <ul className="grid flex-1 gap-6 md:grid-cols-2">
        {mostradas.map((e, idx) => {
          const numero = String(inicio + idx + 1).padStart(2, "0");
          return (
            <li
              key={e.clave}
              className="relative overflow-hidden rounded-3xl border-t-[5px] border-t-[#0f2147] bg-white p-7 shadow-[0_14px_40px_rgb(15_33_71/0.14)]"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute right-4 bottom-2 font-display text-8xl leading-none font-black tracking-[-0.04em] text-transparent select-none"
                style={{ WebkitTextStroke: "2px rgba(15, 33, 71, 0.1)" }}
              >
                {numero}
              </span>

              <div className="relative border-b border-slate-100 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-block rounded-full bg-[#0f2147]/10 px-3 py-1 text-[11px] font-black text-[#0f2147]">
                    {e.fechas ?? "Jugada"}
                  </span>
                  {e.lugar && (
                    <p className="text-xs font-bold tracking-[0.06em] text-slate-500 uppercase">
                      {e.lugar}
                    </p>
                  )}
                </div>
                <p className="mt-3 font-display text-2xl font-black tracking-tight text-[#0f2147]">
                  {e.titulo}
                </p>
              </div>

              {e.podio.length > 0 ? (
                <div
                  className="relative mt-5 space-y-4"
                  aria-label={`Cuadro de honor de ${e.titulo}`}
                >
                  {e.podio.map((c) => (
                    <div key={c.categoria}>
                      <p className="text-[11px] font-black tracking-[0.18em] text-[#1e45ae] uppercase">
                        {c.categoria}
                      </p>
                      <ol className="mt-2 space-y-2 text-sm text-[#2c3a57]">
                        {c.puestos.map((p) => {
                          const logo = LOGOS_EQUIPOS_EDICIONES[p.equipo];
                          return (
                            <li key={p.puesto} className="flex items-center gap-2.5">
                              <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#c3e72e]/40 px-1.5 text-[10px] font-black text-[#0f2147]">
                                {p.puesto}
                              </span>
                              <span className="shrink-0 text-xs font-bold text-[#0f2147]">
                                {ETIQUETA_PUESTO[p.puesto]}:
                              </span>
                              {logo ? (
                                <img
                                  src={logo}
                                  alt={p.equipo}
                                  title={p.equipo}
                                  className="h-7 w-auto max-w-[116px] object-contain"
                                  loading="lazy"
                                />
                              ) : (
                                <span className="inline-flex h-7 items-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-[#0f2147]">
                                  {p.equipo}
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  ))}
                </div>
              ) : (
                e.ganador && (
                  <p className="relative mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0f2147]/5 px-4 py-2 text-sm font-bold text-[#0f2147]">
                    Ganador: {e.ganador}
                  </p>
                )
              )}
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={() => setInicio((prev) => Math.min(maxInicio, prev + 1))}
        disabled={!puedeDerecha}
        aria-label="Ver ediciones más recientes"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#0f2147] bg-white text-lg font-black text-[#0f2147] shadow-md transition hover:bg-[#0f2147] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
      >
        →
      </button>
    </div>
  );
}
