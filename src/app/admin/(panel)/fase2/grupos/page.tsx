import { Subtitulo, Tarjeta, Titulo, Vacio } from "@/components/admin/ui";
import { DescartarBorrador, GenerarGrupos, PublicarGrupos, ReasignarCruce } from "@/components/fase2/Controles";
import { AvisoDatosDePrueba, AvisoSoloLectura, EncabezadoFase2, EtiquetaLlave, NoDisponible, TarjetaCruce } from "@/components/fase2/Visuales";
import { contextoFase2 } from "../contexto";

export const metadata = { title: "Fase 2 · Grupos" };

export default async function GruposFase2({ searchParams }: PageProps<"/admin/fase2/grupos">) {
  const c = await contextoFase2(await searchParams);
  if (c.modo === "no-disponible") return <><Titulo>Fase 2 · Grupos</Titulo><NoDisponible /></>;
  if ("vacio" in c) return <><Titulo>Fase 2 · Grupos</Titulo><Vacio>No hay ediciones o categorías para mostrar.</Vacio></>;
  const { edicionId, categoriaId, tablero, soloLectura } = c;

  const grupos = tablero.partidos.filter((p) => p.fase === "GRUPOS");
  const vigentes = grupos.filter((p) => p.esVigente);
  const archivados = grupos.filter((p) => !p.esVigente);
  const estado = vigentes[0]?.estadoLlave;
  const porJornada = Map.groupBy(vigentes, (p) => p.jornada);

  return (
    <>
      <Titulo sub="Genera el borrador, ajusta los cruces a mano y publícalos cuando estén listos.">Fase 2 · Grupos</Titulo>
      <AvisoDatosDePrueba />
      <EncabezadoFase2 ruta="grupos" edicionId={edicionId} categoriaId={categoriaId} ediciones={c.ediciones} categorias={c.categorias} situacion={tablero.situacionEdicion} />
      {soloLectura && <AvisoSoloLectura />}

      {!vigentes.length ? (
        <Tarjeta>
          <Subtitulo>Todavía no hay cruces de grupos</Subtitulo>
          <p className="mb-4 text-sm">{tablero.equipos.length} equipos aprobados en {tablero.categoria.nombre}.</p>
          {!soloLectura && <GenerarGrupos edicionId={edicionId} categoriaId={categoriaId} />}
        </Tarjeta>
      ) : (
        <>
          <Tarjeta className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <EtiquetaLlave estado={estado!} />
              <span className="text-sm font-semibold">{vigentes.length} cruces en {porJornada.size} jornadas</span>
            </div>
            {!soloLectura && estado === "BORRADOR" && (
              <div className="flex flex-wrap items-start gap-3">
                <PublicarGrupos edicionId={edicionId} categoriaId={categoriaId} />
                <DescartarBorrador edicionId={edicionId} categoriaId={categoriaId} fase="GRUPOS" />
              </div>
            )}
          </Tarjeta>
          {[...porJornada].sort(([a], [b]) => a - b).map(([jornada, lista]) => (
            <section key={jornada} className="mb-6">
              <h2 className="mb-3 text-lg font-extrabold text-marino">Jornada {jornada}</h2>
              <div className="grid gap-3 md:grid-cols-2">
                {lista.map((p) => (
                  <TarjetaCruce key={p.id} p={p}>
                    {!soloLectura && p.estadoLlave === "BORRADOR" && <ReasignarCruce partido={p} equipos={tablero.equipos} />}
                  </TarjetaCruce>
                ))}
              </div>
            </section>
          ))}
        </>
      )}

      {archivados.length > 0 && (
        <details className="mt-8">
          <summary className="min-h-11 cursor-pointer py-3 font-bold text-real underline underline-offset-2">Borradores archivados ({archivados.length} cruces)</summary>
          <div className="mt-3 grid gap-3 md:grid-cols-2">{archivados.map((p) => <TarjetaCruce key={p.id} p={p} />)}</div>
        </details>
      )}
    </>
  );
}
