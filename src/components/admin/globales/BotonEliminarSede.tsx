"use client";

import Link from "next/link";
import { useState } from "react";
import { ConfirmDialog } from "../ConfirmDialog";
import { BOTON_PELIGRO } from "../preinscripciones/piezas";
import { AccionDirecta } from "./Acciones";
import { borrarSede } from "@/server/actions/admin/sedes";

/** Con ediciones vinculadas el borrado se bloquea y se manda a reasignar en Ediciones. */
export function BotonEliminarSede({ id, nombre, ediciones }: { id: number; nombre: string; ediciones: number }) {
  const [bloqueo, setBloqueo] = useState(false);
  if (ediciones === 0) {
    return (
      <AccionDirecta
        estilo="peligro" accion={() => borrarSede(id)} okMensaje="Sede eliminada."
        confirmar={{ titulo: `Eliminar ${nombre}`, descripcion: "La sede se borra del circuito. No tiene ediciones vinculadas.", textoConfirmar: "Eliminar sede", riesgo: true }}
      >Eliminar sede</AccionDirecta>
    );
  }
  return (
    <>
      <button type="button" className={BOTON_PELIGRO} onClick={() => setBloqueo(true)}>Eliminar sede</button>
      <ConfirmDialog
        abierto={bloqueo} variante="bloqueo" titulo={`No se puede eliminar ${nombre}`}
        descripcion={<>Está asignada a {ediciones} {ediciones === 1 ? "edición" : "ediciones"}. Reasigna la sede en <Link href="/admin/ediciones" className="font-bold underline">Ediciones</Link> y vuelve a intentarlo.</>}
        textoConfirmar="Entendido" onCancelar={() => setBloqueo(false)}
      />
    </>
  );
}
