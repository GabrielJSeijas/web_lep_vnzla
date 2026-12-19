import { Subtitulo, Tarjeta, Titulo, Vacio } from "@/components/admin/ui";
import {
  DescartarBorrador, GenerarEliminatoria, MarcadorLlave, PublicarEliminatoria, ReabrirLlave, ReasignarCruce, RestaurarVersion,
} from "@/components/fase2/Controles";
import { AvisoDatosDePrueba, AvisoSoloLectura, EncabezadoFase2, EtiquetaLlave, NoDisponible, TarjetaCruce } from "@/components/fase2/Visuales";
import { ETIQUETA_RONDA, fechaHoraVE } from "@/lib/fase2/ui";
import type { RondaEliminatoria } from "@/lib/fase2/tipos";
import { contextoFase2 } from "../contexto";

export const metadata = { title: "Fase 2 · Eliminatorias" };

const RONDAS: RondaEliminatoria[] = ["CUARTOS", "SEMIFINAL", "FINAL"];

export default async function EliminatoriasFase2({ searchParams }: PageProps<"/admin/fase2/eliminatorias">) {
  const c = await contextoFase2(await searchParams);
  if (c.modo === "no-disponible") return <><Titulo>Fase 2 · Eliminatorias</Titulo><NoDisponible /></>;
  if ("vacio" in c) return <><Titulo>Fase 2 · Eliminatorias</Titulo><Vacio>No hay ediciones o categorías para mostrar.</Vacio></>;
  const { edicionId, categoriaId, tablero, soloLectura } = c;

  const elim = tablero.partidos.filter((p) => p.fase === "ELIMINATORIA");
  const vigentes = elim.filter((p) => p.esVigente);
  const archivados = elim.filter((p) => !p.esVigente);
  const estado = vigentes[0]?.estadoLlave;
  const porRonda = Map.groupBy(vigentes, (p) => p.ronda!);

  return (
    <>
      <Titulo sub="Abre las eliminatorias cuando quieras, ajusta los cruces sugeridos y publícalos. Si hay que corregir, se reabre y se conserva todo.">Fase 2 · Eliminatorias</Titulo>
      <AvisoDatosDePrueba />
      <EncabezadoFase2 ruta="eliminatorias" edicionId={edicionId} categoriaId={categoriaId} ediciones={c.ediciones} categorias={c.categorias} situacion={tablero.situacionEdicion} />
      {soloLectura && <AvisoSoloLectura />}

      {!vigentes.length ? (
        <Tarjeta>
          <Subtitulo>Todavía no hay eliminatorias</Subtitulo>
          {!soloLectura && <GenerarEliminatoria edicionId={edicionId} categoriaId={categoriaId} />}
        </Tarjeta>
      ) : (
        <>
          <Tarjeta className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <EtiquetaLlave estado={estado!} />
              <span className="text-sm font-semibold">Versión {Math.max(...vigentes.map((p) => p.versionLlave))} de la llave</span>
            </div>
            {!soloLectura && estado === "BORRADOR" && (
              <div className="flex flex-wrap items-start gap-3">
                <PublicarEliminatoria edicionId={edicionId} categoriaId={categoriaId} />
                <DescartarBorrador edicionId={edicionId} categoriaId={categoriaId} fase="ELIMINATORIA" />
              </div>
            )}
          </Tarjeta>

          <div className="grid gap-6 lg:grid-cols-3">
            {RONDAS.filter((r) => porRonda.has(r)).map((r) => (
              <section key={r}>
                <h2 className="mb-3 text-lg font-extrabold text-marino">{ETIQUETA_RONDA[r]}</h2>
                <div className="grid gap-3">
                  {porRonda.get(r)!.sort((a, b) => a.id - b.id).map((p) => (
                    <TarjetaCruce key={p.id} p={p}>
                      {!soloLectura && p.estadoLlave === "BORRADOR" && p.local && p.visitante && <ReasignarCruce partido={p} equipos={tablero.equipos} />}
                      {!soloLectura && p.estadoLlave === "OFICIAL" && p.local && p.visitante && (
                        <details className="text-sm">
                          <summary className="inline-block min-h-11 cursor-pointer py-3 font-bold text-real underline underline-offset-2">
                            {p.situacion === "JUGADO" ? "Corregir marcador" : "Cargar marcador"}
                          </summary>
                          <div className="mt-2"><MarcadorLlave partido={p} /></div>
                        </details>
                      )}
                      {!soloLectura && p.estadoLlave === "OFICIAL" && p.situacion === "JUGADO" && <ReabrirLlave partido={p} />}
                    </TarjetaCruce>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      {tablero.versiones.length > 0 && (
        <Tarjeta className="mt-8">
          <Subtitulo>Versiones de la llave</Subtitulo>
          <ul className="grid gap-3">
            {tablero.versiones.map((v) => (
              <li key={v.version} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-gris p-3 text-sm">
                <span className="flex flex-wrap items-center gap-3">
                  <b>Versión {v.version}</b>
                  <EtiquetaLlave estado={v.vigente ? "OFICIAL" : "ARCHIVADA"} />
                  <span>{v.vigente ? "Vigente" : "Archivada"} · creada el {fechaHoraVE(v.creadaEn)}</span>
                </span>
                {!soloLectura && !v.vigente && <RestaurarVersion edicionId={edicionId} categoriaId={categoriaId} version={v.version} />}
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}

      {archivados.length > 0 && (
        <details className="mt-6">
          <summary className="min-h-11 cursor-pointer py-3 font-bold text-real underline underline-offset-2">Partidos archivados ({archivados.length}): no se borra nada</summary>
          <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-3">{archivados.map((p) => <TarjetaCruce key={p.id} p={p} />)}</div>
        </details>
      )}
    </>
  );
}
