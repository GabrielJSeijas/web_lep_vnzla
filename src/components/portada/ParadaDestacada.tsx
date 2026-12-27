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
    <div className="w-full max-w-[390px] rounded-2xl border-t-4 border-t-[#c3e72e] bg-blanco p-6 text-marino shadow-[0_18px_48px_rgb(0_0_0/0.3)] sm:p-7 lg:justify-self-end">
      <p className="text-[11px] font-bold tracking-[4px] text-[#3d4c75] uppercase">Próxima parada</p>
      <h2 className="mt-2.5 text-3xl leading-none font-black uppercase sm:text-[38px]">{p.ciudad}</h2>
      <p className="mt-2.5 text-[15px] font-semibold">
        {p.estado.nombre} · {rangoFechas(p.fechaInicio, p.fechaFin)}
      </p>
      {p.sede && <p className="mt-0.5 text-sm text-texto">{p.sede.nombre}</p>}
      <p className="mt-4 text-sm font-bold text-[#16296e]">
        {abiertas ? "Ya arrancaron las inscripciones" : p.situacion === "EN_JUEGO" ? "Se está jugando ahora" : "Pronto abren las inscripciones"}
      </p>
      <div className="mt-5 flex flex-col gap-2.5">
        <Boton href={`/inscripcion?estado=${p.estado.slug}`} variante="marino" className="min-h-11! w-full text-[13px]!">Inscribe a tu equipo</Boton>
        <Boton href="/patrocinio" variante="contorno" className="min-h-11! w-full text-[13px]!">Patrocina</Boton>
      </div>
    </div>
  );
}
