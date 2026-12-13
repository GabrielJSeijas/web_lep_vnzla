"use client";

import { useState } from "react";
import { esquemaBolsa, POSICIONES } from "@/lib/schemas";
import { Boton } from "../Boton";
import {
  Aceptacion, ErrorServidor, Exito, Honeypot, Lista, tarjetaFormulario, Texto,
} from "./campos";
import { campo, useEnvio } from "./useEnvio";

type Opcion = { valor: string; etiqueta: string };
type Tipo = "BUSCO_EQUIPO" | "BUSCO_JUGADOR";

const PESTANAS = {
  BUSCO_EQUIPO: {
    titulo: "Busco equipo",
    bajada: "Publica tu categoría y tu ciudad. Los capitanes que necesiten jugador te escriben.",
    nombre: "Nombre",
    posicion: "Posición",
  },
  BUSCO_JUGADOR: {
    titulo: "Busco jugador",
    bajada: "Di qué posición te falta y en cuál ciudad juegas.",
    nombre: "Empresa",
    posicion: "Posición que falta",
  },
} as const;

function Formulario({ tipo, estados, categorias }: { tipo: Tipo; estados: Opcion[]; categorias: Opcion[] }) {
  const t = PESTANAS[tipo];
  const { errores, estado, onSubmit } = useEnvio(
    () => esquemaBolsa,
    (f) => ({
      tipo,
      ...Object.fromEntries(
        ["nombre", "categoria", "posicion", "estado", "ciudad", "nota", "contacto"].map((n) => [
          n,
          campo(f, n),
        ]),
      ),
      aceptaPublicar: f.get("aceptaPublicar") === "on",
    }),
    async () => {
      // TODO Server Action: guardar la PublicacionBolsa (queda pendiente de aprobar).
    },
  );

  if (estado === "listo") {
    return <Exito titulo="Publicado. Caduca en 30 días o cuando cierre la parada." />;
  }

  return (
    <form noValidate onSubmit={onSubmit} className={tarjetaFormulario}>
      <Honeypot />
      <p className="t-texto text-texto">{t.bajada}</p>
      <div className="grid gap-5 sm:grid-cols-2">
        <Texto etiqueta={t.nombre} nombre="nombre" error={errores.nombre} />
        <Lista etiqueta="Categoría" nombre="categoria" opciones={categorias} error={errores.categoria} />
        <Lista etiqueta={t.posicion} nombre="posicion" opciones={[...POSICIONES]} error={errores.posicion} />
        <Lista etiqueta="Estado" nombre="estado" opciones={estados} error={errores.estado} />
        <Texto etiqueta="Ciudad" nombre="ciudad" error={errores.ciudad} />
        <Texto etiqueta="Contacto" nombre="contacto" error={errores.contacto} />
      </div>
      <Texto
        etiqueta="Nota"
        nombre="nota"
        maxLength={140}
        placeholder="Cuéntalo en una línea — Ejemplo: revés, sexta categoría, juego martes y jueves"
        error={errores.nota}
      />
      <Aceptacion etiqueta="Acepto que mi contacto se publique para que me escriban" nombre="aceptaPublicar" error={errores.aceptaPublicar} />
      {estado === "fallo" && <ErrorServidor />}
      <Boton type="submit" disabled={estado === "enviando"} className="w-full">
        Publicar
      </Boton>
    </form>
  );
}

export function FormBolsa({
  tipoInicial,
  estados,
  categorias,
}: {
  tipoInicial: Tipo;
  estados: Opcion[];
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
      <Formulario key={tipo} tipo={tipo} estados={estados} categorias={categorias} />
    </>
  );
}
