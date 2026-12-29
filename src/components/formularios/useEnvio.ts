"use client";

import { useState, type FormEvent } from "react";
import type * as z from "zod";
import type { Resultado } from "@/lib/resultado";
import { ERROR_SERVIDOR } from "@/lib/resultado";
import { erroresPorCampo } from "@/lib/schemas";

/** De dónde llegó la persona: utm_* y referrer, para saber qué campaña funciona. */
function leerOrigen() {
  const q = new URLSearchParams(window.location.search);
  const utm = ["utm_source", "utm_medium", "utm_campaign"]
    .map((k) => (q.get(k) ? `${k}=${q.get(k)}` : ""))
    .filter(Boolean);
  const ref = document.referrer && !document.referrer.startsWith(window.location.origin) ? `ref=${document.referrer}` : "";
  return [...utm, ref].filter(Boolean).join("&").slice(0, 200);
}

/**
 * Valida en el navegador y luego manda los datos a la Server Action, que vuelve
 * a validar con el mismo esquema. `leer` convierte el FormData en el objeto
 * que espera el esquema.
 */
export function useEnvio<S extends z.ZodType, R extends Resultado = Resultado>(
  esquema: (datos: Record<string, unknown>) => S,
  leer: (form: FormData) => Record<string, unknown>,
  enviar: (datos: Record<string, unknown>) => Promise<R>,
) {
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [estado, setEstado] = useState<"editando" | "enviando" | "listo" | "fallo">("editando");
  const [respuesta, setRespuesta] = useState<Extract<Resultado, { ok: false }> | null>(null);
  /** Lo que respondió el servidor cuando salió bien (por ejemplo, las credenciales de la inscripción). */
  const [exito, setExito] = useState<Extract<R, { ok: true }> | null>(null);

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
    setRespuesta(null);
    setEstado("enviando");
    try {
      const res = await enviar({ ...datos, origen: leerOrigen() });
      if (res.ok) {
        setExito(res as Extract<R, { ok: true }>);
        return setEstado("listo");
      }
      setRespuesta(res as Extract<Resultado, { ok: false }>);
      if (res.errores) {
        setErrores(res.errores);
        setEstado("editando");
      } else if (res.codigo) {
        setEstado("editando"); // cerrada, cupo o límite: el formulario muestra el mensaje
      } else {
        setEstado("fallo");
      }
    } catch {
      setRespuesta({ ok: false, mensaje: ERROR_SERVIDOR });
      setEstado("fallo");
    }
  }

  return { errores, estado, respuesta, exito, onSubmit };
}

export const campo = (form: FormData, nombre: string) => String(form.get(nombre) ?? "");
