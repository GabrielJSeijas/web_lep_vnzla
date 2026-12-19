import Link from "next/link";
import { notFound } from "next/navigation";
import { BotonCopiar, FormAdmin } from "@/components/admin/FormAdmin";
import { PH } from "@/lib/placeholders";
import { Etiqueta, Subtitulo, Tarjeta, Titulo } from "@/components/admin/ui";
import { AreaTexto } from "@/components/formularios/campos";
import { rangoFechas } from "@/lib/formato";
import { aprobarPreinscripcion, devolverPreinscripcion } from "@/server/actions/admin/preinscripciones";
import { requirePanel } from "@/server/auth/guardas";
import { avisoInterno } from "@/server/notificaciones";
import { getPreinscripcion } from "@/server/queries/admin/panel";
import { encontrarParecidas } from "@/server/services/empresas";
import { alertasDeCategoria } from "@/server/services/categorias";

export const metadata = { title: "Inscripción" };

export default async function Detalle({ params }: PageProps<"/admin/preinscripciones/[id]">) {
  await requirePanel();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const d = await getPreinscripcion(id);
  if (!d) notFound();
  const { pre, jugadores, repetidas, empresas } = d;

  const parecidas = encontrarParecidas(pre.empresa, pre.marca, empresas);
  const yaAprobada = pre.situacion === "APROBADA";

  // Alertas: categoría distinta a la del equipo y cédula en otro equipo.
  const otrasCedulas = new Map(
    repetidas.map((r) => [r.cedula, `${r.equipo.empresa.marca || r.equipo.empresa.nombre}${r.equipo.sufijo ? ` ${r.equipo.sufijo}` : ""}`]),
  );
  const alertas = alertasDeCategoria(pre.categorias, jugadores, otrasCedulas);

  const fechas = rangoFechas(pre.edicion.fechaInicio, pre.edicion.fechaFin);
  const mensajeWa = `Hola ${pre.contacto}, te escribimos de la Liga Empresarial de Pádel. Recibimos la inscripción de ${pre.empresa} para la LEP ${pre.edicion.ciudad}, del ${fechas}. ¿Confirmamos la categoría y coordinamos el pago?`;
  const wa = `https://wa.me/${pre.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(mensajeWa)}`;
  const aviso = avisoInterno({ empresa: pre.empresa, ciudad: pre.edicion.ciudad, categorias: pre.categorias, contacto: `${pre.contacto} ${pre.whatsapp}` });

  return (
    <>
      <Titulo sub={`${pre.edicion.ciudad} · ${fechas}`}>{pre.empresa}</Titulo>
      <div className="grid gap-5 lg:grid-cols-2">
        <Tarjeta>
          <Subtitulo>Datos de contacto</Subtitulo>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="font-bold">Contacto</dt><dd>{pre.contacto}{pre.cargo ? ` (${pre.cargo})` : ""}</dd>
            <dt className="font-bold">WhatsApp</dt><dd>{pre.whatsapp}</dd>
            <dt className="font-bold">Correo</dt><dd>{pre.correo}</dd>
            <dt className="font-bold">Marca</dt><dd>{pre.marca ?? "—"}</dd>
            <dt className="font-bold">Sector</dt><dd>{pre.sector}</dd>
            <dt className="font-bold">Categorías</dt><dd>{pre.categorias.join(", ")}</dd>
            <dt className="font-bold">Se enteró por</dt><dd>{pre.comoSupo ?? "—"}</dd>
            <dt className="font-bold">Origen</dt><dd className="break-all">{pre.origen ?? "—"}</dd>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={wa} target="_blank" rel="noopener noreferrer" className="t-boton inline-flex min-h-11 items-center rounded-lg border-2 border-lima bg-lima px-4 text-[13px] text-marino">
              Escribir por WhatsApp
            </a>
            <BotonCopiar texto={aviso}>Copiar aviso interno</BotonCopiar>
            <a href={`https://wa.me/?text=${encodeURIComponent(aviso)}`} target="_blank" rel="noopener noreferrer" className="t-boton inline-flex min-h-11 items-center rounded-lg border-2 border-marino px-4 text-[13px] text-marino">
              Enviar al grupo
            </a>
          </div>
          <p className="mt-3 rounded-lg bg-gris p-3 text-sm">{aviso}</p>
        </Tarjeta>

        <Tarjeta>
          <Subtitulo>Jugadores ({jugadores.length})</Subtitulo>
          {jugadores.length === 0 ? (
            <p className="text-sm">No enviaron lista de jugadores.</p>
          ) : (
            <ul className="divide-y divide-gris text-sm">
              {jugadores.map((j) => (
                <li key={j.cedula} className="py-2">
                  <span className="font-bold">{j.nombre}</span> · {j.cedula} · {j.categoria} · {j.posicion}
                </li>
              ))}
            </ul>
          )}
          {alertas.length > 0 && (
            <div className="mt-4 rounded-lg bg-error/10 p-3 text-sm text-error">
              <p className="font-extrabold">Revisar antes de aprobar</p>
              <ul className="mt-1 list-disc pl-5">
                {alertas.map((a) => <li key={a.jugador + a.mensaje}>{a.jugador}: {a.mensaje}</li>)}
              </ul>
            </div>
          )}
        </Tarjeta>
      </div>

      <Tarjeta className="mt-5">
        <div className="mb-3 flex items-center gap-2">
          <Subtitulo>Revisión</Subtitulo>
          <Etiqueta tono={pre.situacion === "APROBADA" ? "lima" : pre.situacion === "DEVUELTA" ? "error" : "real"}>{pre.situacion}</Etiqueta>
        </div>
        {pre.nota && <p className="mb-3 rounded-lg bg-gris p-3 text-sm"><b>Nota de devolución:</b> {pre.nota}</p>}
        {yaAprobada ? (
          <p className="text-sm">Aprobada. Mira los equipos creados en <Link href="/admin/equipos" className="font-bold text-real underline">Equipos</Link>.</p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <FormAdmin accion={aprobarPreinscripcion.bind(null, pre.id)} enviar="Aprobar" confirmar={`¿Aprobar la inscripción de ${pre.empresa}? Se crearán los equipos y jugadores.`}>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-sm font-bold">Empresa</legend>
                {parecidas.length > 0 && <p className="text-sm text-texto">Encontramos empresas parecidas. Elige una para no duplicar, o crea una nueva.</p>}
                {parecidas.map((e) => (
                  <label key={e.id} className="flex min-h-11 items-center gap-3 rounded-lg border border-marino/15 px-4 text-sm font-semibold has-checked:border-real has-checked:bg-gris">
                    <input type="radio" name="empresaId" value={e.id} className="accent-real" /> Usar {e.nombre}{e.marca ? ` (${e.marca})` : ""}
                  </label>
                ))}
                <label className="flex min-h-11 items-center gap-3 rounded-lg border border-marino/15 px-4 text-sm font-semibold has-checked:border-real has-checked:bg-gris">
                  <input type="radio" name="empresaId" value="nueva" defaultChecked={parecidas.length === 0} className="accent-real" /> Crear empresa nueva
                </label>
              </fieldset>
            </FormAdmin>
            <FormAdmin accion={devolverPreinscripcion.bind(null, pre.id)} enviar="Devolver con nota">
              <AreaTexto etiqueta="¿Qué hay que corregir?" nombre="nota" placeholder={PH.notaDevolucion} ayuda="La nota queda guardada con la inscripción. Avísale por WhatsApp." />
            </FormAdmin>
          </div>
        )}
      </Tarjeta>
    </>
  );
}
