import { Boton } from "@/components/Boton";
import { rangoFechas } from "@/lib/formato";
import { obtenerParadaDestacada } from "@/server/adapters/publico/parada-destacada";

/** Bloque grande «Próxima parada» del home: la parada en curso y los dos caminos (inscribir o patrocinar). */
export async function ParadaDestacada() {
  const p = await obtenerParadaDestacada();
  if (!p) {
    return (
      <div className="rounded-3xl bg-blanco/10 p-8 ring-1 ring-blanco/25 backdrop-blur-sm">
        <p className="t-antetitulo text-lima">Temporada 2027</p>
        <p className="mt-4 text-2xl leading-tight font-extrabold">Pronto anunciamos la próxima parada.</p>
        <Boton href="/patrocinio" variante="secundario" className="mt-8 w-full">Patrocina</Boton>
      </div>
    );
  }
  const abiertas = p.situacion === "INSCRIPCIONES_ABIERTAS";
  return (
    <div className="rounded-3xl bg-blanco p-8 text-marino shadow-[0_20px_60px_rgb(0_0_0/0.35)] sm:p-10">
      <p className="text-xs font-bold tracking-[5px] uppercase">Próxima parada</p>
      <h2 className="mt-4 text-4xl leading-none font-extrabold uppercase sm:text-5xl">{p.ciudad}</h2>
      <p className="mt-3 text-lg font-semibold">
        {p.estado.nombre} · {rangoFechas(p.fechaInicio, p.fechaFin)}
      </p>
      {p.sede && <p className="mt-1 text-base text-texto">{p.sede.nombre}</p>}
      <p className="mt-5 text-lg font-bold">
        {abiertas ? "Ya arrancaron las inscripciones" : p.situacion === "EN_JUEGO" ? "Se está jugando ahora" : "Pronto abren las inscripciones"}
      </p>
      <div className="mt-8 flex flex-col gap-3">
        <Boton href={`/inscripcion?estado=${p.estado.slug}`} variante="marino" className="w-full">Inscribe a tu equipo</Boton>
        <Boton href="/patrocinio" variante="contorno" className="w-full">Patrocina</Boton>
      </div>
    </div>
  );
}
