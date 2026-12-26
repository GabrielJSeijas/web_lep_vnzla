import { MapaEspana } from "./MapaEspana";

export function Intercambio() {
  return (
    <section id="intercambio" className="bg-real text-blanco">
      <div className="contenedor grid items-center gap-10 py-16 md:grid-cols-[1fr_auto] md:py-[72px]">
        <div>
          <p className="t-antetitulo text-lima">Intercambio internacional</p>
          <h2 className="t-seccion mt-4">La selección LEP viaja a España</h2>
          {/* TODO(copy): confirmar con Tony el texto y la fecha de la selección (D-13); la agenda se anuncia más adelante. */}
          <p className="t-texto mt-4 max-w-[580px] text-blanco/80">
            Madrid y Mallorca. Se juega en 6.ª y Master 45. La selección, los costos y
            la agenda se anunciarán más adelante.
          </p>
        </div>
        <MapaEspana />
      </div>
    </section>
  );
}
