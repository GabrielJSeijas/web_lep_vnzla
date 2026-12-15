import Link from "next/link";
import type { ReactNode } from "react";

export const Titulo = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => (
  <header className="mb-6">
    <h1 className="text-2xl font-extrabold text-marino md:text-3xl">{children}</h1>
    {sub && <p className="mt-1 text-sm text-texto">{sub}</p>}
  </header>
);

export const Tarjeta = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <section className={`rounded-2xl bg-blanco p-5 shadow-[0_6px_24px_rgb(22_41_110/0.08)] ${className}`}>{children}</section>
);

export const Subtitulo = ({ children }: { children: ReactNode }) => (
  <h2 className="mb-3 text-lg font-extrabold text-marino">{children}</h2>
);

export const Etiqueta = ({ children, tono = "gris" }: { children: ReactNode; tono?: "gris" | "lima" | "error" | "real" }) => {
  const c = {
    gris: "bg-gris text-marino",
    lima: "bg-lima text-marino",
    error: "bg-error/10 text-error",
    real: "bg-real text-blanco",
  }[tono];
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${c}`}>{children}</span>;
};

export const Vacio = ({ children }: { children: ReactNode }) => (
  <p className="rounded-lg bg-gris p-4 text-sm text-texto">{children}</p>
);

export function Enlace({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-bold text-real underline underline-offset-2">
      {children}
    </Link>
  );
}

/** Rejilla de filtros por GET: se manda con un <form method="get"> normal. */
export const estiloFiltro = "min-h-11 rounded-lg border border-marino/15 bg-blanco px-3 text-sm text-marino";

export const fechaCorta = (d: Date | null) =>
  d ? new Intl.DateTimeFormat("es-VE", { day: "numeric", month: "short", timeZone: "UTC" }).format(d) : "—";
