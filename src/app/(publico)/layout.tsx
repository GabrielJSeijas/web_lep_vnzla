import type { ReactNode } from "react";
import { BotonWhatsApp } from "@/components/BotonWhatsApp";
import { BarraSuperior } from "@/components/BarraSuperior";
import { Pie } from "@/components/Pie";

// Marco del sitio público. El panel (/admin) no lo lleva.
export default function LayoutPublico({ children }: { children: ReactNode }) {
  return (
    <>
      <BarraSuperior />
      <main className="flex-1">{children}</main>
      <Pie />
      <BotonWhatsApp />
    </>
  );
}
