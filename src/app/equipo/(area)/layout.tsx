import { Suspense, type ReactNode } from "react";
import { EquipoShell } from "@/components/equipo/EquipoShell";
import { requireEquipo } from "@/server/auth/guardas";
import { getMiEquipo } from "@/server/queries/equipo";

function formatearEdicion(numero: number): string {
  if (numero === 1) return "1era edición";
  if (numero === 2) return "2da edición";
  if (numero === 3) return "3era edición";
  return `${numero}ta edición`;
}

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
              categoria: mi.categoria.nombre,
              parada: `${mi.edicion.ciudad} · ${formatearEdicion(mi.edicion.numero)} · ${mi.edicion.temporada}`,
            }
          : null
      }
    >
      {children}
    </EquipoShell>
  );
}
