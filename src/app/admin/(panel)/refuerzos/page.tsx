import { Suspense } from "react";
import { PanelBolsa } from "@/components/admin/globales/PanelBolsa";
import { SkeletonMatriz, Titulo } from "@/components/admin/ui";
import { publicacionesBolsa } from "@/server/adapters/panel/bolsa";
import { requirePanel } from "@/server/auth/guardas";

export const metadata = { title: "Refuerzos" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/admin/refuerzos">["searchParams"] }) {
  await requirePanel();
  const q = await searchParams;
  const t = Array.isArray(q.tab) ? q.tab[0] : q.tab;
  const tab = t === "atendidas" || t === "publicadas" ? "atendidas" : "pendientes";
  const filas = await publicacionesBolsa();
  return (
    <>
      <Titulo sub="Solicitudes enviadas desde /refuerzos. No se publican en la web: gestiónalas aquí y contacta directo.">
        Refuerzo de jugadores
      </Titulo>
      <PanelBolsa filas={filas} tabInicial={tab} paradaKey="global" />
    </>
  );
}

export default function Refuerzos({ searchParams }: PageProps<"/admin/refuerzos">) {
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
