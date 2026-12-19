import { BotonAccion, FormAdmin } from "@/components/admin/FormAdmin";
import { PH } from "@/lib/placeholders";
import { Subtitulo, Tarjeta, Titulo } from "@/components/admin/ui";
import { Texto } from "@/components/formularios/campos";
import { borrarCifra, guardarCifra } from "@/server/actions/admin/patrocinio";
import { requirePanel } from "@/server/auth/guardas";
import { listarCifras } from "@/server/queries/admin/panel";

export const metadata = { title: "Cifras" };

export default async function Cifras() {
  await requirePanel();
  const cifras = await listarCifras();
  const campos = (c?: (typeof cifras)[number]) => (
    <div className="grid gap-4 sm:grid-cols-3">
      <Texto etiqueta="Valor" nombre="valor" defaultValue={c?.valor} placeholder={PH.cifraValor} ayuda="Ejemplo: 40+" />
      <Texto etiqueta="Etiqueta" nombre="etiqueta" defaultValue={c?.etiqueta} placeholder={PH.cifraEtiqueta} ayuda="Ejemplo: empresas participantes" />
      <Texto etiqueta="Orden" nombre="orden" filtro="entero" maxLength={3} placeholder={PH.orden} defaultValue={c?.orden ?? cifras.length + 1} />
    </div>
  );
  return (
    <>
      <Titulo sub="Las cifras de la franja de la portada. Las cifras de la guía son las únicas autorizadas.">Cifras</Titulo>
      <div className="grid gap-4">
        {cifras.map((c) => (
          <Tarjeta key={c.id}>
            <FormAdmin accion={guardarCifra.bind(null, c.id)} validacion="cifra">{campos(c)}</FormAdmin>
            <div className="mt-3"><BotonAccion accion={borrarCifra.bind(null, c.id)} variante="peligro" confirmar="¿Eliminar esta cifra?">Eliminar</BotonAccion></div>
          </Tarjeta>
        ))}
        <Tarjeta>
          <Subtitulo>Nueva cifra</Subtitulo>
          <FormAdmin accion={guardarCifra.bind(null, 0)} enviar="Agregar cifra" limpiar validacion="cifra">{campos()}</FormAdmin>
        </Tarjeta>
      </div>
    </>
  );
}
