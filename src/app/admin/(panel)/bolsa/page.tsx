import { Titulo } from "@/components/admin/ui";
import { PanelBolsa } from "@/components/admin/globales/PanelBolsa";
import { requirePanel } from "@/server/auth/guardas";
import { publicacionesBolsa } from "@/server/adapters/panel/bolsa";

export const metadata = { title: "Refuerzos" };

export default async function Bolsa({ searchParams }: PageProps<"/admin/bolsa">) {
  await requirePanel();
  const q = await searchParams;
  const t = Array.isArray(q.tab) ? q.tab[0] : q.tab;
  const tab = t === "publicadas" || t === "caducadas" ? t : "revisar";
  const filas = await publicacionesBolsa();
  return (
    <>
      <Titulo sub="Nada se publica hasta que lo apruebas. Las publicaciones caducan solas.">Refuerzo de jugadores</Titulo>
      <PanelBolsa filas={filas} tabInicial={tab} paradaKey="global" />
    </>
  );
}
