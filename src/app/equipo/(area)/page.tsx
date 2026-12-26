import Link from "next/link";
import type { Metadata } from "next";
import { Etiqueta, Subtitulo, Tarjeta, Titulo } from "@/components/admin/ui";
import { TarjetaPartidoEquipo, Vacio } from "@/components/equipo/Piezas";
import { requireEquipo } from "@/server/auth/guardas";
import { getCalendarioDeMiEdicion, getMiEquipo, getTablasDeMiEdicion, posicionDe } from "@/server/queries/equipo";

export const metadata: Metadata = { title: "Resumen" };

export default async function ResumenEquipo() {
  const sesion = await requireEquipo();
  const mi = await getMiEquipo(sesion.id);
  if (!mi) {
    // TODO(copy): confirmar con Andrea/Tony
    return <Vacio>Tu usuario todavía no tiene un equipo asignado. Escríbenos por WhatsApp y lo resolvemos.</Vacio>;
  }
  const [tablas, calendario] = await Promise.all([getTablasDeMiEdicion(mi), getCalendarioDeMiEdicion(mi, mi.categoriaId)]);
  const pos = posicionDe(tablas, mi);
  const proximos = calendario
    .filter((p) => p.situacion === "PROGRAMADO" && (p.localId === mi.id || p.visitanteId === mi.id))
    .slice(0, 3);
  return (
    <>
      <Titulo sub={`${mi.edicion.ciudad}, ${mi.edicion.estado.nombre} · ${mi.categoria.nombre}`}>{mi.nombre}</Titulo>
      {mi.edicion.situacion === "FINALIZADA" && (
        <Tarjeta className="mb-5">
          <Subtitulo>Posición final</Subtitulo>
          {mi.posicionFinal ? (
            <p className="text-4xl font-extrabold text-marino">{mi.posicionFinal}.º <span className="text-base font-bold text-texto">en {mi.categoria.nombre}</span></p>
          ) : (
            // TODO(copy): confirmar con Andrea/Tony
            <p className="text-sm">La parada terminó. Tu posición final aparecerá aquí cuando la mesa técnica la confirme.</p>
          )}
        </Tarjeta>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        <Tarjeta>
          <Subtitulo>Tu posición</Subtitulo>
          {pos ? (
            <>
              <p className="text-4xl font-extrabold text-marino">{pos.lugar}.º <span className="text-base font-bold text-texto">de {pos.de}</span></p>
              <p className="mt-2 text-sm">{pos.fila.jugados} jugados · {pos.fila.ganados} ganados · {pos.fila.puntos} puntos</p>
            </>
          ) : (
            <p className="text-sm">Todavía no hay tabla para tu categoría.</p>
          )}
          <p className="mt-4"><Link href="/equipo/tabla" className="font-bold text-real underline underline-offset-2">Ver todas las tablas</Link></p>
        </Tarjeta>
        <Tarjeta>
          <Subtitulo>Tu equipo</Subtitulo>
          <p className="text-sm">{mi.empresa.marca || mi.empresa.nombre}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Etiqueta>{mi.categoria.nombre}</Etiqueta>
            {mi.sufijo && <Etiqueta>Equipo {mi.sufijo}</Etiqueta>}
          </div>
          <p className="mt-4"><Link href="/equipo/nomina" className="font-bold text-real underline underline-offset-2">Ver mi nómina</Link></p>
        </Tarjeta>
      </div>
      <h2 className="mt-8 mb-3 text-lg font-extrabold text-marino">Tus próximos partidos</h2>
      {proximos.length ? (
        <div className="grid gap-3">{proximos.map((p) => <TarjetaPartidoEquipo key={p.id} p={p} miEquipoId={mi.id} />)}</div>
      ) : (
        <Vacio>Todavía no tienes partidos programados.</Vacio>
      )}
    </>
  );
}
