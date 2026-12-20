"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUnsavedChanges } from "@/components/admin/UnsavedChangesProvider";
import {
  rutaEliminatorias,
  rutaGrilla,
  rutaGrupos,
  rutaTablas,
} from "@/lib/admin/rutas";

export type EtapaTorneo = "grupos" | "horarios" | "tablas" | "eliminatorias";

export interface TorneoTabsProps {
  activa: EtapaTorneo;
  edicionId?: number;
  categoriaId?: number;
  /** Permite mostrar un punto/marca discreta si una etapa tiene pendientes. */
  alertas?: Partial<Record<EtapaTorneo, boolean>>;
  className?: string;
}

export function TorneoTabs({
  activa,
  edicionId,
  categoriaId,
  alertas,
  className = "",
}: TorneoTabsProps) {
  const router = useRouter();
  const { confirmIfDirty } = useUnsavedChanges();

  const tabs: {
    id: EtapaTorneo;
    num: number;
    label: string;
    labelMovil: string;
    href: string;
  }[] = [
    {
      id: "grupos",
      num: 1,
      label: "Grupos y cruces",
      labelMovil: "Grupos",
      href: rutaGrupos(edicionId),
    },
    {
      id: "horarios",
      num: 2,
      label: "Grilla y resultados",
      labelMovil: "Grilla",
      href: rutaGrilla({ edicion: edicionId, cat: categoriaId }),
    },
    {
      id: "tablas",
      num: 3,
      label: "Tablas de posiciones",
      labelMovil: "Tablas",
      href: rutaTablas({ edicion: edicionId, cat: categoriaId }),
    },
    {
      id: "eliminatorias",
      num: 4,
      label: "Eliminatorias",
      labelMovil: "Elim.",
      href: rutaEliminatorias({ edicion: edicionId, cat: categoriaId }),
    },
  ];

  return (
    <nav
      aria-label="Etapas del torneo"
      className={`flex min-h-[42px] w-full items-end justify-between gap-0.5 overflow-x-auto border-b px-1.5 sm:justify-start sm:gap-2 sm:px-6 ${className}`}
      style={{
        background: "var(--lep-surface, #ffffff)",
        borderBottomColor: "var(--lep-border, #e2e8f0)",
      }}
    >
      {tabs.map((tab) => {
        const esActiva = tab.id === activa;
        const tieneAlerta = Boolean(alertas?.[tab.id]);

        return (
          <Link
            key={tab.id}
            href={tab.href}
            aria-current={esActiva ? "page" : undefined}
            onClick={(e) => {
              if (esActiva) return;
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                return;
              }
              e.preventDefault();
              confirmIfDirty(() => {
                router.push(tab.href);
              });
            }}
            className={`inline-flex min-h-[40px] flex-1 shrink-0 items-center justify-center gap-1 border-b-[3px] px-1.5 text-[11.5px] font-bold whitespace-nowrap transition-colors sm:flex-none sm:justify-start sm:gap-2 sm:px-3.5 sm:text-[12.5px] ${
              esActiva ? "" : "hover:text-[#0f2147]"
            }`}
            style={{
              color: esActiva
                ? "var(--lep-navy, #0f2147)"
                : "var(--lep-text-muted, #5b677c)",
              borderBottomColor: esActiva
                ? "var(--lep-navy, #0f2147)"
                : "transparent",
            }}
          >
            <span
              className="hidden h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full border text-[10.5px] font-extrabold sm:inline-flex"
              style={
                esActiva
                  ? {
                      background: "var(--lep-navy, #0f2147)",
                      borderColor: "var(--lep-navy, #0f2147)",
                      color: "var(--lep-lime, #c4f200)",
                    }
                  : {
                      background: "var(--lep-surface-muted, #f8fafc)",
                      borderColor: "var(--lep-border, #e2e8f0)",
                      color: "var(--lep-text-muted, #5b677c)",
                    }
              }
            >
              {tab.num}
            </span>
            <span className="hidden sm:inline">{tab.label}</span>
            <span className="sm:hidden">
              {tab.num}. {tab.labelMovil}
            </span>
            {tieneAlerta && (
              <span
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-black text-white"
                style={{ background: "var(--lep-danger, #c81e1e)" }}
                aria-label="Con alertas"
              >
                !
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
