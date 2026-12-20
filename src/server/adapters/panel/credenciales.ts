import "server-only";
import { claveAleatoria, usuarioSugerido } from "@/lib/admin/credenciales";
import { crearUsuarioEquipo } from "../../actions/admin/equipos";
import { cambiarClave } from "../../actions/admin/usuarios";
import type { CredencialGenerada } from "./tipos";

/**
 * Credenciales automáticas de equipo con lo que el backend ya tiene
 * (`crearUsuarioEquipo` y `cambiarClave`). La clave en claro solo existe en la
 * respuesta que se muestra una vez en <CredentialsModal />: no se guarda, no se
 * registra en logs ni en auditoría.
 * TODO(back): una acción propia de «aprobar y generar credenciales» en una sola transacción.
 */
export async function crearCredencialEquipo(e: {
  equipoId: number;
  equipo: string;
  categoria: string;
  empresa: string;
  marca: string | null;
  sufijo: string;
}): Promise<{ ok: true; credencial: CredencialGenerada } | { ok: false; mensaje: string }> {
  const base = usuarioSugerido({ marca: e.marca, empresa: e.empresa, sufijo: e.sufijo, categoria: e.categoria });
  const clave = claveAleatoria();
  for (let intento = 0; intento < 6; intento++) {
    const usuario = intento === 0 ? base : `${base}-${intento + 1}`;
    const fd = new FormData();
    fd.set("usuario", usuario);
    fd.set("clave", clave);
    const r = await crearUsuarioEquipo(e.equipoId, null, fd);
    if (r.ok) return { ok: true, credencial: { equipoId: e.equipoId, equipo: e.equipo, categoria: e.categoria, usuario, clave } };
    if (!r.errores?.usuario) return { ok: false, mensaje: r.mensaje ?? "No pudimos crear el usuario del equipo." };
  }
  return { ok: false, mensaje: "No encontramos un usuario libre para este equipo." };
}

/** Clave nueva aleatoria para un usuario de equipo existente. Cierra sus sesiones (lo hace `cambiarClave`). */
export async function regenerarClaveEquipo(usuarioId: number, usuario: string) {
  const clave = claveAleatoria();
  const fd = new FormData();
  fd.set("clave", clave);
  const r = await cambiarClave(usuarioId, null, fd);
  return r.ok ? ({ ok: true, usuario, clave } as const) : ({ ok: false, mensaje: r.mensaje ?? "No pudimos cambiar la clave." } as const);
}
