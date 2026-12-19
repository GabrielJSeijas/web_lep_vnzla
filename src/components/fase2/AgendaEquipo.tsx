import { Tarjeta } from "@/components/admin/ui";
import { AvisoDatosDePrueba, EtiquetaLlave } from "@/components/fase2/Visuales";
import { getTableroFase2, listarBloques, modoFase2 } from "@/server/queries/fase2";

/**
 * Bloques y canchas de los partidos de MI equipo en la Fase 2. Solo lectura y
 * solo datos del propio equipo: del rival se muestra el nombre del equipo y nada más.
 * Sigue oculto hasta que el backend de la Fase 2 esté integrado.
 */
export async function AgendaEquipo({ edicionId, categoriaId, equipoId }: { edicionId: number; categoriaId: number; equipoId: number }) {
  if (modoFase2() === "no-disponible") return null;
  const [tablero, bloques] = await Promise.all([getTableroFase2(edicionId, categoriaId), listarBloques(edicionId)]);
  const mios = (tablero?.partidos ?? []).filter(
    (p) => p.esVigente && p.estadoLlave === "OFICIAL" && (p.local?.id === equipoId || p.visitante?.id === equipoId),
  );
  if (!mios.length) return null;
  const bloque = new Map(bloques.map((b) => [b.id, b]));
  return (
    <section className="mb-8" aria-labelledby="agenda-fase2">
      <h2 id="agenda-fase2" className="mb-3 text-lg font-extrabold text-marino">Tus bloques y canchas</h2>
      <AvisoDatosDePrueba />
      <ul className="grid gap-3 md:grid-cols-2">
        {mios.map((p) => {
          const b = p.bloqueHorarioId ? bloque.get(p.bloqueHorarioId) : undefined;
          const rival = p.local?.id === equipoId ? p.visitante : p.local;
          return (
            <li key={p.id}>
              <Tarjeta>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <b className="text-marino">vs {rival?.nombre ?? "Por definir"}</b>
                  <EtiquetaLlave estado={p.estadoLlave} />
                </div>
                <p className="text-sm">
                  {b
                    ? `${new Intl.DateTimeFormat("es-VE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(b.fecha)} · ${b.horaInicio}–${b.horaFin} · ${b.sedeNombre} · ${p.cancha}`
                    : "Horario por confirmar"}
                </p>
                {p.sets.length > 0 && <p className="mt-1 text-sm font-bold">{p.sets.map((s) => `${s.local}-${s.visitante}`).join("  ")}</p>}
              </Tarjeta>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
