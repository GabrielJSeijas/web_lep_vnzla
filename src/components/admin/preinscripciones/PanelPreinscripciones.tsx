"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  aprobarSinAlertas, cedulasSinAlertas, contarCola, contarDecisiones, faltantesParaAprobar, filtrarCola, filtroColaDe,
  puedeAprobar, type Decisiones, type FiltroCola,
} from "@/lib/admin/revision";
import { mensajeCredenciales } from "@/lib/admin/credenciales";
import { rutaEquipos } from "@/lib/admin/rutas";
import type { PreinscripcionVista } from "@/server/adapters/panel/preinscripciones";
import type { CredencialGenerada } from "@/server/adapters/panel/tipos";
import { aprobarConRevision, devolverConNota } from "@/server/actions/panel/preinscripciones";
import { ConfirmDialog } from "../ConfirmDialog";
import { CredentialsModal } from "../CredentialsModal";
import { IconoAlerta, IconoCandado, IconoChevronAbajo, IconoCopiar } from "../Iconos";
import { useToast } from "../ToastProvider";
import { useUnsavedChanges } from "../UnsavedChangesProvider";
import { CategoryChip, EmptyState, StatusBadge } from "../ui";
import { AlertaFila, BOTON_CONTORNO, BOTON_LIMA, BOTON_NAVY, Buscador, Decision, INPUT, MasterDetail, Pildora, Seccion } from "./piezas";

const PILDORAS: { clave: FiltroCola; texto: string }[] = [
  { clave: "todas", texto: "Todas" },
  { clave: "nueva", texto: "Nueva" },
  { clave: "devuelta", texto: "Devuelta" },
  { clave: "aprobada", texto: "Aprobada" },
];

const fechaCorta = (iso: string) => new Intl.DateTimeFormat("es-VE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Caracas" }).format(new Date(iso));
const tonoSituacion = (s: PreinscripcionVista["situacion"]) => (s === "APROBADA" ? "activo" : s === "DEVUELTA" ? "borrador" : "activo");
const textoSituacion = { NUEVA: "Nueva", DEVUELTA: "Devuelta", APROBADA: "Aprobada" } as const;

type Estado = { decisiones: Decisiones; notas: Record<string, string>; empresa: string };
const vacio: Estado = { decisiones: {}, notas: {}, empresa: "" };

export function PanelPreinscripciones({
  items, minimo, soloLectura, inicial,
}: {
  items: PreinscripcionVista[];
  minimo: number;
  soloLectura: boolean;
  inicial: { estado?: string; id?: number };
}) {
  const router = useRouter();
  const toast = useToast();
  const { setHasUnsavedChanges } = useUnsavedChanges();
  const [filtro, setFiltro] = useState<FiltroCola>(inicial.id ? "todas" : filtroColaDe(inicial.estado));
  const [texto, setTexto] = useState("");
  const [id, setId] = useState<number | null>(inicial.id && items.some((i) => i.id === inicial.id) ? inicial.id : null);
  const [ver, setVer] = useState(Boolean(inicial.id));
  const [vistas, setVistas] = useState<Set<number>>(() => {
    const s = new Set<number>();
    if (inicial.id) s.add(inicial.id);
    return s;
  });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("lep_pre_vistas");
      if (!raw) return;
      const ids = JSON.parse(raw) as number[];
      if (!Array.isArray(ids) || ids.length === 0) return;
      setVistas((prev) => {
        const next = new Set(prev);
        for (const n of ids) next.add(n);
        if (inicial.id) next.add(inicial.id);
        return next;
      });
    } catch {}
  }, [inicial.id]);
  const [estados, setEstados] = useState<Record<number, Estado>>({});
  const [devolviendo, setDevolviendo] = useState(false);
  const [confirmandoAprobar, setConfirmandoAprobar] = useState(false);
  const [cola, setCola] = useState<CredencialGenerada[]>([]);
  const [telefonoCreds, setTelefonoCreds] = useState<string | null>(null);
  const [pendiente, empezar] = useTransition();
  const fichaRef = useRef<HTMLDivElement>(null);

  const conteos = useMemo(() => {
    const base = contarCola(items);
    const nuevasSinVer = items.filter((i) => i.situacion === "NUEVA" && !vistas.has(i.id)).length;
    return { ...base, nueva: nuevasSinVer };
  }, [items, vistas]);
  const visibles = useMemo(() => {
    const base = filtrarCola(items, filtro, texto);
    return filtro === "nueva" ? base.filter((i) => !vistas.has(i.id)) : base;
  }, [items, filtro, texto, vistas]);
  // Equipos por categoría (sin contar los aprobados ya contados aparte): total y cuántos tienen datos pendientes.
  const porCategoria = useMemo(() => {
    const m = new Map<string, { total: number; incompletos: number }>();
    for (const i of items) {
      if (i.situacion === "DEVUELTA") continue;
      for (const c of i.categorias) {
        const f = m.get(c) ?? { total: 0, incompletos: 0 };
        f.total += 1;
        if (i.faltantes.length > 0) f.incompletos += 1;
        m.set(c, f);
      }
    }
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b, "es"));
  }, [items]);
  const actual = items.find((i) => i.id === id) ?? null;
  const est = (actual && estados[actual.id]) || vacio;

  // La URL refleja el filtro y la selección (se puede compartir y sobrevive a recargar).
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    p.delete("situacion");
    if (filtro === "nueva") p.delete("estado"); else p.set("estado", filtro);
    if (id) p.set("id", String(id)); else p.delete("id");
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [filtro, id]);

  const sucio = Object.values(estados).some((e) => Object.keys(e.decisiones).length > 0 || Object.values(e.notas).some(Boolean));
  useEffect(() => {
    setHasUnsavedChanges(sucio);
    return () => setHasUnsavedChanges(false);
  }, [sucio, setHasUnsavedChanges]);

  const cambiar = useCallback((preId: number, f: (e: Estado) => Estado) => setEstados((m) => ({ ...m, [preId]: f(m[preId] ?? vacio) })), []);

  function elegir(preId: number) {
    setId(preId);
    setVer(true);
    setVistas((prev) => {
      if (prev.has(preId)) return prev;
      const next = new Set(prev);
      next.add(preId);
      try {
        window.localStorage.setItem("lep_pre_vistas", JSON.stringify([...next]));
      } catch {}
      return next;
    });
    fichaRef.current?.scrollTo?.({ top: 0 });
  }

  const aprobadasCedulas = actual ? actual.jugadores.filter((j) => (est.decisiones[j.cedula] ?? "pendiente") === "aprobado").map((j) => j.cedula) : [];
  const cuentas = actual ? contarDecisiones(actual.jugadores, est.decisiones) : { aprobados: 0, rechazados: 0, sinRevisar: 0 };
  const faltan = faltantesParaAprobar(minimo, cuentas.aprobados);
  const sinAlertas = actual ? cedulasSinAlertas(actual.jugadores, est.decisiones) : [];

  const hayParecidas = Boolean(actual && actual.parecidas.length > 0 && actual.situacion !== "APROBADA");
  const eleccion = est.empresa;
  const eleccionValida = !hayParecidas || eleccion !== "";
  const reutiliza = eleccion && eleccion !== "nueva" ? actual?.parecidas.find((p) => String(p.id) === eleccion) : undefined;
  const conflictoSufijo = actual && reutiliza ? actual.categorias.filter((c) => (reutiliza.equiposPorCategoria[c] ?? 0) > 0) : [];

  function aprobar() {
    if (!actual) return;
    setConfirmandoAprobar(false);
    empezar(async () => {
      const r = await aprobarConRevision({
        preinscripcionId: actual.id,
        empresaId: eleccion || (actual.empresaId ? String(actual.empresaId) : ""),
        aprobados: aprobadasCedulas,
        rechazados: actual.jugadores.filter((j) => est.decisiones[j.cedula] === "rechazado").map((j) => ({ nombre: j.nombre, nota: est.notas[j.cedula] ?? "" })),
        confirmarBajoMinimo: faltan > 0,
      });
      if (!r.ok) {
        toast.error(r.mensaje ?? "No pudimos aprobar la inscripción.");
        return;
      }
      setEstados((m) => ({ ...m, [actual.id]: vacio }));
      const creds = "credenciales" in r ? (r.credenciales ?? []) : [];
      toast.ok("Equipo aprobado, se han generado sus credenciales");
      if (creds.length) {
        setTelefonoCreds(actual.whatsapp);
        setCola(creds);
      }
      router.refresh();
    });
  }

  function devolver(nota: string) {
    if (!actual) return;
    setDevolviendo(false);
    empezar(async () => {
      const r = await devolverConNota(actual.id, nota);
      if (r.ok) {
        toast.ok("Devuelta con tu nota.");
        setEstados((m) => ({ ...m, [actual.id]: vacio }));
        router.refresh();
      } else toast.error((!r.ok && (r.errores?.nota ?? r.mensaje)) || "No pudimos devolver la inscripción.");
    });
  }

  async function copiar(textoACopiar: string) {
    try {
      await navigator.clipboard.writeText(textoACopiar);
      toast.ok("Copiado.");
    } catch {
      toast.error("Tu navegador no permitió copiar.");
    }
  }

  const credActual = cola[0];

  return (
    <>
      <MasterDetail
        mostrarFicha={ver && Boolean(actual)}
        lista={
          <>
            <Buscador valor={texto} onCambio={setTexto} placeholder="Buscar empresa, contacto o categoría" etiqueta="Buscar inscripciones" />
            {porCategoria.length > 0 && (
              <ul className="flex flex-wrap gap-1.5" aria-label="Equipos por categoría">
                {porCategoria.map(([c, f]) => (
                  <li key={c} className="rounded-lg bg-[var(--lep-surface-muted)] px-2.5 py-1 text-xs font-bold text-[var(--lep-navy)]">
                    {c}: {f.total} {f.total === 1 ? "equipo" : "equipos"}
                    {f.incompletos > 0 && <span className="font-medium text-[var(--lep-text-muted)]"> · {f.incompletos} con datos pendientes</span>}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por estado">
              {PILDORAS.map((p) => (
                <Pildora key={p.clave} activa={filtro === p.clave} onClick={() => setFiltro(p.clave)}>
                  {p.texto} {conteos[p.clave]}
                </Pildora>
              ))}
            </div>
            <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5" aria-label="Inscripciones">
              {visibles.length === 0 && (
                <li>
                  <EmptyState titulo="No hay inscripciones aquí" descripcion={texto ? "Prueba con otra búsqueda." : "Cuando lleguen nuevas inscripciones de esta parada, aparecerán en esta lista."} />
                </li>
              )}
              {visibles.map((p) => {
                const alertas = p.jugadores.reduce((n, j) => n + j.alertas.length, 0);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => elegir(p.id)}
                      aria-current={p.id === id ? "true" : undefined}
                      className={`w-full rounded-xl border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lep-navy)] ${p.id === id ? "border-[var(--lep-navy)] bg-[var(--lep-surface)] shadow-sm" : "border-[var(--lep-border)] bg-[var(--lep-surface)] hover:border-[var(--lep-border-strong)]"}`}
                    >
                      <div className="flex items-center gap-3.5">
                        {p.logoUrl && (
                          <img
                            src={p.logoUrl}
                            alt={p.empresa}
                            className="h-14 w-20 shrink-0 rounded-xl bg-white object-contain p-1"
                            loading="lazy"
                          />
                        )}
                        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-extrabold text-[var(--lep-navy)]">{p.empresa}</span>
                              {p.marca && p.marca !== p.empresa && (
                                <span className="block truncate text-xs text-[var(--lep-text-muted)]">{p.marca}</span>
                              )}
                            </span>
                            {p.situacion === "NUEVA" ? (
                              !vistas.has(p.id) ? (
                                <span
                                  title="Nueva (sin revisar)"
                                  aria-label="Nueva (sin revisar)"
                                  className="relative inline-flex size-3.5 shrink-0 items-center justify-center"
                                >
                                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#c3e72e]/70" aria-hidden />
                                  <span className="relative inline-flex size-3 rounded-full border-2 border-[#0f2147] bg-[#c3e72e]" />
                                </span>
                              ) : null
                            ) : (
                              <StatusBadge tono={tonoSituacion(p.situacion)}>{textoSituacion[p.situacion]}</StatusBadge>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {p.categorias.map((c) => <CategoryChip key={c}>{c}</CategoryChip>)}
                            <span className="text-xs text-[var(--lep-text-muted)]">{p.jugadores.length} jugadores · {fechaCorta(p.creadaEn)}</span>
                            {alertas > 0 && <StatusBadge tono="alerta">! {alertas} {alertas === 1 ? "alerta" : "alertas"}</StatusBadge>}
                            {p.faltantes.length > 0 && <StatusBadge tono="borrador">Faltan {p.faltantes.length} datos</StatusBadge>}
                          </div>
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        }
        ficha={
          !actual ? (
            <div className="hidden h-full items-center justify-center lg:flex">
              <EmptyState titulo="Elige una inscripción" descripcion="Selecciona una de la lista para revisar sus jugadores y decidir." />
            </div>
          ) : (
            <div ref={fichaRef} className="flex min-h-full flex-col gap-4 pb-4">
              <button type="button" onClick={() => setVer(false)} className={`${BOTON_CONTORNO} self-start lg:hidden`}>← Volver a la lista</button>

              {actual.faltantes.length > 0 && (
                <div role="note" className="rounded-2xl border border-[#e8c34a] bg-[#fff8e1] p-4 text-sm text-[#5a4400]">
                  <p className="font-extrabold">Datos que aún faltan ({actual.faltantes.length})</p>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
                    {actual.faltantes.map((f) => <li key={f}>{f}</li>)}
                  </ul>
                  <p className="mt-2 text-xs">El equipo los completa desde su panel. Puedes aprobar igual; lo que ya cargó se conserva.</p>
                </div>
              )}

              <header className="rounded-2xl bg-[var(--lep-surface)] p-5 shadow-xs">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  {actual.logoUrl && (
                    <div className="flex h-24 w-32 shrink-0 items-center justify-center rounded-2xl bg-white p-2.5 sm:h-28 sm:w-36">
                      <img
                        src={actual.logoUrl}
                        alt={actual.empresa}
                        className="h-full w-full object-contain"
                        loading="lazy"
                      />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate text-2xl font-black tracking-tight text-[var(--lep-navy)]">
                            {actual.empresa}
                          </h2>
                          {actual.categorias.map((c) => (
                            <CategoryChip key={c}>{c}</CategoryChip>
                          ))}
                        </div>
                        <p className="mt-1 text-sm font-medium text-[var(--lep-text-muted)]">
                          {actual.marca && actual.marca !== actual.empresa ? `${actual.marca} · ` : ""}
                          {actual.ciudad} · {actual.fechas}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <a
                          href={actual.urlWhatsApp}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="WhatsApp capitán"
                          aria-label="WhatsApp capitán"
                          className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 transition hover:bg-emerald-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                        >
                          <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
                            <path d="M12.04 2a9.94 9.94 0 0 0-8.49 15.14L2 22l5-1.48A9.94 9.94 0 1 0 12.04 2Zm0 18.1a8.16 8.16 0 0 1-4.16-1.14l-.3-.18-2.97.88.89-2.89-.2-.3a8.16 8.16 0 1 1 6.74 3.63Zm4.48-6.11c-.25-.12-1.45-.72-1.67-.8-.22-.08-.39-.12-.55.12-.17.25-.63.8-.77.96-.14.17-.28.19-.53.06a6.68 6.68 0 0 1-1.97-1.22 7.36 7.36 0 0 1-1.36-1.7c-.14-.24-.02-.38.11-.5.11-.11.24-.29.37-.43.12-.14.16-.25.24-.41.08-.17.04-.31-.02-.43-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47c-.17 0-.43.06-.66.31-.22.25-.86.84-.86 2.05s.88 2.38 1 2.55c.12.17 1.73 2.64 4.19 3.7.59.25 1.04.4 1.4.51.59.19 1.12.16 1.54.1.47-.07 1.45-.59 1.65-1.16.21-.57.21-1.06.15-1.16-.06-.1-.22-.16-.47-.28Z" />
                          </svg>
                        </a>
                        {actual.situacion === "NUEVA" ? (
                          !vistas.has(actual.id) ? (
                            <span
                              title="Nueva (sin revisar)"
                              aria-label="Nueva (sin revisar)"
                              className="relative inline-flex size-3.5 shrink-0 items-center justify-center"
                            >
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#c3e72e]/70" aria-hidden />
                              <span className="relative inline-flex size-3 rounded-full border-2 border-[#0f2147] bg-[#c3e72e]" />
                            </span>
                          ) : null
                        ) : (
                          <StatusBadge tono={tonoSituacion(actual.situacion)}>{textoSituacion[actual.situacion]}</StatusBadge>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-3 text-xs text-[var(--lep-text-soft)]">
                      <span>
                        <strong className="font-bold text-[var(--lep-text-muted)]">Recibida:</strong>{" "}
                        {fechaCorta(actual.creadaEn)}
                      </span>
                      <span>
                        <strong className="font-bold text-[var(--lep-text-muted)]">Jugadores:</strong>{" "}
                        {actual.jugadores.length}
                      </span>
                      {actual.origen && (
                        <span>
                          <strong className="font-bold text-[var(--lep-text-muted)]">Origen:</strong>{" "}
                          {actual.origen}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </header>

              {hayParecidas && (
                <Seccion titulo="Empresa parecida detectada">
                  <fieldset className="flex flex-col gap-2" aria-describedby="ayuda-empresa">
                    <legend className="sr-only">Qué hacer con la empresa</legend>
                    <p id="ayuda-empresa" className="text-sm text-[var(--lep-text-muted)]">Encontramos empresas con un nombre parecido. Elige una opción antes de aprobar.</p>
                    {actual.parecidas.map((p) => (
                      <label key={p.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-[var(--lep-border-strong)] px-3 text-sm font-semibold has-[:checked]:border-[var(--lep-navy)] has-[:checked]:bg-[var(--lep-surface-muted)]">
                        <input type="radio" name={`empresa-${actual.id}`} checked={eleccion === String(p.id)} onChange={() => cambiar(actual.id, (e) => ({ ...e, empresa: String(p.id) }))} className="size-4 accent-[var(--lep-navy)]" disabled={soloLectura} />
                        Reutilizar empresa existente: {p.nombre}{p.marca ? ` (${p.marca})` : ""}
                      </label>
                    ))}
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-[var(--lep-border-strong)] px-3 text-sm font-semibold has-[:checked]:border-[var(--lep-navy)] has-[:checked]:bg-[var(--lep-surface-muted)]">
                      <input type="radio" name={`empresa-${actual.id}`} checked={eleccion === "nueva"} onChange={() => cambiar(actual.id, (e) => ({ ...e, empresa: "nueva" }))} className="size-4 accent-[var(--lep-navy)]" disabled={soloLectura} />
                      Crear empresa nueva
                    </label>
                    {conflictoSufijo.length > 0 && (
                      <p className="rounded-lg bg-[var(--lep-surface-muted)] px-3 py-2 text-sm font-semibold text-[var(--lep-navy)]">
                        Se asignará sufijo automático {String.fromCharCode(65 + Math.max(...conflictoSufijo.map((c) => reutiliza?.equiposPorCategoria[c] ?? 1)))} en {conflictoSufijo.join(", ")}.
                      </p>
                    )}
                  </fieldset>
                </Seccion>
              )}

              <details open className="group rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface)]">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-xl px-4 text-[13px] font-extrabold tracking-wide text-[var(--lep-navy)] uppercase">
                  Datos de contacto <IconoChevronAbajo size={16} className="transition group-open:rotate-180" />
                </summary>
                <dl className="grid gap-x-6 gap-y-2 border-t border-[var(--lep-border)] p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  {([["Contacto", actual.cargo ? `${actual.contacto} (${actual.cargo})` : actual.contacto], ["WhatsApp", actual.whatsapp], ["Correo", actual.correo], ["Sector", actual.sector], ["Se enteró por", actual.comoSupo ?? "—"]] as const).map(([k, v]) => (
                    <div key={k}><dt className="text-xs font-bold text-[var(--lep-text-muted)] uppercase">{k}</dt><dd className="break-words text-[var(--lep-text)]">{v}</dd></div>
                  ))}
                </dl>
              </details>

              <Seccion
                titulo="Nómina de jugadores"
                contador={actual.jugadores.length}
                accion={
                  actual.situacion !== "APROBADA" && !soloLectura && sinAlertas.length > 0 ? (
                    <button type="button" className={BOTON_CONTORNO} onClick={() => cambiar(actual.id, (e) => ({ ...e, decisiones: aprobarSinAlertas(actual.jugadores, e.decisiones) }))}>
                      Aprobar sin alertas ({sinAlertas.length})
                    </button>
                  ) : undefined
                }
              >
                {actual.situacion !== "APROBADA" && (
                  <p className="mb-3 text-sm font-semibold text-[var(--lep-navy)]" aria-live="polite">
                    <span className="mr-2 inline-flex rounded-full bg-[var(--lep-surface-muted)] px-2.5 py-0.5 text-xs font-extrabold" aria-label={`${cuentas.aprobados} aprobados de ${minimo} necesarios`}>{cuentas.aprobados} de {minimo}</span>{cuentas.aprobados} aprobados · {cuentas.rechazados} rechazados · {cuentas.sinRevisar} sin revisar · Mínimo requerido: {minimo}
                  </p>
                )}
                {actual.jugadores.length === 0 ? (
                  <p className="text-sm text-[var(--lep-text-muted)]">No enviaron lista de jugadores.</p>
                ) : (
                  <ul className="divide-y divide-[var(--lep-border)]">
                    {actual.jugadores.map((j) => {
                      const d = est.decisiones[j.cedula] ?? "pendiente";
                      return (
                        <li key={`${j.cedula}-${j.nombre}`} className="py-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-bold text-[var(--lep-text)]">{j.nombre}</p>
                              <p className="text-xs text-[var(--lep-text-muted)]">{j.cedula || "Sin cédula"} · Federación: {j.categoriaFederacion || "sin indicar"}</p>
                            </div>
                            {actual.situacion !== "APROBADA" && (
                              <Decision nombre={j.nombre} valor={d} deshabilitado={soloLectura} onCambio={(v) => cambiar(actual.id, (e) => ({ ...e, decisiones: { ...e.decisiones, [j.cedula]: v } }))} />
                            )}
                          </div>
                          {j.alertas.map((a) => <AlertaFila key={a}>{a}</AlertaFila>)}
                          {d === "rechazado" && (
                            <label className="mt-2 block">
                              <span className="text-xs font-bold text-[var(--lep-text-muted)]">Motivo (opcional)</span>
                              <input className={INPUT} placeholder="Ej. Cédula no coincide" value={est.notas[j.cedula] ?? ""} onChange={(ev) => cambiar(actual.id, (e) => ({ ...e, notas: { ...e.notas, [j.cedula]: ev.target.value } }))} />
                            </label>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Seccion>

              {actual.nota && actual.situacion === "DEVUELTA" && (
                <Seccion titulo="Nota de devolución">
                  <p className="text-sm text-[var(--lep-text)]">{actual.nota}</p>
                </Seccion>
              )}

              {/* Barra de decisión fija al fondo */}
              <div className="sticky bottom-0 mt-auto rounded-xl border border-[var(--lep-border-strong)] bg-[var(--lep-surface)] p-3 shadow-[0_-4px_16px_rgb(15_33_71/0.08)]" style={{ bottom: "var(--lep-toast-offset-bottom, 0px)" }}>
                {soloLectura ? (
                  <p className="flex items-center gap-2 text-sm font-semibold text-[var(--lep-navy)]"><IconoCandado size={16} /> Parada finalizada: solo lectura.</p>
                ) : actual.situacion === "APROBADA" ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[var(--lep-navy)]">Inscripción aprobada.</p>
                    <div className="flex flex-wrap gap-2">
                      <Link href={rutaEquipos({ equipoId: actual.equipoId ?? undefined })} className={BOTON_NAVY}>Ver ficha en Equipos →</Link>
                      <a href={actual.urlWhatsApp} target="_blank" rel="noopener noreferrer" className={BOTON_CONTORNO}>WhatsApp capitán</a>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--lep-text-muted)]" aria-live="polite">
                      {faltan > 0 ? <><IconoAlerta size={15} /> Tiene {cuentas.aprobados} de {minimo} recomendados. Si apruebas, te pediremos confirmar.</> : minimo === 0 ? "Sin mínimo de jugadores: puedes aprobar aunque no haya aprobados." : "Mínimo de jugadores alcanzado."}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className={BOTON_CONTORNO} onClick={() => setDevolviendo(true)} disabled={pendiente}>Devolver con nota…</button>
                      <button type="button" className={BOTON_LIMA} disabled={!eleccionValida || pendiente} onClick={() => (faltan > 0 || cuentas.sinRevisar > 0 ? setConfirmandoAprobar(true) : aprobar())} title={!eleccionValida ? "Elige primero qué hacer con la empresa parecida" : undefined}>
                        {pendiente ? "Aprobando…" : "Aprobar inscripción"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )
        }
      />

      <ConfirmDialog
        abierto={devolviendo}
        variante="motivo"
        titulo="Devolver con nota"
        descripcion="La nota queda guardada con la inscripción. Avísale al capitán por WhatsApp."
        etiquetaMotivo="Nota de corrección (obligatoria)"
        placeholderMotivo="Ej. Falta la cédula de dos jugadores"
        textoConfirmar="Devolver"
        onCancelar={() => setDevolviendo(false)}
        onConfirmar={devolver}
      />
      <ConfirmDialog
        abierto={confirmandoAprobar}
        variante="simple"
        titulo={faltan > 0 ? "Equipo por debajo del mínimo" : "Hay jugadores sin revisar"}
        descripcion={
          faltan > 0
            ? `El mínimo recomendado por equipo para esta parada es de ${minimo} jugadores aprobados y actualmente tiene ${cuentas.aprobados}.${cuentas.sinRevisar > 0 ? ` Además, hay ${cuentas.sinRevisar} sin revisar que no entrarán a la nómina.` : ""} ¿Deseas aprobar esta inscripción de todas formas?`
            : `${cuentas.sinRevisar} jugador(es) sin decidir no entrarán a la nómina del equipo. ¿Aprobar de todos modos?`
        }
        textoConfirmar="Sí, aprobar igual"
        onCancelar={() => setConfirmandoAprobar(false)}
        onConfirmar={aprobar}
      />
      {credActual && (
        <CredentialsModal
          abierto
          titulo="Equipo aprobado, se han generado sus credenciales"
          subtitulo={`${credActual.equipo} · ${credActual.categoria}`}
          usuario={credActual.usuario}
          clave={credActual.clave}
          resumen={cola.length > 1 ? `Credencial 1 de ${cola.length}` : undefined}
          telefonoWhatsApp={telefonoCreds}
          mensajeWhatsApp={mensajeCredenciales({ equipo: credActual.equipo, usuario: credActual.usuario, clave: credActual.clave, url: `${typeof window === "undefined" ? "" : window.location.origin}/equipo/login` })}
          onClose={() => setCola((c) => c.slice(1))}
        />
      )}
    </>
  );
}
