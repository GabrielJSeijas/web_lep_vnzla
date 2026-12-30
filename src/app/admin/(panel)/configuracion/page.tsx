import { redirect } from "next/navigation";

// La única opción de esta pantalla (mínimo de jugadores para aprobar) se eliminó: el mínimo viene del formato.
export default function Configuracion() {
  redirect("/admin/cifras");
}
