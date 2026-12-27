import type { ReactNode } from "react";
import { EquipoShell } from "@/components/equipo/EquipoShell";
import { requireEquipo } from "@/server/auth/guardas";
import { getMiEquipo } from "@/server/queries/equipo";

export default async function AreaEquipo({ children }: { children: ReactNode }) {
  const sesion = await requireEquipo();
  const mi = await getMiEquipo(sesion.id);
  return (
    <EquipoShell
      usuario={sesion.usuario}
      mi={
        mi
          ? {
              nombre: mi.nombre,
              logoUrl: mi.logoUrl,
              parada: `${mi.edicion.ciudad} · Parada ${mi.edicion.numero} · ${mi.edicion.temporada}`,
            }
          : null
      }
    >
      {children}
    </EquipoShell>
  );
}
