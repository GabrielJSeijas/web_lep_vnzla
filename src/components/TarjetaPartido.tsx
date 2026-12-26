import { fechaLarga, nombreEquipo } from "@/lib/formato";
import type { PartidoPublico } from "@/server/queries/compartido";

export function TarjetaPartido({ partido }: { partido: PartidoPublico }) {
  const anulado = partido.situacion === "ANULADO";
  const lados = [
    { equipo: partido.local, juegos: partido.sets.map((s) => s.juegosLocal), rival: partido.sets.map((s) => s.juegosVisitante) },
    { equipo: partido.visitante, juegos: partido.sets.map((s) => s.juegosVisitante), rival: partido.sets.map((s) => s.juegosLocal) },
  ];
  const detalle = [
    partido.fecha && fechaLarga(partido.fecha),
    partido.hora,
    partido.cancha,
  ].filter(Boolean);

  return (
    <article className="rounded-xl bg-blanco p-5 shadow-[0_8px_30px_rgb(22_41_110/0.1)]">
      <div className="mb-3 flex justify-between gap-3 text-xs font-bold tracking-[2px] text-texto/70 uppercase">
        <h3>{partido.categoria.nombre}</h3>
        {anulado && <span className="text-error">Anulado</span>}
        {partido.situacion === "WO" && <span>W.O.</span>}
      </div>
      <div className={anulado ? "line-through" : ""}>
        {lados.map(({ equipo, juegos, rival }, idx) => {
          const ganador = equipo !== null && partido.ganadorId === equipo.id;
          const sets = juegos.filter((j, i) => j > rival[i]).length;
          return (
            <p key={equipo?.id ?? `slot-${idx}`} className={`flex justify-between gap-3 font-bold ${ganador ? "" : "text-texto/60"}`}>
              <span>{equipo ? nombreEquipo(equipo) : "Por definir"}</span>
              <span>{partido.sets.length ? sets : "–"}</span>
            </p>
          );
        })}
      </div>
      {detalle.length > 0 && <p className="mt-3 text-xs text-texto/70">{detalle.join(" · ")}</p>}
    </article>
  );
}
