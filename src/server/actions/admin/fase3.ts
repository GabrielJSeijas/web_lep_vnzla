"use server";

import { requirePanel } from "../../auth/guardas";
import { obtenerResumenCierre } from "../../adapters/fase3/cierre";

/** Datos del modal de cierre. Solo lectura; lo ve cualquiera del panel. */
export async function resumenDeCierre(edicionId: number) {
  await requirePanel();
  return obtenerResumenCierre(edicionId);
}
