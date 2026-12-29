"use client";

import { useEffect, useState } from "react";
import { WHATSAPP_URL } from "@/lib/contacto";
import { Boton } from "../Boton";
import { Exito } from "./campos";

type Props = {
  equipo: string;
  categoria: string;
  usuario: string;
  clave: string;
  /** Si ya quedó una sesión abierta, el botón lleva directo al panel; si no, al inicio de sesión. */
  sesionIniciada: boolean;
  /** Aviso cuando el logo no se pudo subir; la inscripción ya quedó guardada. */
  avisoLogo?: string;
};

/**
 * Confirmación de la preinscripción: la clave se muestra una sola vez. La persona entra a su panel
 * solo cuando pulsa el botón, para que no se pierda las credenciales por una redirección.
 */
export function CredencialesInscripcion({ equipo, categoria, usuario, clave, sesionIniciada, avisoLogo }: Props) {
  const [copiado, setCopiado] = useState<"si" | "no" | "">("");

  // Mientras no entre al panel, avisamos antes de cerrar la pestaña: la clave no se vuelve a mostrar.
  useEffect(() => {
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, []);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(`Usuario: ${usuario}\nClave: ${clave}`);
      setCopiado("si");
    } catch {
      setCopiado("no");
    }
  }

  return (
    <Exito titulo="Listo. Tu equipo quedó preinscrito.">
      <p className="t-texto text-texto">
        {equipo} · categoría {categoria}
      </p>

      <div className="w-full rounded-lg border-2 border-marino/15 bg-gris p-4 text-left">
        <p className="text-sm font-bold">Tus credenciales para entrar a tu panel</p>
        <dl className="mt-3 grid gap-3 text-base">
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-texto/70">Usuario</dt>
            <dd className="mt-1 break-all rounded bg-blanco px-3 py-2 font-mono font-bold select-all">{usuario}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-texto/70">Clave</dt>
            <dd className="mt-1 break-all rounded bg-blanco px-3 py-2 font-mono font-bold select-all">{clave}</dd>
          </div>
        </dl>
        <button
          type="button"
          onClick={copiar}
          className="mt-4 min-h-11 w-full rounded-lg border-2 border-marino px-4 text-sm font-bold text-marino hover:bg-marino/5"
        >
          Copiar usuario y clave
        </button>
        <p aria-live="polite" className="mt-2 min-h-5 text-[13px] font-semibold text-texto">
          {copiado === "si" && "Copiado. Pégalo en un lugar seguro."}
          {copiado === "no" && "No pudimos copiar. Anótalos antes de continuar."}
        </p>
      </div>

      <p role="alert" className="rounded-lg bg-error/10 p-3 text-sm font-semibold text-error">
        Guarda estas credenciales ahora. Por seguridad, la clave no se volverá a mostrar.
      </p>

      {avisoLogo && <p className="rounded-lg bg-gris p-3 text-sm font-semibold text-texto">{avisoLogo}</p>}

      <p className="t-texto text-texto">
        Desde tu panel puedes completar los datos que falten: jugadores, facturación y logo.
      </p>

      <Boton href={sesionIniciada ? "/equipo" : "/equipo/login"} className="w-full">
        Ya guardé mis credenciales · Entrar a mi panel
      </Boton>
      <Boton href={WHATSAPP_URL} variante="contorno" className="w-full">
        Escribir por WhatsApp
      </Boton>
    </Exito>
  );
}
