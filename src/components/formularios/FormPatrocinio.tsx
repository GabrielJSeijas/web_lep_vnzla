"use client";

import { NIVELES_PATROCINIO, SECTORES } from "@/lib/constantes";
import { PH } from "@/lib/placeholders";
import { esquemaPatrocinio } from "@/lib/schemas";
import { solicitarPatrocinio } from "@/server/actions/patrocinio";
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
    solicitarPatrocinio,
  );

  if (estado === "listo") {
    return <Exito titulo="Recibido. Te contactamos para armar una propuesta a tu medida." />;
  }

  return (
    <form noValidate onSubmit={onSubmit} className={tarjetaFormulario}>
      <Honeypot />
      <div className="grid gap-5 sm:grid-cols-2">
        <Texto etiqueta="Nombre de tu empresa" nombre="empresa" autoComplete="organization" placeholder={PH.empresa} error={errores.empresa} />
        <Lista etiqueta="Sector" nombre="sector" vacio="Elige el sector de tu empresa" opciones={SECTORES.map((s) => ({ valor: s, etiqueta: s }))} error={errores.sector} />
        <Texto etiqueta="Tu nombre" nombre="nombre" autoComplete="name" placeholder={PH.tuNombre} error={errores.nombre} />
        <Texto etiqueta="Cargo" nombre="cargo" autoComplete="organization-title" placeholder={PH.cargo} error={errores.cargo} />
        <Texto etiqueta="WhatsApp" nombre="whatsapp" filtro="telefono" autoComplete="tel" placeholder={PH.whatsapp} ayuda="Por aquí te escribimos" error={errores.whatsapp} />
        <Texto etiqueta="Correo" nombre="correo" type="email" autoComplete="email" placeholder={PH.correo} error={errores.correo} />
      </div>
      <Lista etiqueta="¿Qué te interesa?" nombre="nivel" vacio="Elige el tipo de patrocinio" opciones={[...NIVELES_PATROCINIO]} error={errores.nivel} />
      <Casillas
        etiqueta="¿En cuáles ciudades?"
        nombre="ciudades"
        opciones={ciudades.map((c) => ({ valor: c, etiqueta: c }))}
        error={errores.ciudades}
      />
      <AreaTexto etiqueta="¿Qué te gustaría lograr?" nombre="objetivo" maxLength={600} placeholder={PH.objetivo} error={errores.objetivo} />
      {estado === "fallo" && <ErrorServidor />}
      <Boton type="submit" disabled={estado === "enviando"} className="w-full">
        Quiero que me contacten
      </Boton>
    </form>
  );
}
