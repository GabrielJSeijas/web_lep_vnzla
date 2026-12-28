import Link from "next/link";
import type { ReactNode } from "react";
import { IconoAlerta, IconoCandado } from "./Iconos";

/* ── Exports heredados (compatibilidad total con pantallas existentes) ── */

export const Titulo = ({
  children,
  sub,
}: {
  children: ReactNode;
  sub?: ReactNode;
}) => (
  <header className="mb-6">
    <h1
      className="text-2xl font-extrabold md:text-3xl"
      style={{ color: "var(--lep-navy, #0f2147)" }}
    >
      {children}
    </h1>
    {sub && (
      <p
        className="mt-1 text-sm"
        style={{ color: "var(--lep-text-muted, #5b677c)" }}
      >
        {sub}
      </p>
    )}
  </header>
);

export const Tarjeta = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => (
  <section
    className={`rounded-2xl border p-5 ${className}`}
    style={{
      background: "var(--lep-surface, #ffffff)",
      borderColor: "var(--lep-border, #e2e8f0)",
    }}
  >
    {children}
  </section>
);

export const Subtitulo = ({ children }: { children: ReactNode }) => (
  <h2
    className="mb-3 text-lg font-extrabold"
    style={{ color: "var(--lep-navy, #0f2147)" }}
  >
    {children}
  </h2>
);

export const Etiqueta = ({
  children,
  tono = "gris",
}: {
  children: ReactNode;
  tono?: "gris" | "lima" | "error" | "real";
}) => {
  const mapa = {
    gris: {
      background: "#eef2f6",
      color: "var(--lep-text-muted, #5b677c)",
      border: "1px solid var(--lep-border, #e2e8f0)",
    },
    lima: {
      background: "var(--lep-lime, #c4f200)",
      color: "var(--lep-navy, #0f2147)",
      border: "1px solid var(--lep-lime, #c4f200)",
    },
    error: {
      background: "var(--lep-danger-bg, #fef2f2)",
      color: "var(--lep-danger, #c81e1e)",
      border: "1px solid var(--lep-danger-border, #f5c2c2)",
    },
    real: {
      background: "var(--lep-navy, #0f2147)",
      color: "#ffffff",
      border: "1px solid var(--lep-navy, #0f2147)",
    },
  }[tono];

  return (
    <span
      className="inline-block rounded-full px-3 py-1 text-[11px] font-bold"
      style={mapa}
    >
      {children}
    </span>
  );
};

export const Vacio = ({ children }: { children: ReactNode }) => (
  <p
    className="rounded-lg border border-dashed p-4 text-sm"
    style={{
      background: "var(--lep-surface-muted, #f8fafc)",
      borderColor: "var(--lep-border-strong, #cbd5e1)",
      color: "var(--lep-text-muted, #5b677c)",
    }}
  >
    {children}
  </p>
);

export function Enlace({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="font-bold underline underline-offset-2"
      style={{ color: "var(--lep-navy, #0f2147)" }}
    >
      {children}
    </Link>
  );
}

/** Rejilla de filtros por GET: se manda con un <form method="get"> normal. */
export const estiloFiltro =
  "min-h-11 rounded-lg border border-[#cbd5e1] bg-white px-3 text-sm text-[#0f2147]";

export const fechaCorta = (d: Date | null) =>
  d
    ? new Intl.DateTimeFormat("es-VE", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }).format(d)
    : "—";

/* ── Primitivas oficiales W-18 (paleta sobria LEP, sin arcoíris) ── */

export function CategoryChip({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-[6px] border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${className}`}
      style={{
        background: "#f1f5f9",
        borderColor: "var(--lep-border, #e2e8f0)",
        color: "var(--lep-navy, #0f2147)",
      }}
    >
      {children}
    </span>
  );
}

export type StatusTono = "activo" | "neutro" | "borrador" | "alerta";

export function StatusBadge({
  children,
  tono = "neutro",
  className = "",
}: {
  children: ReactNode;
  tono?: StatusTono;
  className?: string;
}) {
  const estilos: Record<
    StatusTono,
    { bg: string; color: string; border: string; dashed?: boolean }
  > = {
    activo: {
      bg: "var(--lep-lime, #c4f200)",
      color: "var(--lep-navy, #0f2147)",
      border: "var(--lep-lime, #c4f200)",
    },
    neutro: {
      bg: "#eef2f6",
      color: "var(--lep-text-muted, #5b677c)",
      border: "var(--lep-border, #e2e8f0)",
    },
    borrador: {
      bg: "var(--lep-surface, #ffffff)",
      color: "var(--lep-text-muted, #5b677c)",
      border: "var(--lep-border-strong, #cbd5e1)",
      dashed: true,
    },
    alerta: {
      bg: "var(--lep-danger-bg, #fef2f2)",
      color: "var(--lep-danger, #c81e1e)",
      border: "var(--lep-danger-border, #f5c2c2)",
    },
  };
  const s = estilos[tono];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.04em] whitespace-nowrap ${
        s.dashed ? "border border-dashed" : "border"
      } ${className}`}
      style={{
        background: s.bg,
        color: s.color,
        borderColor: s.border,
      }}
    >
      {children}
    </span>
  );
}

export function RoleBadge({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-[5px] border px-2 py-0.5 font-mono text-[11px] font-extrabold whitespace-nowrap ${className}`}
      style={{
        background: "#f1f5f9",
        borderColor: "var(--lep-border, #e2e8f0)",
        color: "var(--lep-navy, #0f2147)",
      }}
    >
      {children}
    </span>
  );
}

export function ProtectedBanner({
  variante = "finalizada",
  children,
  acciones,
}: {
  variante?: "finalizada" | "archivada";
  children: ReactNode;
  acciones?: ReactNode;
}) {
  const esArchivada = variante === "archivada";
  return (
    <div
      role="status"
      className="flex min-h-[40px] w-full flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-[12px] font-bold sm:px-6"
      style={{
        background: esArchivada
          ? "var(--lep-danger-bg, #fef2f2)"
          : "#eef2f6",
        borderBottomColor: esArchivada
          ? "var(--lep-danger-border, #f5c2c2)"
          : "var(--lep-border-strong, #cbd5e1)",
        color: esArchivada
          ? "var(--lep-danger, #c81e1e)"
          : "var(--lep-navy, #0f2147)",
      }}
    >
      <div className="flex items-center gap-2">
        {esArchivada ? (
          <IconoAlerta size={15} className="shrink-0" />
        ) : (
          <IconoCandado size={15} className="shrink-0" />
        )}
        <span>{children}</span>
      </div>
      {acciones && <div className="flex items-center gap-2">{acciones}</div>}
    </div>
  );
}

export function EmptyState({
  icono,
  titulo,
  descripcion,
  accionPrincipal,
  accionSecundaria,
}: {
  icono?: ReactNode;
  titulo: string;
  descripcion: string;
  accionPrincipal?: ReactNode;
  accionSecundaria?: ReactNode;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 rounded-[14px] border border-dashed px-6 py-10 text-center"
      style={{
        background: "var(--lep-surface, #ffffff)",
        borderColor: "var(--lep-border-strong, #cbd5e1)",
      }}
    >
      {icono && (
        <div
          className="flex h-11 w-11 items-center justify-center rounded-[10px] border"
          style={{
            background: "var(--lep-surface-muted, #f8fafc)",
            borderColor: "var(--lep-border, #e2e8f0)",
            color: "var(--lep-navy, #0f2147)",
          }}
        >
          {icono}
        </div>
      )}
      <h3
        className="text-[16px] font-extrabold"
        style={{ color: "var(--lep-navy, #0f2147)" }}
      >
        {titulo}
      </h3>
      <p
        className="max-w-[420px] text-[13px]"
        style={{ color: "var(--lep-text-muted, #5b677c)" }}
      >
        {descripcion}
      </p>
      {(accionPrincipal || accionSecundaria) && (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
          {accionPrincipal}
          {accionSecundaria}
        </div>
      )}
    </div>
  );
}

/* ── Skeletons por geometría de pantalla ── */

function SkelBlock({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-[8px] bg-[#e2e8f0] ${className}`}
      aria-hidden="true"
    />
  );
}

export function SkeletonKPI() {
  return (
    <div className="flex flex-col gap-4">
      <SkelBlock className="h-28 w-full rounded-[14px]" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SkelBlock className="h-24 rounded-[12px]" />
        <SkelBlock className="h-24 rounded-[12px]" />
        <SkelBlock className="h-24 rounded-[12px]" />
        <SkelBlock className="h-24 rounded-[12px]" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <SkelBlock className="h-56 rounded-[14px]" />
        <SkelBlock className="h-56 rounded-[14px]" />
      </div>
    </div>
  );
}

export function SkeletonMasterDetail() {
  return (
    <div className="grid min-h-[520px] gap-4 lg:grid-cols-[320px_1fr]">
      <div className="flex flex-col gap-2.5">
        <SkelBlock className="h-10 w-full" />
        <SkelBlock className="h-20 w-full rounded-[12px]" />
        <SkelBlock className="h-20 w-full rounded-[12px]" />
        <SkelBlock className="h-20 w-full rounded-[12px]" />
      </div>
      <div className="flex flex-col gap-3">
        <SkelBlock className="h-24 w-full rounded-[12px]" />
        <SkelBlock className="h-64 w-full rounded-[12px]" />
      </div>
    </div>
  );
}

export function SkeletonMatriz() {
  return (
    <div className="flex flex-col gap-3">
      <SkelBlock className="h-11 w-full" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SkelBlock className="h-44 rounded-[12px]" />
        <SkelBlock className="h-44 rounded-[12px]" />
        <SkelBlock className="h-44 rounded-[12px]" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SkelBlock className="h-44 rounded-[12px]" />
        <SkelBlock className="h-44 rounded-[12px]" />
        <SkelBlock className="h-44 rounded-[12px]" />
      </div>
    </div>
  );
}

export function SkeletonTabla({ filas = 5 }: { filas?: number }) {
  return (
    <div className="flex flex-col gap-2">
      <SkelBlock className="h-10 w-full" />
      {Array.from({ length: filas }).map((_, i) => (
        <SkelBlock key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}

export function SkeletonCards({ cantidad = 3 }: { cantidad?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: cantidad }).map((_, i) => (
        <SkelBlock key={i} className="h-48 rounded-[14px]" />
      ))}
    </div>
  );
}