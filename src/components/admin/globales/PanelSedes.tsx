"use client";

import { useMemo, useState } from "react";
import { FormAdmin } from "@/components/admin/FormAdmin";
import { Lista, Texto } from "@/components/formularios/campos";
import { PH } from "@/lib/placeholders";
import { sinTildes } from "@/lib/admin/revision";
import { guardarSede } from "@/server/actions/admin/sedes";
import { IconoSedes } from "../Iconos";
import { Buscador, BOTON_CONTORNO, BOTON_NAVY, Pildora } from "../preinscripciones/piezas";
import { EmptyState, StatusBadge } from "../ui";
import { BotonEliminarSede } from "./BotonEliminarSede";
import { SubirLogoSede } from "./SubirLogoSede";

export type SedeVista = {
  id: number;
  estadoId: number;
  estadoNombre: string;
  nombre: string;
  ciudad: string;
  direccion: string | null;
  canchas: number | null;
  contacto: string | null;
  estacionamiento: string | null;
  url: string | null;
  mapaUrl: string | null;
  logoUrl: string | null;
  edicionesCount: number;
};

type OpcionEstado = { valor: string; etiqueta: string };
type Filtro = "todas" | "confirmadas" | "pendientes";

const ESTACIONAMIENTO = [
  { valor: "Sí", etiqueta: "Sí" },
  { valor: "No", etiqueta: "No" },
];

function LogoSedeTarjeta({ nombre, logoUrl }: { nombre: string; logoUrl: string | null }) {
  const iniciales = nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <span
      className={`grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-white ${
        logoUrl ? "p-0.5" : "border border-dashed border-[var(--lep-border-strong)] bg-[var(--lep-surface-muted)]"
      }`}
    >
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt={`Logo de ${nombre}`} className="size-full object-contain" />
      ) : (
        <span aria-hidden className="text-xs font-black text-[var(--lep-navy)]/70">
          {iniciales}
        </span>
      )}
    </span>
  );
}

function CamposSede({
  s,
  opcionesEstado,
}: {
  s?: SedeVista;
  opcionesEstado: OpcionEstado[];
}) {
  const opcionesEst = ESTACIONAMIENTO.concat(
    s?.estacionamiento && !ESTACIONAMIENTO.some((o) => o.valor === s.estacionamiento)
      ? [{ valor: s.estacionamiento, etiqueta: s.estacionamiento }]
      : [],
  );

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface-muted)]/45 p-4">
        <legend className="px-1 text-xs font-extrabold tracking-wide text-[var(--lep-navy)] uppercase">
          1. Identidad y ubicación
        </legend>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          <Lista
            etiqueta="Estado"
            nombre="estadoId"
            vacio="Elige el estado"
            opciones={opcionesEstado}
            defaultValue={s ? String(s.estadoId) : ""}
          />
          <Texto etiqueta="Nombre del club" nombre="nombre" placeholder={PH.club} defaultValue={s?.nombre} />
          <Texto etiqueta="Ciudad" nombre="ciudad" placeholder={PH.ciudad} defaultValue={s?.ciudad} />
          <Texto etiqueta="Dirección" nombre="direccion" placeholder={PH.direccion} defaultValue={s?.direccion ?? ""} />
          {!s && (
            <label className="flex flex-col gap-1 text-sm font-semibold sm:col-span-2">
              Logo de la sede (opcional)
              <input
                type="file"
                name="logo"
                accept="image/png,image/jpeg,image/webp"
                className="min-h-11 rounded-lg border border-[var(--lep-border-strong)] bg-white p-2 text-sm"
              />
              <span className="text-xs font-normal text-[var(--lep-text-muted)]">
                PNG, JPG o WebP (máx. 5 MB). Se muestra en la portada, en la página del estado y en Ediciones.
              </span>
            </label>
          )}
        </div>
      </fieldset>

      <fieldset className="rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface-muted)]/45 p-4">
        <legend className="px-1 text-xs font-extrabold tracking-wide text-[var(--lep-navy)] uppercase">
          2. Operación y enlaces
        </legend>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          <Texto
            etiqueta="Canchas disponibles"
            nombre="canchas"
            filtro="entero"
            maxLength={2}
            placeholder={PH.canchas}
            defaultValue={s?.canchas ?? ""}
            ayuda="Cantidad de canchas que se usará cuando armes el torneo en esta sede."
          />
          <Lista
            etiqueta="Estacionamiento"
            nombre="estacionamiento"
            vacio="Sin confirmar"
            opciones={opcionesEst}
            defaultValue={s?.estacionamiento ?? ""}
          />
          <Texto etiqueta="Contacto" nombre="contacto" placeholder={PH.contactoSede} defaultValue={s?.contacto ?? ""} />
          <Texto
            etiqueta="Sitio web o Instagram"
            nombre="url"
            type="url"
            placeholder={PH.url}
            defaultValue={s?.url ?? ""}
            ayuda="Dirección completa, con https://"
          />
          <div className="sm:col-span-2">
            <Texto
              etiqueta="Enlace de Google Maps (opcional)"
              nombre="mapaUrl"
              type="url"
              placeholder={PH.mapaUrl}
              defaultValue={s?.mapaUrl ?? ""}
              ayuda="Si lo llenas, aparecerá el botón «Abrir en Google Maps» en la página del estado. Si queda vacío, no se muestra."
            />
          </div>
        </div>
      </fieldset>
    </div>
  );
}

export function PanelSedes({
  sedes,
  opcionesEstado,
}: {
  sedes: SedeVista[];
  opcionesEstado: OpcionEstado[];
}) {
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [busca, setBusca] = useState("");
  const [creando, setCreando] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);

  const cuentas = useMemo(
    () => ({
      todas: sedes.length,
      confirmadas: sedes.filter((s) => Boolean(s.canchas)).length,
      pendientes: sedes.filter((s) => !s.canchas).length,
    }),
    [sedes],
  );

  const visibles = useMemo(() => {
    const q = sinTildes(busca.trim());
    return sedes.filter((s) => {
      if (filtro === "confirmadas" && !s.canchas) return false;
      if (filtro === "pendientes" && s.canchas) return false;
      if (!q) return true;
      return sinTildes(`${s.nombre} ${s.ciudad} ${s.estadoNombre} ${s.direccion ?? ""}`).includes(q);
    });
  }, [sedes, filtro, busca]);

  return (
    <div className="mx-auto max-w-[1160px]">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(
          [
            ["todas", "Todas"],
            ["confirmadas", "Con canchas"],
            ["pendientes", "Sin confirmar"],
          ] as const
        ).map(([k, t]) => (
          <Pildora key={k} activa={filtro === k} onClick={() => setFiltro(k)}>
            {t} {cuentas[k]}
          </Pildora>
        ))}

        <div className="ml-auto flex w-full gap-2 sm:w-auto">
          <div className="min-w-0 flex-1 sm:w-64">
            <Buscador
              valor={busca}
              onCambio={setBusca}
              placeholder="Buscar club, ciudad o estado"
              etiqueta="Buscar sedes"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setCreando((prev) => !prev);
              setEditandoId(null);
            }}
            className={`${BOTON_NAVY} whitespace-nowrap`}
          >
            {creando ? "Cerrar" : "+ Nueva sede"}
          </button>
        </div>
      </div>

      {creando && (
        <section className="mb-5 rounded-2xl border border-[var(--lep-navy)]/25 bg-[var(--lep-surface)] p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[var(--lep-navy)]">Nueva sede</h2>
              <p className="text-xs text-[var(--lep-text-muted)]">
                Luego podrás asignarla a cualquier edición desde la vista de Ediciones.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreando(false)}
              className="text-xs font-bold text-[var(--lep-text-muted)] underline hover:text-[var(--lep-navy)]"
            >
              Cerrar
            </button>
          </div>
          <FormAdmin accion={guardarSede.bind(null, 0)} enviar="Crear sede" limpiar validacion="sede">
            <CamposSede opcionesEstado={opcionesEstado} />
          </FormAdmin>
        </section>
      )}

      {visibles.length === 0 ? (
        <EmptyState
          titulo={sedes.length === 0 ? "Todavía no hay sedes registradas." : "No hay sedes con esos filtros."}
          descripcion={
            sedes.length === 0
              ? "Crea el primer club con el botón «+ Nueva sede»."
              : "Cambia el filtro o la búsqueda."
          }
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2" aria-label="Sedes">
          {visibles.map((s) => {
            const abierta = editandoId === s.id;
            return (
              <li
                key={s.id}
                className={`flex flex-col gap-3 rounded-2xl border bg-[var(--lep-surface)] p-4 transition ${
                  abierta
                    ? "border-[var(--lep-navy)]/35 shadow-sm ring-1 ring-[var(--lep-navy)]/10 md:col-span-2"
                    : "border-[var(--lep-border)]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <LogoSedeTarjeta nombre={s.nombre} logoUrl={s.logoUrl} />
                    <div className="min-w-0">
                      <h2 className="text-lg leading-tight font-extrabold text-[var(--lep-navy)]">
                        {s.nombre}
                      </h2>
                      <p className="text-sm text-[var(--lep-text-muted)]">
                        {s.ciudad}, {s.estadoNombre}
                      </p>
                    </div>
                  </div>
                  <StatusBadge tono={s.canchas ? "activo" : "borrador"}>
                    {s.canchas ? `${s.canchas} ${s.canchas === 1 ? "cancha" : "canchas"}` : "Sin confirmar"}
                  </StatusBadge>
                </div>

                <div className="flex flex-col gap-1.5 text-sm text-[var(--lep-text)]">
                  <p className="flex items-start gap-2">
                    <IconoSedes size={15} className="mt-0.5 shrink-0 text-[var(--lep-navy)]" />
                    <span className={s.direccion ? "" : "text-[var(--lep-text-muted)]"}>
                      {s.direccion ?? "Dirección por confirmar"}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <StatusBadge tono="neutro">
                    {s.edicionesCount} {s.edicionesCount === 1 ? "edición" : "ediciones"}
                  </StatusBadge>
                  {s.estacionamiento && (
                    <span className="inline-flex items-center rounded-full border border-[var(--lep-border)] bg-[var(--lep-surface-muted)] px-2.5 py-0.5 font-semibold text-[var(--lep-text)]">
                      Estacionamiento: {s.estacionamiento}
                    </span>
                  )}
                  {s.mapaUrl && (
                    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800">
                      Maps listo
                    </span>
                  )}
                </div>

                <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-[var(--lep-border)] pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditandoId(abierta ? null : s.id);
                      setCreando(false);
                    }}
                    className={`${abierta ? BOTON_NAVY : BOTON_CONTORNO} min-h-10! px-3.5! text-[12px]! whitespace-nowrap`}
                  >
                    {abierta ? "Cerrar edición" : "Editar"}
                  </button>
                  {s.mapaUrl && (
                    <a
                      href={s.mapaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${BOTON_CONTORNO} min-h-10! px-3! text-[12px]! whitespace-nowrap`}
                    >
                      Maps ↗
                    </a>
                  )}
                  {s.url && (
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${BOTON_CONTORNO} min-h-10! px-3! text-[12px]! whitespace-nowrap`}
                    >
                      Web ↗
                    </a>
                  )}
                  <div className="ml-auto">
                    <BotonEliminarSede id={s.id} nombre={s.nombre} ediciones={s.edicionesCount} />
                  </div>
                </div>

                {abierta && (
                  <div className="mt-2 flex flex-col gap-4 border-t border-[var(--lep-border)] pt-4">
                    <SubirLogoSede sedeId={s.id} nombre={s.nombre} logoUrl={s.logoUrl} />
                    <FormAdmin accion={guardarSede.bind(null, s.id)} validacion="sede">
                      <CamposSede s={s} opcionesEstado={opcionesEstado} />
                    </FormAdmin>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
