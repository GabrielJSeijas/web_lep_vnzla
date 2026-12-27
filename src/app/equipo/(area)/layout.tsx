import { Suspense, type ReactNode } from "react";
import { EquipoShell } from "@/components/equipo/EquipoShell";
import { requireEquipo } from "@/server/auth/guardas";
import { getMiEquipo } from "@/server/queries/equipo";

export default function AreaEquipo({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#f2f4f9]" />}>
      <AreaEquipoContenido>{children}</AreaEquipoContenido>
    </Suspense>
  );
}

async function AreaEquipoContenido({ children }: { children: ReactNode }) {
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
