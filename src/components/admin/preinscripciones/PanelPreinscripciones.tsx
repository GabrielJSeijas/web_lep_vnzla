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
const tonoSituacion = (s: PreinscripcionVista["situacion"]) => (s === "APROBADA" ? "activo" : s === "DEVUELTA" ? "borrador" : "neutro");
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
  const [estados, setEstados] = useState<Record<number, Estado>>({});
  const [devolviendo, setDevolviendo] = useState(false);
  const [confirmandoAprobar, setConfirmandoAprobar] = useState(false);
  const [cola, setCola] = useState<CredencialGenerada[]>([]);
  const [telefonoCreds, setTelefonoCreds] = useState<string | null>(null);
  const [pendiente, empezar] = useTransition();
  const fichaRef = useRef<HTMLDivElement>(null);

  const conteos = useMemo(() => contarCola(items), [items]);
  const visibles = useMemo(() => filtrarCola(items, filtro, texto), [items, filtro, texto]);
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
        empresaId: eleccion,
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
                      <span className="flex items-start justify-between gap-2">
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-extrabold text-[var(--lep-navy)]">{p.empresa}</span>
                          {p.marca && <span className="block truncate text-xs text-[var(--lep-text-muted)]">{p.marca}</span>}
                        </span>
                        <StatusBadge tono={tonoSituacion(p.situacion)}>{textoSituacion[p.situacion]}</StatusBadge>
                      </span>
                      <span className="mt-2 flex flex-wrap items-center gap-1.5">
                        {p.categorias.map((c) => <CategoryChip key={c}>{c}</CategoryChip>)}
                        <span className="text-xs text-[var(--lep-text-muted)]">{p.jugadores.length} jugadores · {fechaCorta(p.creadaEn)}</span>
                        {alertas > 0 && <StatusBadge tono="alerta">! {alertas} {alertas === 1 ? "alerta" : "alertas"}</StatusBadge>}
                      </span>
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
            <div ref={fichaRef} className="flex min-h-full flex-col gap-4 pb-24">
              <button type="button" onClick={() => setVer(false)} className={`${BOTON_CONTORNO} self-start lg:hidden`}>← Volver a la lista</button>

              <header className="rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-extrabold text-[var(--lep-navy)]">{actual.empresa}</h2>
                    <p className="text-sm text-[var(--lep-text-muted)]">{actual.marca ? `${actual.marca} · ` : ""}{actual.ciudad} · {actual.fechas}</p>
                    <p className="mt-1 text-xs text-[var(--lep-text-soft)]">Recibida el {fechaCorta(actual.creadaEn)}{actual.origen ? ` · origen: ${actual.origen}` : ""}</p>
                  </div>
                  <StatusBadge tono={tonoSituacion(actual.situacion)}>{textoSituacion[actual.situacion]}</StatusBadge>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">{actual.categorias.map((c) => <CategoryChip key={c}>{c}</CategoryChip>)}</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a href={actual.urlWhatsApp} target="_blank" rel="noopener noreferrer" className={BOTON_CONTORNO}>WhatsApp capitán</a>
                  <button type="button" onClick={() => copiar(actual.aviso)} className={BOTON_CONTORNO}><IconoCopiar size={15} /> Copiar aviso interno</button>
                  <a href={actual.urlGrupo} target="_blank" rel="noopener noreferrer" className={BOTON_CONTORNO}>Enviar al grupo</a>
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
                              <p className="text-xs text-[var(--lep-text-muted)]">{j.cedula} · {j.categoria} · {j.posicion || "Sin posición"}</p>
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
              <div className="sticky bottom-0 -mx-1 mt-auto rounded-xl border border-[var(--lep-border-strong)] bg-[var(--lep-surface)] p-3 shadow-[0_-4px_16px_rgb(15_33_71/0.08)]" style={{ bottom: "var(--lep-toast-offset-bottom, 0px)" }}>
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
