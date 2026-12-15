import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { BotonWhatsApp } from "@/components/BotonWhatsApp";

export const metadata: Metadata = {
  title: { default: "Equipos", template: "%s · Equipos LEP" },
  robots: { index: false, follow: false },
};

// El área de equipos lee la sesión en cada visita: todo dentro de Suspense.
export default function EquipoLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={<p className="p-6 text-sm text-texto">Cargando…</p>}>{children}</Suspense>
      <BotonWhatsApp />
    </>
  );
}
