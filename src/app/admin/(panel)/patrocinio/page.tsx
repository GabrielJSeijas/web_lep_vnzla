import { BotonAccion, FormAdmin } from "@/components/admin/FormAdmin";
import { PH } from "@/lib/placeholders";
import { Etiqueta, Subtitulo, Tarjeta, Titulo } from "@/components/admin/ui";
import { Lista, Texto } from "@/components/formularios/campos";
import { NIVELES_PATROCINIO } from "@/lib/constantes";
import { alternarCarrusel, crearEmpresa, guardarPatrocinante, quitarPatrocinante } from "@/server/actions/admin/patrocinio";
import { requirePanel } from "@/server/auth/guardas";
import { listarEdiciones, listarEmpresas, listarPatrocinantes } from "@/server/queries/admin/panel";

export const metadata = { title: "Patrocinantes y logos" };

export default async function Patrocinantes() {
  await requirePanel();
  const [patrocinantes, empresas, ediciones] = await Promise.all([listarPatrocinantes(), listarEmpresas(), listarEdiciones()]);
  const opcionesEmpresa = empresas.map((e) => ({ valor: String(e.id), etiqueta: e.marca || e.nombre }));

  const campos = (p?: (typeof patrocinantes)[number]) => (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Lista etiqueta="Empresa" nombre="empresaId" vacio="Elige la empresa" opciones={opcionesEmpresa} defaultValue={p ? String(p.empresaId) : ""} />
        <Lista etiqueta="Nivel" nombre="nivel" vacio="Elige el nivel" opciones={[...NIVELES_PATROCINIO]} defaultValue={p?.nivel ?? ""} />
        {/* TODO Vercel Blob: subir el archivo del logo. Hoy: URL o ruta en /public. */}
        <Texto etiqueta="Logo (URL o ruta en /public)" nombre="logoUrl" defaultValue={p?.logoUrl ?? ""} placeholder={PH.logo} ayuda="Vacío: se usa el logo de la empresa." />
        <Texto etiqueta="Orden" nombre="orden" filtro="entero" maxLength={3} placeholder={PH.orden} defaultValue={p?.orden ?? 0} />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">Ediciones contratadas</legend>
        <div className="flex flex-wrap gap-2">
          {ediciones.map((e) => (
            <label key={e.id} className="flex min-h-11 items-center gap-2 rounded-lg border border-marino/15 px-3 text-sm font-semibold has-checked:border-real has-checked:bg-gris">
              <input type="checkbox" name="ediciones" value={e.id} defaultChecked={p?.ediciones.some((x) => x.edicionId === e.id)} className="accent-real" />
              {e.ciudad} · {e.numero}.ª
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );

  return (
    <>
      <Titulo sub="Sin cifras: el patrocinio no se publica con precios.">Patrocinantes y logos</Titulo>

      <Tarjeta className="mb-6">
        <Subtitulo>Nuevo patrocinante</Subtitulo>
        <FormAdmin accion={guardarPatrocinante.bind(null, 0)} enviar="Agregar patrocinante" limpiar validacion="patrocinante">{campos()}</FormAdmin>
      </Tarjeta>

      <div className="mb-8 grid gap-3">
        {patrocinantes.map((p) => (
          <Tarjeta key={p.id}>
            <details>
              <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-lg font-extrabold text-marino">
                {p.empresa.marca || p.empresa.nombre} <Etiqueta tono="real">{p.nivel}</Etiqueta>
                <span className="text-sm font-semibold text-texto">{p.ediciones.length} edición(es)</span>
              </summary>
              <div className="mt-4 flex flex-col gap-4">
                <FormAdmin accion={guardarPatrocinante.bind(null, p.id)} validacion="patrocinante">{campos(p)}</FormAdmin>
                <BotonAccion accion={quitarPatrocinante.bind(null, p.id)} variante="peligro" confirmar="¿Quitar este patrocinante?">Quitar patrocinante</BotonAccion>
              </div>
            </details>
          </Tarjeta>
        ))}
      </div>

      <Tarjeta className="mb-6">
        <Subtitulo>Nueva empresa</Subtitulo>
        <FormAdmin accion={crearEmpresa} enviar="Crear empresa" limpiar>
          <div className="grid gap-4 sm:grid-cols-2">
            <Texto etiqueta="Nombre" nombre="nombre" placeholder={PH.nombreEmpresa} />
            <Texto etiqueta="Marca" nombre="marca" placeholder={PH.marca} />
            <Texto etiqueta="Sector" nombre="sector" placeholder={PH.sector} />
            <Texto etiqueta="Logo (URL o ruta en /public)" nombre="logoUrl" placeholder={PH.logo} />
          </div>
        </FormAdmin>
      </Tarjeta>

      <Tarjeta>
        <Subtitulo>«Empresas que ya jugaron» (carrusel)</Subtitulo>
        <ul className="divide-y divide-gris">
          {empresas.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="font-semibold">{e.marca || e.nombre}</span>
              <BotonAccion accion={alternarCarrusel.bind(null, e.id)} variante={e.mostrarEnCarrusel ? "principal" : "contorno"}>
                {e.mostrarEnCarrusel ? "En el carrusel" : "Agregar"}
              </BotonAccion>
            </li>
          ))}
        </ul>
      </Tarjeta>
    </>
  );
}
