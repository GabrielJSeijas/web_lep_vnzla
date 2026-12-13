import { MapaEspana } from "./MapaEspana";

export function Intercambio() {
  return (
    <section id="intercambio" className="bg-real text-blanco">
      <div className="contenedor grid items-center gap-10 py-16 md:grid-cols-[1fr_auto] md:py-[72px]">
        <div>
          <p className="t-antetitulo text-lima">Intercambio internacional</p>
          <h2 className="t-seccion mt-4">La selección LEP viaja a España</h2>
          <p className="t-texto mt-4 max-w-[580px] text-blanco/80">
            Madrid y Mallorca, del 28 de agosto al 6 de septiembre. Se juega en 6.ª y
            Master 45. La selección, los costos y la agenda se anuncian el 1 de junio.
          </p>
        </div>
        <MapaEspana />
      </div>
    </section>
  );
}
