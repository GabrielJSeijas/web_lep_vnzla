"use client";

import { NIVELES_PATROCINIO, SECTORES } from "@/lib/constantes";
import { esquemaPatrocinio } from "@/lib/schemas";
import { Boton } from "../Boton";
import {
  AreaTexto, Casillas, ErrorServidor, Exito, Honeypot, Lista, tarjetaFormulario, Texto,
} from "./campos";
import { campo, useEnvio } from "./useEnvio";

export function FormPatrocinio({ ciudades }: { ciudades: string[] }) {
  const { errores, estado, onSubmit } = useEnvio(
    () => esquemaPatrocinio,
    (f) => ({
      ...Object.fromEntries(
        ["empresa", "sector", "nombre", "cargo", "whatsapp", "correo", "nivel", "objetivo"].map(
          (n) => [n, campo(f, n)],
        ),
      ),
      ciudades: f.getAll("ciudades"),
    }),
    async () => {
      // TODO Server Action: guardar la SolicitudPatrocinio y avisar a la liga.
    },
  );

  if (estado === "listo") {
    return <Exito titulo="Recibido. Te contactamos para armar una propuesta a tu medida." />;
  }

  return (
    <form noValidate onSubmit={onSubmit} className={tarjetaFormulario}>
      <Honeypot />
      <div className="grid gap-5 sm:grid-cols-2">
        <Texto etiqueta="Nombre de tu empresa" nombre="empresa" autoComplete="organization" error={errores.empresa} />
        <Lista etiqueta="Sector" nombre="sector" opciones={SECTORES.map((s) => ({ valor: s, etiqueta: s }))} error={errores.sector} />
        <Texto etiqueta="Tu nombre" nombre="nombre" autoComplete="name" error={errores.nombre} />
        <Texto etiqueta="Cargo" nombre="cargo" autoComplete="organization-title" error={errores.cargo} />
        <Texto etiqueta="WhatsApp" nombre="whatsapp" type="tel" autoComplete="tel" ayuda="Por aquí te escribimos" error={errores.whatsapp} />
        <Texto etiqueta="Correo" nombre="correo" type="email" autoComplete="email" error={errores.correo} />
      </div>
      <Lista etiqueta="¿Qué te interesa?" nombre="nivel" opciones={[...NIVELES_PATROCINIO]} error={errores.nivel} />
      <Casillas
        etiqueta="¿En cuáles ciudades?"
        nombre="ciudades"
        opciones={ciudades.map((c) => ({ valor: c, etiqueta: c }))}
        error={errores.ciudades}
      />
      <AreaTexto etiqueta="¿Qué te gustaría lograr?" nombre="objetivo" maxLength={600} error={errores.objetivo} />
      {estado === "fallo" && <ErrorServidor />}
      <Boton type="submit" disabled={estado === "enviando"} className="w-full">
        Quiero que me contacten
      </Boton>
    </form>
  );
}
