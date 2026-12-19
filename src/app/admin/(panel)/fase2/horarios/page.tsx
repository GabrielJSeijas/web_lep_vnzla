import { Etiqueta, Subtitulo, Tarjeta, Titulo, Vacio } from "@/components/admin/ui";
import { AsignarHorario, FormBloque } from "@/components/fase2/Controles";
import { AvisoDatosDePrueba, AvisoSoloLectura, EncabezadoFase2, EtiquetaLlave, NoDisponible } from "@/components/fase2/Visuales";
import { requirePanel } from "@/server/auth/guardas";
import { listarSedes } from "@/server/queries/admin/panel";
import { listarBloques } from "@/server/queries/fase2";
import { contextoFase2 } from "../contexto";

export const metadata = { title: "Fase 2 · Bloques y canchas" };

const dia = (d: Date) => new Intl.DateTimeFormat("es-VE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(d);

export default async function HorariosFase2({ searchParams }: PageProps<"/admin/fase2/horarios">) {
  await requirePanel();
  const c = await contextoFase2(await searchParams);
  if (c.modo === "no-disponible") return <><Titulo>Fase 2 · Bloques y canchas</Titulo><NoDisponible /></>;
  if ("vacio" in c) return <><Titulo>Fase 2 · Bloques y canchas</Titulo><Vacio>No hay ediciones o categorías para mostrar.</Vacio></>;
  const { edicionId, categoriaId, tablero, soloLectura } = c;

  const [bloques, sedes] = await Promise.all([listarBloques(edicionId), listarSedes()]);
  const opcionesSede = sedes.map((s) => ({ valor: String(s.id), etiqueta: `${s.nombre} · ${s.ciudad}` }));
  const oficiales = tablero.partidos.filter((p) => p.esVigente && p.estadoLlave === "OFICIAL");
  const sinPublicar = tablero.partidos.some((p) => p.esVigente && p.estadoLlave === "BORRADOR");
  const porJornada = Map.groupBy(bloques, (b) => b.jornada);

  return (
    <>
      <Titulo sub="Carga los bloques de la sede y mueve cada partido a un bloque y una cancha. Si chocan, el sistema avisa y puedes registrar una excepción.">Fase 2 · Bloques y canchas</Titulo>
      <AvisoDatosDePrueba />
      <EncabezadoFase2 ruta="horarios" edicionId={edicionId} categoriaId={categoriaId} ediciones={c.ediciones} categorias={c.categorias} situacion={tablero.situacionEdicion} />
      {soloLectura && <AvisoSoloLectura />}

      <Tarjeta className="mb-6">
        <Subtitulo>Bloques de la edición</Subtitulo>
        {bloques.length === 0 ? (
          <Vacio>Todavía no hay bloques. Crea el primero abajo.</Vacio>
        ) : (
          [...porJornada].sort(([a], [b]) => a - b).map(([jornada, lista]) => (
            <section key={jornada} className="mb-4">
              <h3 className="mb-2 font-extrabold text-marino">Jornada {jornada}</h3>
              <ul className="grid gap-2">
                {lista.map((b) => (
                  <li key={b.id} className="rounded-lg bg-gris p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">{dia(b.fecha)} · {b.horaInicio}–{b.horaFin}</span>
                      <span className="flex flex-wrap gap-2"><Etiqueta>{b.sedeNombre}</Etiqueta><Etiqueta>{b.partidosPorBloque} partidos por bloque</Etiqueta></span>
                    </div>
                    {!soloLectura && (
                      <details className="mt-2">
                        <summary className="inline-block min-h-11 cursor-pointer py-3 font-bold text-real underline underline-offset-2">Editar bloque</summary>
                        <div className="mt-2"><FormBloque edicionId={edicionId} sedes={opcionesSede} bloque={b} /></div>
                      </details>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
        {!soloLectura && (
          <details className="mt-2" open={bloques.length === 0}>
            <summary className="min-h-11 cursor-pointer py-3 font-bold text-real underline underline-offset-2">Nuevo bloque</summary>
            <div className="mt-2"><FormBloque edicionId={edicionId} sedes={opcionesSede} /></div>
          </details>
        )}
      </Tarjeta>

      <Tarjeta>
        <Subtitulo>Partidos de {tablero.categoria.nombre}</Subtitulo>
        {sinPublicar && <p className="mb-3 text-sm">Los cruces en borrador no se asignan: publícalos primero en Grupos o Eliminatorias.</p>}
        {oficiales.length === 0 ? (
          <Vacio>No hay partidos oficiales para asignar.</Vacio>
        ) : (
          <ul className="grid gap-3">
            {oficiales.map((p) => (
              <li key={p.id} className="rounded-lg bg-gris p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-marino">{p.local?.nombre ?? "Por definir"} vs {p.visitante?.nombre ?? "Por definir"}</span>
                  <span className="flex items-center gap-2">
                    <EtiquetaLlave estado={p.estadoLlave} />
                    <Etiqueta tono={p.bloqueHorarioId ? "lima" : "gris"}>{p.bloqueHorarioId ? `${p.hora} · ${p.cancha}` : "Sin horario"}</Etiqueta>
                  </span>
                </div>
                {!soloLectura && bloques.length > 0 && p.local && p.visitante && (
                  <details className="mt-2">
                    <summary className="inline-block min-h-11 cursor-pointer py-3 font-bold text-real underline underline-offset-2">{p.bloqueHorarioId ? "Mover" : "Asignar horario"}</summary>
                    <div className="mt-2"><AsignarHorario partido={p} bloques={bloques} /></div>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </>
  );
}
