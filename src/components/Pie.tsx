import Image from "next/image";
import Link from "next/link";
import { NAVEGACION, RIF } from "@/lib/constantes";
import {
  CORREO,
  INSTAGRAM_URL,
  INSTAGRAM_USUARIO,
  TELEFONO,
  WHATSAPP_URL,
} from "@/lib/contacto";
import { Boton } from "./Boton";
import { Logo } from "./Logo";

// Dos columnas como en el mockup: se reparten alternando.
const enlaces = [...NAVEGACION, { href: "/#como-funciona", texto: "Cómo funciona" }];
const columnas = [0, 1].map((c) => enlaces.filter((_, i) => i % 2 === c));

export function Pie() {
  return (
    <footer className="relative isolate overflow-hidden border-t-[3px] border-[#c3e72e] bg-gradient-to-b from-[#0b193c] to-[#060f24] text-white/75">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.06]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)",
          backgroundSize: "28px 28px",
        }}
      />

      <div className="contenedor py-14">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Logo color="color" className="h-[73px] w-auto" />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/70">
              <strong className="text-white">Liga Empresarial de Pádel de Venezuela.</strong>{" "}
              Conectamos empresas dentro y fuera de la cancha en todo el país
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Boton href={WHATSAPP_URL}>Escríbenos por WhatsApp</Boton>
            </div>
          </div>

          <nav aria-label="Secciones" className="md:col-span-4">
            <p className="text-[11px] font-black tracking-[0.22em] text-[#c3e72e] uppercase">
              Secciones
            </p>
            <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
              {columnas.map((col, i) => (
                <ul key={i} className="flex flex-col gap-2.5">
                  {col.map((e) => (
                    <li key={e.href}>
                      <Link href={e.href} className="transition hover:text-[#c3e72e]">
                        {e.texto}
                      </Link>
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </nav>

          <div className="md:col-span-3">
            <p className="text-[11px] font-black tracking-[0.22em] text-[#c3e72e] uppercase">
              Contacto
            </p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <a href={`mailto:${CORREO}`} className="transition hover:text-white">
                  {CORREO}
                </a>
              </li>
              <li>
                <a
                  href={`tel:+58${TELEFONO.replace(/\D/g, "").slice(1)}`}
                  className="transition hover:text-white"
                >
                  {TELEFONO}
                </a>
              </li>
              <li>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition hover:text-[#c3e72e]"
                >
                  Instagram: {INSTAGRAM_USUARIO}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/50 sm:flex-row">
          <div className="flex flex-wrap items-center justify-center gap-4 sm:justify-start">
            <p>Avalada por la Federación Venezolana de Pádel</p>
            {/* Sobre recuadro blanco: el nombre de la federación va en azul y no se lee sobre el fondo oscuro. */}
            <Image
              src="/brand/logo-fvp.png"
              alt="Federación Venezolana de Pádel"
              width={600}
              height={304}
              className="h-12 w-auto rounded-lg bg-white p-1.5"
            />
          </div>
          {RIF && <p>RIF: {RIF}</p>}
        </div>
      </div>
    </footer>
  );
}
