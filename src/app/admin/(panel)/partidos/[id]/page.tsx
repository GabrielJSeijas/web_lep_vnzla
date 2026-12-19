import Link from "next/link";
import { notFound } from "next/navigation";
import { BotonAccion, FormAdmin } from "@/components/admin/FormAdmin";
import { Etiqueta, fechaCorta, Subtitulo, Tarjeta, Titulo } from "@/components/admin/ui";
import { nombreEquipo } from "@/lib/formato";
import { Suelto, Texto } from "@/components/formularios/campos";
import { aISO } from "@/lib/fechas";
import { PH } from "@/lib/placeholders";
import { anularPartido, cargarResultado, guardarPartido, registrarWO, restaurarPartido } from "@/server/actions/admin/partidos";
import { requirePanel } from "@/server/auth/guardas";
import { getPartido } from "@/server/queries/admin/panel";

export const metadata = { title: "Resultado" };

const entrada =
  "h-16 w-full rounded-lg border border-marino/20 bg-blanco text-center text-3xl font-black text-marino";

export default async function CargarResultado({ params }: PageProps<"/admin/partidos/[id]">) {
  await requirePanel();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const p = await getPartido(id);
  if (!p) notFound();

  const local = nombreEquipo(p.local);
  const visitante = nombreEquipo(p.visitante);
  const set = (n: number) => p.sets.find((s) => s.numero === n);

  return (
    <>
      <Titulo sub={`${p.categoria.nombre} · ${p.edicion.ciudad} · ${fechaCorta(p.fecha)} ${p.hora ?? ""} · ${p.cancha ?? ""}`}>
        <span className={p.situacion === "ANULADO" ? "line-through" : ""}>{local} vs {visitante}</span>
      </Titulo>
      {p.situacion === "ANULADO" && <Etiqueta tono="error">Anulado</Etiqueta>}

      {p.situacion === "ANULADO" ? (
        <Tarjeta className="mt-4">
          <BotonAccion accion={restaurarPartido.bind(null, p.id)} variante="principal">Restaurar partido</BotonAccion>
        </Tarjeta>
      ) : (
        <>
          {p.situacion === "PROGRAMADO" && (
            <Tarjeta className="mt-4">
              <Subtitulo>Jornada, fecha, hora y cancha</Subtitulo>
              <FormAdmin accion={guardarPartido.bind(null, p.id)} enviar="Guardar programación" validacion="partido">
                <input type="hidden" name="edicionId" value={p.edicionId} />
                <input type="hidden" name="categoriaId" value={p.categoriaId} />
                <input type="hidden" name="localId" value={p.localId} />
                <input type="hidden" name="visitanteId" value={p.visitanteId} />
                {p.esFinal && <input type="hidden" name="esFinal" value="on" />}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Texto etiqueta="Jornada" nombre="jornada" filtro="entero" maxLength={2} placeholder={PH.jornada} defaultValue={p.jornada} />
                  <Texto etiqueta="Fecha" nombre="fecha" type="date" defaultValue={p.fecha ? aISO(p.fecha) : ""} />
                  <Texto etiqueta="Hora" nombre="hora" type="time" defaultValue={p.hora ?? ""} />
                  <Texto etiqueta="Cancha" nombre="cancha" defaultValue={p.cancha ?? ""} placeholder={PH.cancha} />
                </div>
              </FormAdmin>
            </Tarjeta>
          )}
          <Tarjeta className="mt-4">
            <Subtitulo>{p.situacion === "PROGRAMADO" ? "Marcador" : "Corregir marcador"}</Subtitulo>
            <FormAdmin accion={cargarResultado.bind(null, p.id)} enviar="Guardar resultado">
              <div className="grid grid-cols-[1fr_5rem_5rem] items-center gap-3">
                <span />
                <span className="text-center text-sm font-bold">Set 1</span>
                <span className="text-center text-sm font-bold">Set 2</span>
                <span className="font-extrabold text-marino">{local}</span>
                <Suelto className={entrada} name="s1l" filtro="entero" maxLength={2} placeholder={PH.marcador} defaultValue={set(1)?.juegosLocal} aria-label={`${local}, set 1`} />
                <Suelto className={entrada} name="s2l" filtro="entero" maxLength={2} placeholder={PH.marcador} defaultValue={set(2)?.juegosLocal} aria-label={`${local}, set 2`} />
                <span className="font-extrabold text-marino">{visitante}</span>
                <Suelto className={entrada} name="s1v" filtro="entero" maxLength={2} placeholder={PH.marcador} defaultValue={set(1)?.juegosVisitante} aria-label={`${visitante}, set 1`} />
                <Suelto className={entrada} name="s2v" filtro="entero" maxLength={2} placeholder={PH.marcador} defaultValue={set(2)?.juegosVisitante} aria-label={`${visitante}, set 2`} />
              </div>
              <fieldset className="rounded-lg bg-gris p-3">
                <legend className="px-1 text-sm font-bold">Super tie-break (solo si quedó 1-1)</legend>
                <div className="grid grid-cols-2 gap-3">
                  <Suelto className={entrada} name="s3l" filtro="entero" maxLength={2} placeholder={PH.marcador} defaultValue={set(3)?.juegosLocal} aria-label={`${local}, super tie-break`} />
                  <Suelto className={entrada} name="s3v" filtro="entero" maxLength={2} placeholder={PH.marcador} defaultValue={set(3)?.juegosVisitante} aria-label={`${visitante}, super tie-break`} />
                </div>
              </fieldset>
            </FormAdmin>
          </Tarjeta>

          <Tarjeta className="mt-4">
            <Subtitulo>W.O.</Subtitulo>
            <FormAdmin accion={registrarWO.bind(null, p.id)} enviar="Registrar W.O." confirmar="¿Registrar W.O.? Se borra el marcador y gana el equipo que se presentó.">
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-sm font-bold">¿Quién se presentó?</legend>
                {[p.local, p.visitante].map((e) => (
                  <label key={e.id} className="flex min-h-13 items-center gap-3 rounded-lg border border-marino/15 px-4 text-sm font-bold has-checked:border-real has-checked:bg-gris">
                    <input type="radio" name="presenteId" value={e.id} defaultChecked={p.situacion === "WO" && p.ganadorId === e.id} className="accent-real" /> {nombreEquipo(e)}
                  </label>
                ))}
              </fieldset>
            </FormAdmin>
          </Tarjeta>

          <div className="mt-4">
            <BotonAccion accion={anularPartido.bind(null, p.id)} variante="peligro" confirmar="¿Anular este partido? Queda tachado y no cuenta en la tabla.">
              Anular partido
            </BotonAccion>
          </div>
        </>
      )}
      <p className="mt-6"><Link href={`/admin/partidos?edicion=${p.edicionId}`} className="inline-block py-3 font-bold text-real underline">Volver a los partidos</Link></p>
    </>
  );
}
