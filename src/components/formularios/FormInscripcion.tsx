"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type * as z from "zod";
import { INSTAGRAM_JUGADOR, LOGO_VECTORIZADO, MAX_JUGADORES } from "@/lib/constantes";
import { WHATSAPP_URL } from "@/lib/contacto";
import { CALENDARIO_FORMATO, microcopyInscripcion, etiquetaEdicion, type DatosFormato } from "@/lib/formato";
import { NIVELES_CATEGORIA_PADEL } from "@/lib/equipo/preinscripcion";
import { PH } from "@/lib/placeholders";
import { esquemaPreinscripcionV2 } from "@/lib/schemas";
import { preinscribir } from "@/server/actions/inscripcion";
import { subirLogoMiEquipo } from "@/server/actions/mi-inscripcion";
import { Boton } from "../Boton";
import { AvisoApertura } from "./AvisoApertura";
import { CredencialesInscripcion } from "./CredencialesInscripcion";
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
  numero: number;
  fechaInicio: Date;
  fechaFin: Date;
  situacion: "PROXIMAMENTE" | "INSCRIPCIONES_ABIERTAS" | "INSCRIPCIONES_CERRADAS" | "EN_JUEGO" | "FINALIZADA";
  estado: { nombre: string; slug: string };
  sede: { nombre: string } | null;
};

type Categoria = { codigo: string; nombre: string };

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
  const [avisoLogo, setAvisoLogo] = useState("");
  const [capitanEsDelegado, setCapitanEsDelegado] = useState(false);
  const [borradorRetomado, setBorradorRetomado] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [pendiente, setPendiente] = useState<BorradorInscripcion | null>(null);
  const restaurado = useRef(false);

  useEffect(() => {
    const b = leerBorrador();
    if (!b) return;
    setPendiente(b);
    setFilas(b.filas);
    setSiguiente(b.siguiente);
    if (typeof b.campos.edicionId === "string" && b.campos.edicionId) {
      setEdicionId(b.campos.edicionId);
    }
    setCapitanEsDelegado(b.campos.capitanEsDelegado === true);
    setBorradorRetomado(true);
  }, []);

  // Vuelve a poner lo escrito cuando ya están dibujados los campos del borrador (filas de jugadores, capitán).
  // Se aplica una sola vez: después, lo que la persona escriba manda.
  useEffect(() => {
    const form = formRef.current;
    if (!pendiente || !form || restaurado.current) return;
    if (pendiente.filas.some((n) => !form.elements.namedItem(`jugador-${n}-nombre`))) return;
    if (!pendiente.campos.capitanEsDelegado === capitanEsDelegado) return;
    for (const el of Array.from(form.elements)) {
      if (
        !(el instanceof HTMLInputElement) &&
        !(el instanceof HTMLSelectElement) &&
        !(el instanceof HTMLTextAreaElement)
      ) {
        continue;
      }
      if (!el.name || !(el.name in pendiente.campos) || (el instanceof HTMLInputElement && el.type === "file")) {
        continue;
      }
      const val = pendiente.campos[el.name];
      if (el instanceof HTMLInputElement && el.type === "checkbox") continue; // los controla React
      if (typeof val === "string") el.value = val;
    }
    restaurado.current = true;
  }, [pendiente, filas, capitanEsDelegado]);

  function guardarAhora(filasActuales = filas, sigActual = siguiente) {
    const form = formRef.current;
    if (!form) return;
    guardarBorrador(serializarFormulario(form, filasActuales, sigActual));
    setGuardado(true);
  }

  function reiniciarBorrador() {
    limpiarBorrador();
    setPendiente(null);
    setBorradorRetomado(false);
    setGuardado(false);
    setFilas([]);
    setSiguiente(0);
    setCapitanEsDelegado(false);
    setEdicionId(inicial ? String(inicial.id) : "");
    formRef.current?.reset();
  }

  /**
   * Primero se guarda la inscripción (que abre la sesión del equipo) y después se sube el logo con esa
   * sesión: así no hay una subida pública de archivos y no se guarda nada si la inscripción falla.
   */
  async function enviarConLogo(datos: Record<string, unknown>) {
    const res = await preinscribir(datos);
    setAvisoLogo("");
    const archivo = (formRef.current?.elements.namedItem("logo") as HTMLInputElement | null)?.files?.[0];
    if (res.ok && archivo) {
      if (!res.sesionIniciada) {
        setAvisoLogo("El logo no se subió porque hay otra sesión abierta en este navegador. Súbelo desde el panel del equipo.");
      } else {
        try {
          const fd = new FormData();
          fd.set("logo", archivo);
          const r = await subirLogoMiEquipo(fd);
          if (!r.ok) setAvisoLogo(`No pudimos subir el logo: ${r.mensaje ?? "inténtalo de nuevo"}. Súbelo desde tu panel.`);
        } catch {
          setAvisoLogo("No pudimos subir el logo. Súbelo desde tu panel.");
        }
      }
    }
    return res;
  }

  const { errores, estado, respuesta, exito, onSubmit } = useEnvio(
    () => esquemaPreinscripcionV2() as z.ZodType,
    (f) => ({
      ...leerPlanilla(f),
      empresa: campo(f, "empresa"),
      marca: campo(f, "marca"),
      instagramEmpresa: campo(f, "instagramEmpresa"),
      edicionId: campo(f, "edicionId"),
      categorias: f.getAll("categorias").filter(Boolean),
      aceptaContacto: f.get("aceptaContacto") === "on",
      // Las filas sin nombre ni cédula no cuentan.
      jugadores: filas
        .map((n) => ({
          nombre: campo(f, `jugador-${n}-nombre`),
          cedula: campo(f, `jugador-${n}-cedula`),
          categoria: campo(f, "categorias"),
          fechaNacimiento: campo(f, `jugador-${n}-nacimiento`),
          categoriaFederacion: campo(f, `jugador-${n}-categoriaFederacion`) || null,
          celular: campo(f, `jugador-${n}-celular`),
          instagram: campo(f, `jugador-${n}-instagram`),
        }))
        .filter((j) => j.nombre.trim() || j.cedula.trim()),
    }),
    enviarConLogo,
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

  if (estado === "listo" && exito?.credenciales) {
    return (
      <CredencialesInscripcion
        equipo={exito.credenciales.equipo}
        categoria={exito.credenciales.categoria}
        usuario={exito.credenciales.usuario}
        clave={exito.credenciales.clave}
        sesionIniciada={Boolean(exito.sesionIniciada)}
        avisoLogo={avisoLogo}
      />
    );
  }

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

  /** Si el capitán es el delegado, lo que falte del capitán se marca en los campos del delegado (los únicos visibles). */
  const errDelegado = (k: "Nombre" | "Correo" | "Telefono") =>
    errores[`delegado${k}`] ?? (capitanEsDelegado ? errores[`capitan${k}`] : undefined);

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
        <div role="status" className="rounded-lg bg-gris p-3 text-sm font-semibold text-texto">
          Retomaste tu borrador guardado en este navegador. Por seguridad no guardamos la cédula, la fecha de
          nacimiento ni el RIF: vuelve a llenarlos antes de enviar.
        </div>
      )}
      <Honeypot />
      <p className="rounded-lg bg-gris p-4 text-sm font-semibold text-texto">
        Para enviar solo necesitamos la empresa, el equipo, la categoría y los datos del capitán. El resto lo puedes
        completar después desde tu panel, pero te recomendamos llenar todo ahora para que aprobemos tu inscripción más rápido.
      </p>
      {/* El borrador queda en este navegador, sin cédula ni fecha de nacimiento. TODO(back): guardarBorradorInscripcion en el servidor. */}
      <div className="-mb-2 flex min-h-11 flex-wrap items-center justify-end gap-x-4 text-xs font-semibold text-texto/60">
        <span aria-live="polite">{guardado || borradorRetomado ? "Borrador guardado en este navegador por 7 días" : ""}</span>
        {(guardado || borradorRetomado) && (
          <button type="button" onClick={reiniciarBorrador} className="min-h-11 font-bold text-real underline">
            Borrar borrador
          </button>
        )}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Texto etiqueta="Nombre de tu empresa" nombre="empresa" autoComplete="organization" placeholder={PH.empresa} error={errores.empresa} />
        <Texto
          etiqueta="Nombre del equipo"
          nombre="marca"
          placeholder={PH.marca}
          ayuda="Puede ser distinto al de la empresa. Ejemplo: la empresa Regional juega como Cardenal Ultra"
          error={errores.marca}
        />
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
        etiqueta="Categoría inscrita"
        nombre="categorias"
        vacio="Elige la categoría"
        opciones={opcionesCategoria}
        ayuda="Un formulario por categoría. Si inscriben más de un equipo, llenen un formulario por cada uno."
        error={errores.categorias}
      />

      <Texto etiqueta="Instagram del equipo" nombre="instagramEmpresa" placeholder={PH.instagram} ayuda="Algunos equipos no usan el mismo nombre que su empresa" error={errores.instagramEmpresa} />
      <div>
        <label htmlFor="logo" className="mb-1.5 block text-sm font-bold">Logo de la empresa</label>
        <input
          id="logo" name="logo" type="file" accept={LOGO_VECTORIZADO.extensiones.join(",")}
          aria-invalid={errorLogo ? true : undefined} aria-describedby="logo-ayuda logo-error"
          className="min-h-13 w-full rounded-lg border border-marino/15 bg-blanco p-3 text-base aria-invalid:border-error"
        />
        <p id="logo-ayuda" className="mt-1.5 text-[13px] text-texto/80">
          Sube el logo de tu empresa, de preferencia en PDF, o en PNG, JPG o WebP de buena calidad (hasta {LOGO_VECTORIZADO.maxMB} MB). Lo usamos para el backing, y así se ve nítido en grande.
        </p>
        {/* El logo se sube justo después de guardar la inscripción (ver `enviarConLogo`). TODO(decisión: formatos): la guía pide vectorizado (AI, EPS, SVG). */}
        {errorLogo && <p id="logo-error" className="mt-1.5 text-[13px] font-semibold text-error">{errorLogo}</p>}
      </div>

      <p className="rounded-lg bg-gris p-4 text-sm font-semibold text-texto">Fecha: {fechaHoy()}</p>

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-1.5 text-sm font-bold">Delegado de los equipos</legend>
        <p className="text-[13px] text-texto/80 sm:col-span-2">
          Representa a la empresa en el torneo, puede ser el mismo capitán y es el interlocutor oficial con la LEP.
        </p>
        <div className="sm:col-span-2">
          <Texto etiqueta="Nombre y apellido" nombre="delegadoNombre" autoComplete="off" placeholder={PH.tuNombre} error={errDelegado("Nombre")} />
        </div>
        <Texto etiqueta="Correo" nombre="delegadoCorreo" type="email" autoComplete="off" placeholder={PH.correo} error={errDelegado("Correo")} />
        <Texto etiqueta="Celular" nombre="delegadoTelefono" filtro="telefono" autoComplete="off" placeholder={PH.whatsapp} error={errDelegado("Telefono")} />
        <Texto etiqueta="Cargo" nombre="delegadoCargo" autoComplete="off" placeholder={PH.cargo} error={errores.delegadoCargo} />
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-1.5 text-sm font-bold">Capitán del equipo</legend>
        <label className="flex min-h-11 items-center gap-3 text-sm font-semibold sm:col-span-2">
          <input
            type="checkbox"
            name="capitanEsDelegado"
            checked={capitanEsDelegado}
            onChange={(e) => setCapitanEsDelegado(e.target.checked)}
            className="h-5 w-5"
          />
          El capitán es el mismo delegado
        </label>
        {!capitanEsDelegado && (
          <>
            <div className="sm:col-span-2">
              <Texto etiqueta="Nombre y apellido" nombre="capitanNombre" autoComplete="name" placeholder={PH.tuNombre} error={errores.capitanNombre ?? errores.contacto} />
            </div>
            <Texto etiqueta="Correo" nombre="capitanCorreo" type="email" autoComplete="email" placeholder={PH.correo} error={errores.capitanCorreo ?? errores.correo} />
            <Texto etiqueta="Celular" nombre="capitanTelefono" filtro="telefono" autoComplete="tel" placeholder={PH.whatsapp} ayuda="Por aquí te escribimos" error={errores.capitanTelefono ?? errores.whatsapp} />
            <Texto etiqueta="Cargo" nombre="cargo" autoComplete="organization-title" placeholder={PH.cargo} error={errores.cargo} />
          </>
        )}
      </fieldset>

      {/* TODO(decisión: planilla vs guía): confirmar con Tony. Los campos son los de la planilla oficial. */}
      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-1.5 text-sm font-bold">Datos de facturación</legend>
        <div className="sm:col-span-2">
          <Texto etiqueta="Nombre / razón social" nombre="facturacionRazonSocial" autoComplete="off" placeholder="Inversiones Acme, C.A." error={errores.facturacionRazonSocial} />
        </div>
        <Texto etiqueta="RIF" nombre="facturacionRif" autoComplete="off" placeholder="J-12345678-9" error={errores.facturacionRif} />
        <Texto etiqueta="Persona admin de contacto" nombre="facturacionNombre" autoComplete="off" placeholder={PH.tuNombre} error={errores.facturacionNombre} />
        <div className="sm:col-span-2">
          <Texto etiqueta="Dirección" nombre="facturacionDireccion" autoComplete="off" placeholder="Av. Principal, edificio Acme, piso 2, Caracas" error={errores.facturacionDireccion} />
        </div>
      </fieldset>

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
                <div className="sm:col-span-2">
                  <Texto etiqueta={`Jugador ${i + 1}: nombre y apellidos`} nombre={`jugador-${n}-nombre`} placeholder={PH.jugadorNombre} error={e("nombre")} />
                </div>
                <Texto etiqueta="Cédula" nombre={`jugador-${n}-cedula`} filtro="cedula" placeholder={PH.cedula} ayuda="Solo números. Si no eres venezolano, escribe E al inicio" error={e("cedula")} />
                <Texto etiqueta="Fecha de nacimiento" nombre={`jugador-${n}-nacimiento`} type="date" autoComplete="off" error={e("fechaNacimiento")} />
                <Texto etiqueta="Número de contacto / móvil" nombre={`jugador-${n}-celular`} filtro="telefono" autoComplete="off" placeholder={PH.whatsapp} error={e("celular")} />
                <Lista
                  etiqueta="Categoría de federación"
                  nombre={`jugador-${n}-categoriaFederacion`}
                  vacio="Elige la categoría"
                  opciones={NIVELES_CATEGORIA_PADEL.map((c) => ({ valor: c.valor, etiqueta: c.etiqueta }))}
                  error={e("categoriaFederacion")}
                />
                {INSTAGRAM_JUGADOR && <Texto etiqueta="Instagram" nombre={`jugador-${n}-instagram`} placeholder={PH.instagram} error={e("instagram")} />}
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

/** Aviso arriba del botón mientras falte algo; los campos vacíos quedan marcados en rojo. */
function ResumenFaltantes({ errores }: { errores: Record<string, string> }) {
  if (Object.keys(errores).length === 0) return null;
  return (
    <div role="alert" className="rounded-lg border border-error bg-error/5 p-4 text-sm font-semibold text-error">
      Completa los datos marcados en rojo para enviar tu inscripción.
    </div>
  );
}

/**
 * Delegado, capitán y facturación, tal como los pide la planilla. El capitán es el contacto principal
 * de la inscripción: sus datos van también como `contacto`, `whatsapp` y `correo`. Si «el capitán es el
 * mismo delegado», se copian los datos del delegado y no se vuelven a pedir.
 */
function leerPlanilla(f: FormData) {
  const mismo = f.get("capitanEsDelegado") === "on";
  const delegadoCargo = campo(f, "delegadoCargo");
  const delegado = {
    nombre: campo(f, "delegadoNombre"),
    correo: campo(f, "delegadoCorreo"),
    telefono: campo(f, "delegadoTelefono"),
  };
  const capitan = mismo
    ? delegado
    : { nombre: campo(f, "capitanNombre"), correo: campo(f, "capitanCorreo"), telefono: campo(f, "capitanTelefono") };
  return {
    facturacionRazonSocial: campo(f, "facturacionRazonSocial"),
    facturacionRif: campo(f, "facturacionRif"),
    facturacionDireccion: campo(f, "facturacionDireccion"),
    facturacionNombre: campo(f, "facturacionNombre"),
    delegadoNombre: delegado.nombre,
    delegadoCorreo: delegado.correo,
    delegadoTelefono: delegado.telefono,
    delegadoCargo,
    cargo: mismo ? delegadoCargo : campo(f, "cargo"),
    delegadoEsCapitan: mismo,
    capitanNombre: capitan.nombre,
    capitanCorreo: capitan.correo,
    capitanTelefono: capitan.telefono,
    contacto: capitan.nombre,
    whatsapp: capitan.telefono,
    correo: capitan.correo,
  };
}

const fechaHoy = () => new Intl.DateTimeFormat("es-VE", { dateStyle: "long", timeZone: "America/Caracas" }).format(new Date());

/** Devuelve el problema del logo, o vacío si está bien (es opcional). Reglas en LOGO_VECTORIZADO. */
export function revisarLogo(archivo?: File | null) {
  if (!archivo) return LOGO_VECTORIZADO.obligatorio ? "Sube el logo de tu empresa en formato vectorizado" : "";
  const ext = `.${archivo.name.split(".").pop()?.toLowerCase() ?? ""}`;
  if (!(LOGO_VECTORIZADO.extensiones as readonly string[]).includes(ext)) {
    return `El logo debe ser vectorizado: ${LOGO_VECTORIZADO.extensiones.join(", ")}`;
  }
  if (archivo.size > LOGO_VECTORIZADO.maxMB * 1024 * 1024) return `El logo pesa más de ${LOGO_VECTORIZADO.maxMB} MB`;
  return "";
}
