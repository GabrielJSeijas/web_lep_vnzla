import { BasesCompeticion } from "./Bases";
import { AccesoEquipos } from "@/components/AccesoEquipos";
import { CarruselLogos } from "@/components/CarruselLogos";
import { getEstadosConEdiciones } from "@/server/queries/ediciones";
import { getPatrocinantes } from "@/server/queries/patrocinantes";
import { getCuadrosDeHonor } from "@/server/queries/tablas";

/** Campeón, segundo y tercero por categoría de las ediciones finalizadas. Solo nombres. */
export async function CuadroDeHonorPublico() {
  const cuadros = await getCuadrosDeHonor();
  if (cuadros.length === 0) return null; // sin final jugada no se muestra vacío
  return (
    <section className="sobre-claro bg-gris py-16">
      <div className="contenedor">
        {/* TODO(copy): confirmar con Andrea/Tony */}
        <h2 className="t-seccion text-center">Cuadro de Honor</h2>
        <p className="t-texto mx-auto mt-3 text-center">Los equipos que llegaron más lejos en cada parada.</p>
        {cuadros.map((c) => (
          <div key={c.edicionId} className="mt-10">
            <h3 className="t-antetitulo mb-4 text-lima-oscuro">{c.ciudad}, {c.estado}</h3>
            <div className="grid gap-6 md:grid-cols-2">
              {c.categorias.map((cat) => (
                <div key={cat.categoria} className="rounded-xl bg-blanco p-5 shadow-[0_8px_30px_rgb(22_41_110/0.1)]">
                  <h4 className="mb-3 font-extrabold text-marino">{cat.categoria}</h4>
                  <dl className="grid gap-2 text-sm">
                    <div className="flex justify-between gap-3"><dt className="font-bold">Campeón</dt><dd>{cat.campeon}</dd></div>
                    {cat.segundo && <div className="flex justify-between gap-3"><dt className="font-bold">Segundo lugar</dt><dd>{cat.segundo}</dd></div>}
                    {cat.tercero && <div className="flex justify-between gap-3"><dt className="font-bold">Tercer lugar</dt><dd>{cat.tercero}</dd></div>}
                  </dl>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Espacio de agradecimiento a las marcas patrocinadoras (etapa Post-LEP). */
export async function Agradecimiento() {
  const logos = await getPatrocinantes();
  if (logos.length === 0) return null;
  return (
    <section className="bg-marino py-16 text-blanco">
      <div className="contenedor text-center">
        {/* TODO(copy): confirmar con Andrea/Tony */}
        <h2 className="t-seccion">Gracias a las marcas que hacen posible la LEP</h2>
        <p className="t-subtitulo mx-auto mt-3 max-w-xl text-blanco/85">Cada parada existe porque ellas creyeron en el pádel empresarial.</p>
        <div className="mt-10">
          <CarruselLogos logos={logos} version="patrocinantes" />
        </div>
      </div>
    </section>
  );
}

/** Lo que cambia en la portada según el estado real de las paradas (sin etapa global). */
export async function BloqueEtapa() {
  const estados = await getEstadosConEdiciones();
  const ediciones = estados.flatMap((e) => e.ediciones);
  const hayEnJuego = ediciones.some((e) => e.situacion === "EN_JUEGO");
  const todasFinalizadas = ediciones.length > 0 && ediciones.every((e) => e.situacion === "FINALIZADA");
  if (todasFinalizadas) {
    return (
      <>
        <CuadroDeHonorPublico />
        <Agradecimiento />
      </>
    );
  }
  if (hayEnJuego) return <AccesoEquipos banda />;
  return <BasesCompeticion />;
}
