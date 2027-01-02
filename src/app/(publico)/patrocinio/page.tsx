import type { Metadata } from "next";
import { Suspense } from "react";
import { Boton } from "@/components/Boton";
import { MarcasJuntas } from "@/components/portada/MarcasJuntas";
import { CORREO, WHATSAPP_URL, gmailConAsunto, whatsappConMensaje } from "@/lib/contacto";

export const metadata: Metadata = {
  title: "Patrocina la liga",
  description: "Lleva tu marca a la cancha. Escríbenos y armamos la propuesta según tus ciudades y objetivos.",
};

// Lo que gana una marca patrocinante (infografía LEP Nacional 2027).
const BENEFICIOS = [
  { titulo: "Visibilidad en sede y redes", texto: "Logo, entrevistas y publicaciones" },
  { titulo: "Producto en manos del jugador", texto: "Muestras, degustaciones y venta" },
  { titulo: "Relación con empresas", texto: "Contacto directo con directivos" },
  { titulo: "Contenido de la liga", texto: "Videos, entrevistas y resultados" },
] as const;

// Tres niveles oficiales en orden descendente (Platinum → Gold → Silver), sin descripciones ni precios hasta confirmar con Tony.
const NIVELES = [
  {
    nombre: "Platinum",
    destacado: true,
    letra: "P",
    barra: "bg-gradient-to-r from-[#c3e72e] via-[#d7e3f4] to-[#c3e72e]",
    tarjeta:
      "border-[#0f2147] bg-gradient-to-br from-[#071026] via-[#132668] to-[#1a3e9e] text-white shadow-[0_18px_40px_rgb(15_33_71/0.22)]",
    titulo: "text-white",
    marca: "text-white/[0.06]",
    boton: "bg-[#c3e72e] text-[#0f2147] hover:bg-[#d1f244]",
    enlaceCorreo: "text-white/85 decoration-white/40 hover:text-white",
  },
  {
    nombre: "Gold",
    destacado: false,
    letra: "G",
    barra: "bg-gradient-to-r from-[#b8860b] via-[#e8b923] to-[#b8860b]",
    tarjeta:
      "border-[#e8b923]/45 bg-gradient-to-b from-[#fffdf5] to-white text-[#0f2147] shadow-[0_10px_28px_rgb(184_134_11/0.09)]",
    titulo: "text-[#0f2147]",
    marca: "text-[#d4a017]/[0.10]",
    boton: "bg-[#0f2147] text-white hover:bg-[#1a3e9e]",
    enlaceCorreo: "text-[#0f2147]/80 decoration-[#0f2147]/35 hover:text-[#0f2147]",
  },
  {
    nombre: "Silver",
    destacado: false,
    letra: "S",
    barra: "bg-gradient-to-r from-[#94a3b8] via-[#cbd5e1] to-[#94a3b8]",
    tarjeta:
      "border-slate-300/80 bg-gradient-to-b from-[#f8fafc] to-white text-[#0f2147] shadow-[0_10px_28px_rgb(15_33_71/0.06)]",
    titulo: "text-[#0f2147]",
    marca: "text-slate-400/[0.14]",
    boton: "border border-[#0f2147]/25 bg-white text-[#0f2147] hover:border-[#0f2147] hover:bg-[#0f2147] hover:text-white",
    enlaceCorreo: "text-[#0f2147]/80 decoration-[#0f2147]/35 hover:text-[#0f2147]",
  },
] as const;

export default function PaginaPatrocinio() {
  return (
    <>
      <section className="relative isolate overflow-hidden bg-gradient-to-br from-[#071026] via-[#132668] to-[#1a3e9e] py-16 text-blanco sm:py-24">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
          style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)", backgroundSize: "28px 28px" }}
        />
        <div aria-hidden className="pointer-events-none absolute inset-y-0 -right-24 -z-10 w-[38%] bg-white/[0.04]" style={{ transform: "skewX(-18deg)" }} />
        <div className="contenedor">
          <p className="t-antetitulo text-lima">Patrocinio · Temporada 2027</p>
          <h1 className="mt-2 max-w-3xl text-4xl font-black tracking-tight uppercase sm:text-6xl">Lleva tu marca a la cancha</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-blanco/85">
            Más de <strong className="text-lima">60</strong> empresas ya forman parte de la liga. Tu marca llega a directivos, gerentes y jugadores en <strong className="text-lima">7</strong> ciudades
          </p>
          <p className="mt-6 text-xl font-extrabold">Si quieres patrocinar, escríbenos</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Boton href={gmailConAsunto("Consulta de patrocinio · LEP 2027")}>Escribir a {CORREO}</Boton>
            <Boton href={WHATSAPP_URL} variante="secundario">Escribir por WhatsApp</Boton>
          </div>
        </div>
      </section>

      <section className="sobre-claro relative isolate overflow-hidden bg-gradient-to-b from-white via-[#f8fafc] to-[#f1f5f9] py-16 sm:py-24">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div
            className="absolute inset-0 opacity-60"
            style={{
              backgroundImage: "radial-gradient(rgba(22,41,110,0.08) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />
          <div className="absolute -top-24 -right-24 size-[400px] rounded-full bg-[#c3e72e]/[0.14] blur-[110px]" />
          <div className="absolute -bottom-24 -left-24 size-[400px] rounded-full bg-[#c3e72e]/[0.12] blur-[110px]" />
        </div>

        <div className="contenedor relative z-10">
          <div className="mx-auto max-w-2xl text-center">
            <p className="t-antetitulo text-[#6d8700]">Niveles</p>
            <h2 className="t-seccion mt-2 text-[#16296e]">Tres niveles de patrocinio</h2>
            <p className="mt-3 text-base text-[#3d4c75] sm:text-lg">
              Por ciudad o en todo el circuito nacional — escríbenos y te enviamos la propuesta.
            </p>
          </div>

          <ul className="mt-12 grid items-stretch gap-5 md:grid-cols-3 lg:gap-6">
            {NIVELES.map((n) => {
              const urlGmail = gmailConAsunto(
                `Consulta de patrocinio ${n.nombre} · LEP 2027`,
                `Hola, quiero información sobre el nivel de patrocinio ${n.nombre} para la temporada 2027 de la LEP.`,
              );
              const urlWhatsApp = whatsappConMensaje(
                `Hola, quiero información sobre el nivel de patrocinio ${n.nombre} · LEP 2027`,
              );
              return (
                <li
                  key={n.nombre}
                  className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border px-6 py-9 text-center transition hover:-translate-y-0.5 sm:px-7 ${n.tarjeta}`}
                >
                  <span aria-hidden className={`absolute inset-x-0 top-0 h-1.5 ${n.barra}`} />
                  <span
                    aria-hidden
                    className={`pointer-events-none absolute -right-3 -bottom-6 font-display text-[132px] leading-none font-black select-none ${n.marca}`}
                  >
                    {n.letra}
                  </span>

                  <div className="relative flex flex-1 flex-col items-center justify-center">
                    {n.destacado && (
                      <span className="mb-3 inline-flex rounded-full bg-[#c3e72e] px-3 py-0.5 text-[10px] font-black tracking-wider text-[#0f2147] uppercase">
                        Máxima visibilidad
                      </span>
                    )}
                    <h3
                      className={`font-display text-3xl font-black tracking-wide uppercase sm:text-4xl ${n.titulo}`}
                    >
                      {n.nombre}
                    </h3>
                  </div>

                  <div className="relative mt-8 flex flex-col items-center gap-3">
                    <a
                      href={urlWhatsApp}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`t-boton inline-flex min-h-11 w-full items-center justify-center rounded-full px-5 text-[12px] font-extrabold transition ${n.boton}`}
                    >
                      Escribir por WhatsApp →
                    </a>
                    <a
                      href={urlGmail}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`text-xs font-bold underline underline-offset-4 transition ${n.enlaceCorreo}`}
                    >
                      Enviar correo ({CORREO})
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="sobre-claro bg-[#f2f4f9] py-14 sm:py-20">
        <div className="contenedor">
          <p className="t-antetitulo text-[#6d8700]">Tu marca como patrocinante</p>
          <h2 className="t-seccion mt-2 text-[#16296e]">Qué ganas al patrocinar</h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFICIOS.map((b, i) => (
              <li key={b.titulo} className="relative overflow-hidden rounded-2xl border-t-4 border-t-[#c3e72e] bg-blanco p-6 shadow-sm">
                <span aria-hidden className="absolute top-2 right-4 text-6xl leading-none font-black text-[#16296e]/[0.06]">{i + 1}</span>
                <h3 className="relative text-lg font-black text-[#16296e]">{b.titulo}</h3>
                <p className="relative mt-2 text-[15px] leading-relaxed text-[#3d4c75]">{b.texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Suspense fallback={<div className="h-64 bg-white" />}>
        <MarcasJuntas />
      </Suspense>
    </>
  );
}
