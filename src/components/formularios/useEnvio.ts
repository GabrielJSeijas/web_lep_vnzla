"use client";

import { useState, type FormEvent } from "react";
import type * as z from "zod";
import { erroresPorCampo } from "@/lib/schemas";

/**
 * Valida en el navegador y simula el envío.
 * `leer` convierte el FormData en el objeto que espera el esquema.
 */
export function useEnvio<S extends z.ZodType>(
  esquema: (datos: Record<string, unknown>) => S,
  leer: (form: FormData) => Record<string, unknown>,
  enviar: (datos: z.output<S>) => Promise<void>,
) {
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [estado, setEstado] = useState<"editando" | "enviando" | "listo" | "fallo">("editando");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulario = e.currentTarget;
    const form = new FormData(formulario);
    if (form.get("sitio_web")) return setEstado("listo"); // bot: no se procesa

    const datos = leer(form);
    const r = esquema(datos).safeParse(datos);
    if (!r.success) {
      setErrores(erroresPorCampo(r.error));
      requestAnimationFrame(() =>
        formulario.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(),
      );
      return;
    }
    setErrores({});
    setEstado("enviando");
    try {
      await enviar(r.data);
      setEstado("listo");
    } catch {
      setEstado("fallo");
    }
  }

  return { errores, estado, onSubmit };
}

export const campo = (form: FormData, nombre: string) => String(form.get(nombre) ?? "");
