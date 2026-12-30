import { AccesoEquipos } from "@/components/AccesoEquipos";
import { getPatrocinantes } from "@/server/queries/patrocinantes";
import { CarruselLogos } from "@/components/CarruselLogos";
import type { Estado, Parada } from "./DatosParada";

export async function PatrocinantesParada({ estado, parada }: { estado: Estado; parada: Parada }) {
  const logos = await getPatrocinantes("REGIONAL", estado.id, parada.id);
  if (logos.length === 0) return null;
  return (
    <section className="bg-marino py-14">
      <div className="contenedor-estado">
        <h3 className="t-antetitulo mb-6 text-center text-lima">Patrocinantes de esta parada</h3>
        <CarruselLogos logos={logos} version="patrocinantes" />
      </div>
    </section>
  );
}

export function EmpresasInscritas({ parada }: { parada: Parada }) {
  if (parada.empresas.length === 0) return null;
  return (
    <section className="py-14">
      <div className="contenedor-estado">
        <h3 className="t-antetitulo mb-6 text-center text-lima-oscuro">Empresas inscritas</h3>
        <CarruselLogos logos={parada.empresas} version="participantes" />
      </div>
    </section>
  );
}

/** Los datos internos del torneo (partidos, resultados y tablas) son privados para equipos con sesión. */
export async function TablaParada({ parada }: { parada: Parada }) {
  const sinEmpezar =
    parada.situacion === "PROXIMAMENTE" ||
    parada.situacion === "INSCRIPCIONES_ABIERTAS" ||
    parada.situacion === "INSCRIPCIONES_CERRADAS";
  if (sinEmpezar) return null;
  return (
    <section className="sobre-claro bg-gris py-16">
      <div className="contenedor-estado">
        <AccesoEquipos />
      </div>
    </section>
  );
}
