"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { ErroresFormulario } from "@/components/formularios/contextoErrores";
import { formAObjeto } from "@/lib/formdata";
import type { Resultado } from "@/lib/resultado";
import { erroresPorCampo } from "@/lib/schemas";
import { VALIDACIONES, type NombreValidacion } from "./validaciones";

type Accion = (prev: Resultado | null, datos: FormData) => Promise<Resultado>;

export function MensajeResultado({ res }: { res: Resultado | null }) {
  if (!res) return null;
  const errores = res.ok ? [] : Object.values(res.errores ?? {});
  const texto =
    res.mensaje ?? (res.ok ? "Listo." : errores.length ? "Revisa los campos marcados:" : "No se pudo completar.");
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
 * Formulario del panel: valida en el navegador (con el mismo esquema del
 * servidor, si se indica `validacion`), manda el FormData a una Server Action y
 * muestra el resultado sin borrar lo escrito cuando hay errores. Los errores
 * salen junto a cada campo y el foco va al primero que falla.
 */
export function FormAdmin({
  accion,
  children,
  enviar = "Guardar",
  confirmar,
  limpiar = false,
  validacion,
  className = "",
}: {
  accion: Accion;
  children: ReactNode;
  enviar?: string;
  confirmar?: string;
  limpiar?: boolean;
  validacion?: NombreValidacion;
  className?: string;
}) {
  const [res, setRes] = useState<Resultado | null>(null);
  const [erroresCliente, setErroresCliente] = useState<Record<string, string>>({});
  const [pendiente, empezar] = useTransition();
  const ref = useRef<HTMLFormElement>(null);

  const erroresServidor = res && !res.ok ? (res.errores ?? {}) : {};
  const errores = { ...erroresServidor, ...erroresCliente };

  // Cuando el servidor devuelve errores por campo, el foco va al primero.
  useEffect(() => {
    if (Object.keys(erroresServidor).length) ref.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [res]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulario = e.currentTarget;
    const datos = new FormData(formulario);

    // Con noValidate el navegador no avisa de los campos obligatorios: se revisan aquí.
    const faltan: Record<string, string> = {};
    for (const el of formulario.querySelectorAll<HTMLInputElement>("[required]")) {
      if (el.name && !el.value.trim()) faltan[el.name] = "Completa este campo";
    }
    if (Object.keys(faltan).length) {
      setRes(null);
      setErroresCliente(faltan);
      requestAnimationFrame(() => formulario.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      return;
    }

    if (validacion) {
      const { esquema, listas, extra } = VALIDACIONES[validacion] as (typeof VALIDACIONES)[NombreValidacion] & {
        listas?: string[];
        extra?: (fd: FormData) => Record<string, unknown>;
      };
      const r = esquema.safeParse({ ...formAObjeto(datos, listas), ...extra?.(datos) });
      if (!r.success) {
        setRes(null);
        setErroresCliente(erroresPorCampo(r.error));
        requestAnimationFrame(() => formulario.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
        return;
      }
    }
    setErroresCliente({});
    if (confirmar && !window.confirm(confirmar)) return;
    empezar(async () => {
      const r = await accion(res, datos);
      setRes(r);
      if (r.ok && limpiar) ref.current?.reset();
    });
  }

  return (
    <form ref={ref} noValidate onSubmit={onSubmit} className={`flex flex-col gap-4 ${className}`}>
      <ErroresFormulario value={errores}>{children}</ErroresFormulario>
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
