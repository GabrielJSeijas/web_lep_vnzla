import Link from "next/link";

export type PestanaDef = { clave: string; etiqueta: string; href: string; contador?: number };

/** Pestañas como enlaces: la pestaña activa vive en la URL y se puede compartir. */
export function Pestanas({ items, activa, etiqueta }: { items: PestanaDef[]; activa: string; etiqueta: string }) {
  return (
    <nav aria-label={etiqueta} className="mb-5 flex gap-1 overflow-x-auto border-b border-[var(--lep-border)]">
      {items.map((p) => {
        const actual = p.clave === activa;
        return (
          <Link
            key={p.clave}
            href={p.href}
            aria-current={actual ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--lep-navy)] ${
              actual ? "border-[var(--lep-navy)] text-[var(--lep-navy)]" : "border-transparent text-[var(--lep-text-muted)] hover:text-[var(--lep-navy)]"
            }`}
          >
            {p.etiqueta}
            {p.contador !== undefined && (
              <span className="rounded-full bg-[var(--lep-surface-muted)] px-2 text-xs">{p.contador}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** Pestañas compartidas por Cifras y Configuración (W-17). */
export function AjustesTabs({ activa }: { activa: "cifras" | "configuracion" }) {
  return (
    <Pestanas
      etiqueta="Ajustes del sitio"
      activa={activa}
      items={[
        { clave: "cifras", etiqueta: "Cifras de portada", href: "/admin/cifras" },
        { clave: "configuracion", etiqueta: "Configuración global", href: "/admin/configuracion" },
      ]}
    />
  );
}
