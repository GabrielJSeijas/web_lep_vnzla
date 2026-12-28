import { ETIQUETA_RONDA, partidosPorEquipo } from "@/lib/jornadas/reglas";
import type { Jornada, TableroJornadas } from "@/lib/jornadas/tipos";
import { LogoEquipo } from "./LogoEquipo";

const horario = (h: string | null) => h ?? "Por confirmar";

function Marcador({ h }: { h: Jornada["bloques"][number]["huecos"][number] }) {
  return (
    <span className="flex items-center gap-2">
      {h.local ? <LogoEquipo equipo={h.local} tam={36} /> : <Vacia />}
      <span className="text-xs font-bold" style={{ color: "var(--lep-text-muted)" }} aria-hidden>vs</span>
      {h.visitante ? <LogoEquipo equipo={h.visitante} tam={36} /> : <Vacia />}
    </span>
  );
}

const Vacia = () => (
  <span
    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-dashed text-[10px]"
    style={{ borderColor: "var(--lep-border-strong)", color: "var(--lep-text-soft)" }}
  >
    Por definir
  </span>
);

/** Solo lectura: todas las jornadas, bloque por bloque. */
export function VistaPorJornada({ tablero }: { tablero: TableroJornadas }) {
  return (
    <div className="space-y-5">
      {tablero.jornadas.map((j) => (
        <section key={j.id} aria-labelledby={`vj-${j.id}`}>
          <h3 id={`vj-${j.id}`} className="mb-2 text-base font-extrabold" style={{ color: "var(--lep-navy)" }}>
            {j.etiqueta}
            {j.fecha ? <span className="ml-2 text-sm font-semibold" style={{ color: "var(--lep-text-muted)" }}>{j.fecha}</span> : null}
          </h3>
          <div className="grid gap-3 md:grid-cols-3">
            {j.bloques.map((b) => (
              <div key={b.id} className="rounded-xl border p-3" style={{ background: "var(--lep-surface)", borderColor: "var(--lep-border)" }}>
                <p className="mb-2 text-xs font-extrabold uppercase tracking-wide" style={{ color: "var(--lep-text-muted)" }}>
                  Bloque {b.orden} · {horario(b.horario)}
                </p>
                <ul className="space-y-2">
                  {b.huecos.map((h) => (
                    <li key={h.id} className="flex items-center justify-between gap-2">
                      <span className="text-xs" style={{ color: "var(--lep-text-muted)" }}>
                        Cancha {h.cancha}
                        {h.ronda !== "GRUPOS" ? ` · ${h.etiqueta ?? ETIQUETA_RONDA[h.ronda]}` : ""}
                      </span>
                      <Marcador h={h} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Solo lectura: qué juega cada equipo. Aquí sí se muestra el nombre. TODO(decisión: D-6) */
export function VistaPorEquipo({ tablero }: { tablero: TableroJornadas }) {
  const lista = partidosPorEquipo(tablero);
  if (lista.length === 0) {
    return <p className="text-sm" style={{ color: "var(--lep-text-muted)" }}>Aún no hay equipos aprobados en esta parada.</p>;
  }
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {lista.map(({ equipo, partidos }) => (
        <li key={equipo.id} className="rounded-xl border p-3" style={{ background: "var(--lep-surface)", borderColor: "var(--lep-border)" }}>
          <div className="mb-2 flex items-center gap-2">
            <LogoEquipo equipo={equipo} tam={36} />
            <span className="font-extrabold" style={{ color: "var(--lep-navy)" }}>{equipo.nombre}</span>
            <span className="ml-auto text-xs" style={{ color: "var(--lep-text-muted)" }}>{partidos.length} partido{partidos.length === 1 ? "" : "s"}</span>
          </div>
          {partidos.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--lep-text-muted)" }}>Sin partidos asignados.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {partidos.map((p, i) => (
                <li key={i} className="flex flex-wrap items-center gap-x-2">
                  <span className="font-semibold">{p.jornadaEtiqueta}</span>
                  <span style={{ color: "var(--lep-text-muted)" }}>Bloque {p.bloque} · {horario(p.horario)} · Cancha {p.cancha}</span>
                  <span style={{ color: "var(--lep-text-muted)" }}>· vs {p.rival?.nombre ?? "Por definir"}</span>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
