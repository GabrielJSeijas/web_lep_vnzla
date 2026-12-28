"use client";

import type { ChangeEvent, ComponentProps, ReactNode } from "react";
import { WHATSAPP_URL } from "@/lib/contacto";
import { aplicarFiltro, ATRIBUTOS_FILTRO, type Filtro } from "@/lib/filtros";
import { Boton } from "../Boton";
import { useError } from "./contextoErrores";

const control =
  "w-full min-h-13 rounded-lg border border-marino/15 bg-blanco px-4 text-base text-marino placeholder:text-texto/50 aria-invalid:border-error";

type Base = { etiqueta: string; nombre: string; ayuda?: string; error?: string; className?: string };

function Envoltura({
  etiqueta,
  nombre,
  ayuda,
  error,
  className = "",
  children,
}: Base & { children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={nombre} className="mb-1.5 block text-sm font-bold">
        {etiqueta}
      </label>
      {children}
      {ayuda && <p id={`${nombre}-ayuda`} className="mt-1.5 text-[13px] text-texto/80">{ayuda}</p>}
      <MensajeError nombre={nombre} mensaje={error} />
    </div>
  );
}

export function MensajeError({ nombre, mensaje }: { nombre: string; mensaje?: string }) {
  if (!mensaje) return null;
  return (
    <p id={`${nombre}-error`} className="mt-1.5 text-[13px] font-semibold text-error">
      {mensaje}
    </p>
  );
}

const aria = ({ nombre, ayuda, error }: Base) => ({
  id: nombre,
  name: nombre,
  "aria-invalid": error ? true : undefined,
  "aria-describedby":
    [ayuda && `${nombre}-ayuda`, error && `${nombre}-error`].filter(Boolean).join(" ") || undefined,
});

/** Quita del campo lo que no puede ser parte del dato y deja el cursor donde estaba. */
function limpiar(e: ChangeEvent<HTMLInputElement>, filtro: Filtro) {
  const el = e.currentTarget;
  const limpio = aplicarFiltro(filtro, el.value);
  if (limpio === el.value) return;
  const cursor = el.selectionStart ?? limpio.length;
  const quitados = el.value.length - limpio.length;
  el.value = limpio;
  const nuevo = Math.max(0, cursor - quitados);
  el.setSelectionRange?.(nuevo, nuevo);
}

export function Texto({
  etiqueta, nombre, ayuda, error, className, filtro, onChange, ...input
}: Base & ComponentProps<"input"> & { filtro?: Filtro }) {
  const base = { etiqueta, nombre, ayuda, error: useError(nombre, error), className };
  return (
    <Envoltura {...base}>
      <input
        type="text"
        {...(filtro ? ATRIBUTOS_FILTRO[filtro] : {})}
        {...input}
        onChange={(e) => {
          if (filtro) limpiar(e, filtro);
          onChange?.(e);
        }}
        {...aria(base)}
        className={control}
      />
    </Envoltura>
  );
}

/** Casilla de texto sin etiqueta visible (marcadores, jornadas en tablas). Lleva aria-label. */
export function Suelto({
  filtro, onChange, className, ...input
}: ComponentProps<"input"> & { filtro?: Filtro }) {
  return (
    <input
      type="text"
      {...(filtro ? ATRIBUTOS_FILTRO[filtro] : {})}
      {...input}
      onChange={(e) => {
        if (filtro) limpiar(e, filtro);
        onChange?.(e);
      }}
      className={className}
    />
  );
}

export function Lista({
  etiqueta, nombre, ayuda, error, className, opciones, vacio = "Elige una opción", ...select
}: Base & ComponentProps<"select"> & { opciones: { valor: string; etiqueta: string; deshabilitada?: boolean }[]; vacio?: string }) {
  const base = { etiqueta, nombre, ayuda, error: useError(nombre, error), className };
  return (
    <Envoltura {...base}>
      <select defaultValue={select.value === undefined ? "" : undefined} {...select} {...aria(base)} className={control}>
        <option value="">{vacio}</option>
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor} disabled={o.deshabilitada}>{o.etiqueta}</option>
        ))}
      </select>
    </Envoltura>
  );
}

export function AreaTexto({ etiqueta, nombre, ayuda, error, className, ...area }: Base & ComponentProps<"textarea">) {
  const base = { etiqueta, nombre, ayuda, error: useError(nombre, error), className };
  return (
    <Envoltura {...base}>
      <textarea rows={4} {...area} {...aria(base)} className={`${control} py-3`} />
    </Envoltura>
  );
}

/** Grupo de casillas con forma de ficha. */
export function Casillas({
  etiqueta, nombre, ayuda, error: errorPropio, className = "", opciones,
}: Base & { opciones: { valor: string; etiqueta: string }[] }) {
  const error = useError(nombre, errorPropio);
  return (
    <fieldset className={className} aria-describedby={error ? `${nombre}-error` : undefined}>
      <legend className="mb-1.5 text-sm font-bold">{etiqueta}</legend>
      <div className="flex flex-wrap gap-3">
        {opciones.map((o, i) => (
          <label key={o.valor} className="flex min-h-13 cursor-pointer items-center gap-3 rounded-lg border border-marino/15 px-5 text-sm font-bold has-checked:border-real has-checked:bg-gris">
            {/* La primera casilla recibe el foco cuando falta elegir. */}
            <input type="checkbox" name={nombre} value={o.valor} aria-invalid={error && i === 0 ? true : undefined} className="size-4 accent-real" />
            {o.etiqueta}
          </label>
        ))}
      </div>
      {ayuda && <p className="mt-1.5 text-[13px] text-texto/80">{ayuda}</p>}
      <MensajeError nombre={nombre} mensaje={error} />
    </fieldset>
  );
}

export function Aceptacion({ nombre, etiqueta, error: errorPropio }: Base) {
  const error = useError(nombre, errorPropio);
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3 text-[15px] text-texto">
        <input type="checkbox" name={nombre} aria-invalid={error ? true : undefined} className="mt-1 size-4 shrink-0 accent-real" />
        {etiqueta}
      </label>
      <MensajeError nombre={nombre} mensaje={error} />
    </div>
  );
}

export function Honeypot() {
  return (
    <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
      <label>
        Sitio web
        <input type="text" name="sitio_web" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}

export const tarjetaFormulario =
  "relative flex flex-col gap-5 rounded-2xl bg-blanco p-6 text-left text-marino shadow-[0_10px_40px_rgb(22_41_110/0.1)] sm:p-[34px]";

export function Exito({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div role="status" className={`${tarjetaFormulario} items-center text-center!`}>
      <p className="text-xl font-extrabold">{titulo}</p>
      {children}
    </div>
  );
}

export function ErrorServidor() {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-lg bg-error/10 p-4">
      <p className="text-sm font-semibold text-error">
        No pudimos enviar tu formulario. Escríbenos por WhatsApp y lo resolvemos.
      </p>
      <Boton href={WHATSAPP_URL} variante="contorno">Escríbenos por WhatsApp</Boton>
    </div>
  );
}
