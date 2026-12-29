"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { useToast } from "@/components/admin/ToastProvider";
import { StatusBadge } from "@/components/admin/ui";
import { rutaGrilla, rutaGrupos, rutaJornadas } from "@/lib/admin/rutas";
import {
  normalizarGrupo,
  opcionesGruposBase,
  resumirGruposParaValidacion,
  validarArmadoParaPublicar,
  type AsignacionGrupoInput,
  type EstadoArmadoTorneo,
  type FaseArmado,
  type PartidoArmado,
  type RondaArmado,
} from "@/lib/jornadas/armar-torneo-tipos";
import {
  calcularCanchasPorPartido,
  horariosDeFormato,
  opcionesHorarioDeEdicion,
  primerBloqueLibre,
  validarHorasBloques,
} from "@/lib/jornadas/formato-torneo";
import { etiquetaReglaPosicion } from "@/lib/jornadas/reglas-posicion";
import {
  actualizarHorasBloquesAction,
  publicarArmadoAction,
  reiniciarArmadoAction,
} from "@/server/actions/admin/armar-torneo";
import {
  guardarProgresoLocal,
  leerProgresoLocal,
  limpiarProgresoLocal,
} from "./progreso-local";

type Paso = 1 | 2;

type PartidoEditable = PartidoArmado & { uid: string };

function nuevoUid() {
  return `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function iniciales(nombre: string): string {
  const p = nombre.trim().split(/\s+/).filter(Boolean);
  if (p.length >= 2) return `${p[0]![0] ?? ""}${p[1]![0] ?? ""}`.toUpperCase();
  return nombre.slice(0, 2).toUpperCase();
}

function construirOpcionesRegla(grupos: string[], equiposPorGrupo: Map<string, number>) {
  const opciones: { value: string; label: string }[] = [];
  const multiples = grupos.length > 1;
  for (const g of grupos) {
    const maxPos = Math.max(4, equiposPorGrupo.get(g) ?? 4);
    for (let pos = 1; pos <= maxPos; pos++) {
      const val = `POS:${g}:${pos}`;
      opciones.push({
        value: val,
        label: etiquetaReglaPosicion(val, { multiplesGrupos: multiples }),
      });
    }
  }
  opciones.push(
    { value: "GANADOR:SEMI1", label: "Ganador Semi 1" },
    { value: "GANADOR:SEMI2", label: "Ganador Semi 2" },
    { value: "PERDEDOR:SEMI1", label: "Perdedor Semi 1" },
    { value: "PERDEDOR:SEMI2", label: "Perdedor Semi 2" },
  );
  return opciones;
}

export function ArmarTorneoView({
  inicial,
  pasoInicial = 1,
}: {
  inicial: EstadoArmadoTorneo;
  pasoInicial?: Paso;
}) {
  const router = useRouter();
  const toast = useToast();
  const [ocupado, iniciar] = useTransition();
  const totalCanchas = inicial.totalCanchas ?? 5;
  const [horasBloques, setHorasBloques] = useState<string[]>(() => {
    const base = opcionesHorarioDeEdicion(inicial.formato, inicial.horasBloques);
    return base.map((h) => h.value);
  });
  const [horasDraft, setHorasDraft] = useState<string[]>(() => {
    const base = opcionesHorarioDeEdicion(inicial.formato, inicial.horasBloques);
    return base.map((h) => h.value);
  });
  const opcionesHorario = useMemo(
    () => opcionesHorarioDeEdicion(inicial.formato, horasBloques),
    [inicial.formato, horasBloques],
  );
  const horaDefecto = opcionesHorario[0]?.value ?? "17:30";

  const [paso, setPaso] = useState<Paso>(pasoInicial);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (paso === 2) {
      url.searchParams.set("paso", "2");
    } else {
      url.searchParams.delete("paso");
    }
    window.history.replaceState(null, "", url.pathname + url.search);
  }, [paso]);
  const [catActivaId, setCatActivaId] = useState<number>(
    inicial.categorias[0]?.id ?? 0,
  );

  // Estado de grupos por equipoId
  const [grupoPorEquipo, setGrupoPorEquipo] = useState<Record<number, string>>(() => {
    const m: Record<number, string> = {};
    for (const e of inicial.equipos) m[e.id] = normalizarGrupo(e.grupo);
    return m;
  });

  // Grupos visibles por categoría (permite crear grupos vacíos antes de mover equipos)
  const [gruposPorCat, setGruposPorCat] = useState<Record<number, string[]>>(() => {
    const m: Record<number, string[]> = {};
    for (const c of inicial.categorias) {
      const usados = new Set(
        inicial.equipos
          .filter((e) => e.categoriaId === c.id)
          .map((e) => normalizarGrupo(e.grupo)),
      );
      if (usados.size === 0) usados.add("A");
      m[c.id] = [...usados].sort();
    }
    return m;
  });

  // Partidos en edición local
  const [partidos, setPartidos] = useState<PartidoEditable[]>(() =>
    inicial.partidos.map((p) => ({
      ...p,
      uid: p.id ? `db-${p.id}` : nuevoUid(),
    })),
  );

  const canchasPorUid = useMemo(
    () => calcularCanchasPorPartido(partidos, horaDefecto, totalCanchas),
    [partidos, horaDefecto, totalCanchas],
  );

  const [confirmarPublicar, setConfirmarPublicar] = useState(false);
  const [confirmarReiniciar, setConfirmarReiniciar] = useState(false);
  const [maxJornadaPorCat, setMaxJornadaPorCat] = useState<Record<number, number>>({});
  const [restauradoDe, setRestauradoDe] = useState<string | null>(null);
  const [ultimoGuardadoLocal, setUltimoGuardadoLocal] = useState<string | null>(null);
  const hidratadoRef = useRef(false);

  const esPublicado = inicial.estadoJornadas === "PUBLICADAS";

  // 1. Al montar en cliente, recuperar progreso local solo si no pisa datos reales más avanzados de la BD
  useEffect(() => {
    if (esPublicado || hidratadoRef.current) return;
    hidratadoRef.current = true;
    const local = leerProgresoLocal(inicial.edicionId);
    if (!local) return;

    const dbTieneMultiGrupo = inicial.equipos.some((e) => normalizarGrupo(e.grupo) !== "A");
    const dbTienePartidos = inicial.partidos.length > 0;
    const localTieneMultiGrupo = Object.values(local.grupoPorEquipo).some((g) => normalizarGrupo(g) !== "A");
    const localTienePartidos = local.partidos.length > 0;

    // Si la BD ya trae grupos reales o partidos y localStorage solo tiene un borrador vacío de 1 grupo, prevalece la BD.
    const localEsObsoleto =
      (dbTieneMultiGrupo && !localTieneMultiGrupo && !localTienePartidos) ||
      (dbTienePartidos && !localTienePartidos);

    if (localEsObsoleto) {
      limpiarProgresoLocal(inicial.edicionId);
      return;
    }

    setGrupoPorEquipo(local.grupoPorEquipo);
    setGruposPorCat(local.gruposPorCat);
    setPartidos(local.partidos);
    setRestauradoDe(local.actualizadoEn);
    setUltimoGuardadoLocal(local.actualizadoEn);
  }, [esPublicado, inicial.edicionId, inicial.equipos, inicial.partidos.length]);

  // 2. Autoguardado automático en el navegador ante cualquier cambio
  useEffect(() => {
    if (esPublicado || !hidratadoRef.current) return;
    const timer = window.setTimeout(() => {
      const ahora = new Date().toISOString();
      const ok = guardarProgresoLocal(inicial.edicionId, {
        grupoPorEquipo,
        gruposPorCat,
        partidos,
        actualizadoEn: ahora,
      });
      if (ok) setUltimoGuardadoLocal(ahora);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [esPublicado, inicial.edicionId, grupoPorEquipo, gruposPorCat, partidos]);

  function empezarDeCeroArmado() {
    iniciar(async () => {
      const r = await reiniciarArmadoAction(inicial.edicionId);
      if (!r.ok) {
        toast.error(r.mensaje ?? "No se pudo reiniciar el armado.");
        return;
      }
      limpiarProgresoLocal(inicial.edicionId);
      const gMap: Record<number, string> = {};
      for (const e of inicial.equipos) gMap[e.id] = "A";
      const cMap: Record<number, string[]> = {};
      for (const c of inicial.categorias) cMap[c.id] = ["A"];
      setGrupoPorEquipo(gMap);
      setGruposPorCat(cMap);
      setPartidos([]);
      setMaxJornadaPorCat({});
      setPaso(1);
      setRestauradoDe(null);
      setUltimoGuardadoLocal(null);
      toast.ok(r.mensaje ?? "Armado reiniciado. Tus equipos aprobados siguen intactos.");
      router.refresh();
    });
  }

  function descartarProgresoLocal() {
    limpiarProgresoLocal(inicial.edicionId);
    const gMap: Record<number, string> = {};
    for (const e of inicial.equipos) gMap[e.id] = normalizarGrupo(e.grupo);
    const cMap: Record<number, string[]> = {};
    for (const c of inicial.categorias) {
      const usados = new Set(
        inicial.equipos
          .filter((e) => e.categoriaId === c.id)
          .map((e) => normalizarGrupo(e.grupo)),
      );
      if (usados.size === 0) usados.add("A");
      cMap[c.id] = [...usados].sort();
    }
    setGrupoPorEquipo(gMap);
    setGruposPorCat(cMap);
    setPartidos(
      inicial.partidos.map((p) => ({
        ...p,
        uid: p.id ? `db-${p.id}` : nuevoUid(),
      })),
    );
    setRestauradoDe(null);
    setUltimoGuardadoLocal(null);
    toast.ok("Progreso local descartado.");
  }

  function formatearHoraGuardado(iso: string): string {
    try {
      return new Intl.DateTimeFormat("es-VE", {
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(iso));
    } catch {
      return "";
    }
  }

  const equiposCat = useMemo(
    () => inicial.equipos.filter((e) => e.categoriaId === catActivaId),
    [inicial.equipos, catActivaId],
  );

  const gruposCat = useMemo(
    () => gruposPorCat[catActivaId] ?? ["A"],
    [gruposPorCat, catActivaId],
  );

  const conteoPorGrupoCat = useMemo(() => {
    const m = new Map<string, number>();
    for (const g of gruposCat) m.set(g, 0);
    for (const e of equiposCat) {
      const g = grupoPorEquipo[e.id] ?? "A";
      m.set(g, (m.get(g) ?? 0) + 1);
    }
    return m;
  }, [gruposCat, equiposCat, grupoPorEquipo]);

  const asignacionesInput: AsignacionGrupoInput[] = useMemo(
    () =>
      inicial.equipos.map((e) => ({
        equipoId: e.id,
        grupo: grupoPorEquipo[e.id] ?? "A",
      })),
    [inicial.equipos, grupoPorEquipo],
  );

  const resumenGrupos = useMemo(
    () =>
      resumirGruposParaValidacion(
        inicial.equipos,
        inicial.categorias,
        asignacionesInput,
      ),
    [inicial.equipos, inicial.categorias, asignacionesInput],
  );

  const validacion = useMemo(
    () =>
      validarArmadoParaPublicar({
        equipos: inicial.equipos,
        categorias: inicial.categorias,
        input: {
          grupos: asignacionesInput,
          partidos: partidos.map(({ uid: _uid, ...rest }) => rest),
        },
        totalCanchas: inicial.totalCanchas,
      }),
    [inicial.equipos, inicial.categorias, inicial.totalCanchas, asignacionesInput, partidos],
  );

  const partidosCat = useMemo(
    () => partidos.filter((p) => p.categoriaId === catActivaId),
    [partidos, catActivaId],
  );

  const numerosJornada = useMemo(() => {
    const maxPartidos = partidosCat.reduce((m, p) => Math.max(m, p.jornada), 1);
    const maxCreada = maxJornadaPorCat[catActivaId] ?? 1;
    const max = Math.max(maxPartidos, maxCreada);
    return Array.from({ length: max }, (_, i) => i + 1);
  }, [partidosCat, maxJornadaPorCat, catActivaId]);

  const opcionesRegla = useMemo(
    () => construirOpcionesRegla(gruposCat, conteoPorGrupoCat),
    [gruposCat, conteoPorGrupoCat],
  );

  function agregarGrupo() {
    const actuales = gruposPorCat[catActivaId] ?? ["A"];
    const candidatos = opcionesGruposBase(actuales.length + 1);
    const siguiente = candidatos.find((c) => !actuales.includes(c)) ?? `G${actuales.length + 1}`;
    setGruposPorCat((prev) => ({
      ...prev,
      [catActivaId]: [...actuales, siguiente],
    }));
  }

  function quitarGrupo(grupo: string) {
    const actuales = gruposPorCat[catActivaId] ?? ["A"];
    if (actuales.length <= 1) return;
    const destino = actuales.find((g) => g !== grupo) ?? "A";
    setGrupoPorEquipo((prev) => {
      const next = { ...prev };
      for (const e of equiposCat) {
        if (next[e.id] === grupo) next[e.id] = destino;
      }
      return next;
    });
    setGruposPorCat((prev) => ({
      ...prev,
      [catActivaId]: actuales.filter((g) => g !== grupo),
    }));
  }

  function moverEquipo(equipoId: number, grupo: string) {
    setGrupoPorEquipo((prev) => ({ ...prev, [equipoId]: grupo }));
  }

  function agregarPartido(
    jornada: number,
    opciones?: {
      fase?: FaseArmado;
      ronda?: RondaArmado;
      grupo?: string;
      hora?: string;
      reglaLocal?: string | null;
      reglaVisitante?: string | null;
      etiqueta?: string | null;
    },
  ) {
    const fase = opciones?.fase ?? "GRUPOS";
    const grupo = opciones?.grupo ?? gruposCat[0] ?? "A";
    const horaElegida =
      opciones?.hora &&
      partidos.filter(
        (x) =>
          x.jornada === jornada &&
          (x.hora ?? horaDefecto).trim().toLowerCase() === opciones.hora!.trim().toLowerCase(),
      ).length < totalCanchas
        ? opciones.hora
        : primerBloqueLibre(partidos, jornada, opcionesHorario, horaDefecto, totalCanchas);
    if (!horaElegida) {
      toast.error(
        `Jornada ${jornada} llena: todas las horas ya alcanzaron el tope de ${totalCanchas} ${totalCanchas === 1 ? "cancha" : "canchas"} de la sede.`,
      );
      return;
    }
    setPartidos((prev) => [
      ...prev,
      {
        uid: nuevoUid(),
        categoriaId: catActivaId,
        grupo,
        jornada,
        fecha: null,
        hora: horaElegida,
        fase,
        ronda: opciones?.ronda ?? null,
        localId: null,
        visitanteId: null,
        reglaLocal: opciones?.reglaLocal ?? null,
        reglaVisitante: opciones?.reglaVisitante ?? null,
        etiqueta: opciones?.etiqueta ?? null,
      },
    ]);
  }

  function guardarHorasEdicion() {
    const val = validarHorasBloques(horasDraft);
    if (!val.ok) {
      toast.error(val.error);
      return;
    }
    const previas = [...horasBloques];
    const nuevas = val.horas;
    iniciar(async () => {
      const r = await actualizarHorasBloquesAction(inicial.edicionId, nuevas);
      if (!r.ok) {
        toast.error(r.mensaje ?? "No se pudieron actualizar los horarios.");
        return;
      }
      const mapa = new Map<string, string>();
      for (let i = 0; i < Math.min(previas.length, nuevas.length); i++) {
        if (previas[i] !== nuevas[i]) mapa.set(previas[i]!, nuevas[i]!);
      }
      if (mapa.size > 0) {
        setPartidos((prev) =>
          prev.map((p) => {
            const hActual = p.hora ?? horaDefecto;
            const reemplazo = mapa.get(hActual);
            return reemplazo ? { ...p, hora: reemplazo } : p;
          }),
        );
      }
      setHorasBloques(nuevas);
      setHorasDraft(nuevas);
      toast.ok(r.mensaje ?? "Horarios actualizados para todas las jornadas.");
      router.refresh();
    });
  }

  function agregarJornada() {
    const sig = (numerosJornada[numerosJornada.length - 1] ?? 1) + 1;
    setMaxJornadaPorCat((prev) => ({
      ...prev,
      [catActivaId]: Math.max(prev[catActivaId] ?? 1, sig),
    }));
  }

  function agregarPlantillaEliminatorias() {
    const ultima = numerosJornada[numerosJornada.length - 1] ?? 1;
    const jornadaElim = partidosCat.some((p) => p.jornada === ultima && p.fase === "GRUPOS")
      ? ultima + 1
      : ultima;
    const g1 = gruposCat[0] ?? "A";
    const g2 = gruposCat[1];

    const semi1Local = `POS:${g1}:1`;
    const semi1Vis = g2 ? `POS:${g2}:2` : `POS:${g1}:4`;
    const semi2Local = g2 ? `POS:${g2}:1` : `POS:${g1}:2`;
    const semi2Vis = g2 ? `POS:${g1}:2` : `POS:${g1}:3`;

    const nuevos: PartidoEditable[] = [
      {
        uid: nuevoUid(),
        categoriaId: catActivaId,
        grupo: g1,
        jornada: jornadaElim,
        fecha: null,
        hora: horaDefecto,
        fase: "ELIMINATORIA",
        ronda: "SEMIFINAL",
        localId: null,
        visitanteId: null,
        reglaLocal: semi1Local,
        reglaVisitante: semi1Vis,
        etiqueta: "Semifinal 1",
      },
      {
        uid: nuevoUid(),
        categoriaId: catActivaId,
        grupo: g1,
        jornada: jornadaElim,
        fecha: null,
        hora: horaDefecto,
        fase: "ELIMINATORIA",
        ronda: "SEMIFINAL",
        localId: null,
        visitanteId: null,
        reglaLocal: semi2Local,
        reglaVisitante: semi2Vis,
        etiqueta: "Semifinal 2",
      },
      {
        uid: nuevoUid(),
        categoriaId: catActivaId,
        grupo: g1,
        jornada: jornadaElim,
        fecha: null,
        hora: opcionesHorario[1]?.value ?? horaDefecto,
        fase: "ELIMINATORIA",
        ronda: "TERCER_PUESTO",
        localId: null,
        visitanteId: null,
        reglaLocal: "PERDEDOR:SEMI1",
        reglaVisitante: "PERDEDOR:SEMI2",
        etiqueta: "3.º y 4.º puesto",
      },
      {
        uid: nuevoUid(),
        categoriaId: catActivaId,
        grupo: g1,
        jornada: jornadaElim,
        fecha: null,
        hora: opcionesHorario[opcionesHorario.length - 1]?.value ?? horaDefecto,
        fase: "ELIMINATORIA",
        ronda: "FINAL",
        localId: null,
        visitanteId: null,
        reglaLocal: "GANADOR:SEMI1",
        reglaVisitante: "GANADOR:SEMI2",
        etiqueta: "Final",
      },
    ];
    setPartidos((prev) => [...prev, ...nuevos]);
    toast.ok("Se agregaron Semifinales, 3.º y 4.º y Final. Puedes ajustar las horas.");
  }

  function agregarRondaPorPosicion(jornada: number, grupo: string) {
    const n = conteoPorGrupoCat.get(grupo) ?? 0;
    if (n < 2 || n % 2 !== 0) {
      toast.error("El grupo debe tener una cantidad par de equipos (mínimo 2).");
      return;
    }
    const nuevos: PartidoEditable[] = [];
    for (let pos = 1; pos <= n; pos += 2) {
      nuevos.push({
        uid: nuevoUid(),
        categoriaId: catActivaId,
        grupo,
        jornada,
        fecha: null,
        hora: primerBloqueLibre([...partidos, ...nuevos], jornada, opcionesHorario, horaDefecto, totalCanchas) ?? horaDefecto,
        fase: "GRUPOS",
        ronda: null,
        localId: null,
        visitanteId: null,
        reglaLocal: `POS:${grupo}:${pos}`,
        reglaVisitante: `POS:${grupo}:${pos + 1}`,
        etiqueta: `${pos}.º vs ${pos + 1}.º`,
      });
    }
    setPartidos((prev) => [...prev, ...nuevos]);
  }

  function actualizarPartido(uid: string, patch: Partial<PartidoEditable>) {
    setPartidos((prev) => prev.map((p) => (p.uid === uid ? { ...p, ...patch } : p)));
  }

  function eliminarPartido(uid: string) {
    setPartidos((prev) => prev.filter((p) => p.uid !== uid));
  }

  function valorLado(equipoId: number | null, regla: string | null): string {
    if (regla) return `R:${regla}`;
    if (equipoId != null) return `E:${equipoId}`;
    return "";
  }

  function parsearLado(valor: string): { id: number | null; regla: string | null } {
    if (valor.startsWith("E:")) return { id: Number(valor.slice(2)), regla: null };
    if (valor.startsWith("R:")) return { id: null, regla: valor.slice(2) };
    return { id: null, regla: null };
  }

  function armarPayload() {
    return {
      grupos: asignacionesInput,
      partidos: partidos.map(({ uid: _uid, ...rest }) => rest),
    };
  }

  function publicar() {
    iniciar(async () => {
      const r = await publicarArmadoAction(inicial.edicionId, armarPayload());
      setConfirmarPublicar(false);
      if (r.ok) {
        limpiarProgresoLocal(inicial.edicionId);
        toast.ok("Torneo publicado. Ya puedes consultarlo en Grupos y Jornadas.");
        router.refresh();
      } else {
        toast.error(r.mensaje ?? "No se pudo publicar el torneo.");
      }
    });
  }

  if (inicial.estadoJornadas === "PUBLICADAS") {
    return (
      <div
        className="rounded-2xl border p-6"
        style={{
          background: "var(--lep-surface)",
          borderColor: "var(--lep-border)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tono="activo">Publicado</StatusBadge>
          <h2 className="text-lg font-extrabold text-[var(--lep-navy)]">
            El torneo de {inicial.ciudad} ya fue armado y publicado
          </h2>
        </div>
        <p className="mt-2 text-sm text-[var(--lep-text-muted)]">
          Para consultar los grupos, los enfrentamientos por jornada, ajustar canchas o cargar resultados, usa las vistas del torneo:
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href={rutaGrupos(inicial.edicionId)}
            className="rounded-lg border px-4 py-2 text-sm font-bold text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
            style={{ borderColor: "var(--lep-border-strong)" }}
          >
            Ver Grupos y tablas
          </Link>
          <Link
            href={rutaJornadas(inicial.edicionId)}
            className="rounded-lg border px-4 py-2 text-sm font-bold text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
            style={{ borderColor: "var(--lep-border-strong)" }}
          >
            Ver Jornadas
          </Link>
          <Link
            href={rutaGrilla({ edicion: inicial.edicionId })}
            className="rounded-lg px-4 py-2 text-sm font-extrabold text-[var(--lep-navy)]"
            style={{ background: "var(--lep-lime)" }}
          >
            Horarios y Resultados
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Stepper */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3"
        style={{
          background: "var(--lep-surface)",
          borderColor: "var(--lep-border)",
        }}
      >
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPaso(1)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors"
            style={
              paso === 1
                ? { background: "var(--lep-navy)", color: "#fff" }
                : { background: "var(--lep-surface-muted)", color: "var(--lep-navy)" }
            }
          >
            <span
              className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black"
              style={{
                background: paso === 1 ? "var(--lep-lime)" : "#cbd5e1",
                color: "var(--lep-navy)",
              }}
            >
              1
            </span>
            Grupos por categoría
          </button>
          <button
            type="button"
            onClick={() => setPaso(2)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors"
            style={
              paso === 2
                ? { background: "var(--lep-navy)", color: "#fff" }
                : { background: "var(--lep-surface-muted)", color: "var(--lep-navy)" }
            }
          >
            <span
              className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black"
              style={{
                background: paso === 2 ? "var(--lep-lime)" : "#cbd5e1",
                color: "var(--lep-navy)",
              }}
            >
              2
            </span>
            Enfrentamientos y horarios
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tono="neutro">
            {ultimoGuardadoLocal
              ? `Guardado automático · ${formatearHoraGuardado(ultimoGuardadoLocal)}`
              : "Autoguardado local activo"}
          </StatusBadge>
          {!esPublicado && (
            <button
              type="button"
              onClick={() => setConfirmarReiniciar(true)}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              Empezar de cero
            </button>
          )}
        </div>
      </div>

      {/* Selector de categoría */}
      <div className="flex flex-wrap gap-2">
        {inicial.categorias.map((c) => {
          const activa = c.id === catActivaId;
          const total = inicial.equipos.filter((e) => e.categoriaId === c.id).length;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatActivaId(c.id)}
              className="cursor-pointer rounded-full border px-4 py-1.5 text-sm font-bold transition-colors"
              style={
                activa
                  ? {
                      background: "var(--lep-navy)",
                      borderColor: "var(--lep-navy)",
                      color: "#fff",
                    }
                  : {
                      background: "var(--lep-surface)",
                      borderColor: "var(--lep-border-strong)",
                      color: "var(--lep-navy)",
                    }
              }
            >
              {c.nombre} <span className="opacity-75">({total})</span>
            </button>
          );
        })}
      </div>

      {/* PASO 1: GRUPOS */}
      {paso === 1 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-[var(--lep-navy)]">
                Distribuye los equipos aprobados en grupos
              </h2>
              <p className="text-xs text-[var(--lep-text-muted)]">
                Regla Caracas: cada grupo debe tener un número <strong>par</strong> de equipos antes de publicar.
              </p>
            </div>
            <button
              type="button"
              onClick={agregarGrupo}
              className="cursor-pointer rounded-lg border px-3.5 py-2 text-xs font-extrabold text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
              style={{
                borderColor: "var(--lep-border-strong)",
                background: "var(--lep-surface)",
              }}
            >
              + Agregar grupo
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {gruposCat.map((g) => {
              const eqs = equiposCat.filter((e) => (grupoPorEquipo[e.id] ?? "A") === g);
              const esPar = eqs.length > 0 && eqs.length % 2 === 0;
              return (
                <div
                  key={g}
                  className="rounded-2xl border p-4"
                  style={{
                    background: "var(--lep-surface)",
                    borderColor: esPar
                      ? "var(--lep-border)"
                      : "var(--lep-danger, #c81e1e)",
                  }}
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-black text-[var(--lep-navy)]">
                        Grupo {g}
                      </h3>
                      <StatusBadge tono={esPar ? "activo" : "alerta"}>
                        {eqs.length === 0
                          ? "Vacío"
                          : esPar
                            ? `${eqs.length} equipos · Par`
                            : `${eqs.length} equipos · Impar`}
                      </StatusBadge>
                    </div>
                    {gruposCat.length > 1 && (
                      <button
                        type="button"
                        onClick={() => quitarGrupo(g)}
                        className="cursor-pointer text-xs font-bold text-[#c81e1e] hover:underline"
                      >
                        Quitar
                      </button>
                    )}
                  </div>

                  {eqs.length === 0 ? (
                    <p className="rounded-lg border border-dashed p-4 text-center text-xs text-[var(--lep-text-muted)]">
                      Sin equipos todavía. Mueve equipos aquí desde otro grupo.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {eqs.map((eq) => (
                        <li
                          key={eq.id}
                          className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                          style={{
                            background: "var(--lep-surface-muted)",
                            borderColor: "var(--lep-border)",
                          }}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {eq.logoUrl ? (
                              <img
                                src={eq.logoUrl}
                                alt={eq.nombre}
                                className="h-7 w-7 shrink-0 rounded-md bg-white object-contain p-0.5"
                              />
                            ) : (
                              <span
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[10px] font-black text-white"
                                style={{ background: "var(--lep-navy)" }}
                              >
                                {iniciales(eq.nombre)}
                              </span>
                            )}
                            <span className="truncate text-sm font-bold text-[var(--lep-navy)]">
                              {eq.nombre}
                            </span>
                          </div>
                          {gruposCat.length > 1 && (
                            <select
                              aria-label={`Grupo de ${eq.nombre}`}
                              value={grupoPorEquipo[eq.id] ?? "A"}
                              onChange={(e) => moverEquipo(eq.id, e.target.value)}
                              className="rounded-md border bg-white px-2 py-1 text-xs font-bold text-[var(--lep-navy)]"
                              style={{ borderColor: "var(--lep-border-strong)" }}
                            >
                              {gruposCat.map((opt) => (
                                <option key={opt} value={opt}>
                                  Grupo {opt}
                                </option>
                              ))}
                            </select>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* PASO 2: ENFRENTAMIENTOS Y HORARIOS */}
      {paso === 2 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-[var(--lep-navy)]">
                Jornadas, enfrentamientos y horarios
              </h2>
              <p className="text-xs text-[var(--lep-text-muted)]">
                Al publicar, las canchas se asignarán automáticamente según las canchas disponibles de la sede (y podrás ajustarlas luego en <em>Horarios y Resultados</em>). Puedes elegir un equipo fijo o una regla por posición (ej. <em>1.º Grupo A</em>).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={agregarPlantillaEliminatorias}
                className="cursor-pointer rounded-lg border px-3 py-2 text-xs font-bold text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
                style={{
                  borderColor: "var(--lep-border-strong)",
                  background: "var(--lep-surface)",
                }}
              >
                + Plantilla eliminatorias
              </button>
              <button
                type="button"
                onClick={agregarJornada}
                className="cursor-pointer rounded-lg px-3.5 py-2 text-xs font-extrabold text-white"
                style={{ background: "var(--lep-navy)" }}
              >
                + Agregar jornada
              </button>
            </div>
          </div>

          {/* Editor de horas de bloques por edición (aplica a todas las jornadas) */}
          <div
            className="rounded-2xl border p-3.5"
            style={{
              background: "var(--lep-surface)",
              borderColor: "var(--lep-border)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--lep-navy)]">
                  Horas de bloques de la parada (aplican a todas las jornadas)
                </p>
                <p className="text-[11px] text-[var(--lep-text-muted)]">
                  Tope dinámico de la sede: <strong>{totalCanchas} {totalCanchas === 1 ? "cancha" : "canchas"}</strong> por bloque.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {horasDraft.map((h, idx) => (
                  <div key={idx} className="inline-flex items-center gap-1">
                    <input
                      type="time"
                      aria-label={`Hora del bloque ${idx + 1}`}
                      value={h}
                      onChange={(e) =>
                        setHorasDraft((prev) =>
                          prev.map((x, i) => (i === idx ? e.target.value : x)),
                        )
                      }
                      className="rounded-md border bg-white px-2 py-1 text-xs font-bold text-[var(--lep-navy)]"
                      style={{ borderColor: "var(--lep-border-strong)" }}
                    />
                    {horasDraft.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Quitar bloque ${idx + 1}`}
                        onClick={() =>
                          setHorasDraft((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="cursor-pointer rounded px-1 text-xs font-bold text-[#c81e1e] hover:bg-red-50"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
                {horasDraft.length < 6 && (
                  <button
                    type="button"
                    onClick={() => setHorasDraft((prev) => [...prev, "19:00"])}
                    className="cursor-pointer rounded-md border px-2 py-1 text-[11px] font-bold text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
                    style={{ borderColor: "var(--lep-border-strong)" }}
                  >
                    + Bloque
                  </button>
                )}
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={guardarHorasEdicion}
                  className="cursor-pointer rounded-md px-3 py-1.5 text-[11px] font-extrabold text-white disabled:opacity-50"
                  style={{ background: "var(--lep-navy)" }}
                >
                  Guardar horarios
                </button>
                <button
                  type="button"
                  onClick={() => setHorasDraft(horariosDeFormato(inicial.formato).map((x) => x.value))}
                  className="cursor-pointer text-[11px] font-semibold text-[var(--lep-text-muted)] underline underline-offset-2"
                >
                  Usar defecto
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {numerosJornada.map((numJ) => {
              const lista = partidosCat.filter((p) => p.jornada === numJ);
              return (
                <div
                  key={numJ}
                  className="rounded-2xl border p-4"
                  style={{
                    background: "var(--lep-surface)",
                    borderColor: "var(--lep-border)",
                  }}
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-sm font-black text-[var(--lep-navy)]">
                        Jornada {numJ}
                      </h3>
                      {opcionesHorario.map((h) => {
                        const usados = partidos.filter(
                          (x) =>
                            x.jornada === numJ &&
                            (x.hora ?? horaDefecto).trim().toLowerCase() ===
                              h.value.trim().toLowerCase(),
                        ).length;
                        const total = inicial.totalCanchas ?? 5;
                        return (
                          <span
                            key={h.value}
                            title={`Canchas ocupadas en Jornada ${numJ} a las ${h.label} (todas las categorías)`}
                            className="inline-flex items-center gap-1 border-b-2 border-[#0f2147] pb-0.5 text-[11px] font-bold text-[#0f2147] tabular-nums"
                          >
                            <span>{h.label}</span>
                            <span className="opacity-50">·</span>
                            <span>
                              {usados}/{total}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {gruposCat.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => agregarRondaPorPosicion(numJ, g)}
                          className="cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-bold text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
                          style={{ borderColor: "var(--lep-border-strong)" }}
                        >
                          + Por posición G{g}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => agregarPartido(numJ)}
                        className="cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-extrabold text-[var(--lep-navy)]"
                        style={{ background: "var(--lep-lime)" }}
                      >
                        + Partido
                      </button>
                    </div>
                  </div>

                  {lista.length === 0 ? (
                    <p className="rounded-lg border border-dashed p-3 text-center text-xs text-[var(--lep-text-muted)]">
                      Sin partidos cargados en esta jornada.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {lista.map((p) => {
                        const eqsDeGrupo =
                          p.fase === "ELIMINATORIA"
                            ? equiposCat
                            : equiposCat.filter((e) => (grupoPorEquipo[e.id] ?? "A") === p.grupo);
                        return (
                          <div
                            key={p.uid}
                            className="grid gap-2 rounded-xl border p-2.5 md:grid-cols-[125px_1fr_auto_1fr_185px_auto_auto] md:items-center"
                            style={{
                              background: "var(--lep-surface-muted)",
                              borderColor: "var(--lep-border)",
                            }}
                          >
                            <select
                              aria-label="Fase o grupo"
                              value={
                                p.fase === "ELIMINATORIA"
                                  ? `ELIM:${p.ronda ?? "SEMIFINAL"}`
                                  : `GRP:${p.grupo}`
                              }
                              onChange={(e) => {
                                const v = e.target.value;
                                if (v.startsWith("ELIM:")) {
                                  actualizarPartido(p.uid, {
                                    fase: "ELIMINATORIA",
                                    ronda: v.slice(5) as RondaArmado,
                                  });
                                } else {
                                  actualizarPartido(p.uid, {
                                    fase: "GRUPOS",
                                    ronda: null,
                                    grupo: v.slice(4),
                                  });
                                }
                              }}
                              className="rounded-md border bg-white px-2 py-1.5 text-xs font-bold text-[var(--lep-navy)]"
                              style={{ borderColor: "var(--lep-border-strong)" }}
                            >
                              {gruposCat.map((g) => (
                                <option key={g} value={`GRP:${g}`}>
                                  Grupo {g}
                                </option>
                              ))}
                              <option value="ELIM:SEMIFINAL">Semifinal</option>
                              <option value="ELIM:TERCER_PUESTO">3.º y 4.º</option>
                              <option value="ELIM:FINAL">Final</option>
                            </select>

                            <select
                              aria-label="Local"
                              value={valorLado(p.localId, p.reglaLocal)}
                              onChange={(e) => {
                                const l = parsearLado(e.target.value);
                                actualizarPartido(p.uid, {
                                  localId: l.id,
                                  reglaLocal: l.regla,
                                });
                              }}
                              className="min-w-0 rounded-md border bg-white px-2 py-1.5 text-xs font-semibold text-[var(--lep-navy)]"
                              style={{ borderColor: "var(--lep-border-strong)" }}
                            >
                              <option value="">Elegir local…</option>
                              <optgroup label="Equipos">
                                {eqsDeGrupo.map((eq) => (
                                  <option key={eq.id} value={`E:${eq.id}`}>
                                    {eq.nombre}
                                  </option>
                                ))}
                              </optgroup>
                              <optgroup label="Regla por posición">
                                {opcionesRegla.map((opt) => (
                                  <option key={opt.value} value={`R:${opt.value}`}>
                                    {opt.label}
                                  </option>
                                ))}
                              </optgroup>
                            </select>

                            <span className="text-center text-[11px] font-black text-[var(--lep-text-muted)]">
                              vs
                            </span>

                            <select
                              aria-label="Visitante"
                              value={valorLado(p.visitanteId, p.reglaVisitante)}
                              onChange={(e) => {
                                const v = parsearLado(e.target.value);
                                actualizarPartido(p.uid, {
                                  visitanteId: v.id,
                                  reglaVisitante: v.regla,
                                });
                              }}
                              className="min-w-0 rounded-md border bg-white px-2 py-1.5 text-xs font-semibold text-[var(--lep-navy)]"
                              style={{ borderColor: "var(--lep-border-strong)" }}
                            >
                              <option value="">Elegir visitante…</option>
                              <optgroup label="Equipos">
                                {eqsDeGrupo.map((eq) => (
                                  <option key={eq.id} value={`E:${eq.id}`}>
                                    {eq.nombre}
                                  </option>
                                ))}
                              </optgroup>
                              <optgroup label="Regla por posición">
                                {opcionesRegla.map((opt) => (
                                  <option key={opt.value} value={`R:${opt.value}`}>
                                    {opt.label}
                                  </option>
                                ))}
                              </optgroup>
                            </select>

                            <select
                              aria-label="Hora del partido"
                              value={p.hora ?? horaDefecto}
                              onChange={(e) =>
                                actualizarPartido(p.uid, { hora: e.target.value })
                              }
                              className="rounded-md border bg-white px-2 py-1.5 text-xs font-bold text-[var(--lep-navy)]"
                              style={{ borderColor: "var(--lep-border-strong)" }}
                            >
                              {opcionesHorario.map((h) => {
                                const usados = partidos.filter(
                                  (x) =>
                                    x.jornada === numJ &&
                                    (x.hora ?? horaDefecto).trim().toLowerCase() ===
                                      h.value.trim().toLowerCase(),
                                ).length;
                                const esActual = (p.hora ?? horaDefecto).trim().toLowerCase() === h.value.trim().toLowerCase();
                                const llena = usados >= totalCanchas;
                                const sufijo = llena ? ` (${usados}/${totalCanchas} · llena)` : ` (${usados}/${totalCanchas})`;
                                return (
                                  <option key={h.value} value={h.value} disabled={llena && !esActual}>
                                    {h.label}
                                    {sufijo}
                                  </option>
                                );
                              })}
                              {p.hora &&
                                !opcionesHorario.some((h) => h.value === p.hora) && (
                                  <option value={p.hora}>{p.hora}</option>
                                )}
                            </select>

                            {(() => {
                              const info = canchasPorUid.get(p.uid);
                              if (!info) return null;
                              return (
                                <span
                                  className={`rounded-md px-2 py-1 text-[11px] font-extrabold tabular-nums ${
                                    info.excede
                                      ? "bg-red-100 text-[#c81e1e]"
                                      : "bg-[#0f2147]/10 text-[#0f2147]"
                                  }`}
                                >
                                  {info.excede
                                    ? `Sin cancha (>${totalCanchas})`
                                    : `Cancha ${info.numero}`}
                                </span>
                              );
                            })()}

                            <button
                              type="button"
                              onClick={() => eliminarPartido(p.uid)}
                              aria-label="Eliminar partido"
                              className="cursor-pointer rounded-md px-2 py-1.5 text-xs font-bold text-[#c81e1e] hover:bg-red-50"
                            >
                              Quitar
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Barra inferior de acciones y validaciones */}
      <div
        className="sticky bottom-3 z-20 flex flex-col gap-3 rounded-2xl border p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
        style={{
          background: "var(--lep-surface)",
          borderColor: "var(--lep-border-strong)",
        }}
      >
        <div className="text-xs">
          {validacion.ok ? (
            <span className="font-bold text-emerald-700">
              Listo para publicar · {resumenGrupos.length} grupo(s) pares · {partidos.length} partido(s) cargados
            </span>
          ) : (
            <span className="font-bold text-[#c81e1e]">
              {validacion.errores[0]}
              {validacion.errores.length > 1
                ? ` (+${validacion.errores.length - 1} aviso(s) más)`
                : ""}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={ocupado || !validacion.ok}
            onClick={() => setConfirmarPublicar(true)}
            className="cursor-pointer rounded-lg px-4 py-2 text-sm font-extrabold text-[var(--lep-navy)] disabled:cursor-not-allowed disabled:opacity-50"
            style={{ background: "var(--lep-lime)" }}
          >
            Publicar torneo
          </button>
        </div>
      </div>

      <ConfirmDialog
        abierto={confirmarPublicar}
        variante="simple"
        titulo="Publicar armado del torneo"
        descripcion="Se publicarán los grupos, enfrentamientos y horarios definidos, y las canchas se asignarán automáticamente según las canchas disponibles de la sede. Luego mesa técnica podrá ajustarlas y cargar resultados en cada jornada."
        textoConfirmar="Sí, publicar"
        cargando={ocupado}
        onCancelar={() => setConfirmarPublicar(false)}
        onConfirmar={publicar}
      />

      <ConfirmDialog
        abierto={confirmarReiniciar}
        variante="simple"
        titulo="¿Reiniciar el armado del torneo?"
        descripcion="Se limpiarán todos los grupos (volverán a un solo Grupo A) y los enfrentamientos/horarios que estés armando aquí. Tus equipos aprobados y sus jugadores NO se borrarán."
        textoConfirmar="Sí, empezar de cero"
        cargando={ocupado}
        onCancelar={() => setConfirmarReiniciar(false)}
        onConfirmar={() => {
          setConfirmarReiniciar(false);
          empezarDeCeroArmado();
        }}
      />
    </div>
  );
}
