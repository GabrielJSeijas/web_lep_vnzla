import { getCategorias } from "@/server/queries/catalogos";
import { getEdicionesInscribibles } from "@/server/queries/ediciones";
import { FormInscripcion } from "@/components/formularios/FormInscripcion";

export async function BloqueInscripcion({
  estadoInicial,
  titulo: Titulo = "h1",
}: {
  estadoInicial?: string;
  titulo?: "h1" | "h2";
}) {
  const [paradas, categorias] = await Promise.all([getEdicionesInscribibles(), getCategorias()]);
  return (
    <section id="preinscripcion" className="sobre-claro px-6 py-16 md:py-[84px]">
      <div className="mx-auto max-w-[760px]">
        <Titulo className="t-seccion text-center md:text-4xl!">Preinscribe a tu equipo</Titulo>
        <p className="t-texto mx-auto mt-4 mb-10 text-center text-texto">
          Son dos minutos. Te escribimos por WhatsApp para confirmar la categoría y
          coordinar el pago.
        </p>
        <FormInscripcion paradas={paradas} categorias={categorias} estadoInicial={estadoInicial} />
      </div>
    </section>
  );
}
