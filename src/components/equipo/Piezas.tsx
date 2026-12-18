import Link from "next/link";
import { fechaLarga } from "@/lib/formato";
import type { FilaTabla } from "@/server/services/standings";
import type { PartidoEquipo } from "@/server/queries/equipo";

export function SelectorCategoria({
  ruta,
  categorias,
  actual,
  suya,
}: {
  ruta: string;
  categorias: { id: number; nombre: string }[];
  actual: number;
  suya: number;
}) {
  if (categorias.length < 2) return null;
  return (
    <nav aria-label="Categoría" className="mb-5 flex flex-wrap gap-2">
      {categorias.map((c) => (
        <Link
          key={c.id}
          href={`${ruta}?categoria=${c.id}`}
          aria-current={c.id === actual ? "page" : undefined}
          className={`min-h-11 rounded-full px-4 py-3 text-sm font-bold ${c.id === actual ? "bg-marino text-blanco" : "bg-blanco text-marino"}`}
        >
          {c.nombre}
          {c.id === suya ? " · la tuya" : ""}
        </Link>
      ))}
    </nav>
  );
}

export function TablaPosiciones({ filas, miEquipoId }: { filas: FilaTabla[]; miEquipoId: number }) {
  return (
    <div className="overflow-x-auto rounded-2xl bg-blanco shadow-[0_6px_24px_rgb(22_41_110/0.08)]">
      <table className="w-full min-w-[420px] text-left text-sm">
        <thead className="text-xs tracking-wide text-texto/70 uppercase">
          <tr>
            <th className="p-3">#</th>
            <th className="p-3">Equipo</th>
            <th className="p-3 text-center">PJ</th>
            <th className="p-3 text-center">G</th>
            <th className="p-3 text-center">P</th>
            <th className="p-3 text-center">Sets</th>
            <th className="p-3 text-center">Pts</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f, i) => (
            <tr key={f.equipoId} className={f.equipoId === miEquipoId ? "bg-lima/30 font-bold" : ""}>
              <td className="p-3">{i + 1}</td>
              <td className="p-3">{f.equipo}{f.retirado ? " (retirado)" : ""}</td>
              <td className="p-3 text-center">{f.jugados}</td>
              <td className="p-3 text-center">{f.ganados}</td>
              <td className="p-3 text-center">{f.perdidos}</td>
              <td className="p-3 text-center">{f.setsFavor}-{f.setsContra}</td>
              <td className="p-3 text-center font-extrabold">{f.puntos}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const ESTADO = { PROGRAMADO: "Programado", JUGADO: "Jugado", WO: "W.O.", ANULADO: "Anulado" } as const;

export function TarjetaPartidoEquipo({ p, miEquipoId }: { p: PartidoEquipo; miEquipoId: number }) {
  const mio = p.localId === miEquipoId || p.visitanteId === miEquipoId;
  const detalle = [p.fecha && fechaLarga(p.fecha), p.hora, p.cancha].filter(Boolean).join(" · ");
  const marcador = p.sets.length
    ? p.sets.map((s) => `${s.juegosLocal}-${s.juegosVisitante}${s.numero === 3 ? " (super tie-break)" : ""}`).join("  ·  ")
    : null;
  return (
    <article className={`rounded-xl bg-blanco p-4 shadow-[0_6px_24px_rgb(22_41_110/0.08)] ${mio ? "ring-2 ring-lima" : ""}`}>
      <div className="mb-2 flex justify-between gap-3 text-xs font-bold tracking-wide text-texto/70 uppercase">
        <span>Jornada {p.jornada}{p.esFinal ? " · Final" : ""}</span>
        <span className={p.situacion === "ANULADO" ? "text-error" : ""}>{ESTADO[p.situacion]}</span>
      </div>
      <p className={`font-bold text-marino ${p.situacion === "ANULADO" ? "line-through" : ""}`}>
        <span className={p.ganadorId === p.localId ? "" : p.ganadorId ? "text-texto/60" : ""}>{p.nombreLocal}</span>
        {" vs "}
        <span className={p.ganadorId === p.visitanteId ? "" : p.ganadorId ? "text-texto/60" : ""}>{p.nombreVisitante}</span>
      </p>
      {marcador && <p className="mt-1 text-sm">{marcador}</p>}
      <p className="mt-2 text-xs text-texto/80">{detalle || "Fecha, hora y cancha por confirmar"}</p>
    </article>
  );
}

export const Vacio = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-xl bg-blanco p-5 text-sm text-texto">{children}</p>
);
