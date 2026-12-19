import Link from "next/link";
import { FormAdmin } from "@/components/admin/FormAdmin";
import { Etiqueta, estiloFiltro, Subtitulo, Tarjeta, Titulo, Vacio } from "@/components/admin/ui";
import { Lista, Texto } from "@/components/formularios/campos";
import { aISO } from "@/lib/fechas";
import { PH } from "@/lib/placeholders";
import { nombreEquipo } from "@/lib/formato";
import { guardarPartido } from "@/server/actions/admin/partidos";
import { requirePanel } from "@/server/auth/guardas";
import { listarCategorias, listarEdiciones, listarEquipos, listarPartidos } from "@/server/queries/admin/panel";
import { fechaCorta } from "@/components/admin/ui";

export const metadata = { title: "Partidos" };

export default async function Partidos({ searchParams }: PageProps<"/admin/partidos">) {
  await requirePanel();
  const q = await searchParams;
  const ediciones = await listarEdiciones();
  const edicionId = Number(q.edicion) || ediciones.find((e) => e._count.equipos > 0)?.id || ediciones[0]?.id;
  const categorias = await listarCategorias();
  const categoriaId = Number(q.categoria) || undefined;

  const [partidos, equipos] = edicionId
    ? await Promise.all([listarPartidos(edicionId, categoriaId), listarEquipos(edicionId, categoriaId)])
    : [[], []];
  const aprobados = equipos.filter((e) => e.situacion === "APROBADO");
  const opcionEquipo = aprobados.map((e) => ({ valor: String(e.id), etiqueta: `${nombreEquipo(e)} · ${e.categoria.codigo}` }));

  return (
    <>
      <Titulo sub="Programa partidos y entra a cada uno para cargar, corregir o anular el resultado.">Partidos</Titulo>
      <form method="get" className="mb-5 flex flex-wrap gap-2">
        <select name="edicion" defaultValue={edicionId} className={estiloFiltro} aria-label="Edición">
          {ediciones.map((e) => <option key={e.id} value={e.id}>{e.ciudad} · {e.numero}.ª</option>)}
        </select>
        <select name="categoria" defaultValue={categoriaId ?? ""} className={estiloFiltro} aria-label="Categoría">
          <option value="">Todas las categorías</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        <button className="t-boton min-h-11 rounded-lg border-2 border-marino px-4 text-[13px] text-marino">Ver</button>
      </form>

      {edicionId && categoriaId && (
        <Tarjeta className="mb-6">
          <Subtitulo>Programar partido</Subtitulo>
          <FormAdmin accion={guardarPartido.bind(null, 0)} enviar="Programar" limpiar validacion="partido">
            <input type="hidden" name="edicionId" value={edicionId} />
            <input type="hidden" name="categoriaId" value={categoriaId} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Lista etiqueta="Local" nombre="localId" vacio="Elige el equipo local" opciones={opcionEquipo} />
              <Lista etiqueta="Visitante" nombre="visitanteId" vacio="Elige el equipo visitante" opciones={opcionEquipo} />
              <Texto etiqueta="Jornada" nombre="jornada" filtro="entero" maxLength={2} placeholder={PH.jornada} defaultValue="1" />
              <Texto etiqueta="Fecha" nombre="fecha" type="date" defaultValue={aISO(new Date())} />
              <Texto etiqueta="Hora" nombre="hora" type="time" defaultValue="17:00" />
              <Texto etiqueta="Cancha" nombre="cancha" placeholder={PH.cancha} />
            </div>
            <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" name="esFinal" className="size-4 accent-real" /> Es una final</label>
          </FormAdmin>
        </Tarjeta>
      )}
      {edicionId && categoriaId && (
        <p className="mb-6 text-sm">
          <Link href={`/admin/partidos/cruces?edicion=${edicionId}&categoria=${categoriaId}`} className="font-bold text-real underline underline-offset-2">
            Generar los cruces de esta categoría
          </Link>
        </p>
      )}
      {edicionId && !categoriaId && <Vacio>Elige una categoría para programar partidos.</Vacio>}

      <div className="mt-6 grid gap-3">
        {partidos.length === 0 ? <Vacio>Todavía no hay partidos.</Vacio> : partidos.map((p) => (
          <Link key={p.id} href={`/admin/partidos/${p.id}`}>
            <Tarjeta className="flex flex-wrap items-center justify-between gap-3">
              <div className={p.situacion === "ANULADO" ? "line-through opacity-60" : ""}>
                <p className="font-extrabold text-marino">{nombreEquipo(p.local)} vs {nombreEquipo(p.visitante)}</p>
                <p className="text-sm">{p.categoria.nombre} · J{p.jornada} · {fechaCorta(p.fecha)} {p.hora} · {p.cancha}{p.esFinal ? " · Final" : ""}</p>
                {p.sets.length > 0 && <p className="text-sm font-bold">{p.sets.map((s) => `${s.juegosLocal}-${s.juegosVisitante}`).join("  ")}</p>}
              </div>
              <Etiqueta tono={p.situacion === "JUGADO" || p.situacion === "WO" ? "lima" : p.situacion === "ANULADO" ? "error" : "gris"}>
                {p.situacion === "ANULADO" ? "Anulado" : p.situacion === "WO" ? "W.O." : p.situacion === "JUGADO" ? "Jugado" : "Pendiente"}
              </Etiqueta>
            </Tarjeta>
          </Link>
        ))}
      </div>
    </>
  );
}
