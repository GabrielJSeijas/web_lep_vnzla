import Image from "next/image";
import { FOTOS } from "@/data/fotos";

export function Lepworking() {
  const momentos = [
    { paso: "01", titulo: "Antes", texto: "Sabes qué marcas y empresas participan." },
    { paso: "02", titulo: "Durante", texto: "Compites en cancha en un ambiente real." },
    { paso: "03", titulo: "Después", texto: "Te quedan las relaciones de negocio." },
  ];

  return (
    <section
      id="lepworking"
      className="relative isolate overflow-hidden bg-[#f4f7fb] py-20 md:py-24"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.45]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, #cbd5e1 1px, transparent 0)",
          backgroundSize: "24px 24px",
        }}
      />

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
            La liga es el pretexto perfecto para conectar empresas reales dentro y fuera de la cancha.
            No hace falta saber jugar para entrar.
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
