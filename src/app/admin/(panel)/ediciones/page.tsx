import { Titulo } from "@/components/admin/ui";
import { PanelEdiciones } from "@/components/admin/globales/PanelEdiciones";
import { requirePanel } from "@/server/auth/guardas";
import { edicionesDelCircuito } from "@/server/adapters/panel/ediciones";

export const metadata = { title: "Ediciones" };

export default async function Ediciones() {
  const sesion = await requirePanel(["ADMIN"]);
  const ediciones = await edicionesDelCircuito();
  return (
    <>
      <Titulo sub="Crea paradas, abre inscripciones y cambia la fase de cada una. Alcance: todo el circuito.">Ediciones</Titulo>
      <PanelEdiciones ediciones={ediciones} esAdmin={sesion.rol === "ADMIN"} />
    </>
  );
}
