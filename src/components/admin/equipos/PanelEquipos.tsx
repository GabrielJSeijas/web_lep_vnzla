"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { etiquetaNivelPadel } from "@/lib/equipo/preinscripcion";
import { mensajeCredenciales } from "@/lib/admin/credenciales";
import { filtrarEquipos } from "@/lib/admin/revision";
import type { EquipoVista } from "@/server/adapters/panel/equipos";
import { NO_DISPONIBLE, type CredencialGenerada, type JugadorEquipoVista } from "@/server/adapters/panel/tipos";
import {
  alternarAcceso, asignarSinInscripcion, crearAcceso, eliminarJugadorAdmin, guardarDatosEquipo, regenerarClave, resolverJugador, retirarConMotivo, subirLogoEquipoAdmin, sugerirClave,
} from "@/server/actions/panel/equipos";
import { ConfirmDialog } from "../ConfirmDialog";
import { ModalJugadorAdmin } from "./ModalJugadorAdmin";
import { CredentialsModal } from "../CredentialsModal";
import { IconoCandado } from "../Iconos";
import { AlertaFila, BOTON_CONTORNO, BOTON_LIMA, BOTON_PELIGRO, Buscador, Decision, INPUT, MasterDetail, Pildora, Seccion } from "../preinscripciones/piezas";
import { useToast } from "../ToastProvider";
import { CategoryChip, EmptyState, StatusBadge } from "../ui";

type Opciones = { empresas: { id: number; nombre: string }[]; categorias: { id: number; nombre: string; codigo: string }[] };

type Confirmacion =
  | { tipo: "retirar" }
  | { tipo: "regenerar" }
  | { tipo: "acceso" }
  | { tipo: "rechazarAprobado"; jugador: JugadorEquipoVista }
  | { tipo: "eliminarJugador"; jugador: JugadorEquipoVista };

const textoSituacion = { APROBADO: "Aprobado", RETIRADO: "Retirado", PREINSCRITO: "Preinscrito", DEVUELTO: "Devuelto" } as const;

export function PanelEquipos({
  equipos, opciones, edicionId, soloLectura, revisionJugadores, inicial,
}: {
  equipos: EquipoVista[];
  opciones: Opciones;
  edicionId: number;
  soloLectura: boolean;
  /** false cuando el backend aún no guarda el estado de cada jugador. */
  revisionJugadores: boolean;
  inicial: { equipoId?: number; filtro?: string };
}) {
  const router = useRouter();
  const toast = useToast();
  const [texto, setTexto] = useState("");
  const [cat, setCat] = useState<number | undefined>();
  const [soloPend, setSoloPend] = useState(inicial.filtro === "pendientes");
  const [verRetirados, setVerRetirados] = useState(inicial.filtro === "retirados");
  const [id, setId] = useState<number | null>(inicial.equipoId && equipos.some((e) => e.id === inicial.equipoId) ? inicial.equipoId : null);
  const [ver, setVer] = useState(Boolean(inicial.equipoId));
  const [editando, setEditando] = useState(false);
  const [confirmar, setConfirmar] = useState<Confirmacion | null>(null);
  const [asignando, setAsignando] = useState(false);
  const [cola, setCola] = useState<{ cred: CredencialGenerada; telefono: string | null }[]>([]);
  const [rechazando, setRechazando] = useState<number | null>(null);
  const [notaRechazo, setNotaRechazo] = useState("");
  const [modalJugador, setModalJugador] = useState<{ abierto: boolean; jugador: JugadorEquipoVista | null }>({ abierto: false, jugador: null });
  const [pendiente, empezar] = useTransition();

  const visibles = useMemo(() => filtrarEquipos(equipos, { categoriaId: cat, soloPendientes: soloPend, verRetirados: verRetirados || soloPend ? verRetirados : false, texto }), [equipos, cat, soloPend, verRetirados, texto]);
  const actual = equipos.find((e) => e.id === id) ?? null;
  const totalPendientes = equipos.reduce((n, e) => (e.situacion === "RETIRADO" ? n : n + e.pendientes), 0);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    p.delete("equipoId"); p.delete("filtro");
    if (id) p.set("equipoId", String(id));
    if (soloPend) p.set("filtro", "pendientes"); else if (verRetirados) p.set("filtro", "retirados");
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [id, soloPend, verRetirados]);

  function elegir(e: number) {
    setId(e); setVer(true); setEditando(false); setRechazando(null); setNotaRechazo("");
  }

  function correr(f: () => Promise<{ ok: boolean; mensaje?: string; errores?: Record<string, string>; credenciales?: CredencialGenerada[] }>, exito?: string) {
    empezar(async () => {
      const r = await f();
      if (!r.ok) {
        toast.error(r.errores ? Object.values(r.errores)[0] : (r.mensaje ?? "No pudimos completar la acción."));
        return;
      }
      toast.ok(r.mensaje ?? exito ?? "Listo.");
      if (r.credenciales?.length) setCola(r.credenciales.map((c) => ({ cred: c, telefono: actual?.telefono ?? null })));
      setConfirmar(null);
      setEditando(false);
      setRechazando(null);
      router.refresh();
    });
  }

  const aprobados = actual?.jugadores.filter((j) => j.estado === "APROBADO") ?? [];
  const pendientes = actual?.jugadores.filter((j) => j.estado === "PENDIENTE") ?? [];
  const rechazados = actual?.jugadores.filter((j) => j.estado === "RECHAZADO") ?? [];
  const credActual = cola[0];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2" role="toolbar" aria-label="Filtros de equipos">
        <Pildora activa={cat === undefined} onClick={() => setCat(undefined)}>Todas</Pildora>
        {opciones.categorias.map((c) => (
          <Pildora key={c.id} activa={cat === c.id} onClick={() => setCat(c.id)}>{c.nombre}</Pildora>
        ))}
        <span className="mx-1 hidden h-5 w-px bg-[var(--lep-border-strong)] sm:block" aria-hidden />
        <Pildora activa={soloPend} onClick={() => setSoloPend((v) => !v)}>Con pendientes {totalPendientes}</Pildora>
        <Pildora activa={verRetirados} onClick={() => setVerRetirados((v) => !v)}>Retirados</Pildora>
        {!soloLectura && <button type="button" onClick={() => setAsignando(true)} className={`${BOTON_LIMA} ml-auto`}>+ Asignar equipo</button>}
      </div>

      <MasterDetail
        mostrarFicha={ver && Boolean(actual)}
        lista={
          <>
            <Buscador valor={texto} onCambio={setTexto} placeholder="Buscar equipo" etiqueta="Buscar equipos" />
            <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5" aria-label="Equipos">
              {visibles.length === 0 && (
                <li><EmptyState titulo="No hay equipos aquí" descripcion={soloPend ? "Ningún equipo tiene jugadores por revisar." : "Aprueba inscripciones o asigna un equipo para verlos en esta lista."} /></li>
              )}
              {visibles.map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => elegir(e.id)} aria-current={e.id === id ? "true" : undefined}
                    className={`w-full rounded-xl border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lep-navy)] ${e.id === id ? "border-[var(--lep-navy)] bg-[var(--lep-surface)] shadow-sm" : "border-[var(--lep-border)] bg-[var(--lep-surface)] hover:border-[var(--lep-border-strong)]"}`}>
                    <div className="flex items-center gap-3.5">
                      {e.logoUrl ? (
                        <img
                          src={e.logoUrl}
                          alt={e.nombre}
                          className="h-14 w-20 shrink-0 rounded-xl bg-white object-contain p-1"
                          loading="lazy"
                        />
                      ) : (
                        <span className="inline-flex h-14 w-20 shrink-0 items-center justify-center rounded-xl bg-[var(--lep-navy)] text-sm font-black text-white">
                          {e.nombre.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-extrabold text-[var(--lep-navy)]">{e.nombre}</span>
                          <StatusBadge tono={e.situacion === "APROBADO" ? "activo" : "neutro"}>{textoSituacion[e.situacion]}</StatusBadge>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <CategoryChip>{e.categoria}</CategoryChip>
                          <span className="text-xs text-[var(--lep-text-muted)]">{e.jugadores.filter((j) => j.estado === "APROBADO").length} jugadores</span>
                          {e.pendientes > 0 && <StatusBadge tono="alerta">{e.pendientes} por revisar</StatusBadge>}
                        </div>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </>
        }
        ficha={
          !actual ? (
            <div className="hidden h-full items-center justify-center lg:flex"><EmptyState titulo="Elige un equipo" descripcion="Selecciona uno de la lista para ver su nómina y su acceso." /></div>
          ) : (
            <div className="flex flex-col gap-4 pb-8">
              <button type="button" onClick={() => setVer(false)} className={`${BOTON_CONTORNO} self-start lg:hidden`}>← Volver a la lista</button>
              <header className="flex items-stretch gap-3">
                <div className="flex min-w-0 flex-1 flex-col justify-center rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface)] p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-xl font-extrabold text-[var(--lep-navy)]">{actual.nombre}</h2>
                    {!soloLectura && !editando && (
                      <button
                        type="button"
                        onClick={() => setEditando(true)}
                        title="Editar nombre y datos del equipo"
                        className="rounded-md border border-[var(--lep-border-strong)] px-2 py-0.5 text-[11px] font-bold text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
                      >
                        Editar nombre
                      </button>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <CategoryChip>{actual.categoria}</CategoryChip>
                    <StatusBadge tono={actual.situacion === "APROBADO" ? "activo" : "neutro"}>{textoSituacion[actual.situacion]}</StatusBadge>
                  </div>
                  {soloLectura && <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-[var(--lep-navy)]"><IconoCandado size={16} /> Parada finalizada: solo lectura.</p>}
                </div>
                <div
                  title={actual.nombre}
                  className="flex w-36 shrink-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-[var(--lep-border)] bg-white p-3 sm:w-44"
                >
                  {actual.logoUrl ? (
                    <img
                      src={actual.logoUrl}
                      alt={actual.nombre}
                      className="h-14 w-full object-contain"
                    />
                  ) : (
                    <span className="flex h-14 w-full items-center justify-center rounded-lg bg-[var(--lep-surface-muted)] px-2 text-center text-xs font-extrabold leading-tight text-[var(--lep-navy)]">
                      {actual.nombre}
                    </span>
                  )}
                  {!soloLectura && (
                    <label className="cursor-pointer rounded-md border border-[var(--lep-border-strong)] px-2 py-1 text-[11px] font-bold text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]">
                      {pendiente ? "Subiendo…" : actual.logoUrl ? "Cambiar logo" : "Subir logo"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,application/pdf"
                        className="sr-only"
                        disabled={pendiente}
                        onChange={(e) => {
                          const archivo = e.target.files?.[0];
                          if (!archivo) return;
                          const fd = new FormData();
                          fd.set("logo", archivo);
                          correr(() => subirLogoEquipoAdmin(actual.id, fd), "Logo actualizado.");
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>
              </header>

              <Seccion titulo="Datos del equipo" accion={!soloLectura && !editando ? <button type="button" className={BOTON_CONTORNO} onClick={() => setEditando(true)}>Editar datos</button> : undefined}>
                {editando ? (
                  <FormDatos equipo={actual} pendiente={pendiente} onCancelar={() => setEditando(false)} onGuardar={(d) => correr(() => guardarDatosEquipo(actual.id, d), "Guardado.")} />
                ) : (
                  <dl className="grid gap-3 text-sm sm:grid-cols-3">
                    <div><dt className="text-xs font-bold text-[var(--lep-text-muted)] uppercase">Capitán</dt><dd>{actual.capitan || "—"}</dd></div>
                    <div><dt className="text-xs font-bold text-[var(--lep-text-muted)] uppercase">Sufijo</dt><dd>{actual.sufijo || "Sin letra"}</dd></div>
                    <div><dt className="text-xs font-bold text-[var(--lep-text-muted)] uppercase">Puesto final</dt><dd>{actual.posicionFinal ? `${actual.posicionFinal}.º` : "—"}</dd></div>
                    <p className="text-xs text-[var(--lep-text-soft)] sm:col-span-3">El 1.º y el 2.º salen de la final; el 3.º se anota a mano.</p>
                  </dl>
                )}
              </Seccion>

              {pendientes.length > 0 && (
                <Seccion titulo="Pendientes de revisar" contador={pendientes.length}>
                  {!revisionJugadores && <p className="mb-3 rounded-lg bg-[var(--lep-surface-muted)] px-3 py-2 text-sm text-[var(--lep-text-muted)]">{NO_DISPONIBLE}</p>}
                  <ul className="divide-y divide-[var(--lep-border)]">
                    {pendientes.map((j) => (
                      <li key={j.id} className="py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-bold">{j.apellido ? `${j.nombre} ${j.apellido}` : j.nombre}</p>
                              <span className="rounded-md bg-[var(--lep-navy)] px-1.5 py-0.5 text-[11px] font-bold text-white">
                                LEP: {etiquetaNivelPadel(j.categoriaLep) ?? "—"}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--lep-text-muted)]">{j.cedula ?? "Sin cédula"} · Fed: {etiquetaNivelPadel(j.categoriaFederacion) ?? "—"}</p>
                          </div>
                          {!soloLectura && (
                            <Decision nombre={j.nombre} valor="pendiente" deshabilitado={!revisionJugadores || pendiente}
                              onCambio={(v) => v === "aprobado" ? correr(() => resolverJugador({ equipoId: actual.id, jugadorId: j.id, estado: "APROBADO", nota: "", esAprobado: false })) : (setRechazando(j.id), setNotaRechazo(""))} />
                          )}
                        </div>
                        {j.alertas.map((a) => <AlertaFila key={a}>{a}</AlertaFila>)}
                        {rechazando === j.id && (
                          <div className="mt-2 flex flex-wrap items-end gap-2">
                            <label className="min-w-[14rem] flex-1"><span className="text-xs font-bold text-[var(--lep-text-muted)]">Motivo (opcional)</span>
                              <input className={INPUT} placeholder="Ej. Cédula no coincide" value={notaRechazo} onChange={(e) => setNotaRechazo(e.target.value)} /></label>
                            <button type="button" className={BOTON_PELIGRO} disabled={pendiente} onClick={() => correr(() => resolverJugador({ equipoId: actual.id, jugadorId: j.id, estado: "RECHAZADO", nota: notaRechazo, esAprobado: false }))}>Confirmar rechazo</button>
                            <button type="button" className={BOTON_CONTORNO} onClick={() => setRechazando(null)}>Cancelar</button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </Seccion>
              )}

              <Seccion
                titulo="Nómina aprobada"
                contador={aprobados.length}
                accion={
                  !soloLectura ? (
                    <button
                      type="button"
                      className={BOTON_CONTORNO}
                      onClick={() => setModalJugador({ abierto: true, jugador: null })}
                    >
                      + Agregar jugador
                    </button>
                  ) : undefined
                }
              >
                {aprobados.length === 0 ? (
                  <p className="text-sm text-[var(--lep-text-muted)]">Aún sin jugadores aprobados</p>
                ) : (
                  <ul className="divide-y divide-[var(--lep-border)]">
                    {aprobados.map((j) => (
                      <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-bold">{j.apellido ? `${j.nombre} ${j.apellido}` : j.nombre}</p>
                            {!j.cedula && <StatusBadge tono="alerta">Sin cédula</StatusBadge>}
                            <span className="rounded-md bg-[var(--lep-navy)] px-1.5 py-0.5 text-[11px] font-bold text-white">
                              LEP: {etiquetaNivelPadel(j.categoriaLep) ?? "—"}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--lep-text-muted)]">
                            {j.cedula ?? "Cédula pendiente"} · Fed: {etiquetaNivelPadel(j.categoriaFederacion) ?? "—"}
                          </p>
                        </div>
                        {!soloLectura && (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setModalJugador({ abierto: true, jugador: j })}
                              className={BOTON_CONTORNO}
                            >
                              Editar
                            </button>
                            <button type="button" disabled={!revisionJugadores} title={!revisionJugadores ? NO_DISPONIBLE : undefined} onClick={() => setConfirmar({ tipo: "rechazarAprobado", jugador: j })}
                              className="min-h-10 rounded-md px-2 text-[12px] font-semibold text-[var(--lep-text-muted)] underline underline-offset-2 hover:text-[var(--lep-danger)] disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50">
                              Rechazar…
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmar({ tipo: "eliminarJugador", jugador: j })}
                              className="min-h-10 rounded-md px-2 text-[12px] font-semibold text-[var(--lep-danger)] underline underline-offset-2 hover:opacity-80"
                            >
                              Quitar…
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Seccion>

              {rechazados.length > 0 && (
                <details className="rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface)]">
                  <summary className="min-h-11 cursor-pointer px-4 py-3 text-[13px] font-extrabold tracking-wide text-[var(--lep-navy)] uppercase">Rechazados en historial ({rechazados.length})</summary>
                  <ul className="divide-y divide-[var(--lep-border)] border-t border-[var(--lep-border)] px-4">
                    {rechazados.map((j) => (
                      <li key={j.id} className="py-2.5 text-sm"><p className="font-bold">{j.nombre}</p><p className="text-xs text-[var(--lep-text-muted)]">{j.notaRechazo ? `Motivo: ${j.notaRechazo}` : "Sin motivo"}</p></li>
                    ))}
                  </ul>
                </details>
              )}

              <Seccion titulo="Acceso al portal del equipo">
                {actual.usuario ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2"><code className="rounded-md bg-[var(--lep-surface-muted)] px-2 py-1 font-mono text-sm font-bold text-[var(--lep-navy)]">{actual.usuario.usuario}</code><StatusBadge tono={actual.usuario.activo ? "activo" : "alerta"}>{actual.usuario.activo ? "Activo" : "Acceso revocado"}</StatusBadge></div>
                    {!soloLectura && (
                      <div className="flex flex-wrap gap-2">
                        <button type="button" className={BOTON_CONTORNO} onClick={() => setConfirmar({ tipo: "regenerar" })}>Regenerar clave…</button>
                        <button type="button" className={BOTON_CONTORNO} onClick={() => setConfirmar({ tipo: "acceso" })}>{actual.usuario.activo ? "Revocar acceso…" : "Devolver acceso…"}</button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-[var(--lep-text-muted)]">Este equipo todavía no tiene acceso.</p>
                    {!soloLectura && <button type="button" className={BOTON_NAVY_LOCAL} disabled={pendiente} onClick={() => correr(() => crearAcceso(actual.id))}>Crear acceso</button>}
                  </div>
                )}
              </Seccion>

              {!soloLectura && actual.situacion !== "RETIRADO" && (
                <section className="rounded-xl border border-[var(--lep-danger-border)] bg-[var(--lep-danger-bg)] p-4">
                  <h3 className="text-[13px] font-extrabold tracking-wide text-[var(--lep-danger)] uppercase">Zona de riesgo</h3>
                  <p className="mt-1 text-sm text-[var(--lep-text)]">Retirar al equipo lo saca de la tabla, conserva sus resultados ya jugados y pasa sus próximos partidos fijos de grupo a W.O. a favor del rival.</p>
                  <button type="button" className={`${BOTON_PELIGRO} mt-3`} onClick={() => setConfirmar({ tipo: "retirar" })}>Retirar equipo…</button>
                </section>
              )}
            </div>
          )
        }
      />

      {actual && (
        <>
          <ConfirmDialog abierto={confirmar?.tipo === "retirar"} variante="motivo" riesgo titulo={`Retirar a ${actual.nombre}`} descripcion="El equipo desaparece de la tabla. Los resultados ya cargados se conservan para sus rivales y sus próximos partidos fijos de grupo (no reglas por posición ni eliminatorias) pasan a W.O. a favor del rival." textoConfirmar="Retirar equipo" cargando={pendiente}
            onCancelar={() => setConfirmar(null)} onConfirmar={(motivo) => correr(() => retirarConMotivo(actual.id, motivo))} />
          <ConfirmDialog abierto={confirmar?.tipo === "regenerar"} variante="simple" titulo="Regenerar clave" descripcion="Se crea una clave nueva y se cierran las sesiones actuales del equipo. La clave nueva se muestra una sola vez." textoConfirmar="Regenerar clave" cargando={pendiente}
            onCancelar={() => setConfirmar(null)} onConfirmar={() => correr(() => regenerarClave(actual.id))} />
          <ConfirmDialog abierto={confirmar?.tipo === "acceso"} variante="simple" riesgo={Boolean(actual.usuario?.activo)} titulo={actual.usuario?.activo ? "Revocar acceso" : "Devolver acceso"} descripcion={actual.usuario?.activo ? "El equipo no podrá entrar al portal y se cierran sus sesiones." : "El equipo podrá volver a entrar al portal con su usuario y clave."} textoConfirmar={actual.usuario?.activo ? "Revocar acceso" : "Devolver acceso"} cargando={pendiente}
            onCancelar={() => setConfirmar(null)} onConfirmar={() => correr(() => alternarAcceso(actual.id))} />
          <ConfirmDialog abierto={confirmar?.tipo === "rechazarAprobado"} variante="motivo" riesgo titulo={`Pasar a rechazado: ${confirmar?.tipo === "rechazarAprobado" ? confirmar.jugador.nombre : ""}`} descripcion="El jugador sale de la nómina aprobada del equipo. Queda en «Rechazados en historial» con tu motivo." textoConfirmar="Pasar a rechazado" cargando={pendiente}
            onCancelar={() => setConfirmar(null)} onConfirmar={(motivo) => confirmar?.tipo === "rechazarAprobado" && correr(() => resolverJugador({ equipoId: actual.id, jugadorId: confirmar.jugador.id, estado: "RECHAZADO", nota: motivo, esAprobado: true }))} />
          <ConfirmDialog abierto={confirmar?.tipo === "eliminarJugador"} variante="simple" riesgo titulo={`Quitar a ${confirmar?.tipo === "eliminarJugador" ? confirmar.jugador.nombre : ""}`} descripcion="Se elimina este jugador de la nómina del equipo. Esta acción queda registrada en la auditoría." textoConfirmar="Quitar jugador" cargando={pendiente}
            onCancelar={() => setConfirmar(null)} onConfirmar={() => confirmar?.tipo === "eliminarJugador" && correr(() => eliminarJugadorAdmin(actual.id, confirmar.jugador.id))} />
        </>
      )}

      {actual && modalJugador.abierto && (
        <ModalJugadorAdmin
          equipoId={actual.id}
          equipos={equipos}
          jugador={modalJugador.jugador}
          onCerrar={() => setModalJugador({ abierto: false, jugador: null })}
          onGuardado={(msg) => {
            setModalJugador({ abierto: false, jugador: null });
            toast.ok(msg);
            router.refresh();
          }}
        />
      )}

      {asignando && <ModalAsignar opciones={opciones} equipos={equipos} edicionId={edicionId} onCerrar={() => setAsignando(false)} onListo={(r) => { setAsignando(false); toast.ok(r.mensaje ?? "Equipo asignado."); if (r.credenciales?.length) setCola(r.credenciales.map((c) => ({ cred: c, telefono: null }))); router.refresh(); }} />}

      {credActual && (
        <CredentialsModal abierto titulo="Credenciales del equipo" subtitulo={`${credActual.cred.equipo} · ${credActual.cred.categoria}`} usuario={credActual.cred.usuario} clave={credActual.cred.clave}
          logoUrl={equipos.find((e) => e.nombre === credActual.cred.equipo)?.logoUrl ?? actual?.logoUrl ?? null}
          telefonoWhatsApp={credActual.telefono}
          mensajeWhatsApp={mensajeCredenciales({ equipo: credActual.cred.equipo, usuario: credActual.cred.usuario, clave: credActual.cred.clave, url: `${typeof window === "undefined" ? "" : window.location.origin}/equipo/login` })}
          onClose={() => setCola((c) => c.slice(1))} />
      )}
    </>
  );
}

const BOTON_NAVY_LOCAL = `${BOTON_CONTORNO} border-[var(--lep-navy)]`;

function FormDatos({ equipo, pendiente, onGuardar, onCancelar }: { equipo: EquipoVista; pendiente: boolean; onGuardar: (d: { marca: string; capitan: string; sufijo: string; posicionFinal: string }) => void; onCancelar: () => void }) {
  const [marca, setMarca] = useState(equipo.marca ?? equipo.empresaNombre);
  const [capitan, setCapitan] = useState(equipo.capitan ?? "");
  const [sufijo, setSufijo] = useState(equipo.sufijo);
  const [puesto, setPuesto] = useState(equipo.posicionFinal ? String(equipo.posicionFinal) : "");
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); onGuardar({ marca, capitan, sufijo, posicionFinal: puesto }); }}>
      <label className="sm:col-span-2">
        <span className="text-xs font-bold text-[var(--lep-text-muted)]">Nombre visible del equipo (marca)</span>
        <input className={INPUT} value={marca} maxLength={120} placeholder={equipo.empresaNombre} onChange={(e) => setMarca(e.target.value)} />
        <span className="mt-1 block text-[11px] text-[var(--lep-text-soft)]">Si lo dejas vacío, se usa el nombre legal de la empresa ({equipo.empresaNombre}).</span>
      </label>
      <label><span className="text-xs font-bold text-[var(--lep-text-muted)]">Capitán</span><input className={INPUT} value={capitan} placeholder="Nombre y apellido del capitán" onChange={(e) => setCapitan(e.target.value)} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label><span className="text-xs font-bold text-[var(--lep-text-muted)]">Letra (A, B, C…)</span><input className={INPUT} value={sufijo} maxLength={1} placeholder="A" onChange={(e) => setSufijo(e.target.value.replace(/[^a-hA-H]/g, "").toUpperCase())} /></label>
        <label><span className="text-xs font-bold text-[var(--lep-text-muted)]">Puesto final (1–3)</span><input className={INPUT} inputMode="numeric" value={puesto} maxLength={1} placeholder="1, 2 o 3" onChange={(e) => setPuesto(e.target.value.replace(/\D/g, ""))} /></label>
      </div>
      <div className="flex flex-wrap gap-2 sm:col-span-2"><button type="submit" disabled={pendiente} className={BOTON_LIMA}>Guardar</button><button type="button" className={BOTON_CONTORNO} onClick={onCancelar}>Cancelar</button></div>
    </form>
  );
}

function ModalAsignar({ opciones, equipos, edicionId, onCerrar, onListo }: { opciones: Opciones; equipos: EquipoVista[]; edicionId: number; onCerrar: () => void; onListo: (r: { mensaje?: string; credenciales?: CredencialGenerada[] }) => void }) {
  const toast = useToast();
  const [empresa, setEmpresa] = useState("nueva");
  const [nueva, setNueva] = useState("");
  const [categoria, setCategoria] = useState("");
  const [capitan, setCapitan] = useState("");
  const [modo, setModo] = useState<"auto" | "manual">("auto");
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [pendiente, empezar] = useTransition();

  const ya = empresa !== "nueva" && categoria ? equipos.filter((e) => String(e.empresaId) === empresa && String(e.categoriaId) === categoria && e.situacion !== "RETIRADO").length : 0;

  function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    const err: Record<string, string> = {};
    if (empresa === "nueva" && !nueva.trim()) err.empresa = "Escribe el nombre de la empresa";
    if (!categoria) err.categoria = "Elige la categoría";
    if (modo === "manual" && !usuario.trim()) err.usuario = "Escribe el usuario";
    if (modo === "manual" && clave.length < 10) err.clave = "La clave necesita al menos 10 caracteres";
    setErrores(err);
    if (Object.keys(err).length) return;
    empezar(async () => {
      const r = await asignarSinInscripcion({ edicionId, empresaId: empresa, empresaNueva: nueva, categoriaId: Number(categoria), capitan, credenciales: modo, usuario, clave });
      if (r.ok) onListo(r);
      else { const e = !r.ok && r.errores ? r.errores : {}; setErrores(e); toast.error(r.mensaje ?? Object.values(e)[0] ?? "No pudimos asignar el equipo."); }
    });
  }

  const campo = "text-xs font-bold text-[var(--lep-text-muted)]";
  const err = (k: string) => errores[k] && <p role="alert" className="mt-1 text-[12px] font-semibold text-[var(--lep-danger)]">{errores[k]}</p>;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[rgba(9,21,48,0.56)] sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="titulo-asignar">
      <form onSubmit={enviar} noValidate className="max-h-dvh w-full max-w-[540px] overflow-y-auto rounded-t-2xl bg-[var(--lep-surface)] p-5 sm:rounded-2xl">
        <h2 id="titulo-asignar" className="text-lg font-extrabold text-[var(--lep-navy)]">Asignar equipo sin inscripción</h2>
        <div className="mt-4 grid gap-3">
          <label><span className={campo}>Empresa</span>
            <select className={INPUT} value={empresa} onChange={(e) => setEmpresa(e.target.value)}>
              <option value="nueva">Crear empresa nueva</option>
              {opciones.empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select></label>
          {empresa === "nueva" && <label><span className={campo}>Nombre de la empresa nueva</span><input className={INPUT} value={nueva} placeholder="Ej. Distribuidora Andina" aria-invalid={errores.empresa ? true : undefined} onChange={(e) => setNueva(e.target.value)} />{err("empresa")}</label>}
          <label><span className={campo}>Categoría</span>
            <select className={INPUT} value={categoria} aria-invalid={errores.categoria ? true : undefined} onChange={(e) => setCategoria(e.target.value)}>
              <option value="">Elige la categoría</option>
              {opciones.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>{err("categoria")}</label>
          {ya > 0 && <p className="rounded-lg bg-[var(--lep-surface-muted)] px-3 py-2 text-sm font-semibold text-[var(--lep-navy)]">Se asignará sufijo automático {String.fromCharCode(65 + ya)}.</p>}
          <label><span className={campo}>Capitán (opcional)</span><input className={INPUT} value={capitan} placeholder="Nombre y apellido del capitán" onChange={(e) => setCapitan(e.target.value)} /></label>
          <fieldset><legend className={campo}>Credenciales</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {(["auto", "manual"] as const).map((m) => (
                <label key={m} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-[var(--lep-border-strong)] px-3 text-sm font-semibold has-[:checked]:border-[var(--lep-navy)] has-[:checked]:bg-[var(--lep-surface-muted)]">
                  <input type="radio" name="modo" checked={modo === m} onChange={() => setModo(m)} className="accent-[var(--lep-navy)]" />{m === "auto" ? "Automático (recomendado)" : "Manual"}
                </label>
              ))}
            </div></fieldset>
          {modo === "manual" && (
            <>
              <label><span className={campo}>Usuario</span><input className={INPUT} value={usuario} placeholder="Ej. andina-a-6a" autoCapitalize="none" aria-invalid={errores.usuario ? true : undefined} onChange={(e) => setUsuario(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ""))} />{err("usuario")}</label>
              <label><span className={campo}>Clave (mínimo 10 caracteres)</span>
                <span className="flex gap-2"><input className={INPUT} value={clave} placeholder="Mínimo 10 caracteres" autoComplete="new-password" aria-invalid={errores.clave ? true : undefined} onChange={(e) => setClave(e.target.value)} /><button type="button" className={BOTON_CONTORNO} onClick={async () => setClave(await sugerirClave())}>Generar</button></span>{err("clave")}</label>
            </>
          )}
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" className={BOTON_CONTORNO} onClick={onCerrar}>Cancelar</button><button type="submit" className={BOTON_LIMA} disabled={pendiente}>{pendiente ? "Asignando…" : "Asignar equipo"}</button></div>
      </form>
    </div>
  );
}
