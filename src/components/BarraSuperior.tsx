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
        <div className="flex items-center gap-3 sm:gap-5">
          <Link href="/" onClick={cerrar} className="shrink-0">
            <Logo />
          </Link>
          {/* Solo para equipos. Admin y Mesa Técnica entran por su enlace aparte. */}
          <Boton href="/equipo/login" onClick={cerrar} className="min-h-11! px-3! text-[12px]! whitespace-nowrap sm:px-5! sm:text-[13px]!">
            Iniciar sesión
          </Boton>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 xl:gap-6">
          <nav aria-label="Principal" className="hidden items-center gap-5 xl:flex 2xl:gap-8">
            {enlaces.map((e) => (
              <Link key={e.href} href={e.href} className="text-[14px] font-semibold whitespace-nowrap hover:text-lima 2xl:text-[15px]">
                {e.texto}
              </Link>
            ))}
          </nav>

          <Boton href={WHATSAPP_URL} className="max-sm:hidden! min-h-11! px-4! text-[13px]! sm:px-5!">
            Escríbenos
          </Boton>

          <button
            type="button"
            aria-expanded={abierto}
            aria-controls="menu-movil"
            aria-label={abierto ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setAbierto(!abierto)}
            className="grid size-11 place-items-center rounded-lg xl:hidden"
          >
            <svg viewBox="0 0 24 24" className="size-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d={abierto ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} />
            </svg>
          </button>
        </div>
      </div>

      {abierto && (
        <nav id="menu-movil" aria-label="Principal" className="border-t border-blanco/15 bg-marino xl:hidden">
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
