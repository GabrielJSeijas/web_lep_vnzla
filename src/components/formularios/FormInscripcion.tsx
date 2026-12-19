"use client";

import { useState } from "react";
import { COMO_SUPO, SECTORES } from "@/lib/constantes";
import { WHATSAPP_URL } from "@/lib/contacto";
import { CALENDARIO_FORMATO, microcopyInscripcion, etiquetaEdicion, type DatosFormato } from "@/lib/formato";
import { PH } from "@/lib/placeholders";
import { esquemaPreinscripcion, POSICIONES } from "@/lib/schemas";
import { preinscribir } from "@/server/actions/inscripcion";
import { Boton } from "../Boton";
import { AvisoApertura } from "./AvisoApertura";
import {
  Aceptacion, Casillas, ErrorServidor, Exito, Honeypot, Lista, MensajeError, tarjetaFormulario, Texto,
} from "./campos";
import { campo, useEnvio } from "./useEnvio";

export type ParadaFormulario = DatosFormato & {
  id: number;
  ciudad: string;
  fechaInicio: Date;
  fechaFin: Date;
  estado: { nombre: string; slug: string };
  sede: { nombre: string } | null;
};

type Categoria = { codigo: string; nombre: string };

const opciones = (valores: readonly string[]) => valores.map((v) => ({ valor: v, etiqueta: v }));

export function FormInscripcion({
  paradas,
  categorias,
  estadoInicial,
}: {
  paradas: ParadaFormulario[];
  categorias: Categoria[];
  estadoInicial?: string;
}) {
  const inicial = paradas.find((p) => p.estado.slug === estadoInicial);
  const [edicionId, setEdicionId] = useState(inicial ? String(inicial.id) : "");
  const [filas, setFilas] = useState<number[]>([]);
  const [siguiente, setSiguiente] = useState(0);
  const parada = paradas.find((p) => String(p.id) === edicionId);

  const { errores, estado, respuesta, onSubmit } = useEnvio(
    () => esquemaPreinscripcion(parada),
    (f) => ({
      empresa: campo(f, "empresa"),
      marca: campo(f, "marca"),
      sector: campo(f, "sector"),
      edicionId: campo(f, "edicionId"),
      categorias: f.getAll("categorias"),
      contacto: campo(f, "contacto"),
      cargo: campo(f, "cargo"),
      whatsapp: campo(f, "whatsapp"),
      correo: campo(f, "correo"),
      comoSupo: campo(f, "comoSupo"),
      aceptaContacto: f.get("aceptaContacto") === "on",
      // Las filas sin nombre ni cédula no cuentan.
      jugadores: filas
        .map((n) => ({
          nombre: campo(f, `jugador-${n}-nombre`),
          cedula: campo(f, `jugador-${n}-cedula`),
          categoria: campo(f, `jugador-${n}-categoria`),
          posicion: campo(f, `jugador-${n}-posicion`),
        }))
        .filter((j) => j.nombre.trim() || j.cedula.trim()),
    }),
    preinscribir,
  );

  if (estado === "listo") {
    return (
      <Exito titulo="Listo. Tu equipo quedó inscrito.">
        <p className="t-texto text-texto">
          Te escribimos por WhatsApp en menos de 24 horas para confirmar la categoría y
          coordinar el pago. Si quieres adelantar, escríbenos tú.
        </p>
        <Boton href={WHATSAPP_URL}>Escribir por WhatsApp</Boton>
      </Exito>
    );
  }

  const opcionesCategoria = categorias.map((c) => ({ valor: c.codigo, etiqueta: c.nombre }));

  return (
    <div className="flex flex-col gap-6">
    <form noValidate onSubmit={onSubmit} className={tarjetaFormulario}>
      <Honeypot />
      <div className="grid gap-5 sm:grid-cols-2">
        <Texto etiqueta="Nombre de tu empresa" nombre="empresa" autoComplete="organization" placeholder={PH.empresa} error={errores.empresa} />
        <Texto
          etiqueta="Marca con la que van a jugar"
          nombre="marca"
          placeholder={PH.marca}
          ayuda="Si juegan con otra marca, pónganla aquí. Ejemplo: Regional juega como Cardenal Ultra"
          error={errores.marca}
        />
        <Lista etiqueta="Sector" nombre="sector" vacio="Elige el sector de tu empresa" opciones={opciones(SECTORES)} error={errores.sector} />
        <Lista
          etiqueta="Edición a participar"
          nombre="edicionId"
          vacio="Elige la edición donde quieren jugar"
          value={edicionId}
          onChange={(e) => setEdicionId(e.target.value)}
          opciones={paradas.map((p) => ({
            valor: String(p.id),
            etiqueta: etiquetaEdicion(p),
          }))}
          error={errores.edicionId}
        />
      </div>

      {parada && (
        <p className="rounded-lg bg-gris p-4 text-sm font-semibold text-texto">
          {CALENDARIO_FORMATO[parada.formato].nombre}: {microcopyInscripcion(parada)}
        </p>
      )}

      <Casillas
        etiqueta="Categorías"
        nombre="categorias"
        ayuda="Pueden inscribir de una a cuatro: 7.ª, 6.ª, Suma 11 y Master 45"
        opciones={opcionesCategoria}
        error={errores.categorias}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <Texto etiqueta="Tu nombre" nombre="contacto" autoComplete="name" placeholder={PH.tuNombre} error={errores.contacto} />
        <Texto etiqueta="Cargo" nombre="cargo" autoComplete="organization-title" placeholder={PH.cargo} error={errores.cargo} />
        <Texto etiqueta="WhatsApp" nombre="whatsapp" filtro="telefono" autoComplete="tel" placeholder={PH.whatsapp} ayuda="Por aquí te escribimos" error={errores.whatsapp} />
        <Texto etiqueta="Correo" nombre="correo" type="email" autoComplete="email" placeholder={PH.correo} error={errores.correo} />
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">Jugadores</legend>
        <p className="mb-3 text-[13px] text-texto/80">
          Si todavía no tienen el equipo completo, déjalo en blanco y lo vemos después
        </p>
        <ol className="flex flex-col gap-4">
          {filas.map((n, i) => {
            const e = (c: string) => errores[`jugadores.${i}.${c}`];
            return (
              <li key={n} className="grid gap-3 rounded-lg bg-gris p-4 sm:grid-cols-2">
                <Texto etiqueta="Nombre y apellido" nombre={`jugador-${n}-nombre`} placeholder={PH.jugadorNombre} error={e("nombre")} />
                <Texto etiqueta="Cédula" nombre={`jugador-${n}-cedula`} filtro="cedula" placeholder={PH.cedula} ayuda="Solo números. Si no eres venezolano, escribe E al inicio" error={e("cedula")} />
                <Lista etiqueta="Categoría" nombre={`jugador-${n}-categoria`} vacio="Elige su categoría" opciones={opcionesCategoria} error={e("categoria")} />
                <Lista etiqueta="Posición" nombre={`jugador-${n}-posicion`} vacio="Elige su posición" opciones={[...POSICIONES]} error={e("posicion")} />
                <button type="button" onClick={() => setFilas(filas.filter((x) => x !== n))} className="justify-self-start text-sm font-bold text-real underline sm:col-span-2">
                  Quitar jugador {i + 1}
                </button>
              </li>
            );
          })}
        </ol>
        <Boton
          variante="contorno"
          className="mt-3"
          onClick={() => {
            setFilas([...filas, siguiente]);
            setSiguiente(siguiente + 1);
          }}
        >
          Agregar jugador
        </Boton>
        <MensajeError nombre="jugadores" mensaje={errores.jugadores} />
      </fieldset>

      <Lista etiqueta="¿Cómo supiste de la LEP?" nombre="comoSupo" vacio="Cuéntanos cómo nos conociste" opciones={opciones(COMO_SUPO)} error={errores.comoSupo} />
      <Aceptacion etiqueta="Acepto que me contacten por WhatsApp o correo" nombre="aceptaContacto" error={errores.aceptaContacto} />

      {estado === "fallo" && <ErrorServidor />}
      <Boton type="submit" disabled={estado === "enviando"} className="w-full">
        Enviar inscripción
      </Boton>
      <p className="text-center text-[13px] text-texto/80">
        Usamos tus datos para inscribir a tu equipo y contactarte. No los compartimos con nadie más.
      </p>
    </form>
    {respuesta?.codigo && respuesta.mensaje && (
      <div role="alert" className="flex flex-col gap-4 rounded-lg bg-gris p-4">
        <p className="text-sm font-semibold text-texto">{respuesta.mensaje}</p>
        {parada && respuesta.codigo !== "LIMITE" && (
          <AvisoApertura
            estado={parada.estado.slug}
            ciudad={parada.ciudad}
            cerrada={false}
          />
        )}
      </div>
    )}
    </div>
  );
}
