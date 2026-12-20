"use client";

import { AccionDirecta } from "./Acciones";
import { borrarCifra, moverCifra } from "@/server/actions/admin/patrocinio";

/** Controles de una fila de cifra: subir, bajar y eliminar (con confirmación). */
export function ControlesCifra({ id, primera, ultima, etiqueta }: { id: number; primera: boolean; ultima: boolean; etiqueta: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <AccionDirecta accion={() => moverCifra(id, "subir")} deshabilitado={primera}>▲ Subir</AccionDirecta>
      <AccionDirecta accion={() => moverCifra(id, "bajar")} deshabilitado={ultima}>▼ Bajar</AccionDirecta>
      <AccionDirecta
        estilo="peligro" accion={() => borrarCifra(id)} okMensaje="Cifra eliminada."
        confirmar={{ titulo: `Eliminar la cifra «${etiqueta}»`, descripcion: "Deja de verse en la franja de la portada.", textoConfirmar: "Eliminar", riesgo: true }}
      >Eliminar</AccionDirecta>
    </div>
  );
}
