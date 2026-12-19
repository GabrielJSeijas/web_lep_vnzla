"use server";

import "server-only";
import type { AccionesFase2 } from "@/lib/fase2/contratos";
import type { Resultado } from "@/lib/resultado";
import { Fase2NoDisponible, implementacion } from "../../fase2/implementacion";
import { ROLES_PANEL, type Sesion } from "../../auth/guardas";
import { accion, invalidar } from "../admin/base";

// Acciones de la Fase 2 que usan las pantallas. Cada una comprueba la sesión y
// delega en la implementación vigente (hoy datos de prueba; luego, las acciones
// de Stefano). Las reglas de negocio las decide quien implementa, no la interfaz.
// TODO(contrato Stefano): firmas propuestas, ver src/lib/fase2/contratos.ts.

async function ejecutar(f: (acciones: AccionesFase2) => Promise<Resultado>): Promise<Resultado> {
  return accion(ROLES_PANEL, async (sesion: Sesion) => {
    try {
      const r = await f(implementacion().acciones(sesion));
      invalidar();
      return r;
    } catch (e) {
      if (e instanceof Fase2NoDisponible) return { ok: false, mensaje: e.message };
      throw e;
    }
  });
}

type Entrada<K extends keyof AccionesFase2> = Parameters<AccionesFase2[K]>[0];

export async function generarBorradorGrupos(e: Entrada<"generarBorradorGrupos">) {
  return ejecutar((a) => a.generarBorradorGrupos(e));
}
export async function publicarGrupos(e: Entrada<"publicarGrupos">) {
  return ejecutar((a) => a.publicarGrupos(e));
}
export async function reasignarCruceBorrador(e: Entrada<"reasignarCruceBorrador">) {
  return ejecutar((a) => a.reasignarCruceBorrador(e));
}
export async function descartarBorrador(e: Entrada<"descartarBorrador">) {
  return ejecutar((a) => a.descartarBorrador(e));
}
export async function asignarBloqueYCancha(e: Entrada<"asignarBloqueYCancha">) {
  return ejecutar((a) => a.asignarBloqueYCancha(e));
}
export async function guardarBloqueHorario(e: Entrada<"guardarBloqueHorario">) {
  return ejecutar((a) => a.guardarBloqueHorario(e));
}
export async function guardarMarcador(e: Entrada<"guardarMarcador">) {
  return ejecutar((a) => a.guardarMarcador(e));
}
export async function generarBorradorEliminatoria(e: Entrada<"generarBorradorEliminatoria">) {
  return ejecutar((a) => a.generarBorradorEliminatoria(e));
}
export async function publicarEliminatoria(e: Entrada<"publicarEliminatoria">) {
  return ejecutar((a) => a.publicarEliminatoria(e));
}
export async function reabrirLlaveEliminatoria(e: Entrada<"reabrirLlaveEliminatoria">) {
  return ejecutar((a) => a.reabrirLlaveEliminatoria(e));
}
export async function restaurarVersionLlave(e: Entrada<"restaurarVersionLlave">) {
  return ejecutar((a) => a.restaurarVersionLlave(e));
}
export async function cambiarFaseEdicion(e: Entrada<"cambiarFaseEdicion">) {
  return ejecutar((a) => a.cambiarFaseEdicion(e));
}
