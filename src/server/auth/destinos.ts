import type { Rol } from "@prisma/client";

/** Adónde va cada rol al iniciar sesión. */
export const DESTINO_POR_ROL: Record<Rol, string> = {
  ADMIN: "/admin",
  MESA_TECNICA: "/admin",
  EQUIPO: "/equipo",
  PATROCINANTE: "/",
};
