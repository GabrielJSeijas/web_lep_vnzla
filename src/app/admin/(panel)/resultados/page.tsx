import Link from "next/link";
import { Etiqueta, Tarjeta, Titulo, Vacio } from "@/components/admin/ui";
import { nombreEquipo } from "@/lib/formato";
import { requirePanel } from "@/server/auth/guardas";
import { partidosDeHoy } from "@/server/queries/admin/panel";

export const metadata = { title: "Resultados de hoy" };

/** Pensada para el teléfono: toca el partido, escribe los juegos, guarda. */
export default async function ResultadosHoy() {
  await requirePanel();
  const partidos = await partidosDeHoy();
  return (
    <>
      <Titulo sub="Toca un partido para cargar el resultado.">Partidos de hoy</Titulo>
      {partidos.length === 0 ? (
        <Vacio>Hoy no hay partidos programados. Programa algunos en <Link href="/admin/partidos" className="font-bold text-real underline">Partidos</Link>.</Vacio>
      ) : (
        <div className="grid gap-3">
          {partidos.map((p) => (
            <Link key={p.id} href={`/admin/partidos/${p.id}`}>
              <Tarjeta className="flex min-h-20 items-center justify-between gap-3">
                <div>
                  <p className="text-lg font-extrabold text-marino">{nombreEquipo(p.local)} vs {nombreEquipo(p.visitante)}</p>
                  <p className="text-sm">{p.hora} · {p.cancha} · {p.categoria.nombre}</p>
                  {p.sets.length > 0 && <p className="font-bold">{p.sets.map((s) => `${s.juegosLocal}-${s.juegosVisitante}`).join("  ")}</p>}
                </div>
                <Etiqueta tono={p.situacion === "PROGRAMADO" ? "gris" : "lima"}>{p.situacion === "PROGRAMADO" ? "Cargar" : p.situacion === "WO" ? "W.O." : "Jugado"}</Etiqueta>
              </Tarjeta>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
