import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AccionFase } from "@/components/admin/resumen/AccionFase";
import { BOTON_CONTORNO, BOTON_LIMA } from "@/components/admin/preinscripciones/piezas";
import { CategoryChip, EmptyState, SkeletonKPI } from "@/components/admin/ui";
import { rutaArmarTorneo, rutaBolsa, rutaEliminatorias, rutaEquipos, rutaGrilla, rutaGrupos, rutaHistorial, rutaJornadas, rutaPreinscripciones, rutaTablas, rutaTorneoInteligente } from "@/lib/admin/rutas";
import { hoyVE } from "@/lib/fechas";
import { ETIQUETA_TIPO, fechaHoraVE } from "@/lib/fase2/ui";
import type { TipoEventoPartido } from "@/lib/fase2/tipos";
import { resolverParadaActiva } from "@/server/adapters/panel/parada";
import { datosResumen, type DatosResumen } from "@/server/adapters/panel/resumen";
import { rangoFechas } from "@/lib/formato";

export const metadata = { title: "Resumen" };

function Kpi({ href, valor, titulo, nota }: { href: string; valor: ReactNode; titulo: string; nota?: string }) {
  return (
    <Link href={href} className="flex min-h-[104px] flex-col justify-between rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface)] p-4 transition hover:border-[var(--lep-border-strong)] hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lep-navy)]">
      <span className="text-3xl font-black text-[var(--lep-navy)] lep-tabular">{valor}</span>
      <span>
        <span className="block text-[13px] font-bold text-[var(--lep-text)]">{titulo}</span>
        {nota && <span className="block text-xs text-[var(--lep-text-muted)]">{nota}</span>}
      </span>
    </Link>
  );
}

const Bloque = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface)]">
    <h2 className="rounded-t-xl border-b border-[var(--lep-border)] bg-[var(--lep-surface-muted)] px-4 py-2.5 text-[13px] font-extrabold tracking-wide text-[var(--lep-navy)] uppercase">{titulo}</h2>
    <div className="p-4">{children}</div>
  </section>
);

const Protagonista = ({ titulo, sub, children }: { titulo: string; sub: string; children: ReactNode }) => (
  <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--lep-border)] bg-[var(--lep-surface)] p-5">
    <div>
      <h1 className="text-2xl font-extrabold text-[var(--lep-navy)] md:text-3xl">{titulo}</h1>
      <p className="mt-1 text-sm text-[var(--lep-text-muted)]">{sub}</p>
    </div>
    <div className="flex flex-wrap items-center gap-2">{children}</div>
  </section>
);

function Tickets({ d }: { d: DatosResumen }) {
  return d.ultimosTickets.length === 0 ? (
    <p className="text-sm text-[var(--lep-text-muted)]">Todavía no hay movimientos.</p>
  ) : (
    <ul className="divide-y divide-[var(--lep-border)]">
      {d.ultimosTickets.map((t) => (
        <li key={t.id} className="py-2 text-sm">
          <p className="font-bold text-[var(--lep-navy)]">{ETIQUETA_TIPO[t.tipo as TipoEventoPartido] ?? t.tipo}</p>
          <p className="text-xs text-[var(--lep-text-muted)]">{fechaHoraVE(new Date(t.creadoEn))} · {t.usuario}</p>
        </li>
      ))}
    </ul>
  );
}

export default function Resumen(props: PageProps<"/admin">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1160px]">
          <SkeletonKPI />
        </div>
      }
    >
      <ResumenContenido searchParams={props.searchParams} />
    </Suspense>
  );
}

async function ResumenContenido({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const { sesion, edicion } = await resolverParadaActiva(await searchParams);
  if (!edicion) return <EmptyState titulo="Aún no hay paradas" descripcion="Cuando exista una parada, aquí verás su resumen." />;

  const d = await datosResumen(edicion);
  const esAdmin = sesion.rol === "ADMIN";
  const fechas = rangoFechas(edicion.fechaInicio, edicion.fechaFin);
  const sufEd =
    edicion.numero === 1 ? "1era" : edicion.numero === 2 ? "2da" : edicion.numero === 3 ? "3era" : `${edicion.numero}ta`;
  const nombreParada = `${edicion.ciudad} · ${sufEd} edición`;
  const hoy = hoyVE();
  const e = edicion.id;

  let cuerpo: ReactNode;

  if (edicion.situacion === "EN_JUEGO") {
    const esCaracas = true;
    cuerpo = (
      <>
        {d.hayGrilla ? (
          <Protagonista titulo={nombreParada} sub={`En juego · ${fechas}`}>
            <Link href={rutaGrilla()} className={BOTON_LIMA}>
              {esCaracas ? "Ir a Horarios y Resultados" : "Ir a la grilla"}
            </Link>
            <Link href={rutaGrupos()} className={BOTON_CONTORNO}>Ver Grupos</Link>
            <Link href={rutaJornadas()} className={BOTON_CONTORNO}>Ver Jornadas</Link>
            <AccionFase edicionId={e} ciudad={edicion.ciudad} accion="finalizar" />
          </Protagonista>
        ) : (
          <Bloque titulo={`Para arrancar ${nombreParada}`}>
            {esCaracas ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[var(--lep-text-muted)]">
                  {esAdmin
                    ? "Arma los grupos pares, enfrentamientos y horarios en Armar torneo y publícalo para comenzar."
                    : "El administrador todavía está armando y publicando el torneo de esta parada."}
                </p>
                {esAdmin && (
                  <Link href={rutaArmarTorneo(e)} className={BOTON_LIMA}>
                    Ir a Armar torneo
                  </Link>
                )}
              </div>
            ) : (
              <ol className="grid gap-3 sm:grid-cols-2">
                <li className="rounded-lg border border-[var(--lep-border)] p-4"><p className="text-xs font-bold text-[var(--lep-text-muted)] uppercase">Paso 1</p><p className="font-extrabold text-[var(--lep-navy)]">Generar grupos</p><Link href={rutaGrupos()} className={`${BOTON_LIMA} mt-3`}>Generar grupos</Link></li>
                <li className="rounded-lg border border-[var(--lep-border)] p-4"><p className="text-xs font-bold text-[var(--lep-text-muted)] uppercase">Paso 2</p><p className="font-extrabold text-[var(--lep-navy)]">Configurar horarios</p><Link href={rutaGrilla()} className={`${BOTON_CONTORNO} mt-3`}>Configurar horarios</Link></li>
              </ol>
            )}
            <div className="mt-4"><AccionFase edicionId={e} ciudad={edicion.ciudad} accion="finalizar" /></div>
          </Bloque>
        )}
        {(d.sinUbicar > 0 || d.conflictos > 0) && (
          <p role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--lep-danger-border)] bg-[var(--lep-danger-bg)] px-4 py-3 text-sm font-semibold text-[var(--lep-danger)]">
            {d.sinUbicar > 0 && <Link href={rutaGrilla({ sinUbicar: !esCaracas })} className="underline underline-offset-2">{d.sinUbicar} {esCaracas ? (d.sinUbicar === 1 ? "serie sin cancha" : "series sin cancha") : (d.sinUbicar === 1 ? "partido sin ubicar" : "partidos sin ubicar")}</Link>}
            {d.conflictos > 0 && <Link href={rutaGrilla({ conflictos: true })} className="underline underline-offset-2">{d.conflictos} {d.conflictos === 1 ? "conflicto" : "conflictos"}</Link>}
          </p>
        )}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi href={rutaGrilla({ fecha: hoy, estado: "programado" })} valor={d.partidosHoyPendientes} titulo="Series hoy pendientes" />
          <Kpi
            href={d.proximaJornada != null ? `${rutaGrilla()}?jornada=${d.proximaJornada}` : rutaGrilla()}
            valor={d.proximaJornada != null ? `Jornada ${d.proximaJornada}` : "—"}
            titulo="Próxima jornada"
            nota={d.proximaJornada != null ? undefined : "Todo al día"}
          />
          <Kpi href={rutaGrilla({ sinUbicar: !esCaracas })} valor={d.sinUbicar} titulo={esCaracas ? "Sin cancha" : "Sin ubicar"} nota={d.conflictos > 0 ? `${d.conflictos} en conflicto` : undefined} />
          <Kpi href={rutaHistorial()} valor={d.movimientos24h} titulo="Movimientos recientes" nota="Últimas 24 horas" />
        </div>
        <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
          <Bloque titulo="Agenda de hoy">
            {d.agendaHoy.length === 0 ? <p className="text-sm text-[var(--lep-text-muted)]">No hay partidos programados para hoy.</p> : (
              <ul className="divide-y divide-[var(--lep-border)]">
                {d.agendaHoy.map((p) => (
                  <li key={p.id}><Link href={rutaGrilla({ partidoId: p.id })} className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-2 text-sm hover:underline"><span className="font-bold text-[var(--lep-navy)]">{p.local} vs {p.visitante}</span><span className="text-xs text-[var(--lep-text-muted)]">{p.hora ?? "—"} · {p.cancha ?? "Sin cancha"}</span></Link></li>
                ))}
              </ul>
            )}
          </Bloque>
          <div className="grid content-start gap-4">
            <Bloque titulo="Últimos movimientos"><Tickets d={d} /></Bloque>
            <Bloque titulo="Atajos"><div className="flex flex-wrap gap-2"><Link href={rutaGrupos()} className={BOTON_CONTORNO}>Grupos</Link><Link href={rutaJornadas()} className={BOTON_CONTORNO}>Jornadas</Link></div></Bloque>
          </div>
        </div>
      </>
    );
  } else if (edicion.situacion === "FINALIZADA") {
    cuerpo = (
      <>
        <Protagonista titulo={nombreParada} sub={`Parada finalizada · ${fechas}`}>
          <Link href={rutaEliminatorias()} className={BOTON_LIMA}>Ver eliminatorias</Link>
          {/* TODO(back): generar el acta de cierre (PDF con podio, resultados y firmas). */}
          <button type="button" disabled title="El acta de cierre estará disponible cuando el servidor la genere." className={`${BOTON_CONTORNO} disabled:cursor-not-allowed disabled:opacity-60`}>Acta de cierre (próximamente)</button>
          {esAdmin && <AccionFase edicionId={e} ciudad={edicion.ciudad} accion="reabrir" />}
        </Protagonista>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi href={rutaEquipos()} valor={d.equiposParticipantes} titulo="Equipos participantes" />
          <Kpi href={rutaTablas()} valor={d.partidosDisputados} titulo="Series disputadas" />
          <Kpi href={rutaHistorial()} valor={d.partidosWO} titulo="Partidos (W.O.)" />
          <Kpi href={rutaHistorial()} valor={d.totalTickets} titulo="Tickets en historial" />
        </div>
        <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
          <Bloque titulo="Resultado por categoría">
            {d.campeones.length === 0 ? <p className="text-sm text-[var(--lep-text-muted)]">Todavía no hay puestos finales anotados.</p> : (
              <ul className="divide-y divide-[var(--lep-border)]">
                {d.campeones.map((c) => (
                  <li key={c.categoria} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><CategoryChip>{c.categoria}</CategoryChip><span><b className="text-[var(--lep-navy)]">1.º {c.campeon ?? "—"}</b> · 2.º {c.segundo ?? "—"}</span></li>
                ))}
              </ul>
            )}
          </Bloque>
          <Bloque titulo="Consulta de cierre">
            <Tickets d={d} />
            <Link href={rutaHistorial()} className={`${BOTON_CONTORNO} mt-3`}>Ver historial completo</Link>
          </Bloque>
        </div>
      </>
    );
  } else {
    cuerpo = (
      <>
        <Protagonista titulo={nombreParada} sub={`${edicion.situacion === "INSCRIPCIONES_ABIERTAS" ? "Inscripciones abiertas" : "Próximamente"} · ${fechas}`}>
          <Link href={rutaTorneoInteligente(d.hayGrilla)} className={BOTON_LIMA}>Empezar torneo</Link>
          {esAdmin && <AccionFase edicionId={e} ciudad={edicion.ciudad} accion="iniciar" />}
        </Protagonista>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi href={rutaPreinscripciones({ estado: "nueva" })} valor={d.preNuevas} titulo="Preinscripciones pendientes" />
          <Kpi href={rutaEquipos()} valor={d.cupo ? `${d.equiposAprobados} / ${d.cupo}` : d.equiposAprobados} titulo="Equipos aprobados" />
          <Kpi href={rutaEquipos({ filtro: "pendientes" })} valor={d.jugadoresPorRevisar} titulo="Jugadores por revisar" />
          <Kpi href={rutaBolsa({ tab: "revisar" })} valor={d.bolsaPendiente} titulo="Refuerzos pendientes" />
        </div>
        <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
          <Bloque titulo="Últimas preinscripciones">
            {d.ultimasPre.length === 0 ? <p className="text-sm text-[var(--lep-text-muted)]">No hay inscripciones nuevas.</p> : (
              <ul className="divide-y divide-[var(--lep-border)]">
                {d.ultimasPre.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                    <span className="flex min-w-0 items-center gap-3">
                      {p.logoUrl && (
                        <img
                          src={p.logoUrl}
                          alt={p.empresa}
                          className="h-10 w-14 shrink-0 rounded-lg bg-white object-contain p-0.5"
                          loading="lazy"
                        />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-[var(--lep-navy)]">{p.empresa}</span>
                        <span className="mt-0.5 flex flex-wrap gap-1">{p.categorias.map((c) => <CategoryChip key={c}>{c}</CategoryChip>)}</span>
                      </span>
                    </span>
                    <Link href={rutaPreinscripciones({ estado: "nueva", id: p.id })} className={BOTON_CONTORNO}>Revisar</Link>
                  </li>
                ))}
              </ul>
            )}
          </Bloque>
          <Bloque titulo="Ficha de la parada">
            <dl className="grid gap-2 text-sm">
              <div><dt className="text-xs font-bold text-[var(--lep-text-muted)] uppercase">Fechas</dt><dd>{fechas}</dd></div>
              <div><dt className="text-xs font-bold text-[var(--lep-text-muted)] uppercase">Sede</dt><dd>{edicion.sede?.nombre ?? "Sede por confirmar"}</dd></div>
              <div><dt className="text-xs font-bold text-[var(--lep-text-muted)] uppercase">Cupo</dt><dd>{edicion.cupoEquipos ? `${d.equiposAprobados} de ${edicion.cupoEquipos} equipos` : `${d.equiposAprobados} equipos`}</dd></div>
            </dl>
            <div className="mt-3 flex flex-wrap gap-2"><Link href={rutaPreinscripciones()} className={BOTON_CONTORNO}>Preinscripciones</Link><Link href={rutaEquipos()} className={BOTON_CONTORNO}>Equipos</Link></div>
          </Bloque>
        </div>
      </>
    );
  }

  return (
    <div className="mx-auto flex max-w-[1160px] flex-col gap-4">
      {cuerpo}
    </div>
  );
}
