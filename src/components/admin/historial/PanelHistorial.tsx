"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { rutaEliminatorias, rutaGrilla } from "@/lib/admin/rutas";
import { diffPayload } from "@/lib/fase2/diff";
import type { Json, TipoEventoPartido } from "@/lib/fase2/tipos";
import { TIPOS_EVENTO } from "@/lib/fase2/tipos";
import { ETIQUETA_ROL, ETIQUETA_TIPO, etiquetaEvento } from "@/lib/fase2/ui";
import { IconoCerrar } from "../Iconos";
import { BOTON_CONTORNO, INPUT } from "../preinscripciones/piezas";
import { CategoryChip, EmptyState, RoleBadge, SkeletonTabla, StatusBadge } from "../ui";

// Vista de solo lectura: no importa acciones del servidor y no tiene controles que cambien datos.

export type EventoFila = {
  id: string;
  partidoId: number | null;
  edicionId: number;
  ciudad: string;
  categoria: string | null;
  tipo: TipoEventoPartido;
  version: number;
  usuario: string;
  rol: keyof typeof ETIQUETA_ROL;
  motivo: string;
  payloadAnterior: Json | null;
  payloadNuevo: Json | null;
  creadoEn: string;
};

type Props = {
  items: EventoFila[];
  total: number;
  pagina: number;
  porPagina: number;
  actores: { id: number; usuario: string }[];
  categorias: { id: number; nombre: string }[];
  filtros: { parada: "activa" | "todas"; cat?: number; tipo?: string; usuario?: number; partido?: number; desde?: string; hasta?: string };
  paradaActiva: string;
  puedeVerTodas: boolean;
  /** Categoría del evento abierto, por id de categoría (para el enlace a eliminatorias). */
  catPorNombre: Record<string, number>;
};

const fechaHora = (iso: string) => new Intl.DateTimeFormat("es-VE", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Caracas" }).format(new Date(iso));
const TIPOS_LLAVE: TipoEventoPartido[] = ["REAPERTURA_LLAVE", "INVALIDACION_CASCADA", "RESTAURACION_VERSION"];

export function PanelHistorial(p: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [cargando, empezar] = useTransition();
  const [abierto, setAbierto] = useState<EventoFila | null>(null);
  const [verFiltros, setVerFiltros] = useState(false);
  const [busca, setBusca] = useState(p.filtros.partido ? String(p.filtros.partido) : "");
  const [sinCambios, setSinCambios] = useState(false);

  function ir(cambios: Record<string, string | undefined>) {
    const q = new URLSearchParams(sp.toString());
    q.delete("pagina"); q.delete("llaveId");
    for (const [k, v] of Object.entries(cambios)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    const s = q.toString();
    empezar(() => router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false }));
  }

  // El buscador de ID aplica solo, sin botón.
  useEffect(() => {
    const t = setTimeout(() => {
      const limpio = busca.replace(/\D/g, "");
      if ((limpio || "") !== String(p.filtros.partido ?? "")) ir({ partidoId: limpio || undefined, partido: undefined });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca]);

  useEffect(() => {
    function tecla(e: KeyboardEvent) { if (e.key === "Escape") setAbierto(null); }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  const chips: { clave: string; texto: string; quitar: Record<string, string | undefined> }[] = [];
  if (p.filtros.parada === "todas") chips.push({ clave: "parada", texto: "Todas las paradas", quitar: { parada: undefined } });
  if (p.filtros.cat) chips.push({ clave: "cat", texto: p.categorias.find((c) => c.id === p.filtros.cat)?.nombre ?? "Categoría", quitar: { cat: undefined } });
  if (p.filtros.tipo) chips.push({ clave: "tipo", texto: ETIQUETA_TIPO[p.filtros.tipo as TipoEventoPartido] ?? p.filtros.tipo, quitar: { tipo: undefined } });
  if (p.filtros.usuario) chips.push({ clave: "usuario", texto: p.actores.find((a) => a.id === p.filtros.usuario)?.usuario ?? "Usuario", quitar: { usuario: undefined } });
  if (p.filtros.partido) chips.push({ clave: "partido", texto: `Partido #P-${p.filtros.partido}`, quitar: { partidoId: undefined, partido: undefined } });
  if (p.filtros.desde || p.filtros.hasta) chips.push({ clave: "fechas", texto: `${p.filtros.desde ?? "…"} → ${p.filtros.hasta ?? "…"}`, quitar: { desde: undefined, hasta: undefined } });

  const totalPaginas = Math.max(1, Math.ceil(p.total / p.porPagina));
  const irPagina = (n: number) => {
    const q = new URLSearchParams(sp.toString());
    q.set("pagina", String(n));
    empezar(() => router.replace(`${pathname}?${q}`, { scroll: false }));
  };

  const campo = "text-xs font-bold text-[var(--lep-text-muted)]";
  const filtrosUI = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
      <label><span className={campo}>Parada</span>
        <select className={INPUT} value={p.filtros.parada} onChange={(e) => ir({ parada: e.target.value === "todas" ? "todas" : undefined })} disabled={!p.puedeVerTodas}>
          <option value="activa">{p.paradaActiva}</option>
          {p.puedeVerTodas && <option value="todas">Todas las paradas</option>}
        </select></label>
      <label><span className={campo}>Categoría</span>
        <select className={INPUT} value={p.filtros.cat ?? ""} onChange={(e) => ir({ cat: e.target.value || undefined })}>
          <option value="">Todas las categorías</option>
          {p.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select></label>
      <label><span className={campo}>Tipo de evento</span>
        <select className={INPUT} value={p.filtros.tipo ?? ""} onChange={(e) => ir({ tipo: e.target.value || undefined })}>
          <option value="">Todos los tipos</option>
          {TIPOS_EVENTO.map((t) => <option key={t} value={t}>{ETIQUETA_TIPO[t]}</option>)}
        </select></label>
      <label><span className={campo}>Actor</span>
        <select className={INPUT} value={p.filtros.usuario ?? ""} onChange={(e) => ir({ usuario: e.target.value || undefined })}>
          <option value="">Todos los actores</option>
          {p.actores.map((a) => <option key={a.id} value={a.id}>{a.usuario}</option>)}
        </select></label>
      <label><span className={campo}>Desde</span><input type="date" className={INPUT} value={p.filtros.desde ?? ""} onChange={(e) => ir({ desde: e.target.value || undefined })} /></label>
      <label><span className={campo}>Hasta</span><input type="date" className={INPUT} value={p.filtros.hasta ?? ""} onChange={(e) => ir({ hasta: e.target.value || undefined })} /></label>
    </div>
  );

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface-muted)] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="min-w-[12rem] flex-1 lg:max-w-xs">
            <span className="sr-only">Buscar por ID de partido o llave</span>
            <input type="search" inputMode="numeric" className={INPUT} placeholder="Buscar ID de partido o llave" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </label>
          <button type="button" className={`${BOTON_CONTORNO} lg:hidden`} aria-expanded={verFiltros} onClick={() => setVerFiltros((v) => !v)}>Filtros ({chips.length})</button>
        </div>
        <div className={`${verFiltros ? "block" : "hidden"} lg:block`}>{filtrosUI}</div>
        {chips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" aria-label="Filtros activos">
            {chips.map((c) => (
              <button key={c.clave} type="button" onClick={() => { if (c.clave === "partido") setBusca(""); ir(c.quitar); }} aria-label={`Quitar filtro ${c.texto}`}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[var(--lep-border-strong)] bg-[var(--lep-surface)] px-3 text-[12px] font-bold text-[var(--lep-navy)]">
                {c.texto} <IconoCerrar size={12} />
              </button>
            ))}
            <button type="button" onClick={() => { setBusca(""); empezar(() => router.replace(pathname, { scroll: false })); }} className="min-h-8 px-2 text-[12px] font-bold text-[var(--lep-navy)] underline underline-offset-2">Limpiar filtros</button>
          </div>
        )}
      </div>

      <p className="mb-2 text-sm font-semibold text-[var(--lep-text-muted)]" role="status">{p.total} {p.total === 1 ? "ticket" : "tickets"}</p>

      {cargando ? (
        <SkeletonTabla filas={6} />
      ) : p.items.length === 0 ? (
        <EmptyState titulo="No hay tickets con esos filtros" descripcion="Prueba quitando algún filtro o ampliando el rango de fechas." />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface)] lg:block">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Historial de tickets</caption>
              <thead className="bg-[var(--lep-surface-muted)] text-xs text-[var(--lep-text-muted)] uppercase">
                <tr>{["Fecha", "Evento", "Parada", "Partido", "Actor", "Versión"].map((h) => <th key={h} scope="col" className="px-3 py-2.5 font-extrabold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-[var(--lep-border)]">
                {p.items.map((e) => (
                  <tr key={e.id} aria-selected={abierto?.id === e.id} className={abierto?.id === e.id ? "bg-[var(--lep-surface-muted)]" : "hover:bg-[var(--lep-surface-muted)]"}>
                    <td className="px-3 py-2.5 whitespace-nowrap text-[var(--lep-text-muted)]">{fechaHora(e.creadoEn)}</td>
                    <td className="px-3 py-2.5"><button type="button" onClick={() => { setAbierto(e); setSinCambios(false); }} className="min-h-9 text-left font-bold text-[var(--lep-navy)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-[var(--lep-navy)]">{etiquetaEvento(e.tipo, e.payloadNuevo)}</button></td>
                    <td className="px-3 py-2.5">{e.ciudad}{e.categoria && <> <CategoryChip>{e.categoria}</CategoryChip></>}</td>
                    <td className="px-3 py-2.5 lep-tabular">{e.partidoId ? `#P-${e.partidoId}` : "—"}</td>
                    <td className="px-3 py-2.5">{e.usuario} <RoleBadge>{e.rol}</RoleBadge></td>
                    <td className="px-3 py-2.5 lep-tabular">v{e.version}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="grid gap-2 lg:hidden">
            {p.items.map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => { setAbierto(e); setSinCambios(false); }} className="w-full rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface)] p-3 text-left">
                  <span className="flex items-start justify-between gap-2"><span className="font-extrabold text-[var(--lep-navy)]">{etiquetaEvento(e.tipo, e.payloadNuevo)}</span><span className="text-xs text-[var(--lep-text-muted)]">v{e.version}</span></span>
                  <span className="mt-1 block text-xs text-[var(--lep-text-muted)]">{fechaHora(e.creadoEn)} · {e.usuario}</span>
                  <span className="mt-1.5 flex flex-wrap gap-1.5"><CategoryChip>{e.ciudad}</CategoryChip>{e.partidoId && <CategoryChip>#P-{e.partidoId}</CategoryChip>}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {totalPaginas > 1 && (
        <nav aria-label="Páginas" className="mt-4 flex items-center justify-between gap-3 text-sm font-bold">
          <button type="button" className={BOTON_CONTORNO} disabled={p.pagina <= 1} onClick={() => irPagina(p.pagina - 1)}>← Anteriores</button>
          <span>Página {p.pagina} de {totalPaginas}</span>
          <button type="button" className={BOTON_CONTORNO} disabled={p.pagina >= totalPaginas} onClick={() => irPagina(p.pagina + 1)}>Siguientes →</button>
        </nav>
      )}

      {abierto && (() => {
        const { filas, datosOcultos } = diffPayload(abierto.payloadAnterior, abierto.payloadNuevo);
        const cambiadas = filas.filter((f) => f.cambio !== "igual");
        const iguales = filas.filter((f) => f.cambio === "igual");
        const catId = abierto.categoria ? p.catPorNombre[abierto.categoria] : undefined;
        const enlace = abierto.partidoId
          ? TIPOS_LLAVE.includes(abierto.tipo)
            ? { href: rutaEliminatorias({ cat: catId, llaveId: abierto.partidoId }), texto: "Ver en eliminatorias →" }
            : { href: rutaGrilla({ partidoId: abierto.partidoId }), texto: "Ver en la grilla →" }
          : null;
        return (
          <div className="fixed inset-0 z-[60] flex items-end justify-end lg:items-stretch" role="presentation">
            <button type="button" aria-label="Cerrar detalle" className="absolute inset-0 bg-[rgba(9,21,48,0.4)]" onClick={() => setAbierto(null)} tabIndex={-1} />
            <aside role="dialog" aria-modal="true" aria-label={`Detalle: ${etiquetaEvento(abierto.tipo, abierto.payloadNuevo)}`} className="relative flex max-h-[85dvh] w-full flex-col overflow-y-auto rounded-t-2xl bg-[var(--lep-surface)] shadow-2xl lg:max-h-none lg:w-[440px] lg:rounded-none">
              <header className="sticky top-0 flex items-start justify-between gap-3 border-b border-[var(--lep-border)] bg-[var(--lep-surface)] p-4">
                <div>
                  <h2 className="text-lg font-extrabold text-[var(--lep-navy)]">{etiquetaEvento(abierto.tipo, abierto.payloadNuevo)}</h2>
                  <p className="text-xs text-[var(--lep-text-muted)]">{fechaHora(abierto.creadoEn)} · {abierto.usuario} ({ETIQUETA_ROL[abierto.rol]})</p>
                </div>
                <button type="button" onClick={() => setAbierto(null)} aria-label="Cerrar" className="grid size-10 place-items-center rounded-lg hover:bg-[var(--lep-surface-muted)]"><IconoCerrar size={18} /></button>
              </header>
              <div className="flex flex-1 flex-col gap-4 p-4">
                <div className="flex flex-wrap gap-1.5"><CategoryChip>{abierto.ciudad}</CategoryChip>{abierto.categoria && <CategoryChip>{abierto.categoria}</CategoryChip>}{abierto.partidoId && <CategoryChip>#P-{abierto.partidoId}</CategoryChip>}<StatusBadge tono="neutro">Versión de llave {abierto.version}</StatusBadge></div>
                <p className="text-sm"><b>Motivo:</b> {abierto.motivo || "Sin motivo registrado."}</p>
                <div>
                  <h3 className="mb-2 text-[12px] font-extrabold tracking-wide text-[var(--lep-text-muted)] uppercase">Cambios</h3>
                  {cambiadas.length === 0 && <p className="text-sm text-[var(--lep-text-muted)]">Sin diferencias de datos.</p>}
                  <ul className="grid gap-2">
                    {cambiadas.map((f) => (
                      <li key={f.clave} className="rounded-lg border border-[var(--lep-border)] p-2.5 text-sm">
                        <p className="text-xs font-bold text-[var(--lep-text-muted)]">{f.etiqueta}</p>
                        {f.antes !== null && <p className="font-semibold text-[var(--lep-danger)]"><span aria-hidden>− </span><span className="sr-only">Anterior: </span>{f.antes}</p>}
                        {f.despues !== null && <p className="font-semibold text-[var(--lep-navy)]"><span aria-hidden>+ </span><span className="sr-only">Nuevo: </span>{f.despues}</p>}
                      </li>
                    ))}
                  </ul>
                  {iguales.length > 0 && (
                    <div className="mt-2">
                      <button type="button" aria-expanded={sinCambios} onClick={() => setSinCambios((v) => !v)} className="min-h-9 text-[12px] font-bold text-[var(--lep-navy)] underline underline-offset-2">{sinCambios ? "Ocultar" : "Mostrar"} campos sin cambios ({iguales.length})</button>
                      {sinCambios && <ul className="mt-1 grid gap-1 text-sm text-[var(--lep-text-muted)]">{iguales.map((f) => <li key={f.clave}>{f.etiqueta}: {f.despues}</li>)}</ul>}
                    </div>
                  )}
                  {datosOcultos && <p className="mt-2 text-xs text-[var(--lep-text-soft)]">Algunos datos privados no se muestran.</p>}
                </div>
              </div>
              <footer className="sticky bottom-0 flex flex-wrap gap-2 border-t border-[var(--lep-border)] bg-[var(--lep-surface)] p-4">
                {abierto.partidoId && <button type="button" className={BOTON_CONTORNO} onClick={() => { setBusca(String(abierto.partidoId)); setAbierto(null); }}>Filtrar por #P-{abierto.partidoId}</button>}
                {enlace && <Link href={enlace.href} className={BOTON_CONTORNO}>{enlace.texto}</Link>}
              </footer>
            </aside>
          </div>
        );
      })()}
    </>
  );
}
