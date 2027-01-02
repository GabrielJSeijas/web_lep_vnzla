"use client";

import { useState } from "react";
import { PH } from "@/lib/placeholders";
import { esquemaBolsa, POSICIONES } from "@/lib/schemas";
import { publicarEnBolsa } from "@/server/actions/bolsa";
import { Boton } from "../Boton";
import {
  Aceptacion, ErrorServidor, Exito, Honeypot, Lista, tarjetaFormulario, Texto,
} from "./campos";
import { campo, useEnvio } from "./useEnvio";

type Opcion = { valor: string; etiqueta: string };
type Tipo = "BUSCO_EQUIPO" | "BUSCO_JUGADOR";

const PESTANAS = {
  BUSCO_EQUIPO: {
    titulo: "Soy jugador",
    bajada: "Elige tu categoría y la edición. Los equipos que buscan refuerzo te escriben.",
    nombre: "Nombre",
  },
  BUSCO_JUGADOR: {
    titulo: "Soy un equipo",
    bajada: "Elige la categoría y la edición. Te ayudamos a conseguir refuerzo.",
    nombre: "Empresa",
  },
} as const;

function Formulario({ tipo, ediciones, categorias }: { tipo: Tipo; ediciones: Opcion[]; categorias: Opcion[] }) {
  const t = PESTANAS[tipo];
  const { errores, estado, onSubmit } = useEnvio(
    () => esquemaBolsa,
    (f) => ({
      tipo,
      ...Object.fromEntries(
        ["nombre", "categoria", ...(tipo === "BUSCO_EQUIPO" ? ["posicion"] : []), "edicionId", "nota", "correo", "telefono"].map((n) => [
          n,
          campo(f, n),
        ]),
      ),
      aceptaPublicar: f.get("aceptaPublicar") === "on",
    }),
    publicarEnBolsa,
  );

  if (estado === "listo") {
    return <Exito titulo="¡Recibido! Nuestro equipo revisará tu solicitud y se pondrá en contacto." />;
  }

  return (
    <form noValidate onSubmit={onSubmit} className={tarjetaFormulario}>
      <Honeypot />
      {t.bajada && <p className="t-texto text-texto">{t.bajada}</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Texto etiqueta={t.nombre} nombre="nombre" autoComplete="name" placeholder={tipo === "BUSCO_EQUIPO" ? PH.tuNombre : PH.empresa} error={errores.nombre} />
        <Lista etiqueta="Categoría" nombre="categoria" vacio="Elige la categoría" opciones={categorias} error={errores.categoria} />
        {/* Solo quien busca equipo indica su posición; los equipos no la piden. */}
        {tipo === "BUSCO_EQUIPO" && (
          <Lista etiqueta="Posición" nombre="posicion" vacio="Elige la posición" opciones={[...POSICIONES]} error={errores.posicion} />
        )}
        <Lista etiqueta="Edición a participar" nombre="edicionId" vacio="Elige la edición" opciones={ediciones} error={errores.edicionId} />
        <Texto etiqueta="Correo" nombre="correo" type="email" autoComplete="email" placeholder={PH.correo} error={errores.correo} />
        <Texto etiqueta="Número de teléfono" nombre="telefono" filtro="telefono" autoComplete="tel" placeholder={PH.whatsapp} error={errores.telefono} />
      </div>
      <Texto
        etiqueta="Nota"
        nombre="nota"
        maxLength={140}
        placeholder={PH.nota}
        error={errores.nota}
      />
      <Aceptacion etiqueta="Acepto que el equipo de la LEP use mis datos para contactarme y coordinar refuerzos" nombre="aceptaPublicar" error={errores.aceptaPublicar} />
      {estado === "fallo" && <ErrorServidor />}
      <Boton type="submit" disabled={estado === "enviando"} className="w-full">
        Publicar
      </Boton>
    </form>
  );
}

export function FormBolsa({
  tipoInicial,
  ediciones,
  categorias,
}: {
  tipoInicial: Tipo;
  ediciones: Opcion[];
  categorias: Opcion[];
}) {
  const [tipo, setTipo] = useState(tipoInicial);
  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl bg-gris p-2">
        {(Object.keys(PESTANAS) as Tipo[]).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={tipo === k}
            onClick={() => setTipo(k)}
            className="t-boton min-h-12 rounded-lg px-2 aria-pressed:bg-marino aria-pressed:text-blanco"
          >
            {PESTANAS[k].titulo}
          </button>
        ))}
      </div>
      {/* `key` reinicia el formulario al cambiar de pestaña. */}
      <Formulario key={tipo} tipo={tipo} ediciones={ediciones} categorias={categorias} />
    </>
  );
}
