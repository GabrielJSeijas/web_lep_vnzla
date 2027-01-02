"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { sinTildes } from "@/lib/admin/revision";
import { IconoSedes } from "../Iconos";
import { Buscador, BOTON_CONTORNO, BOTON_NAVY, Pildora } from "../preinscripciones/piezas";
import { EmptyState, StatusBadge } from "../ui";
import { BotonEliminarSede } from "./BotonEliminarSede";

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

type Filtro = "todas" | "confirmadas" | "pendientes";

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

export function PanelSedes({ sedes }: { sedes: SedeVista[] }) {
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [busca, setBusca] = useState("");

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
          <Link href="/admin/sedes/nueva" className={`${BOTON_NAVY} whitespace-nowrap`}>
            + Nueva sede
          </Link>
        </div>
      </div>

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
          {visibles.map((s) => (
            <li
              key={s.id}
              className="flex flex-col gap-3 rounded-2xl border border-[var(--lep-border)] bg-[var(--lep-surface)] p-4"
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
                <Link
                  href={`/admin/sedes/${s.id}`}
                  className={`${BOTON_CONTORNO} min-h-10! px-3.5! text-[12px]! whitespace-nowrap`}
                >
                  Editar
                </Link>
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
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
