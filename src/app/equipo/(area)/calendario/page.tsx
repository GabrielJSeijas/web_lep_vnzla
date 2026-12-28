import { redirect } from "next/navigation";

export default function CalendarioEquipo() {
  redirect("/equipo/torneo?vista=jornadas");
}
