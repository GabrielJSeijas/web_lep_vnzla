"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  filtrarJugadoresGlobal,
  type GrupoJugadorGlobal,
} from "@/lib/admin/jugadores-global";
import { NIVELES_CATEGORIA_PADEL, etiquetaNivelPadel } from "@/lib/equipo/preinscripcion";
import { actualizarCategoriaLepAction } from "@/server/actions/admin/jugadores";
import { useToast } from "../ToastProvider";
import { Buscador, INPUT } from "../preinscripciones/piezas";
import { EmptyState, StatusBadge } from "../ui";

export function PanelJugadores({
  gruposIniciales,
  ediciones,
  totalRegistros,
}: {
  gruposIniciales: GrupoJugadorGlobal[];
  ediciones: { id: number; label: string }[];
  totalRegistros: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pendiente, iniciar] = useTransition();
  const [texto, setTexto] = useState("");
  const [filtroLep, setFiltroLep] = useState("");
  const [filtroEdicion, setFiltroEdicion] = useState("");
  const [guardandoClave, setGuardandoClave] = useState<string | null>(null);

  const visibles = useMemo(
    () =>
      filtrarJugadoresGlobal(gruposIniciales, {
        texto,
        categoriaLep: filtroLep || undefined,
        edicionId: filtroEdicion ? Number(filtroEdicion) : undefined,
      }),
    [gruposIniciales, texto, filtroLep, filtroEdicion],
  );

  const sinAsignar = useMemo(
    () => gruposIniciales.filter((g) => !g.categoriaLep).length,
    [gruposIniciales],
  );

  function cambiarLep(g: GrupoJugadorGlobal, valor: string) {
    setGuardandoClave(g.clave);
    iniciar(async () => {
      const r = await actualizarCategoriaLepAction({
        jugadorIds: g.jugadorIds,
        categoriaLep: valor || null,
      });
      setGuardandoClave(null);
      if (r.ok) {
        toast.ok(r.mensaje ?? "Categoría LEP actualizada.");
        router.refresh();
      } else {
        toast.error(r.mensaje ?? "No se pudo actualizar.");
      }
    });
  }

  return (
    <div className="space-y-4">
      {/* Aviso de privacidad + importador pendiente */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--lep-navy)]/15 bg-[var(--lep-surface-muted)] px-4 py-3 text-xs text-[var(--lep-navy)]">
        <p>
          <strong>Uso exclusivo Admin / Mesa técnica:</strong> la categoría LEP es privada y nunca se muestra a jugadores, capitanes ni público.
        </p>
        <span className="rounded-md border border-dashed border-[var(--lep-border-strong)] bg-white px-2.5 py-1 font-bold text-[var(--lep-text-muted)]">
          Importar Excel (pendiente de archivo oficial)
        </span>
      </div>

      {/* KPIs + filtros */}
      <div className="grid gap-3 sm:grid-cols-[1fr_200px_220px]">
        <Buscador
          valor={texto}
          onCambio={setTexto}
          placeholder="Buscar por nombre, cédula o equipo"
          etiqueta="Buscar jugadores"
        />
        <select
          aria-label="Filtrar por categoría LEP"
          className={INPUT}
          value={filtroLep}
          onChange={(e) => setFiltroLep(e.target.value)}
        >
          <option value="">Todas las categorías LEP</option>
          <option value="SIN_ASIGNAR">Sin asignar ({sinAsignar})</option>
          {NIVELES_CATEGORIA_PADEL.map((n) => (
            <option key={n.valor} value={n.valor}>
              LEP {n.etiqueta}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrar por edición"
          className={INPUT}
          value={filtroEdicion}
          onChange={(e) => setFiltroEdicion(e.target.value)}
        >
          <option value="">Todas las ediciones</option>
          {ediciones.map((e) => (
            <option key={e.id} value={e.id}>
              {e.label}
            </option>
          ))}
        </select>
      </div>

      <p className="text-xs font-semibold text-[var(--lep-text-muted)]">
        Mostrando {visibles.length} de {gruposIniciales.length} jugador(es) ({totalRegistros} registro(s) totales entre ediciones).
        <span className="ml-1">Agrupados por cédula cuando está cargada.</span>
      </p>

      {visibles.length === 0 ? (
        <EmptyState
          titulo="Sin jugadores que coincidan"
          descripcion="Prueba limpiar la búsqueda o cambiar los filtros."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--lep-border)] bg-[var(--lep-surface)]">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--lep-border)] bg-[var(--lep-surface-muted)] text-[11px] font-extrabold uppercase tracking-wide text-[var(--lep-text-muted)]">
                <th className="px-4 py-3">Jugador</th>
                <th className="px-4 py-3">Cédula</th>
                <th className="px-4 py-3">Cat. Federación</th>
                <th className="px-4 py-3">Categoría LEP (privada)</th>
                <th className="px-4 py-3">Equipos / ediciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--lep-border)]">
              {visibles.map((g) => (
                <tr key={g.clave} className="hover:bg-[var(--lep-surface-muted)]/50">
                  <td className="px-4 py-3 font-bold text-[var(--lep-navy)]">
                    {g.nombreCompleto}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[var(--lep-text-muted)]">
                    {g.cedula ? g.cedula : <StatusBadge tono="alerta">Sin cédula</StatusBadge>}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[var(--lep-text)]">
                    {etiquetaNivelPadel(g.categoriaFederacion) ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Categoría LEP de ${g.nombreCompleto}`}
                      disabled={pendiente && guardandoClave === g.clave}
                      value={g.categoriaLep ?? ""}
                      onChange={(e) => cambiarLep(g, e.target.value)}
                      className="h-9 rounded-lg border border-[var(--lep-navy)]/30 bg-white px-2 text-xs font-extrabold text-[var(--lep-navy)] outline-none focus:border-[var(--lep-navy)] disabled:opacity-50"
                    >
                      <option value="">Sin asignar</option>
                      {NIVELES_CATEGORIA_PADEL.map((n) => (
                        <option key={n.valor} value={n.valor}>
                          {n.etiqueta}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {g.participaciones.map((p) => (
                        <span
                          key={p.jugadorId}
                          className="rounded-md bg-[var(--lep-surface-muted)] px-2 py-0.5 text-[11px] font-semibold text-[var(--lep-navy)]"
                          title={p.edicionLabel}
                        >
                          {p.equipoNombre} · {p.categoriaCodigo}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
