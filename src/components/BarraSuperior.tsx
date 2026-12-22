"use client";

import Link from "next/link";
import { useState } from "react";
import { NAVEGACION } from "@/lib/constantes";
import { WHATSAPP_URL } from "@/lib/contacto";
import { Boton } from "./Boton";
import { Logo } from "./Logo";

export function BarraSuperior() {
  const enlaces = NAVEGACION;
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);

  return (
    <header className="sticky top-0 z-50 bg-marino/95 text-blanco backdrop-blur">
      <div className="contenedor flex h-[74px] items-center justify-between gap-2 sm:gap-4">
        <Link href="/" onClick={cerrar} className="shrink-0">
          <Logo />
        </Link>

        <div className="flex items-center gap-2 sm:gap-3 lg:gap-8">
          <nav aria-label="Principal" className="hidden items-center gap-4 lg:flex xl:gap-8">
            {enlaces.map((e) => (
              <Link key={e.href} href={e.href} className="text-[14px] font-semibold hover:text-lima xl:text-[15px]">
                {e.texto}
              </Link>
            ))}
          </nav>

          <Boton href={WHATSAPP_URL} className="max-sm:hidden! min-h-11! px-4! text-[13px]! sm:px-5!">
            Escríbenos
          </Boton>

          {/* Solo para equipos. Admin y Mesa Técnica entran por su enlace aparte. */}
          <Link
            href="/equipo/login"
            aria-label="Iniciar sesión"
            title="Iniciar sesión"
            className="group grid size-11 shrink-0 place-items-center rounded-full bg-blanco/10 text-blanco ring-1 ring-blanco/40 transition hover:bg-lima hover:text-marino hover:ring-lima focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lima"
          >
            <svg viewBox="0 0 24 24" className="size-5 transition group-hover:translate-x-px" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15 3h3a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-3" />
              <path d="M10 17l5-5-5-5" />
              <path d="M15 12H3" />
            </svg>
          </Link>

          <button
            type="button"
            aria-expanded={abierto}
            aria-controls="menu-movil"
            aria-label={abierto ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setAbierto(!abierto)}
            className="grid size-11 place-items-center rounded-lg lg:hidden"
          >
            <svg viewBox="0 0 24 24" className="size-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d={abierto ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} />
            </svg>
          </button>
        </div>
      </div>

      {abierto && (
        <nav id="menu-movil" aria-label="Principal" className="border-t border-blanco/15 bg-marino lg:hidden">
          <ul className="contenedor py-2">
            {enlaces.map((e) => (
              <li key={e.href}>
                <Link href={e.href} onClick={cerrar} className="block py-3 font-semibold">
                  {e.texto}
                </Link>
              </li>
            ))}
            <li className="sm:hidden">
              <Link href={WHATSAPP_URL} onClick={cerrar} className="block py-3 font-semibold text-lima">
                Escríbenos
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
