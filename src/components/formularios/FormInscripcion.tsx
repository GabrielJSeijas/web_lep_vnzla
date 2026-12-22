"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type * as z from "zod";
import { COMO_SUPO, INSTAGRAM_JUGADOR, LOGO_VECTORIZADO, MAX_JUGADORES, SECTORES } from "@/lib/constantes";
import { WHATSAPP_URL } from "@/lib/contacto";
import { CALENDARIO_FORMATO, microcopyInscripcion, etiquetaEdicion, type DatosFormato } from "@/lib/formato";
import { PH } from "@/lib/placeholders";
import { esquemaPreinscripcionV2 } from "@/lib/schemas";
import { preinscribir } from "@/server/actions/inscripcion";
import { Boton } from "../Boton";
import { AvisoApertura } from "./AvisoApertura";
import {
  guardarBorrador,
  leerBorrador,
  limpiarBorrador,
  serializarFormulario,
  type BorradorInscripcion,
} from "./borrador-inscripcion";
import {
  Aceptacion, ErrorServidor, Exito, Honeypot, Lista, MensajeError, tarjetaFormulario, Texto,
} from "./campos";
import { campo, useEnvio } from "./useEnvio";

export type ParadaFormulario = DatosFormato & {
  id: number;
  ciudad: string;
  fechaInicio: Date;
  fechaFin: Date;
  situacion: "PROXIMAMENTE" | "INSCRIPCIONES_ABIERTAS" | "EN_JUEGO" | "FINALIZADA";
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
  const inicial = paradas.find((p) => p.estado.slug === estadoInicial && p.situacion === "INSCRIPCIONES_ABIERTAS");
  const [edicionId, setEdicionId] = useState(inicial ? String(inicial.id) : "");
  const [filas, setFilas] = useState<number[]>([]);
  const [siguiente, setSiguiente] = useState(0);
  const parada = paradas.find((p) => String(p.id) === edicionId);

  const [errorLogo, setErrorLogo] = useState("");
  const [borradorRetomado, setBorradorRetomado] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const pendienteRestaurar = useRef<BorradorInscripcion | null>(null);

  useEffect(() => {
    const b = leerBorrador();
    if (!b) return;
    pendienteRestaurar.current = b;
    setFilas(b.filas);
    setSiguiente(b.siguiente);
    if (typeof b.campos.edicionId === "string" && b.campos.edicionId) {
      setEdicionId(b.campos.edicionId);
    }
    setBorradorRetomado(true);
  }, []);

  useEffect(() => {
    const b = pendienteRestaurar.current;
    const form = formRef.current;
    if (!b || !form) return;
    const frame = requestAnimationFrame(() => {
      for (const el of Array.from(form.elements)) {
        if (
          !(el instanceof HTMLInputElement) &&
          !(el instanceof HTMLSelectElement) &&
          !(el instanceof HTMLTextAreaElement)
        ) {
          continue;
        }
        if (!el.name || !(el.name in b.campos) || (el instanceof HTMLInputElement && el.type === "file")) {
          continue;
        }
        const val = b.campos[el.name];
        if (el instanceof HTMLInputElement && el.type === "checkbox") {
          el.checked = Boolean(val);
        } else if (typeof val === "string") {
          el.value = val;
        }
      }
      pendienteRestaurar.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [filas]);

  function guardarAhora(filasActuales = filas, sigActual = siguiente) {
    const form = formRef.current;
    if (!form) return;
    guardarBorrador(serializarFormulario(form, filasActuales, sigActual));
  }

  function reiniciarBorrador() {
    limpiarBorrador();
    pendienteRestaurar.current = null;
    setBorradorRetomado(false);
    setFilas([]);
    setSiguiente(0);
    setEdicionId(inicial ? String(inicial.id) : "");
    formRef.current?.reset();
  }

  const { errores, estado, respuesta, onSubmit } = useEnvio(
    () => esquemaPreinscripcionV2() as z.ZodType,
    (f) => ({
      ...leerPlanillaNueva(f),
      empresa: campo(f, "empresa"),
      marca: campo(f, "marca"),
      sector: campo(f, "sector"),
      edicionId: campo(f, "edicionId"),
      categorias: f.getAll("categorias").filter(Boolean),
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
          apellido: campo(f, `jugador-${n}-apellido`),
          cedula: campo(f, `jugador-${n}-cedula`),
          categoria: campo(f, "categorias"),
          fechaNacimiento: campo(f, `jugador-${n}-nacimiento`),
          celular: campo(f, `jugador-${n}-celular`),
          correo: campo(f, `jugador-${n}-correo`),
          instagram: campo(f, `jugador-${n}-instagram`),
        }))
        .filter((j) => j.nombre.trim() || j.cedula.trim()),
    }),
    preinscribir,
  );

  /** El logo se revisa aparte: un archivo no viaja en el objeto que valida el esquema. */
  function alEnviar(e: FormEvent<HTMLFormElement>) {
    const archivo = (e.currentTarget.elements.namedItem("logo") as HTMLInputElement | null)?.files?.[0];
    const problema = revisarLogo(archivo);
    setErrorLogo(problema);
    if (problema) {
      e.preventDefault();
      requestAnimationFrame(() => document.getElementById("logo")?.focus());
      return;
    }
    return onSubmit(e);
  }

  useEffect(() => {
    if (estado === "listo") {
      limpiarBorrador();
    }
  }, [estado]);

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
    <form
      ref={formRef}
      noValidate
      onSubmit={alEnviar}
      onInput={() => guardarAhora()}
      onChange={() => guardarAhora()}
      className={tarjetaFormulario}
    >
      {borradorRetomado && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-gris p-3 text-sm font-semibold text-texto">
          <span>Retomaste tu borrador guardado en este navegador.</span>
          <button type="button" onClick={reiniciarBorrador} className="font-bold text-real underline">
            Empezar de cero
          </button>
        </div>
      )}
      <Honeypot />
      <div className="grid gap-5 sm:grid-cols-2">
        <Texto etiqueta="Nombre de tu empresa" nombre="empresa" autoComplete="organization" placeholder={PH.empresa} error={errores.empresa} />
        <Texto
          etiqueta="Nombre del equipo"
          nombre="marca"
          placeholder={PH.marca}
          ayuda="Puede ser distinto al de la empresa. Ejemplo: la empresa Regional juega como Cardenal Ultra"
          error={errores.marca}
        />
        <Lista etiqueta="Sector" nombre="sector" vacio="Elige el sector de tu empresa" opciones={opciones(SECTORES)} error={errores.sector} />
        <Lista
          etiqueta="Edición a participar"
          nombre="edicionId"
          vacio="Elige la edición donde quieren jugar"
          value={edicionId}
          onChange={(e) => setEdicionId(e.target.value)}
          opciones={paradas.map((p) => {
            const abierta = p.situacion === "INSCRIPCIONES_ABIERTAS";
            const nota = p.situacion === "PROXIMAMENTE" ? " (Próximamente)" : p.situacion === "EN_JUEGO" ? " (En juego)" : "";
            return {
              valor: String(p.id),
              etiqueta: `${etiquetaEdicion(p)}${nota}`,
              deshabilitada: !abierta,
            };
          })}
          error={errores.edicionId}
        />
      </div>

      {parada && (
        <p className="rounded-lg bg-gris p-4 text-sm font-semibold text-texto">
          {CALENDARIO_FORMATO[parada.formato].nombre}: {microcopyInscripcion(parada)}
        </p>
      )}

      <Lista
        etiqueta="Categoría del equipo"
        nombre="categorias"
        vacio="Elige la categoría"
        opciones={opcionesCategoria}
        ayuda="Un formulario por categoría. Si inscriben más de un equipo, llenen un formulario por cada uno."
        error={errores.categorias}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <Texto etiqueta="Tu nombre" nombre="contacto" autoComplete="name" placeholder={PH.tuNombre} error={errores.contacto} />
        <Texto etiqueta="Cargo" nombre="cargo" autoComplete="organization-title" placeholder={PH.cargo} error={errores.cargo} />
        <Texto etiqueta="WhatsApp" nombre="whatsapp" filtro="telefono" autoComplete="tel" placeholder={PH.whatsapp} ayuda="Por aquí te escribimos" error={errores.whatsapp} />
        <Texto etiqueta="Correo" nombre="correo" type="email" autoComplete="email" placeholder={PH.correo} error={errores.correo} />
      </div>

      <PlanillaNueva errores={errores} errorLogo={errorLogo} />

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
                <Texto etiqueta="Nombre" nombre={`jugador-${n}-nombre`} placeholder={PH.nombreJugador} error={e("nombre")} />
                <Texto etiqueta="Apellido" nombre={`jugador-${n}-apellido`} placeholder={PH.apellidoJugador} error={e("apellido")} />
                <Texto etiqueta="Cédula" nombre={`jugador-${n}-cedula`} filtro="cedula" placeholder={PH.cedula} ayuda="Solo números. Si no eres venezolano, escribe E al inicio" error={e("cedula")} />
                <Texto etiqueta="Fecha de nacimiento" nombre={`jugador-${n}-nacimiento`} type="date" autoComplete="off" error={e("fechaNacimiento")} />
                <Texto etiqueta="Celular" nombre={`jugador-${n}-celular`} filtro="telefono" autoComplete="off" placeholder={PH.whatsapp} error={e("celular")} />
                <Texto etiqueta="Correo" nombre={`jugador-${n}-correo`} type="email" autoComplete="off" placeholder={PH.correo} error={e("correo")} />
                {INSTAGRAM_JUGADOR && <Texto etiqueta="Instagram (opcional)" nombre={`jugador-${n}-instagram`} placeholder={PH.instagram} error={e("instagram")} />}
                <button type="button" onClick={() => setFilas(filas.filter((x) => x !== n))} className="justify-self-start text-sm font-bold text-real underline sm:col-span-2">
                  Quitar jugador {i + 1}
                </button>
              </li>
            );
          })}
        </ol>
        {filas.length >= MAX_JUGADORES ? (
          <p className="mt-3 text-sm font-semibold text-texto">Llegaste al máximo de {MAX_JUGADORES} jugadores por equipo.</p>
        ) : (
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
        )}
        <MensajeError nombre="jugadores" mensaje={errores.jugadores} />
      </fieldset>

      <Lista etiqueta="¿Cómo supiste de la LEP?" nombre="comoSupo" vacio="Cuéntanos cómo nos conociste" opciones={opciones(COMO_SUPO)} error={errores.comoSupo} />
      <Aceptacion etiqueta="Acepto que me contacten por WhatsApp o correo" nombre="aceptaContacto" error={errores.aceptaContacto} />

      <ResumenFaltantes errores={errores} />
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

/** Aviso en rojo con todo lo que falta, para no buscar campo por campo. No borra nada de lo escrito. */
function ResumenFaltantes({ errores }: { errores: Record<string, string> }) {
  const mensajes = [...new Set(Object.values(errores))];
  if (mensajes.length === 0) return null;
  return (
    <div role="alert" className="rounded-lg border border-error bg-error/5 p-4 text-sm font-semibold text-error">
      <p>Falta completar esto antes de enviar:</p>
      <ul className="mt-1 list-disc pl-5">
        {mensajes.slice(0, 8).map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      {mensajes.length > 8 && <p className="mt-1">Y {mensajes.length - 8} más.</p>}
    </div>
  );
}

function leerPlanillaNueva(f: FormData) {
  const mismo = f.get("delegadoEsCapitan") === "on";
  const datos = Object.fromEntries(
    [
      "facturacionRazonSocial", "facturacionRif", "facturacionDireccion",
      "facturacionNombre", "facturacionApellido", "facturacionTelefono",
      "capitanNombre", "capitanCorreo", "capitanTelefono",
      "delegadoNombre", "delegadoCorreo", "delegadoTelefono", "instagramEmpresa",
    ].map((n) => [n, campo(f, n)]),
  );
  // Si el delegado es el capitán, sus datos se copian y no se vuelven a pedir.
  return mismo
    ? { ...datos, delegadoEsCapitan: true, capitanNombre: datos.delegadoNombre, capitanCorreo: datos.delegadoCorreo, capitanTelefono: datos.delegadoTelefono }
    : datos;
}

const fechaHoy = () => new Intl.DateTimeFormat("es-VE", { dateStyle: "long", timeZone: "America/Caracas" }).format(new Date());

/** Devuelve el problema del logo, o vacío si está bien. Reglas en LOGO_VECTORIZADO. */
export function revisarLogo(archivo?: File | null) {
  if (!archivo) return LOGO_VECTORIZADO.obligatorio ? "Sube el logo de tu empresa en formato vectorizado" : "";
  const ext = `.${archivo.name.split(".").pop()?.toLowerCase() ?? ""}`;
  if (!(LOGO_VECTORIZADO.extensiones as readonly string[]).includes(ext)) {
    return `El logo debe ser vectorizado: ${LOGO_VECTORIZADO.extensiones.join(", ")}`;
  }
  if (archivo.size > LOGO_VECTORIZADO.maxMB * 1024 * 1024) return `El logo pesa más de ${LOGO_VECTORIZADO.maxMB} MB`;
  return "";
}

/** Secciones de la planilla oficial. TODO(dato): D-9, confirmar los campos con la planilla de la LEP. */
function PlanillaNueva({ errores, errorLogo }: { errores: Record<string, string>; errorLogo: string }) {
  const [mismo, setMismo] = useState(false);
  return (
    <>
      <p className="rounded-lg bg-gris p-4 text-sm font-semibold text-texto">Fecha de la inscripción: {fechaHoy()}</p>
      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-1.5 text-sm font-bold">Datos de facturación</legend>
        <Texto etiqueta="Razón social" nombre="facturacionRazonSocial" autoComplete="off" placeholder="Inversiones Acme, C.A." error={errores.facturacionRazonSocial} />
        <Texto etiqueta="RIF" nombre="facturacionRif" autoComplete="off" placeholder="J-12345678-9" error={errores.facturacionRif} />
        <div className="sm:col-span-2">
          <Texto etiqueta="Dirección fiscal" nombre="facturacionDireccion" autoComplete="off" placeholder="Av. Principal, edificio Acme, piso 2, Caracas" error={errores.facturacionDireccion} />
        </div>
      </fieldset>
      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-1.5 text-sm font-bold">Persona administrativa</legend>
        <Texto etiqueta="Nombre" nombre="facturacionNombre" placeholder={PH.nombreJugador} error={errores.facturacionNombre} />
        <Texto etiqueta="Apellido" nombre="facturacionApellido" placeholder={PH.apellidoJugador} error={errores.facturacionApellido} />
        <Texto etiqueta="Teléfono" nombre="facturacionTelefono" filtro="telefono" autoComplete="off" placeholder={PH.whatsapp} error={errores.facturacionTelefono} />
      </fieldset>
      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-1.5 text-sm font-bold">Delegado</legend>
        <Texto etiqueta="Nombre y apellido" nombre="delegadoNombre" placeholder={PH.nombreJugador} error={errores.delegadoNombre} />
        <Texto etiqueta="Celular" nombre="delegadoTelefono" filtro="telefono" autoComplete="off" placeholder={PH.whatsapp} error={errores.delegadoTelefono} />
        <Texto etiqueta="Correo" nombre="delegadoCorreo" type="email" autoComplete="off" placeholder={PH.correo} error={errores.delegadoCorreo} />
        <label className="flex min-h-11 items-center gap-3 text-sm font-semibold sm:col-span-2">
          <input type="checkbox" name="delegadoEsCapitan" checked={mismo} onChange={(e) => setMismo(e.target.checked)} className="h-5 w-5" />
          El delegado es el capitán
        </label>
      </fieldset>
      {!mismo && (
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-1.5 text-sm font-bold">Capitán</legend>
          <Texto etiqueta="Nombre y apellido" nombre="capitanNombre" placeholder={PH.nombreJugador} error={errores.capitanNombre} />
          <Texto etiqueta="Celular" nombre="capitanTelefono" filtro="telefono" autoComplete="off" placeholder={PH.whatsapp} error={errores.capitanTelefono} />
          <Texto etiqueta="Correo" nombre="capitanCorreo" type="email" autoComplete="off" placeholder={PH.correo} error={errores.capitanCorreo} />
        </fieldset>
      )}
      <Texto etiqueta="Instagram de la empresa o equipo" nombre="instagramEmpresa" placeholder={PH.instagram} ayuda="Algunos equipos no usan el mismo nombre que su empresa" error={errores.instagramEmpresa} />
      <div>
        <label htmlFor="logo" className="mb-1.5 block text-sm font-bold">Logo vectorizado en alta resolución</label>
        <input
          id="logo" name="logo" type="file" accept={LOGO_VECTORIZADO.extensiones.join(",")}
          aria-invalid={errorLogo ? true : undefined} aria-describedby="logo-ayuda logo-error"
          className="min-h-13 w-full rounded-lg border border-marino/15 bg-blanco p-3 text-base aria-invalid:border-error"
        />
        <p id="logo-ayuda" className="mt-1.5 text-[13px] text-texto/80">
          Lo usamos para el backing del torneo. Formatos: {LOGO_VECTORIZADO.extensiones.join(", ")}.
        </p>
        {errorLogo && <p id="logo-error" className="mt-1.5 text-[13px] font-semibold text-error">{errorLogo}</p>}
      </div>
    </>
  );
}
