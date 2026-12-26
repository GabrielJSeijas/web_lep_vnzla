import { redirect } from "next/navigation";
import { rutaPreinscripciones } from "@/lib/admin/rutas";

// La ficha ahora vive en la vista maestro-detalle: /admin/preinscripciones?id=<id>
export default async function DetalleLegacy({ params }: PageProps<"/admin/preinscripciones/[id]">) {
  const id = Number((await params).id);
  redirect(rutaPreinscripciones(Number.isInteger(id) ? { id } : {}));
}
