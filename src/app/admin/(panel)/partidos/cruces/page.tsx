import Link from "next/link";
import { FormAdmin } from "@/components/admin/FormAdmin";
import { Tarjeta, Titulo, Vacio } from "@/components/admin/ui";
import { Suelto } from "@/components/formularios/campos";
import { nombreEquipo } from "@/lib/formato";
import { confirmarCruces } from "@/server/actions/admin/cruces";
import { requirePanel } from "@/server/auth/guardas";
import { listarEquipos, listarPartidos } from "@/server/queries/admin/panel";
import { generarCruces } from "@/server/services/cruces";

export const metadata = { title: "Generar cruces" };

export default async function Cruces({ searchParams }: PageProps<"/admin/partidos/cruces">) {
  await requirePanel();
  const q = await searchParams;
  const edicionId = Number(q.edicion);
  const categoriaId = Number(q.categoria);
  if (!edicionId || !categoriaId) {
    return <Vacio>Elige una edición y una categoría en <Link href="/admin/partidos" className="font-bold text-real underline">Partidos</Link>.</Vacio>;
  }
  const [equipos, partidos] = await Promise.all([listarEquipos(edicionId, categoriaId), listarPartidos(edicionId, categoriaId)]);
  const aprobados = equipos.filter((e) => e.situacion === "APROBADO");
  const nombre = new Map(aprobados.map((e) => [e.id, nombreEquipo(e)]));
  const propuestos = generarCruces(aprobados.map((e) => e.id), partidos);
  return (
    <>
      <Titulo sub="Todos contra todos entre los equipos aprobados. Revisa, ajusta la jornada o quita lo que no quieras, y confirma.">Generar cruces</Titulo>
      {/* TODO(regla): la regla de series la tiene que confirmar la liga */}
      {propuestos.length === 0 ? (
        <Vacio>{aprobados.length < 2 ? "Hacen falta al menos dos equipos aprobados." : "Todos los cruces ya existen."}</Vacio>
      ) : (
        <Tarjeta>
          <FormAdmin accion={confirmarCruces} enviar={`Crear ${propuestos.length} partidos`}>
            <input type="hidden" name="edicionId" value={edicionId} />
            <input type="hidden" name="categoriaId" value={categoriaId} />
            <ul className="grid gap-2">
              {propuestos.map((c) => {
                const k = `${c.localId}-${c.visitanteId}`;
                return (
                  <li key={k} className="flex items-center gap-3 rounded-lg bg-gris p-3 text-sm">
                    <input type="checkbox" name="cruce" value={k} defaultChecked aria-label={`Incluir ${nombre.get(c.localId)} contra ${nombre.get(c.visitanteId)}`} className="size-5 accent-real" />
                    <span className="flex-1 font-semibold">{nombre.get(c.localId)} vs {nombre.get(c.visitanteId)}</span>
                    <label className="flex items-center gap-2">Jornada
                      <Suelto name={`jornada_${k}`} filtro="entero" maxLength={2} placeholder="1" defaultValue={c.jornada} className="min-h-11 w-16 rounded-lg border border-marino/15 px-2" />
                    </label>
                  </li>
                );
              })}
            </ul>
          </FormAdmin>
        </Tarjeta>
      )}
    </>
  );
}
