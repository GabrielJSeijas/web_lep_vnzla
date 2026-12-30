"use client";

import { useState, useTransition } from "react";
import type { Resultado } from "@/lib/resultado";
import { MensajeResultado } from "./FormAdmin";

const OPCIONES = [
  ["PROXIMAMENTE", "Próximamente"],
  ["INSCRIPCIONES_ABIERTAS", "Inscripciones abiertas"],
  ["INSCRIPCIONES_CERRADAS", "Inscripciones cerradas"],
  ["EN_JUEGO", "En juego"],
  ["FINALIZADA", "Finalizada"],
] as const;

/** Cambia la situación de una edición, siempre con confirmación. */
export function SelectorSituacion({
  edicionId,
  actual,
  ciudad,
  cambiar,
}: {
  edicionId: number;
  actual: string;
  ciudad: string;
  cambiar: (edicionId: number, situacion: string) => Promise<Resultado>;
}) {
  const [valor, setValor] = useState(actual);
  const [res, setRes] = useState<Resultado | null>(null);
  const [pendiente, empezar] = useTransition();
  const etiqueta = (v: string) => OPCIONES.find(([k]) => k === v)?.[1] ?? v;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <select
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          aria-label={`Situación de ${ciudad}`}
          className="min-h-11 flex-1 rounded-lg border border-marino/15 bg-blanco px-3 text-sm text-marino"
        >
          {OPCIONES.map(([k, t]) => (
            <option key={k} value={k}>{t}</option>
          ))}
        </select>
        <button
          type="button"
          disabled={pendiente || valor === actual}
          onClick={() => {
            const aviso =
              valor === "INSCRIPCIONES_ABIERTAS"
                ? ` Se avisará por correo a quienes pidieron «Notifícame».`
                : "";
            if (!window.confirm(`¿Pasar ${ciudad} de «${etiqueta(actual)}» a «${etiqueta(valor)}»?${aviso}`)) return;
            empezar(async () => setRes(await cambiar(edicionId, valor)));
          }}
          className="t-boton min-h-11 rounded-lg border-2 border-marino px-4 text-[13px] text-marino disabled:opacity-40"
        >
          {pendiente ? "…" : "Cambiar"}
        </button>
      </div>
      <MensajeResultado res={res} />
    </div>
  );
}
