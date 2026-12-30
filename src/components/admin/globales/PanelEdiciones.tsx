"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CategoryChip, EmptyState, StatusBadge } from "../ui";
import { IconoEdiciones, IconoSedes } from "../Iconos";
import { Buscador, BOTON_CONTORNO, BOTON_NAVY, Pildora } from "../preinscripciones/piezas";
import { AccionFase } from "../resumen/AccionFase";
import { AccionDirecta } from "./Acciones";
import { cambiarSituacion } from "@/server/actions/admin/ediciones";
import { COOKIE_PARADA_ACTIVA } from "@/lib/admin/rutas";
import { etiquetaSituacion, rangoFechas } from "@/lib/formato";
import { sinTildes } from "@/lib/admin/revision";
import type { EdicionVista } from "@/server/adapters/panel/ediciones";

type Filtro = "todas" | "abiertas" | "juego" | "finalizadas";
type GrupoFase = "pre" | "juego" | "finalizadas";

function fijarParada(id: number) {
  document.cookie = `${COOKIE_PARADA_ACTIVA}=${id}; path=/; SameSite=Lax`;
}

const grupoFase = (e: EdicionVista): GrupoFase =>
  e.situacion === "EN_JUEGO" ? "juego" : e.situacion === "FINALIZADA" ? "finalizadas" : "pre";

function coincideFiltro(e: EdicionVista, filtro: Filtro): boolean {
  if (filtro === "todas") return true;
  if (filtro === "abiertas") return e.situacion === "INSCRIPCIONES_ABIERTAS";
  if (filtro === "juego") return e.situacion === "EN_JUEGO";
  return e.situacion === "FINALIZADA";
}

function LogoSedeEdicion({ nombre, logoUrl }: { nombre: string | null; logoUrl: string | null }) {
  if (!nombre) {
    return (
      <span
        aria-hidden
        className="grid size-11 shrink-0 place-items-center rounded-full border border-dashed border-[var(--lep-border-strong)] bg-[var(--lep-surface-muted)]"
      />
    );
  }
  const iniciales = nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full border border-[var(--lep-border)] bg-[var(--lep-surface)]">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt={`Logo de ${nombre}`} className="size-full object-contain p-1" />
      ) : (
        <span aria-hidden className="text-xs font-black text-[var(--lep-navy)]/70">
          {iniciales}
        </span>
      )}
    </span>
  );
}

export function PanelEdiciones({ ediciones, esAdmin }: { ediciones: EdicionVista[]; esAdmin: boolean }) {
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [busca, setBusca] = useState("");
  const router = useRouter();

  const cuentas = useMemo(
    () => ({
      todas: ediciones.length,
      abiertas: ediciones.filter((e) => e.situacion === "INSCRIPCIONES_ABIERTAS").length,
      juego: ediciones.filter((e) => e.situacion === "EN_JUEGO").length,
      finalizadas: ediciones.filter((e) => e.situacion === "FINALIZADA").length,
    }),
    [ediciones],
  );

  const visibles = useMemo(() => {
    const q = sinTildes(busca.trim());
    return ediciones.filter(
      (e) =>
        coincideFiltro(e, filtro) &&
        (!q || sinTildes(`${e.ciudad} ${e.estado} ${e.sede ?? ""}`).includes(q)),
    );
  }, [ediciones, filtro, busca]);

  function irAParada(id: number, ruta: string) {
    fijarParada(id);
    router.push(ruta);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-[1160px]">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(
          [
            ["todas", "Todas"],
            ["abiertas", "Preinscripciones abiertas"],
            ["juego", "En juego"],
            ["finalizadas", "Finalizadas"],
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
              placeholder="Buscar ciudad, estado o sede"
              etiqueta="Buscar paradas"
            />
          </div>
          {esAdmin && (
            <Link href="/admin/ediciones/nueva" className={`${BOTON_NAVY} whitespace-nowrap`}>
              + Nueva edición
            </Link>
          )}
        </div>
      </div>

      {visibles.length === 0 ? (
        <EmptyState titulo="No hay paradas con esos filtros." descripcion="Cambia el filtro o la búsqueda." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2" aria-label="Paradas">
          {visibles.map((e) => {
            const g = grupoFase(e);
            const abiertas = e.situacion === "INSCRIPCIONES_ABIERTAS";
            return (
              <li
                key={e.id}
                className="flex flex-col gap-3 rounded-2xl border border-[var(--lep-border)] bg-[var(--lep-surface)] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <LogoSedeEdicion nombre={e.sede} logoUrl={e.sedeLogoUrl} />
                    <div className="min-w-0">
                      <h2 className="text-lg leading-tight font-extrabold text-[var(--lep-navy)]">
                        {e.ciudad} · {e.numero}.ª ed.
                      </h2>
                      <p className="text-sm text-[var(--lep-text-muted)]">{e.estado}</p>
                    </div>
                  </div>
                  <StatusBadge tono={g === "juego" ? "activo" : g === "pre" ? "borrador" : "neutro"}>
                    {etiquetaSituacion(e.situacion)}
                  </StatusBadge>
                </div>

                <div className="flex flex-col gap-1.5 text-sm text-[var(--lep-text)]">
                  <p className="flex items-center gap-2">
                    <IconoSedes size={15} className="shrink-0 text-[var(--lep-navy)]" />
                    <span>{e.sede ?? "Sede por confirmar"}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <IconoEdiciones size={15} className="shrink-0 text-[var(--lep-navy)]" />
                    <span>{rangoFechas(new Date(e.fechaInicio), new Date(e.fechaFin))}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
                  <p className="whitespace-nowrap">
                    <b>{e.equipos}</b>
                    {e.cupo ? ` / ${e.cupo}` : ""} equipos
                  </p>
                  {e.categorias.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[var(--lep-text-muted)]">Categorías:</span>
                      {e.categorias.map((c) => (
                        <CategoryChip key={c}>{c}</CategoryChip>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-[var(--lep-border)] pt-3">
                  <Link
                    href={`/admin/ediciones/${e.id}`}
                    className={`${BOTON_CONTORNO} min-h-10! px-3! text-[12px]! whitespace-nowrap`}
                  >
                    Editar
                  </Link>
                  <button
                    type="button"
                    onClick={() => irAParada(e.id, "/admin")}
                    className={`${BOTON_CONTORNO} min-h-10! px-3! text-[12px]! whitespace-nowrap`}
                  >
                    Resumen
                  </button>
                  {g === "pre" && (
                    <>
                      {esAdmin && (
                        <button
                          type="button"
                          onClick={() => irAParada(e.id, "/admin/armar-torneo")}
                          className={`${BOTON_CONTORNO} min-h-10! px-3! text-[12px]! whitespace-nowrap`}
                        >
                          Armar torneo
                        </button>
                      )}
                      <AccionDirecta
                        estilo={abiertas ? "peligro" : "lima"}
                        className="min-h-10! px-3! text-[12px]! whitespace-nowrap"
                        accion={() =>
                          cambiarSituacion(
                            e.id,
                            abiertas ? "INSCRIPCIONES_CERRADAS" : "INSCRIPCIONES_ABIERTAS",
                          )
                        }
                        confirmar={{
                          riesgo: abiertas,
                          titulo: abiertas
                            ? `Cerrar inscripciones de ${e.ciudad}`
                            : `Abrir inscripciones de ${e.ciudad}`,
                          descripcion: abiertas
                            ? "La parada mostrará «Inscripciones cerradas» en la portada y el formulario público dejará de recibir inscripciones."
                            : "Se avisará a quienes pidieron «Notifícame cuando abran».",
                          textoConfirmar: abiertas ? "Cerrar inscripciones" : "Abrir inscripciones",
                        }}
                      >
                        {abiertas ? "Cerrar inscripciones" : "Abrir inscripciones"}
                      </AccionDirecta>
                    </>
                  )}
                  {g === "juego" && <AccionFase edicionId={e.id} ciudad={e.ciudad} accion="finalizar" />}
                  {g === "finalizadas" && esAdmin && (
                    <AccionFase edicionId={e.id} ciudad={e.ciudad} accion="reabrir" />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
