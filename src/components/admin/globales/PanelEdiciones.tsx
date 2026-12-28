"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CategoryChip, EmptyState, StatusBadge } from "../ui";
import { Buscador, BOTON_CONTORNO, BOTON_NAVY, Pildora } from "../preinscripciones/piezas";
import { AccionFase } from "../resumen/AccionFase";
import { AccionDirecta } from "./Acciones";
import { cambiarSituacion } from "@/server/actions/admin/ediciones";
import { COOKIE_PARADA_ACTIVA } from "@/lib/admin/rutas";
import { rangoFechas } from "@/lib/formato";
import { sinTildes } from "@/lib/admin/revision";
import type { EdicionVista } from "@/server/adapters/panel/ediciones";

type Filtro = "todas" | "juego" | "pre" | "finalizadas";
function fijarParada(id: number) {
  document.cookie = `${COOKIE_PARADA_ACTIVA}=${id}; path=/; SameSite=Lax`;
}

const grupo = (e: EdicionVista): Exclude<Filtro, "todas"> => (e.situacion === "EN_JUEGO" ? "juego" : e.situacion === "FINALIZADA" ? "finalizadas" : "pre");

export function PanelEdiciones({ ediciones, esAdmin }: { ediciones: EdicionVista[]; esAdmin: boolean }) {
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [busca, setBusca] = useState("");
  const router = useRouter();

  const cuentas = useMemo(() => ({
    todas: ediciones.length,
    juego: ediciones.filter((e) => grupo(e) === "juego").length,
    pre: ediciones.filter((e) => grupo(e) === "pre").length,
    finalizadas: ediciones.filter((e) => grupo(e) === "finalizadas").length,
  }), [ediciones]);

  const visibles = useMemo(() => {
    const q = sinTildes(busca.trim());
    return ediciones.filter((e) => (filtro === "todas" || grupo(e) === filtro) && (!q || sinTildes(`${e.ciudad} ${e.estado} ${e.sede ?? ""}`).includes(q)));
  }, [ediciones, filtro, busca]);

  function abrirEnResumen(id: number) {
    fijarParada(id);
    router.push("/admin");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-[1160px]">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {([["todas", "Todas"], ["juego", "En juego"], ["pre", "Pre-torneo"], ["finalizadas", "Finalizadas"]] as const).map(([k, t]) => (
          <Pildora key={k} activa={filtro === k} onClick={() => setFiltro(k)}>{t} {cuentas[k]}</Pildora>
        ))}
        <div className="ml-auto flex w-full gap-2 sm:w-auto">
          <div className="min-w-0 flex-1 sm:w-64"><Buscador valor={busca} onCambio={setBusca} placeholder="Buscar ciudad, estado o sede" etiqueta="Buscar paradas" /></div>
          {esAdmin && <Link href="/admin/ediciones/nueva" className={`${BOTON_NAVY} whitespace-nowrap`}>+ Nueva edición</Link>}
        </div>
      </div>

      {visibles.length === 0 ? (
        <EmptyState titulo="No hay paradas con esos filtros." descripcion="Cambia el filtro o la búsqueda." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Paradas">
          {visibles.map((e) => {
            const g = grupo(e);
            return (
              <li key={e.id} className="flex flex-col gap-3 rounded-2xl border border-[var(--lep-border)] bg-[var(--lep-surface)] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-lg font-extrabold text-[var(--lep-navy)]">{e.ciudad} · {e.numero}.ª ed.</h2>
                    <p className="text-sm text-[var(--lep-text-muted)]">{e.estado}</p>
                  </div>
                  <StatusBadge tono={g === "juego" ? "activo" : g === "pre" ? "borrador" : "neutro"}>
                    {g === "juego" ? "En juego" : g === "pre" ? (e.situacion === "INSCRIPCIONES_ABIERTAS" ? "Inscripciones abiertas" : "Próximamente") : "Finalizada"}
                  </StatusBadge>
                </div>
                <p className="text-sm">{rangoFechas(new Date(e.fechaInicio), new Date(e.fechaFin))} · {e.sede ?? "Sede por confirmar"}</p>
                <p className="text-sm"><b>{e.equipos}</b>{e.cupo ? ` / ${e.cupo}` : ""} equipos{e.nuevas > 0 ? ` · ${e.nuevas} inscripciones nuevas` : ""}</p>
                <div className="flex flex-wrap gap-1.5">{e.categorias.map((c) => <CategoryChip key={c}>{c}</CategoryChip>)}</div>
                <div className="mt-auto flex flex-wrap gap-2 border-t border-[var(--lep-border)] pt-3">
                  <Link href={`/admin/ediciones/${e.id}`} className={BOTON_CONTORNO}>Editar</Link>
                  <button type="button" onClick={() => abrirEnResumen(e.id)} className={BOTON_CONTORNO}>Abrir parada en Resumen →</button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {g === "pre" && (
                    <>
                      <AccionDirecta
                        accion={() => cambiarSituacion(e.id, e.situacion === "INSCRIPCIONES_ABIERTAS" ? "PROXIMAMENTE" : "INSCRIPCIONES_ABIERTAS")}
                        confirmar={{
                          titulo: e.situacion === "INSCRIPCIONES_ABIERTAS" ? `Cerrar inscripciones de ${e.ciudad}` : `Abrir inscripciones de ${e.ciudad}`,
                          descripcion: e.situacion === "INSCRIPCIONES_ABIERTAS" ? "La parada vuelve a Próximamente y el formulario público deja de recibir inscripciones." : "Se avisará a quienes pidieron «Notifícame cuando abran».",
                          textoConfirmar: e.situacion === "INSCRIPCIONES_ABIERTAS" ? "Cerrar inscripciones" : "Abrir inscripciones",
                        }}
                      >{e.situacion === "INSCRIPCIONES_ABIERTAS" ? "Cerrar inscripciones" : "Abrir inscripciones"}</AccionDirecta>
                      {esAdmin && <AccionFase edicionId={e.id} ciudad={e.ciudad} accion="iniciar" />}
                    </>
                  )}
                  {g === "juego" && <AccionFase edicionId={e.id} ciudad={e.ciudad} accion="finalizar" />}
                  {g === "finalizadas" && esAdmin && <AccionFase edicionId={e.id} ciudad={e.ciudad} accion="reabrir" />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
