"use client";

import { useMemo, useState } from "react";
import { StatusBadge, CategoryChip, EmptyState } from "../ui";
import { Buscador, Pildora } from "../preinscripciones/piezas";
import { AccionDirecta, CopiarTexto } from "./Acciones";
import { moderarBolsa } from "@/server/actions/admin/bolsa";
import type { PublicacionVista } from "@/server/adapters/panel/bolsa";
import { sinTildes } from "@/lib/admin/revision";

type Tab = PublicacionVista["pestana"];
const fecha = (iso: string) =>
  new Intl.DateTimeFormat("es-VE", { dateStyle: "medium", timeZone: "America/Caracas" }).format(new Date(iso));

const VACIOS: Record<Tab, string> = {
  pendientes: "No hay solicitudes pendientes.",
  atendidas: "No hay solicitudes atendidas todavía.",
};

export function PanelBolsa({ filas, tabInicial, paradaKey }: { filas: PublicacionVista[]; tabInicial: Tab; paradaKey: string }) {
  const [tab, setTab] = useState<Tab>(tabInicial);
  const [tipo, setTipo] = useState<"todos" | PublicacionVista["tipo"]>("todos");
  const [categoria, setCategoria] = useState("todas");
  const [edicion, setEdicion] = useState("todas");
  const [busca, setBusca] = useState("");

  const cuentas = useMemo(
    () => ({
      pendientes: filas.filter((f) => f.pestana === "pendientes").length,
      atendidas: filas.filter((f) => f.pestana === "atendidas").length,
    }),
    [filas],
  );
  const categorias = useMemo(
    () => [...new Set(filas.map((f) => f.categoria).filter(Boolean))].sort(),
    [filas],
  );
  const ediciones = useMemo(
    () => [...new Set(filas.map((f) => f.edicion).filter(Boolean))].sort(),
    [filas],
  );
  const visibles = useMemo(() => {
    const q = sinTildes(busca.trim());
    return filas.filter(
      (f) =>
        f.pestana === tab &&
        (tipo === "todos" || f.tipo === tipo) &&
        (categoria === "todas" || f.categoria === categoria) &&
        (edicion === "todas" || f.edicion === edicion) &&
        (!q || sinTildes(`${f.nombre} ${f.ubicacion} ${f.edicion} ${f.nota ?? ""}`).includes(q)),
    );
  }, [filas, tab, tipo, categoria, edicion, busca]);

  function elegirTab(t: Tab) {
    setTab(t);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", t);
    window.history.replaceState(null, "", url);
  }

  return (
    <div key={paradaKey} className="mx-auto max-w-[980px]">
      <div role="tablist" aria-label="Estado de la solicitud" className="mb-4 flex flex-wrap gap-2">
        {(["pendientes", "atendidas"] as const).map((t) => (
          <Pildora key={t} activa={tab === t} onClick={() => elegirTab(t)}>
            {t === "pendientes" ? "Pendientes" : "Atendidas"} {cuentas[t]}
          </Pildora>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="min-w-[220px] flex-1">
          <Buscador valor={busca} onCambio={setBusca} placeholder="Buscar por nombre, ciudad o nota" etiqueta="Buscar solicitudes" />
        </div>
        <select aria-label="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)} className="min-h-11 rounded-lg border border-[var(--lep-border-strong)] bg-[var(--lep-surface)] px-3 text-sm text-[var(--lep-navy)] lg:min-h-10">
          <option value="todos">Todos los tipos</option>
          <option value="BUSCO_EQUIPO">Busca equipo</option>
          <option value="BUSCO_JUGADOR">Busca jugador</option>
        </select>
        <select aria-label="Categoría" value={categoria} onChange={(e) => setCategoria(e.target.value)} className="min-h-11 rounded-lg border border-[var(--lep-border-strong)] bg-[var(--lep-surface)] px-3 text-sm text-[var(--lep-navy)] lg:min-h-10">
          <option value="todas">Todas las categorías</option>
          {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="Edición" value={edicion} onChange={(e) => setEdicion(e.target.value)} className="min-h-11 rounded-lg border border-[var(--lep-border-strong)] bg-[var(--lep-surface)] px-3 text-sm text-[var(--lep-navy)] lg:min-h-10">
          <option value="todas">Todas las ediciones</option>
          {ediciones.map((ed) => <option key={ed} value={ed}>{ed}</option>)}
        </select>
      </div>

      {visibles.length === 0 ? (
        <EmptyState
          titulo={VACIOS[tab]}
          descripcion={busca || tipo !== "todos" || categoria !== "todas" || edicion !== "todas" ? "Prueba con otros filtros." : "Cuando llegue una solicitud desde /refuerzos, aparecerá aquí."}
        />
      ) : (
        <ul className="grid gap-3" aria-label="Solicitudes de refuerzo">
          {visibles.map((b) => (
            <li key={b.id} className="flex flex-col gap-3 rounded-2xl border border-[var(--lep-border)] bg-[var(--lep-surface)] p-4 md:flex-row md:items-start md:justify-between">
              <div className="flex min-w-0 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tono={b.tipo === "BUSCO_EQUIPO" ? "neutro" : "borrador"}>
                    {b.tipo === "BUSCO_EQUIPO" ? "Busca equipo" : "Busca jugador"}
                  </StatusBadge>
                  <CategoryChip>{b.categoria}</CategoryChip>
                  {b.posicion && <span className="text-xs font-bold text-[var(--lep-text-muted)]">{b.posicion}</span>}
                </div>
                <p className="text-base font-extrabold text-[var(--lep-navy)]">
                  {b.nombre} <span className="text-sm font-semibold text-[var(--lep-text-muted)]">· {b.ubicacion}</span>
                </p>
                {b.nota && <p className="text-sm">{b.nota}</p>}
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <b>Contacto:</b> {b.contacto}
                  <CopiarTexto texto={b.contacto} mensaje="Contacto copiado." className="!min-h-9 !px-3">Copiar</CopiarTexto>
                </p>
                <p className="text-xs text-[var(--lep-text-muted)]">Enviada el {fecha(b.enviada)}</p>
              </div>
              <div className="flex w-full flex-col gap-2 md:w-48">
                {tab === "pendientes" ? (
                  <AccionDirecta
                    estilo="lima"
                    className="w-full"
                    okMensaje="Marcada como atendida."
                    accion={() => moderarBolsa(b.id, "atender")}
                  >
                    Marcar atendida
                  </AccionDirecta>
                ) : (
                  <AccionDirecta
                    estilo="contorno"
                    className="w-full"
                    okMensaje="Solicitud movida a Pendientes."
                    accion={() => moderarBolsa(b.id, "reabrir")}
                  >
                    Reabrir
                  </AccionDirecta>
                )}
                <AccionDirecta
                  estilo="peligro"
                  className="w-full"
                  okMensaje="Solicitud eliminada."
                  accion={() => moderarBolsa(b.id, "eliminar")}
                  confirmar={{
                    titulo: "Eliminar solicitud",
                    descripcion: `Se borrará permanentemente la solicitud de ${b.nombre}.`,
                    textoConfirmar: "Eliminar",
                    riesgo: true,
                  }}
                >
                  Eliminar…
                </AccionDirecta>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
