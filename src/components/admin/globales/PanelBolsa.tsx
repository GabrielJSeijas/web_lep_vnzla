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
  revisar: "No hay publicaciones por revisar.",
  publicadas: "No hay publicaciones visibles ahora.",
  caducadas: "No hay publicaciones caducadas.",
};

export function PanelBolsa({ filas, tabInicial, paradaKey }: { filas: PublicacionVista[]; tabInicial: Tab; paradaKey: string }) {
  const [tab, setTab] = useState<Tab>(tabInicial);
  const [tipo, setTipo] = useState<"todos" | PublicacionVista["tipo"]>("todos");
  const [categoria, setCategoria] = useState("todas");
  const [busca, setBusca] = useState("");

  const cuentas = useMemo(
    () => ({ revisar: filas.filter((f) => f.pestana === "revisar").length, publicadas: filas.filter((f) => f.pestana === "publicadas").length, caducadas: filas.filter((f) => f.pestana === "caducadas").length }),
    [filas],
  );
  const categorias = useMemo(() => [...new Set(filas.map((f) => f.categoria))].sort(), [filas]);
  const visibles = useMemo(() => {
    const q = sinTildes(busca.trim());
    return filas.filter(
      (f) =>
        f.pestana === tab &&
        (tipo === "todos" || f.tipo === tipo) &&
        (categoria === "todas" || f.categoria === categoria) &&
        (!q || sinTildes(`${f.nombre} ${f.ubicacion} ${f.nota ?? ""}`).includes(q)),
    );
  }, [filas, tab, tipo, categoria, busca]);

  function elegirTab(t: Tab) {
    setTab(t);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", t);
    window.history.replaceState(null, "", url);
  }

  return (
    <div key={paradaKey} className="mx-auto max-w-[980px]">
      <div role="tablist" aria-label="Estado de la publicación" className="mb-4 flex flex-wrap gap-2">
        {(["revisar", "publicadas", "caducadas"] as const).map((t) => (
          <Pildora key={t} activa={tab === t} onClick={() => elegirTab(t)}>
            {t === "revisar" ? "Por revisar" : t === "publicadas" ? "Publicadas" : "Caducadas"} {cuentas[t]}
          </Pildora>
        ))}
      </div>
      <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_180px_180px]">
        <Buscador valor={busca} onCambio={setBusca} placeholder="Buscar por nombre, ciudad o nota" etiqueta="Buscar en la bolsa" />
        <select aria-label="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)} className="min-h-11 rounded-lg border border-[var(--lep-border-strong)] bg-[var(--lep-surface)] px-3 text-sm text-[var(--lep-navy)] lg:min-h-10">
          <option value="todos">Todos los tipos</option>
          <option value="BUSCO_EQUIPO">Busca equipo</option>
          <option value="BUSCO_JUGADOR">Busca jugador</option>
        </select>
        <select aria-label="Categoría" value={categoria} onChange={(e) => setCategoria(e.target.value)} className="min-h-11 rounded-lg border border-[var(--lep-border-strong)] bg-[var(--lep-surface)] px-3 text-sm text-[var(--lep-navy)] lg:min-h-10">
          <option value="todas">Todas las categorías</option>
          {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {visibles.length === 0 ? (
        <EmptyState titulo={VACIOS[tab]} descripcion={busca || tipo !== "todos" || categoria !== "todas" ? "Prueba con otros filtros." : "Cuando llegue una nueva, aparecerá aquí."} />
      ) : (
        <ul className="grid gap-3" aria-label="Publicaciones">
          {visibles.map((b) => (
            <li key={b.id} className="flex flex-col gap-3 rounded-2xl border border-[var(--lep-border)] bg-[var(--lep-surface)] p-4 md:flex-row md:items-start md:justify-between">
              <div className="flex min-w-0 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tono={b.tipo === "BUSCO_EQUIPO" ? "neutro" : "borrador"}>{b.tipo === "BUSCO_EQUIPO" ? "Busca equipo" : "Busca jugador"}</StatusBadge>
                  <CategoryChip>{b.categoria}</CategoryChip>
                  {b.posicion && <span className="text-xs font-bold text-[var(--lep-text-muted)]">{b.posicion}</span>}
                </div>
                <p className="text-base font-extrabold text-[var(--lep-navy)]">{b.nombre} <span className="text-sm font-semibold text-[var(--lep-text-muted)]">· {b.ubicacion}</span></p>
                {b.nota && <p className="text-sm">{b.nota}</p>}
                <p className="flex flex-wrap items-center gap-2 text-sm"><b>Contacto público:</b> {b.contacto}
                  <CopiarTexto texto={b.contacto} mensaje="Contacto copiado." className="!min-h-9 !px-3">Copiar</CopiarTexto>
                </p>
                <p className="text-xs text-[var(--lep-text-muted)]">Enviada el {fecha(b.enviada)} · {tab === "caducadas" ? "Caducó" : "Caduca"} el {fecha(b.caduca)}</p>
              </div>
              {tab !== "caducadas" && (
                <div className="flex w-full flex-col gap-2 md:w-48">
                  {tab === "revisar" ? (
                    <>
                      <AccionDirecta
                        estilo="lima" className="w-full" okMensaje="Publicación aprobada."
                        accion={() => moderarBolsa(b.id, "aprobar")}
                        confirmar={{ titulo: "Publicar en la bolsa", descripcion: `${b.nombre} (${b.categoria}) será visible para todos hasta el ${fecha(b.caduca)}. Se publica el contacto: ${b.contacto}.`, textoConfirmar: "Publicar" }}
                      >Publicar</AccionDirecta>
                      <AccionDirecta
                        estilo="peligro" className="w-full" okMensaje="Publicación retirada."
                        accion={() => moderarBolsa(b.id, "rechazar")}
                        confirmar={{ titulo: "Rechazar publicación", descripcion: `La publicación de ${b.nombre} no se mostrará y pasará a Caducadas.`, textoConfirmar: "Rechazar", riesgo: true }}
                      >Rechazar…</AccionDirecta>
                    </>
                  ) : (
                    <AccionDirecta
                      estilo="peligro" className="w-full" okMensaje="Publicación retirada."
                      accion={() => moderarBolsa(b.id, "despublicar")}
                      confirmar={{ titulo: "Despublicar", descripcion: `${b.nombre} dejará de verse en la bolsa pública. Estaba publicada hasta el ${fecha(b.caduca)}.`, textoConfirmar: "Despublicar", riesgo: true }}
                    >Despublicar…</AccionDirecta>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
