"use client";

import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import type { Resultado } from "@/lib/resultado";

type Accion = (prev: Resultado | null, datos: FormData) => Promise<Resultado>;

export function MensajeResultado({ res }: { res: Resultado | null }) {
  if (!res) return null;
  const errores = res.ok ? [] : Object.values(res.errores ?? {});
  const texto = res.mensaje ?? (res.ok ? "Listo." : errores.length ? "Revisa lo siguiente:" : "No se pudo completar.");
  return (
    <div
      role={res.ok ? "status" : "alert"}
      className={`rounded-lg p-3 text-sm font-semibold ${res.ok ? "bg-lima/30 text-marino" : "bg-error/10 text-error"}`}
    >
      <p>{texto}</p>
      {errores.length > 0 && (
        <ul className="mt-1 list-disc pl-5">
          {errores.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Formulario del panel: manda el FormData a una Server Action y muestra el
 * resultado sin borrar lo escrito cuando hay errores.
 */
export function FormAdmin({
  accion,
  children,
  enviar = "Guardar",
  confirmar,
  limpiar = false,
  className = "",
}: {
  accion: Accion;
  children: ReactNode;
  enviar?: string;
  confirmar?: string;
  limpiar?: boolean;
  className?: string;
}) {
  const [res, setRes] = useState<Resultado | null>(null);
  const [pendiente, empezar] = useTransition();
  const ref = useRef<HTMLFormElement>(null);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (confirmar && !window.confirm(confirmar)) return;
    const datos = new FormData(e.currentTarget);
    empezar(async () => {
      const r = await accion(res, datos);
      setRes(r);
      if (r.ok && limpiar) ref.current?.reset();
    });
  }

  return (
    <form ref={ref} onSubmit={onSubmit} className={`flex flex-col gap-4 ${className}`}>
      {children}
      <MensajeResultado res={res} />
      <button
        type="submit"
        disabled={pendiente}
        className="t-boton min-h-13 rounded-lg border-2 border-lima bg-lima px-8 text-marino hover:brightness-95 disabled:opacity-60"
      >
        {pendiente ? "Guardando…" : enviar}
      </button>
    </form>
  );
}

/** Acción de un solo toque (retirar, anular, aprobar…), con confirmación opcional. */
export function BotonAccion({
  accion,
  children,
  confirmar,
  variante = "contorno",
  className = "",
}: {
  accion: () => Promise<Resultado>;
  children: ReactNode;
  confirmar?: string;
  variante?: "contorno" | "peligro" | "principal";
  className?: string;
}) {
  const [res, setRes] = useState<Resultado | null>(null);
  const [pendiente, empezar] = useTransition();
  const estilos = {
    contorno: "border-marino text-marino hover:bg-marino/5",
    peligro: "border-error text-error hover:bg-error/5",
    principal: "border-lima bg-lima text-marino hover:brightness-95",
  }[variante];
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        disabled={pendiente}
        onClick={() => {
          if (confirmar && !window.confirm(confirmar)) return;
          empezar(async () => setRes(await accion()));
        }}
        className={`t-boton min-h-11 rounded-lg border-2 px-4 text-[13px] disabled:opacity-60 ${estilos} ${className}`}
      >
        {pendiente ? "…" : children}
      </button>
      {res && <MensajeResultado res={res} />}
    </span>
  );
}

export function BotonCopiar({ texto, children = "Copiar aviso" }: { texto: string; children?: ReactNode }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(texto);
        setCopiado(true);
        setTimeout(() => setCopiado(false), 2000);
      }}
      className="t-boton min-h-11 rounded-lg border-2 border-marino px-4 text-[13px] text-marino hover:bg-marino/5"
    >
      {copiado ? "Copiado" : children}
    </button>
  );
}
