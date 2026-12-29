"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogoEquipoEquilibrado } from "@/components/LogoEquipoEquilibrado";
import {
  aplanarJugadoresDeEquipos,
  filtrarEquiposPorCategoria,
  filtrarJugadoresParada,
  type JugadorParadaVista,
} from "@/lib/admin/jugadores-global";
import { NIVELES_CATEGORIA_PADEL, etiquetaNivelPadel } from "@/lib/equipo/preinscripcion";
import type { EquipoVista } from "@/server/adapters/panel/equipos";
import { actualizarCategoriaLepAction } from "@/server/actions/admin/jugadores";
import { ModalJugadorAdmin } from "../equipos/ModalJugadorAdmin";
import { useToast } from "../ToastProvider";
import { Buscador, INPUT } from "../preinscripciones/piezas";
import { EmptyState, StatusBadge } from "../ui";

export function PanelJugadores({
  equipos,
  categorias,
  soloLectura,
}: {
  equipos: EquipoVista[];
  categorias: { id: number; nombre: string; codigo: string }[];
  soloLectura: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pendiente, iniciar] = useTransition();
  const [texto, setTexto] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState<string>("");
  const [filtroLep, setFiltroLep] = useState("");
  const [equipoSeleccionadoId, setEquipoSeleccionadoId] = useState<number | null>(null);
  const [guardandoId, setGuardandoId] = useState<number | null>(null);
  const [editando, setEditando] = useState<JugadorParadaVista | null>(null);

  const categoriaIdActiva = filtroCategoria ? Number(filtroCategoria) : null;

  const jugadoresTodos = useMemo(() => aplanarJugadoresDeEquipos(equipos), [equipos]);

  const equiposEnCategoria = useMemo(
    () => filtrarEquiposPorCategoria(equipos, categoriaIdActiva),
    [equipos, categoriaIdActiva],
  );

  const visibles = useMemo(
    () =>
      filtrarJugadoresParada(jugadoresTodos, {
        texto,
        categoriaId: categoriaIdActiva,
        equipoId: equipoSeleccionadoId,
        categoriaLep: filtroLep || undefined,
      }),
    [jugadoresTodos, texto, categoriaIdActiva, equipoSeleccionadoId, filtroLep],
  );

  const equipoSeleccionado = useMemo(
    () =>
      equipoSeleccionadoId !== null
        ? equiposEnCategoria.find((e) => e.id === equipoSeleccionadoId) ?? null
        : null,
    [equiposEnCategoria, equipoSeleccionadoId],
  );

  const sinAsignar = useMemo(() => {
    const base =
      categoriaIdActiva !== null
        ? jugadoresTodos.filter((j) => j.categoriaId === categoriaIdActiva)
        : jugadoresTodos;
    return base.filter((j) => !j.categoriaLep).length;
  }, [jugadoresTodos, categoriaIdActiva]);

  function cambiarCategoria(valor: string) {
    setFiltroCategoria(valor);
    if (!valor) return;
    const catId = Number(valor);
    if (
      equipoSeleccionadoId !== null &&
      !equipos.some((e) => e.id === equipoSeleccionadoId && e.categoriaId === catId)
    ) {
      setEquipoSeleccionadoId(null);
    }
  }

  function alternarEquipo(equipoId: number) {
    setEquipoSeleccionadoId((prev) => (prev === equipoId ? null : equipoId));
  }

  function cambiarLep(j: JugadorParadaVista, valor: string) {
    setGuardandoId(j.id);
    iniciar(async () => {
      const r = await actualizarCategoriaLepAction({
        jugadorIds: [j.id],
        categoriaLep: valor || null,
      });
      setGuardandoId(null);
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
      {/* Buscador + filtros */}
      <div className="grid gap-3 sm:grid-cols-[1fr_200px_220px]">
        <Buscador
          valor={texto}
          onCambio={setTexto}
          placeholder="Buscar por nombre o cédula"
          etiqueta="Buscar jugadores"
        />
        <select
          aria-label="Filtrar por categoría"
          className={INPUT}
          value={filtroCategoria}
          onChange={(e) => cambiarCategoria(e.target.value)}
        >
          <option value="">Todas las categorías</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </select>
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
      </div>

      {/* Selector horizontal por equipos (solo logos, sin texto, selección única) */}
      <div
        role="group"
        aria-label="Filtrar por equipo"
        className="overflow-x-auto pb-2"
      >
        {equiposEnCategoria.length === 0 ? (
          <p className="text-xs font-medium text-[var(--lep-text-muted)]">
            No hay equipos en la categoría seleccionada.
          </p>
        ) : (
          <div className="flex flex-nowrap items-center gap-2">
            {equiposEnCategoria.map((eq) => {
              const activo = equipoSeleccionadoId === eq.id;
              return (
                <button
                  key={eq.id}
                  type="button"
                  onClick={() => alternarEquipo(eq.id)}
                  aria-label={`Filtrar por ${eq.nombre}`}
                  aria-pressed={activo}
                  title={eq.nombre}
                  className={`shrink-0 rounded-lg transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lep-navy)] ${
                    activo ? "opacity-100" : "opacity-80 hover:opacity-100"
                  }`}
                >
                  <LogoEquipoEquilibrado
                    nombre={eq.nombre}
                    logoUrl={eq.logoUrl}
                    tamano="md"
                    destacado={activo}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--lep-text-muted)]">
        <p>
          Mostrando {visibles.length} de {jugadoresTodos.length} jugador(es).
          {equipoSeleccionado && (
            <span className="ml-2 text-[var(--lep-navy)]">
              Equipo seleccionado: {equipoSeleccionado.nombre}
            </span>
          )}
        </p>
        {equipoSeleccionado && (
          <button
            type="button"
            onClick={() => setEquipoSeleccionadoId(null)}
            className="font-bold text-[var(--lep-navy)] underline underline-offset-2 hover:opacity-80"
          >
            Ver todos los equipos
          </button>
        )}
      </div>

      {visibles.length === 0 ? (
        <EmptyState
          titulo="Sin jugadores que coincidan"
          descripcion="Prueba limpiar la búsqueda o cambiar la categoría o el equipo seleccionado."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--lep-border)] bg-[var(--lep-surface)]">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--lep-border)] bg-[var(--lep-surface-muted)] text-[11px] font-extrabold uppercase tracking-wide text-[var(--lep-text-muted)]">
                <th className="px-4 py-3">Jugador</th>
                <th className="px-4 py-3">Cédula</th>
                <th className="px-4 py-3">Cat. Federación</th>
                <th className="px-4 py-3">Categoría LEP (privada)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--lep-border)]">
              {visibles.map((j) => (
                <tr
                  key={j.id}
                  onClick={soloLectura ? undefined : () => setEditando(j)}
                  className={
                    soloLectura
                      ? "hover:bg-[var(--lep-surface-muted)]/50"
                      : "cursor-pointer hover:bg-[var(--lep-surface-muted)]/70"
                  }
                >
                  <td className="px-4 py-3 font-bold text-[var(--lep-navy)]">
                    {soloLectura ? (
                      j.nombreCompleto
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditando(j);
                        }}
                        className="text-left font-bold text-[var(--lep-navy)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lep-navy)]"
                      >
                        {j.nombreCompleto}
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[var(--lep-text-muted)]">
                    {j.cedula ? j.cedula : <StatusBadge tono="alerta">Sin cédula</StatusBadge>}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[var(--lep-text)]">
                    {etiquetaNivelPadel(j.categoriaFederacion) ?? "—"}
                  </td>
                  <td
                    className="px-4 py-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <select
                      aria-label={`Categoría LEP de ${j.nombreCompleto}`}
                      disabled={soloLectura || (pendiente && guardandoId === j.id)}
                      value={j.categoriaLep ?? ""}
                      onChange={(e) => cambiarLep(j, e.target.value)}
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editando && !soloLectura && (
        <ModalJugadorAdmin
          key={editando.id}
          equipoId={editando.equipoId}
          equipos={equipos}
          jugador={editando}
          onCerrar={() => setEditando(null)}
          onGuardado={(mensaje) => {
            setEditando(null);
            toast.ok(mensaje);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
