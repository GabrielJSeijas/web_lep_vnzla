"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { useToast } from "@/components/admin/ToastProvider";
import { useUnsavedChanges } from "@/components/admin/UnsavedChangesProvider";
import { StatusBadge } from "@/components/admin/ui";
import {
  ETIQUETA_RONDA, cambiarCanchas, colocarEquipo, detectarChoques, intercambiarCasillas, puedeEditar,
  quitarEquipo, resumenAvisos, vecesPorEquipo,
} from "@/lib/jornadas/reglas";
import type { EquipoLogo, Hueco, LadoHueco, TableroJornadas } from "@/lib/jornadas/tipos";
import { guardarJornadas, publicarTablero } from "@/server/actions/admin/jornadas";
import { LogoEquipo } from "./LogoEquipo";
import { VistaPorEquipo, VistaPorJornada } from "./Vistas";

type Seleccion = { tipo: "equipo"; id: string } | { tipo: "casilla"; huecoId: string; lado: LadoHueco } | null;
type Pendiente = { jornadaId: string; huecoId: string; lado: LadoHueco; equipo: EquipoLogo; tipo: string } | null;
type Vista = "tablero" | "jornada" | "equipo";

const MENSAJE_CHOQUE: Record<string, string> = {
  EQUIPO_EN_DOS_HUECOS: "Este equipo ya juega en otra cancha del mismo bloque.",
  MISMO_EQUIPO_AMBOS_LADOS: "Un equipo no puede jugar contra sí mismo.",
};

export function TableroJornadasView({
  inicial, edicionId, edicionFinalizada,
}: { inicial: TableroJornadas; edicionId: number; edicionFinalizada: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const { setHasUnsavedChanges } = useUnsavedChanges();
  const [ocupado, iniciar] = useTransition();

  const [tablero, setTablero] = useState(inicial);
  const [guardado, setGuardado] = useState(JSON.stringify(inicial));
  const [jornadaId, setJornadaId] = useState(inicial.jornadas[0]?.id ?? "");
  const [vista, setVista] = useState<Vista>("tablero");
  const [sel, setSel] = useState<Seleccion>(null);
  const [pend, setPend] = useState<Pendiente>(null);
  const [publicando, setPublicando] = useState(false);
  const [anuncio, setAnuncio] = useState("");

  const editable = puedeEditar(tablero, jornadaId, edicionFinalizada);
  const sucio = JSON.stringify(tablero) !== guardado;
  useEffect(() => { setHasUnsavedChanges(sucio); return () => setHasUnsavedChanges(false); }, [sucio, setHasUnsavedChanges]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") setSel(null); };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  const jornada = tablero.jornadas.find((j) => j.id === jornadaId) ?? tablero.jornadas[0];
  const choques = useMemo(() => (jornada ? detectarChoques(jornada) : []), [jornada]);
  const avisos = useMemo(() => resumenAvisos(tablero), [tablero]);
  const veces = useMemo(() => (jornada ? vecesPorEquipo(jornada) : new Map<string, number>()), [jornada]);
  const equipoDe = (id: string) => tablero.equipos.find((e) => e.id === id);

  function colocar(huecoId: string, lado: LadoHueco, equipo: EquipoLogo) {
    const r = colocarEquipo(tablero, jornada.id, huecoId, lado, equipo);
    if (r.choque) { setPend({ jornadaId: jornada.id, huecoId, lado, equipo, tipo: r.choque }); return; }
    setTablero(r.tablero);
    setAnuncio(`${equipo.nombre} colocado.`);
  }

  function alTocarCasilla(h: Hueco, lado: LadoHueco) {
    if (!editable) return;
    const actual = h[lado];
    if (sel?.tipo === "equipo") {
      const e = equipoDe(sel.id);
      if (e) colocar(h.id, lado, e);
      setSel(null);
    } else if (sel?.tipo === "casilla") {
      if (sel.huecoId !== h.id || sel.lado !== lado) {
        setTablero(intercambiarCasillas(tablero, { huecoId: sel.huecoId, lado: sel.lado }, { huecoId: h.id, lado }));
        setAnuncio("Equipos intercambiados.");
      }
      setSel(null);
    } else if (actual) {
      setSel({ tipo: "casilla", huecoId: h.id, lado });
      setAnuncio(`${actual.nombre} seleccionado. Toca otra casilla para moverlo.`);
    }
  }

  function soltar(e: React.DragEvent, h: Hueco, lado: LadoHueco) {
    e.preventDefault();
    if (!editable) return;
    try {
      const d = JSON.parse(e.dataTransfer.getData("text/plain"));
      if (d.tipo === "equipo") { const eq = equipoDe(d.id); if (eq) colocar(h.id, lado, eq); }
      else if (d.tipo === "casilla") setTablero(intercambiarCasillas(tablero, { huecoId: d.huecoId, lado: d.lado }, { huecoId: h.id, lado }));
    } catch { /* arrastre ajeno al tablero */ }
  }

  function canchas(bloqueId: string, delta: 1 | -1) {
    const r = cambiarCanchas(tablero, jornada.id, bloqueId, delta);
    if (r.ok) setTablero(r.tablero); else toast.error(r.motivo);
  }

  function guardar() {
    iniciar(async () => {
      const r = await guardarJornadas(edicionId, tablero);
      if (r.ok) { setGuardado(JSON.stringify(tablero)); toast.ok(r.mensaje ?? "Borrador guardado."); }
      else toast.error(r.mensaje ?? "No se pudo guardar. Inténtalo de nuevo.");
    });
  }

  function publicar() {
    iniciar(async () => {
      const r = await publicarTablero(edicionId, tablero);
      setPublicando(false);
      if (r.ok) {
        setGuardado(JSON.stringify({ ...tablero, estado: "PUBLICADAS" }));
        setTablero({ ...tablero, estado: "PUBLICADAS" });
        toast.ok("Jornadas publicadas.");
        router.refresh();
      } else toast.error(r.mensaje ?? "No se pudo publicar. Inténtalo de nuevo.");
    });
  }

  const detallesAvisos = [
    avisos.huecosVacios ? `${avisos.huecosVacios} partido(s) sin completar.` : "",
    ...avisos.equiposSinPartido.map((a) => `Jornada ${a.jornada}: sin partido → ${a.equipos.join(", ")}.`),
    ...avisos.equiposRepetidos.map((a) => `Jornada ${a.jornada}: juegan más de una vez → ${a.equipos.join(", ")}.`),
    avisos.choquesSinMotivo ? `${avisos.choquesSinMotivo} choque(s) sin motivo.` : "",
  ].filter(Boolean);

  const pestana = (v: Vista, t: string) => (
    <button
      key={v} type="button" onClick={() => setVista(v)} aria-pressed={vista === v}
      className="min-h-11 rounded-full border px-4 text-sm font-bold"
      style={{ background: vista === v ? "var(--lep-navy)" : "var(--lep-surface)", color: vista === v ? "#fff" : "var(--lep-navy)", borderColor: "var(--lep-border-strong)" }}
    >
      {t}
    </button>
  );

  return (
    <div className="space-y-4">
      <p className="sr-only" role="status" aria-live="polite">{anuncio}</p>

      {tablero.estado === "PUBLICADAS" && (
        <div role="status" className="rounded-xl border px-4 py-3 text-sm font-bold" style={{ background: "var(--lep-surface-muted)", borderColor: "var(--lep-border-strong)", color: "var(--lep-navy)" }}>
          Jornadas publicadas. Solo vista.
        </div>
      )}
      {tablero.estado === "BORRADOR" && edicionFinalizada && (
        <div role="status" className="rounded-xl border px-4 py-3 text-sm font-bold" style={{ background: "var(--lep-surface-muted)", borderColor: "var(--lep-border-strong)" }}>
          La edición terminó. Solo vista.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {pestana("tablero", "Tablero")}
        {pestana("jornada", "Por jornada")}
        {pestana("equipo", "Por equipo")}
        <span className="ml-auto flex items-center gap-2">
          {sucio && <StatusBadge tono="alerta">Cambios sin guardar</StatusBadge>}
          {editable && (
            <>
              <button type="button" onClick={guardar} disabled={ocupado || !sucio} className="min-h-11 rounded-lg border px-4 text-sm font-extrabold disabled:opacity-50" style={{ borderColor: "var(--lep-navy)", color: "var(--lep-navy)" }}>
                {ocupado ? "Guardando…" : "Guardar"}
              </button>
              <button type="button" onClick={() => setPublicando(true)} disabled={ocupado || sucio} title={sucio ? "Guarda los cambios antes de publicar." : undefined} className="min-h-11 rounded-lg px-4 text-sm font-extrabold disabled:opacity-50" style={{ background: "var(--lep-lime)", color: "var(--lep-navy)" }}>
                Publicar
              </button>
            </>
          )}
        </span>
      </div>

      {vista === "jornada" && <VistaPorJornada tablero={tablero} />}
      {vista === "equipo" && <VistaPorEquipo tablero={tablero} />}

      {vista === "tablero" && jornada && (
        <>
          {editable && (
            <section aria-label="Equipos" className="rounded-xl border p-3" style={{ background: "var(--lep-surface)", borderColor: "var(--lep-border)" }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { try { const d = JSON.parse(e.dataTransfer.getData("text/plain")); if (d.tipo === "casilla") setTablero(quitarEquipo(tablero, d.huecoId, d.lado)); } catch { /* ajeno */ } }}>
              <p className="mb-2 text-xs" style={{ color: "var(--lep-text-muted)" }}>
                Arrastra un logo a una casilla, o tócalo y luego toca la casilla. Arrastra una casilla aquí para vaciarla.
              </p>
              {tablero.equipos.length === 0 ? (
                <p className="text-sm" style={{ color: "var(--lep-text-muted)" }}>Aún no hay equipos aprobados en esta parada.</p>
              ) : (
                <ul className="flex gap-2 overflow-x-auto pb-1">
                  {tablero.equipos.map((e) => {
                    const n = veces.get(e.id) ?? 0;
                    const activo = sel?.tipo === "equipo" && sel.id === e.id;
                    return (
                      <li key={e.id} className="shrink-0">
                        <button
                          type="button" draggable aria-pressed={activo} aria-label={`${e.nombre}, juega ${n} ${n === 1 ? "vez" : "veces"} en esta jornada`} title={e.nombre}
                          onDragStart={(ev) => ev.dataTransfer.setData("text/plain", JSON.stringify({ tipo: "equipo", id: e.id }))}
                          onClick={() => setSel(activo ? null : { tipo: "equipo", id: e.id })}
                          className="relative flex min-h-11 min-w-11 items-center justify-center rounded-full p-0.5"
                          style={{ outline: activo ? "3px solid var(--lep-lime)" : "none", opacity: n > 0 ? 0.6 : 1 }}
                        >
                          <LogoEquipo equipo={e} tam={44} />
                          {n > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-extrabold text-white" style={{ background: n > 1 ? "var(--lep-danger)" : "var(--lep-navy)" }}>{n}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          <nav aria-label="Jornadas" className="flex gap-2 overflow-x-auto pb-1">
            {tablero.jornadas.map((j) => (
              <button key={j.id} type="button" onClick={() => { setJornadaId(j.id); setSel(null); }} aria-current={j.id === jornada.id ? "true" : undefined}
                className="min-h-11 shrink-0 rounded-lg border px-3 text-sm font-bold"
                style={{ background: j.id === jornada.id ? "var(--lep-navy)" : "var(--lep-surface)", color: j.id === jornada.id ? "#fff" : "var(--lep-navy)", borderColor: "var(--lep-border-strong)" }}>
                {j.etiqueta}
              </button>
            ))}
          </nav>

          {(choques.some((c) => !c.justificado)) && (
            <p role="alert" className="rounded-lg border px-3 py-2 text-sm font-bold" style={{ background: "var(--lep-danger-bg)", borderColor: "var(--lep-danger-border)", color: "var(--lep-danger)" }}>
              Hay un equipo repetido dentro de un mismo bloque. Revisa las casillas marcadas en rojo.
            </p>
          )}

          <div className="grid gap-3 lg:grid-cols-3">
            {jornada.bloques.map((b) => (
              <section key={b.id} aria-label={`Bloque ${b.orden}`} className="rounded-xl border p-3" style={{ background: "var(--lep-surface)", borderColor: "var(--lep-border)" }}>
                <header className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold" style={{ color: "var(--lep-navy)" }}>
                    Bloque {b.orden} <span className="font-semibold" style={{ color: "var(--lep-text-muted)" }}>· {b.horario ?? "Por confirmar"}</span>
                  </h3>
                  {editable && (
                    <span className="flex items-center gap-1" role="group" aria-label={`Canchas del bloque ${b.orden}`}>
                      <button type="button" onClick={() => canchas(b.id, -1)} aria-label="Quitar una cancha" className="h-11 w-11 rounded-lg border text-lg font-bold" style={{ borderColor: "var(--lep-border-strong)" }}>−</button>
                      <span className="min-w-14 text-center text-xs font-bold">{b.canchas} canchas</span>
                      <button type="button" onClick={() => canchas(b.id, 1)} aria-label="Agregar una cancha" className="h-11 w-11 rounded-lg border text-lg font-bold" style={{ borderColor: "var(--lep-border-strong)" }}>+</button>
                    </span>
                  )}
                </header>
                <ul className="space-y-2">
                  {b.huecos.map((h) => {
                    const choque = choques.find((c) => c.huecoIds.includes(h.id) && !c.justificado);
                    return (
                      <li key={h.id} className="rounded-lg border p-2" style={{ borderColor: choque ? "var(--lep-danger)" : "var(--lep-border)", background: choque ? "var(--lep-danger-bg)" : "var(--lep-surface-muted)" }}>
                        <p className="mb-1 text-xs font-bold" style={{ color: "var(--lep-text-muted)" }}>
                          Cancha {h.cancha}{h.ronda !== "GRUPOS" ? ` · ${h.etiqueta ?? ETIQUETA_RONDA[h.ronda]}` : ""}
                          {h.excepcion ? <span title={h.excepcion.motivo}> · con excepción</span> : null}
                        </p>
                        <div className="flex items-center justify-around gap-2">
                          {(["local", "visitante"] as const).map((lado, i) => {
                            const e = h[lado];
                            const activa = sel?.tipo === "casilla" && sel.huecoId === h.id && sel.lado === lado;
                            return (
                              <span key={lado} className="flex items-center gap-2">
                                {i === 1 && <span className="text-xs font-bold" aria-hidden style={{ color: "var(--lep-text-muted)" }}>vs</span>}
                                <span className="relative">
                                  <button
                                    type="button" disabled={!editable && !e}
                                    draggable={editable && Boolean(e)}
                                    onDragStart={(ev) => ev.dataTransfer.setData("text/plain", JSON.stringify({ tipo: "casilla", huecoId: h.id, lado }))}
                                    onDragOver={(ev) => editable && ev.preventDefault()}
                                    onDrop={(ev) => soltar(ev, h, lado)}
                                    onClick={() => alTocarCasilla(h, lado)}
                                    aria-label={e ? `Cancha ${h.cancha}, ${lado === "local" ? "primer" : "segundo"} equipo: ${e.nombre}` : `Cancha ${h.cancha}, ${lado === "local" ? "primer" : "segundo"} equipo: vacío`}
                                    title={e?.nombre ?? "Casilla vacía"}
                                    aria-pressed={activa}
                                    className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed"
                                    style={{ borderColor: activa ? "var(--lep-lime)" : "var(--lep-border-strong)", borderStyle: e ? "solid" : "dashed", background: "var(--lep-surface)" }}
                                  >
                                    {e ? <LogoEquipo equipo={e} tam={44} /> : <span className="text-[10px]" style={{ color: "var(--lep-text-soft)" }}>{h.etiqueta && h.ronda !== "GRUPOS" ? "Por definir" : "Vacío"}</span>}
                                  </button>
                                  {editable && e && (
                                    <button type="button" aria-label={`Quitar a ${e.nombre} de la cancha ${h.cancha}`} onClick={() => setTablero(quitarEquipo(tablero, h.id, lado))}
                                      className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border bg-white text-xs font-bold" style={{ borderColor: "var(--lep-border-strong)" }}>×</button>
                                  )}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>

          {editable && detallesAvisos.length > 0 && (
            <section aria-label="Avisos" className="rounded-xl border p-3 text-sm" style={{ background: "var(--lep-surface)", borderColor: "var(--lep-border)" }}>
              <p className="mb-1 font-extrabold" style={{ color: "var(--lep-navy)" }}>Avisos (no impiden guardar ni publicar)</p>
              <ul className="list-disc space-y-0.5 pl-5" style={{ color: "var(--lep-text-muted)" }}>
                {detallesAvisos.slice(0, 6).map((d) => <li key={d}>{d}</li>)}
              </ul>
            </section>
          )}
        </>
      )}

      <ConfirmDialog
        abierto={Boolean(pend)} variante="motivo" riesgo
        titulo="Este cambio crea un choque"
        descripcion={pend ? `${MENSAJE_CHOQUE[pend.tipo]} Si es a propósito, explica el motivo y quedará como excepción.` : undefined}
        etiquetaMotivo="Motivo de la excepción (obligatorio)" placeholderMotivo="Ej.: el equipo pidió jugar dos partidos seguidos"
        textoConfirmar="Aceptar excepción"
        onCancelar={() => setPend(null)}
        onConfirmar={(motivo) => {
          if (!pend) return;
          const r = colocarEquipo(tablero, pend.jornadaId, pend.huecoId, pend.lado, pend.equipo, motivo);
          setTablero(r.tablero); setPend(null);
        }}
      />
      <ConfirmDialog
        abierto={publicando} variante="simple" cargando={ocupado}
        titulo="¿Publicar las jornadas?"
        descripcion="Después de publicar, las jornadas quedan solo para consulta y no se pueden despublicar. Torneo usará esta grilla."
        detalles={detallesAvisos.length ? ["Avisos pendientes (puedes publicar igual):", ...detallesAvisos] : ["Sin avisos pendientes."]}
        textoConfirmar="Publicar jornadas"
        onCancelar={() => setPublicando(false)} onConfirmar={publicar}
      />
    </div>
  );
}
