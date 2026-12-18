import type { Metadata } from "next";
import { Tarjeta, Titulo } from "@/components/admin/ui";
import { Vacio } from "@/components/equipo/Piezas";
import { requireEquipo } from "@/server/auth/guardas";
import { getMiEquipo, getMiNomina } from "@/server/queries/equipo";

export const metadata: Metadata = { title: "Mi nómina" };

export default async function NominaEquipo() {
  const sesion = await requireEquipo();
  const mi = await getMiEquipo(sesion.id);
  if (!mi) return <Vacio>Tu usuario todavía no tiene un equipo asignado.</Vacio>;
  const jugadores = await getMiNomina(mi.id);
  return (
    <>
      <Titulo sub={mi.nombre}>Mi nómina</Titulo>
      <Tarjeta>
        {jugadores.length ? (
          <ul className="grid gap-2 text-sm font-semibold text-marino">{jugadores.map((j) => <li key={j.id}>{j.nombre}</li>)}</ul>
        ) : (
          <p className="text-sm">Todavía no hay jugadores cargados.</p>
        )}
      </Tarjeta>
    </>
  );
}
