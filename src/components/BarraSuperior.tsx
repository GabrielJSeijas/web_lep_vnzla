"use client";

import Link from "next/link";
import { useState } from "react";
import { NAVEGACION } from "@/lib/constantes";
import { WHATSAPP_URL } from "@/lib/contacto";
import { Logo } from "./Logo";

function IconoUsuario() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  );
}

export function BarraSuperior() {
  const enlaces = NAVEGACION;
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-gradient-to-r from-[#091530] via-[#0f2147] to-[#16296e] text-blanco shadow-[0_8px_24px_-16px_rgba(9,21,48,0.8)] backdrop-blur">
      <div className="mx-auto flex h-[84px] w-full max-w-[1360px] items-center justify-between gap-4 px-5 lg:px-8">
        <Link href="/" onClick={cerrar} className="shrink-0">
          <Logo color="color" className="h-[68px] w-auto" />
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-6 lg:flex xl:gap-8">
          {enlaces.map((e) => (
            <Link
              key={e.href}
              href={e.href}
              className="group relative py-1 text-[12px] font-bold tracking-[0.12em] whitespace-nowrap text-white/85 uppercase transition hover:text-white"
            >
              {e.texto}
              <span
                aria-hidden
                className="absolute inset-x-0 -bottom-0.5 h-[2px] origin-left scale-x-0 rounded-full bg-[#c3e72e] transition-transform duration-200 group-hover:scale-x-100"
              />
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <Link
            href="/equipo/login"
            onClick={cerrar}
            aria-label="Iniciar sesión de equipos"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-white/30 bg-white/5 px-3.5 text-[12px] font-bold tracking-[0.06em] whitespace-nowrap text-white uppercase transition hover:border-white/60 hover:bg-white/15 sm:px-4"
          >
            <IconoUsuario />
            <span>Iniciar sesión</span>
          </Link>

          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden h-10 items-center rounded-full bg-[#c3e72e] px-5 text-[12px] font-black tracking-[0.08em] whitespace-nowrap text-[#0f2147] uppercase transition hover:bg-[#d2f542] sm:inline-flex"
          >
            Escríbenos
          </a>

          <button
            type="button"
            aria-expanded={abierto}
            aria-controls="menu-movil"
            aria-label={abierto ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setAbierto(!abierto)}
            className="grid size-10 place-items-center rounded-lg text-white lg:hidden"
          >
            <svg viewBox="0 0 24 24" className="size-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d={abierto ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} />
            </svg>
          </button>
        </div>
      </div>

      <div aria-hidden className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#c3e72e]/70 to-transparent" />

      {abierto && (
        <nav id="menu-movil" aria-label="Principal" className="border-t border-white/15 bg-[#0f2147] lg:hidden">
          <ul className="mx-auto max-w-[1360px] px-5 py-2">
            {enlaces.map((e) => (
              <li key={e.href}>
                <Link
                  href={e.href}
                  onClick={cerrar}
                  className="block py-3 text-sm font-bold tracking-[0.08em] text-white/90 uppercase hover:text-[#c3e72e]"
                >
                  {e.texto}
                </Link>
              </li>
            ))}
            <li className="sm:hidden">
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={cerrar}
                className="block py-3 text-sm font-black text-[#c3e72e] uppercase"
              >
                Escríbenos
              </a>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
