import { Suspense } from "react";
import { FormAdmin } from "@/components/admin/FormAdmin";
import { PH } from "@/lib/placeholders";
import { SkeletonTabla, Subtitulo, Tarjeta, Titulo } from "@/components/admin/ui";
import { Texto } from "@/components/formularios/campos";
import { ControlesCifra } from "@/components/admin/globales/FilaCifra";
import { guardarCifra } from "@/server/actions/admin/patrocinio";
import { requirePanel } from "@/server/auth/guardas";
import { listarCifras } from "@/server/queries/admin/panel";

export const metadata = { title: "Cifras de portada" };

async function Contenido() {
  await requirePanel(["ADMIN"]);
  const cifras = await listarCifras();
  const campos = (c?: (typeof cifras)[number]) => (
    <div className="grid gap-4 sm:grid-cols-[1fr_2fr_6rem]">
      <Texto etiqueta="Valor" nombre="valor" defaultValue={c?.valor} placeholder={PH.cifraValor} ayuda="Ejemplo: 40+" />
      <Texto etiqueta="Etiqueta" nombre="etiqueta" defaultValue={c?.etiqueta} placeholder={PH.cifraEtiqueta} ayuda="Ejemplo: empresas participantes" />
      <Texto etiqueta="Orden" nombre="orden" filtro="entero" maxLength={3} placeholder={PH.orden} defaultValue={c?.orden ?? cifras.length + 1} />
    </div>
  );
  return (
    <div className="mx-auto max-w-[1020px]">
      <Titulo sub="Las cifras de la franja de la portada. Las cifras de la guía son las únicas autorizadas.">Ajustes del sitio</Titulo>
      <Tarjeta className="sticky top-2 z-10 mb-6 shadow-sm">
        <p className="mb-2 text-xs font-extrabold tracking-wide text-[var(--lep-text-muted)] uppercase">Vista previa de la franja</p>
        {cifras.length === 0 ? <p className="text-sm">Aún no hay cifras.</p> : (
          <ul className="flex flex-wrap gap-x-8 gap-y-2">
            {cifras.map((c) => (
              <li key={c.id}><span className="text-2xl font-extrabold text-[var(--lep-navy)]">{c.valor}</span> <span className="text-sm">{c.etiqueta}</span></li>
            ))}
          </ul>
        )}
      </Tarjeta>
      <div className="grid gap-4">
        {cifras.map((c, i) => (
          <Tarjeta key={c.id}>
            <FormAdmin accion={guardarCifra.bind(null, c.id)} enviar="Guardar fila" validacion="cifra">{campos(c)}</FormAdmin>
            <div className="mt-3"><ControlesCifra id={c.id} primera={i === 0} ultima={i === cifras.length - 1} etiqueta={c.etiqueta} /></div>
          </Tarjeta>
        ))}
        <Tarjeta>
          <Subtitulo>Nueva cifra</Subtitulo>
          <FormAdmin accion={guardarCifra.bind(null, 0)} enviar="Agregar cifra" limpiar validacion="cifra">{campos()}</FormAdmin>
        </Tarjeta>
      </div>
    </div>
  );
}

export default function Cifras() {
  return (
    <Suspense fallback={<SkeletonTabla />}>
      <Contenido />
    </Suspense>
  );
}
