"use client";

import { useState } from "react";
import { esquemaAviso } from "@/lib/schemas";
import { pedirAviso } from "@/server/actions/inscripcion";
import { Boton } from "../Boton";
import { PH } from "@/lib/placeholders";
import { ErrorServidor, Exito, Honeypot, Texto } from "./campos";
import { campo, useEnvio } from "./useEnvio";

/** «Notifícame cuando abran»: pide correo y empresa; el estado ya se sabe. */
export function AvisoApertura({
  estado: slug,
  ciudad,
  cerrada,
}: {
  estado: string;
  ciudad: string;
  cerrada: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const { errores, estado, onSubmit } = useEnvio(
    () => esquemaAviso,
    (f) => ({ correo: campo(f, "correo"), empresa: campo(f, "empresa"), estado: slug }),
    pedirAviso,
  );

  if (estado === "listo") {
    return <Exito titulo={`Te avisamos apenas abran las inscripciones de ${ciudad}.`} />;
  }

  return (
    <div className="flex flex-col gap-4">
      {cerrada && (
        <p className="text-sm font-semibold text-texto">
          Esta parada ya cerró. Déjanos tu correo y te avisamos de la próxima.
        </p>
      )}
      {!abierto ? (
        <Boton className="w-full px-4!" onClick={() => setAbierto(true)}>
          Notifícame cuando abran
        </Boton>
      ) : (
        <form noValidate onSubmit={onSubmit} className="relative flex flex-col gap-4">
          <Honeypot />
          <Texto etiqueta="Correo" nombre="correo" type="email" autoComplete="email" autoFocus placeholder={PH.correo} error={errores.correo} />
          <Texto etiqueta="Nombre de tu empresa" nombre="empresa" autoComplete="organization" placeholder={PH.empresa} error={errores.empresa} />
          {estado === "fallo" && <ErrorServidor />}
          <Boton type="submit" disabled={estado === "enviando"} className="w-full px-4!">
            Notifícame cuando abran
          </Boton>
        </form>
      )}
    </div>
  );
}
