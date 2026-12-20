import Link from "next/link";
import { notFound } from "next/navigation";
import { CamposEdicion } from "@/components/admin/CamposEdicion";
import { Tarjeta, Titulo } from "@/components/admin/ui";
import { aISO } from "@/lib/fechas";
import { guardarEdicion } from "@/server/actions/admin/ediciones";
import { requirePanel } from "@/server/auth/guardas";
import { getEdicion, listarCategorias, listarEstados, listarSedes } from "@/server/queries/admin/panel";

export const metadata = { title: "Edición" };

export default async function EditarEdicion({ params }: PageProps<"/admin/ediciones/[id]">) {
  await requirePanel(["ADMIN"]);
  const { id: crudo } = await params;
  const nueva = crudo === "nueva";
  const id = nueva ? 0 : Number(crudo);
  if (!nueva && !Number.isInteger(id)) notFound();

  const [e, estados, sedes, categorias] = await Promise.all([
    nueva ? null : getEdicion(id),
    listarEstados(),
    listarSedes(),
    listarCategorias(),
  ]);
  if (!nueva && !e) notFound();

  return (
    <>
      <Titulo sub={<Link href="/admin/ediciones" className="font-bold underline">← Volver a Ediciones</Link>}>{nueva ? "Nueva edición" : `Editar ${e!.ciudad}`}</Titulo>
      <Tarjeta>
        <CamposEdicion
          nueva={nueva}
          accion={guardarEdicion.bind(null, id)}
          estados={estados.map((s) => ({ valor: String(s.id), etiqueta: s.nombre }))}
          sedes={sedes.map((s) => ({ valor: String(s.id), etiqueta: `${s.nombre} · ${s.ciudad}` }))}
          categorias={categorias.map((c) => ({ valor: c.codigo, etiqueta: c.nombre }))}
          inicial={{
            estadoId: String(e?.estadoId ?? ""),
            sedeId: String(e?.sedeId ?? ""),
            ciudad: e?.ciudad ?? "",
            numero: String(e?.numero ?? ""),
            fechaInicio: aISO(e?.fechaInicio),
            fechaFin: aISO(e?.fechaFin),
            cierreInscripciones: aISO(e?.cierreInscripciones),
            formato: e?.formato ?? "",
            precioJugador: e ? String(e.precioJugador) : "",
            minimoEquipo: e ? String(e.minimoEquipo) : "",
            minimoJugadores: String(e?.minimoJugadores ?? ""),
            partidosGarantizados: String(e?.partidosGarantizados ?? ""),
            partidosFinal: String(e?.partidosFinal ?? ""),
            cupoEquipos: String(e?.cupoEquipos ?? ""),
            categorias: e?.categorias.map((c) => c.categoria.codigo) ?? [],
          }}
        />
      </Tarjeta>
    </>
  );
}
