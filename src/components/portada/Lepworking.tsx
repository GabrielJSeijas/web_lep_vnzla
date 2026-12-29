import Image from "next/image";
import { FOTOS } from "@/data/fotos";

export function Lepworking() {
  const momentos = [
    { paso: "01", titulo: "Antes", texto: "Sabes qué marcas y empresas participan" },
    { paso: "02", titulo: "Durante", texto: "Compites en la cancha y compartes con otras empresas" },
    { paso: "03", titulo: "Después", texto: "Te quedas con las relaciones" },
  ];

  return (
    <section
      id="lepworking"
      className="relative isolate overflow-hidden bg-[#f4f7fb] py-20 md:py-24"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div
          className="absolute inset-y-0 right-0 w-[44%] bg-gradient-to-l from-[#e7eef9] to-transparent"
        />
        <div
          className="absolute inset-y-0 -right-28 w-[36%] bg-[#16296e]/[0.04]"
          style={{ transform: "skewX(-16deg)" }}
        />
        <div className="absolute -top-32 -right-32 h-[380px] w-[380px] rounded-full border-[36px] border-[#c3e72e]/[0.22]" />
        <div className="absolute -bottom-36 -left-32 h-[340px] w-[340px] rounded-full border-[32px] border-[#16296e]/[0.06]" />
        <div className="absolute top-1/2 left-[14%] h-[320px] w-[320px] -translate-y-1/2 rounded-full bg-[#c3e72e]/[0.18] blur-[95px]" />
      </div>

      <div className="contenedor grid items-center gap-12 lg:grid-cols-12">
        <div className="relative lg:col-span-5">
          <div
            aria-hidden
            className="absolute -right-3 -bottom-3 h-full w-full rounded-3xl bg-[#c3e72e]"
          />
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-[#0f2147] shadow-xl">
            {FOTOS.lepworking && (
              <Image
                src={FOTOS.lepworking}
                alt="Lepworking"
                fill
                sizes="(min-width: 1024px) 480px, 100vw"
                className="object-cover"
                loading="lazy"
              />
            )}
          </div>
        </div>

        <div className="lg:col-span-7">
          <p className="text-[11px] font-black tracking-[0.26em] text-[#6d8700] uppercase">
            Más que pádel
          </p>
          <h2 className="mt-2 font-display text-4xl font-black tracking-tight text-[#0f2147] uppercase md:text-5xl">
            Lepworking
          </h2>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#2c3a57]">
            Más que pádel, la liga es el pretexto perfecto para conectar empresas dentro y fuera de la cancha
            {/* TODO(asset: H27): fotos de networking aprobadas por Tony, con el nombre de la empresa debajo (no el de la persona). */}
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {momentos.map((m) => (
              <div
                key={m.paso}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <span className="text-[11px] font-black tracking-[0.18em] text-[#1e45ae]">
                  {m.paso}
                </span>
                <h3 className="mt-1 font-display text-base font-extrabold text-[#0f2147] uppercase">
                  {m.titulo}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{m.texto}</p>
              </div>
            ))}
          </div>

          <a
            href="#preguntas"
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#0f2147] px-6 py-2.5 text-xs font-extrabold tracking-[0.14em] text-white uppercase transition hover:bg-[#1e45ae]"
          >
            Qué es el Lepworking
            <span aria-hidden>→</span>
          </a>
        </div>
      </div>
    </section>
  );
}
