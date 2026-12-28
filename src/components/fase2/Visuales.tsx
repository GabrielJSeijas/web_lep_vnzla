import Link from "next/link";
import type { EstadoLlave, PartidoFase2, SituacionEdicion } from "@/lib/fase2/tipos";
import { ETIQUETA_FASE, ETIQUETA_LLAVE } from "@/lib/fase2/ui";

const ESTILO_LLAVE: Record<EstadoLlave, string> = {
  BORRADOR: "border-2 border-dashed border-marino/50 bg-blanco text-marino",
  OFICIAL: "border-2 border-lima bg-lima text-marino",
  ARCHIVADA: "border-2 border-marino/20 bg-gris text-texto/70",
};

/** Borrador (línea punteada), oficial (lima) y archivada (gris): se distinguen sin depender solo del color. */
export function EtiquetaLlave({ estado }: { estado: EstadoLlave }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${ESTILO_LLAVE[estado]}`}>
      <span aria-hidden>{estado === "BORRADOR" ? "✎" : estado === "OFICIAL" ? "✓" : "▣"}</span>
      {ETIQUETA_LLAVE[estado]}
    </span>
  );
}

export function EtiquetaFase({ situacion }: { situacion: SituacionEdicion }) {
  const tono = situacion === "EN_JUEGO" ? "bg-lima text-marino" : situacion === "FINALIZADA" ? "bg-marino text-blanco" : "bg-gris text-marino";
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${tono}`}>{ETIQUETA_FASE[situacion]}</span>;
}

export function AvisoSoloLectura() {
  return (
    <p role="status" className="mb-4 rounded-lg border-2 border-marino bg-blanco p-3 text-sm font-bold text-marino">
      Edición finalizada: solo puedes consultar. Si hay que corregir algo, lo hace el equipo técnico.
    </p>
  );
}

export function AvisoDatosDePrueba() {
  if (process.env.FASE2_MOCKS !== "1") return null;
  return (
    <p role="note" className="mb-4 rounded-lg border-2 border-dashed border-error bg-blanco p-3 text-sm font-bold text-error">
      Datos de prueba: lo que hagas en esta pantalla no se guarda en la base.
    </p>
  );
}

export function NoDisponible() {
  return (
    <p className="rounded-lg bg-gris p-4 text-sm text-texto">
      Esta sección se activa cuando se integre el backend de la Fase 2.
    </p>
  );
}

const resultado = (p: PartidoFase2) => (p.sets.length ? p.sets.map((s) => `${s.local}-${s.visitante}`).join("  ") : null);

export function TarjetaCruce({ p, children }: { p: PartidoFase2; children?: React.ReactNode }) {
  const archivada = p.estadoLlave === "ARCHIVADA";
  return (
    <article
      className={`rounded-xl p-4 ${p.estadoLlave === "BORRADOR" ? "border-2 border-dashed border-marino/40 bg-blanco" : archivada ? "bg-gris" : "bg-blanco shadow-[0_6px_24px_rgb(22_41_110/0.08)]"}`}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <EtiquetaLlave estado={p.estadoLlave} />
        <span className="text-xs font-bold text-texto/70">
          {p.fase === "GRUPOS" ? `Jornada ${p.jornada}` : `Versión ${p.versionLlave}`}
        </span>
      </div>
      <p className={`font-bold text-marino ${archivada ? "text-marino/70" : ""}`}>
        <span className={p.ganadorId && p.ganadorId === p.local?.id ? "underline decoration-lima decoration-4" : ""}>{p.local?.nombre ?? "Por definir"}</span>
        {" vs "}
        <span className={p.ganadorId && p.ganadorId === p.visitante?.id ? "underline decoration-lima decoration-4" : ""}>{p.visitante?.nombre ?? "Por definir"}</span>
      </p>
      {resultado(p) && <p className="mt-1 text-sm font-bold">{resultado(p)}</p>}
      {(p.cancha || p.hora) && (
        <p className="mt-1 text-xs text-texto/80">{[p.fecha && new Intl.DateTimeFormat("es-VE", { day: "numeric", month: "short", timeZone: "UTC" }).format(p.fecha), p.hora, p.cancha].filter(Boolean).join(" · ")}</p>
      )}
      {children && <div className="mt-3 flex flex-col gap-3">{children}</div>}
    </article>
  );
}

const TABS = [
  ["grupos", "Grupos"],
  ["eliminatorias", "Eliminatorias"],
  ["horarios", "Bloques y canchas"],
] as const;

/** Selector de edición y categoría, pestañas y estado de la fase. */
export function EncabezadoFase2({
  ruta, edicionId, categoriaId, ediciones, categorias, situacion,
}: {
  ruta: "grupos" | "eliminatorias" | "horarios";
  edicionId: number;
  categoriaId: number;
  ediciones: { id: number; ciudad: string; numero: number }[];
  categorias: { id: number; nombre: string }[];
  situacion: SituacionEdicion;
}) {
  const estilo = "min-h-11 rounded-lg border border-marino/15 bg-blanco px-3 text-sm text-marino";
  return (
    <div className="mb-5 flex flex-col gap-3">
      <form method="get" className="flex flex-wrap items-center gap-2">
        <select name="edicion" defaultValue={edicionId} className={estilo} aria-label="Edición">
          {ediciones.map((e) => <option key={e.id} value={e.id}>{e.ciudad} · {e.numero}.ª</option>)}
        </select>
        <select name="categoria" defaultValue={categoriaId} className={estilo} aria-label="Categoría">
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        <button className="t-boton min-h-11 rounded-lg border-2 border-marino px-4 text-[13px] text-marino">Ver</button>
        <EtiquetaFase situacion={situacion} />
      </form>
      <nav aria-label="Secciones de la Fase 2" className="flex flex-wrap gap-2">
        {TABS.map(([k, t]) => (
          <Link
            key={k}
            href={`/admin/fase2/${k}?edicion=${edicionId}&categoria=${categoriaId}`}
            aria-current={k === ruta ? "page" : undefined}
            className={`min-h-11 rounded-full px-4 py-3 text-sm font-bold ${k === ruta ? "bg-marino text-blanco" : "bg-blanco text-marino"}`}
          >
            {t}
          </Link>
        ))}
      </nav>
    </div>
  );
}
