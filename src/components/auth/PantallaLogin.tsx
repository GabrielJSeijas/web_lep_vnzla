"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { Logo } from "@/components/Logo";
import type { Resultado } from "@/lib/resultado";

type AccionLogin = (prev: Resultado | null, datos: FormData) => Promise<Resultado>;

export interface PantallaLoginProps {
  accion: AccionLogin;
  variante: "equipo" | "interno";
  etiquetaPanel: string;
  tituloPanel: string;
  descripcionPanel: string;
  puntosPanel: readonly string[];
  antetituloForm: string;
  tituloForm: string;
  descripcionForm: string;
  placeholderUsuario: string;
  placeholderClave: string;
  ayudaInferior?: string;
  mostrarVolverInicio?: boolean;
  alertaSuperior?: string;
}

function IconoOjo({ abierto }: { abierto: boolean }) {
  if (abierto) {
    return (
      <svg
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-10-8-10-8a19.77 19.77 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 10 8 10 8a19.5 19.5 0 0 1-2.16 3.19" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function PantallaLogin({
  accion,
  variante,
  etiquetaPanel,
  tituloPanel,
  descripcionPanel,
  puntosPanel,
  antetituloForm,
  tituloForm,
  descripcionForm,
  placeholderUsuario,
  placeholderClave,
  ayudaInferior,
  mostrarVolverInicio = false,
  alertaSuperior,
}: PantallaLoginProps) {
  const [res, setRes] = useState<Resultado | null>(null);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [verClave, setVerClave] = useState(false);
  const [pendiente, empezar] = useTransition();

  const gradientePanel =
    variante === "equipo"
      ? "from-[#091530] via-[#16296e] to-[#1e45ae]"
      : "from-[#071026] via-[#0f2147] to-[#16296e]";

  const mensajeError = errorLocal ?? (res && !res.ok ? (res.mensaje ?? "No se pudo iniciar sesión.") : null);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const usuario = String(datos.get("usuario") ?? "").trim();
    const clave = String(datos.get("clave") ?? "");
    if (!usuario || !clave) {
      setRes(null);
      setErrorLocal("Escribe tu usuario y tu clave.");
      return;
    }
    setErrorLocal(null);
    empezar(async () => {
      const r = await accion(res, datos);
      setRes(r);
    });
  }

  return (
    <main className="grid min-h-dvh bg-[#f2f4f9] lg:grid-cols-[1.05fr_1fr]">
      {/* Panel izquierdo de marca */}
      <section
        className={`relative flex flex-col justify-between overflow-hidden bg-gradient-to-br ${gradientePanel} p-8 text-white sm:p-12`}
      >
        <svg
          aria-hidden
          viewBox="0 0 600 800"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2"
        >
          <rect x="60" y="60" width="480" height="680" rx="16" />
          <line x1="60" y1="400" x2="540" y2="400" stroke="#c3e72e" strokeWidth="3" />
          <line x1="60" y1="200" x2="540" y2="200" />
          <line x1="60" y1="600" x2="540" y2="600" />
          <line x1="300" y1="200" x2="300" y2="600" />
        </svg>
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -bottom-24 size-80 rounded-full bg-[#c3e72e]/15 blur-3xl"
        />

        <div className="relative z-10 flex items-center gap-4">
          <Link href="/" className="shrink-0">
            <Logo color="blanco" className="h-11 w-auto sm:h-12" />
          </Link>
          <span aria-hidden className="h-8 w-[3px] rounded-full bg-[#c3e72e]" />
          <p className="text-[11px] font-black leading-tight tracking-[0.18em] text-white/80 uppercase">
            Temporada
            <br />
            2027
          </p>
        </div>

        <div className="relative z-10 my-10 max-w-md lg:my-0">
          <p className="text-xs font-black tracking-[0.22em] text-[#c3e72e] uppercase">
            {etiquetaPanel}
          </p>
          <h2 className="mt-3 text-3xl font-black leading-[1.08] uppercase sm:text-4xl">
            {tituloPanel}
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-white/75 sm:text-base">
            {descripcionPanel}
          </p>

          <ul className="mt-8 space-y-3 text-sm font-semibold text-white/90">
            {puntosPanel.map((punto) => (
              <li key={punto} className="flex items-center gap-3">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#c3e72e]" aria-hidden />
                {punto}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-xs font-semibold text-white/50">
          Liga Empresarial de Pádel de Venezuela · Avalada por FVP
        </p>
      </section>

      {/* Panel derecho de formulario */}
      <section className="flex flex-col items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-[0_12px_40px_-18px_rgba(15,33,71,0.22)] sm:p-9">
          <p className="text-[11px] font-black tracking-[0.2em] text-[#a8cc12] uppercase">
            {antetituloForm}
          </p>
          <h1 className="mt-1.5 text-2xl font-black text-[#16296e]">
            {tituloForm}
          </h1>
          <p className="mt-1.5 text-sm text-[#5b677c]">
            {descripcionForm}
          </p>

          {alertaSuperior && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-[#c62828]"
            >
              {alertaSuperior}
            </p>
          )}

          <form noValidate onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-usuario"
                className="mb-1.5 block text-xs font-black tracking-wide text-[#16296e] uppercase"
              >
                Usuario
              </label>
              <input
                id="login-usuario"
                name="usuario"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                required
                placeholder={placeholderUsuario}
                aria-invalid={Boolean(mensajeError)}
                className="h-12 w-full rounded-xl border border-slate-300 bg-[#f8fafc] px-3.5 text-sm font-semibold text-[#0f2147] outline-none transition focus:border-[#1e45ae] focus:bg-white focus:ring-2 focus:ring-[#1e45ae]/15"
              />
            </div>

            <div>
              <label
                htmlFor="login-clave"
                className="mb-1.5 block text-xs font-black tracking-wide text-[#16296e] uppercase"
              >
                Clave
              </label>
              <div className="relative">
                <input
                  id="login-clave"
                  name="clave"
                  type={verClave ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder={placeholderClave}
                  aria-invalid={Boolean(mensajeError)}
                  className="h-12 w-full rounded-xl border border-slate-300 bg-[#f8fafc] px-3.5 pr-11 text-sm font-semibold text-[#0f2147] outline-none transition focus:border-[#1e45ae] focus:bg-white focus:ring-2 focus:ring-[#1e45ae]/15"
                />
                <button
                  type="button"
                  onClick={() => setVerClave((v) => !v)}
                  aria-label={verClave ? "Ocultar clave" : "Mostrar clave"}
                  className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-[#16296e]"
                >
                  <IconoOjo abierto={verClave} />
                </button>
              </div>
            </div>

            {mensajeError && (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-[#c62828]"
              >
                {mensajeError}
              </p>
            )}

            <button
              type="submit"
              disabled={pendiente}
              className="mt-2 h-12 w-full cursor-pointer rounded-xl bg-[#c3e72e] text-sm font-black tracking-[0.08em] text-[#0f2147] uppercase shadow-sm transition hover:bg-[#d2f542] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendiente ? "Entrando…" : "Entrar"}
            </button>
          </form>

          {ayudaInferior && (
            <p className="mt-5 text-center text-xs text-[#64748b]">
              {ayudaInferior}
            </p>
          )}

          {mostrarVolverInicio && (
            <p className="mt-4 border-t border-slate-100 pt-4 text-center text-sm">
              <Link href="/" className="font-bold text-[#1e45ae] hover:underline">
                ← Volver al inicio
              </Link>
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
