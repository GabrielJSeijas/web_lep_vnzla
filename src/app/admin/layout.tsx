import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";

export const metadata: Metadata = {
  title: { default: "Panel", template: "%s · Panel LEP" },
  robots: { index: false, follow: false },
};

// El panel lee la sesión (cookies) en cada visita: va todo dentro de Suspense.
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-texto">Cargando…</p>}>
      {children}
    </Suspense>
  );
}
