"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { useToast } from "@/components/admin/ToastProvider";
import { StatusBadge } from "@/components/admin/ui";
import { etiquetaReglaPosicion } from "@/lib/jornadas/reglas-posicion";
import { asignarCanchaPartidoAction } from "@/server/actions/admin/armar-torneo";

export interface PartidoCanchaItem {
  id: number;
  categoriaNombre: string;
  grupo: string;
  jornada: number;
  hora: string | null;
  cancha: string | null;
  fase: "GRUPOS" | "ELIMINATORIA";
  etiqueta: string | null;
  localNombre: string | null;
  visitanteNombre: string | null;
  reglaLocal: string | null;
  reglaVisitante: string | null;
}

export function CanchasPorJornadaPanel({
  partidos,
  canchasSede,
  soloLectura,
}: {
  partidos: PartidoCanchaItem[];
  canchasSede: number;
  soloLectura: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [abierto, setAbierto] = useState(false);
  const [ocupado, iniciar] = useTransition();

  const jornadas = useMemo(
    () => [...new Set(partidos.map((p) => p.jornada))].sort((a, b) => a - b),
    [partidos],
  );
  const [jornadaSel, setJornadaSel] = useState<number>(jornadas[0] ?? 1);
  const [borradorCancha, setBorradorCancha] = useState<Record<number, string>>({});

  const visibles = useMemo(
    () => partidos.filter((p) => p.jornada === jornadaSel),
    [partidos, jornadaSel],
  );

  const sinCanchaTotal = useMemo(
    () => partidos.filter((p) => !p.cancha?.trim()).length,
    [partidos],
  );

  function guardarCancha(partidoId: number, valor: string) {
    iniciar(async () => {
      const r = await asignarCanchaPartidoAction({
        partidoId,
        cancha: valor.trim() || null,
      });
      if (r.ok) {
        toast.ok(r.mensaje ?? "Cancha guardada.");
        router.refresh();
      } else {
        toast.error(r.mensaje ?? "No se pudo asignar la cancha.");
      }
    });
  }

  if (partidos.length === 0) return null;

  return (
    <section
      className="mx-4 mt-3 overflow-hidden rounded-2xl border sm:mx-7"
      style={{
        background: "var(--lep-surface)",
        borderColor: "var(--lep-border)",
      }}
    >
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-[var(--lep-surface-muted)]"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-black text-[var(--lep-navy)]">
            Asignar canchas por jornada (Mesa técnica)
          </span>
          <StatusBadge tono={sinCanchaTotal > 0 ? "neutro" : "activo"}>
            {sinCanchaTotal > 0
              ? `${sinCanchaTotal} partido(s) sin cancha`
              : "Todas asignadas"}
          </StatusBadge>
        </div>
        <span className="text-xs font-bold text-[var(--lep-navy)] underline">
          {abierto ? "Ocultar" : "Abrir"}
        </span>
      </button>

      {abierto && (
        <div
          className="space-y-3 border-t p-4"
          style={{ borderTopColor: "var(--lep-border)" }}
        >
          <div className="flex flex-wrap gap-1.5">
            {jornadas.map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => setJornadaSel(j)}
                className="cursor-pointer rounded-full border px-3 py-1 text-xs font-bold"
                style={
                  j === jornadaSel
                    ? {
                        background: "var(--lep-navy)",
                        borderColor: "var(--lep-navy)",
                        color: "#fff",
                      }
                    : {
                        background: "var(--lep-surface-muted)",
                        borderColor: "var(--lep-border)",
                        color: "var(--lep-navy)",
                      }
                }
              >
                Jornada {j}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {visibles.map((p) => {
              const localLabel = p.localNombre ?? etiquetaReglaPosicion(p.reglaLocal);
              const visLabel = p.visitanteNombre ?? etiquetaReglaPosicion(p.reglaVisitante);
              const valorActual = borradorCancha[p.id] ?? p.cancha ?? "";

              return (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                  style={{
                    background: "var(--lep-surface-muted)",
                    borderColor: "var(--lep-border)",
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-black text-[var(--lep-navy)]">
                        {p.categoriaNombre}
                      </span>
                      <span className="text-[var(--lep-text-muted)]">
                        {p.fase === "ELIMINATORIA"
                          ? (p.etiqueta ?? "Eliminatoria")
                          : `Grupo ${p.grupo}`}
                      </span>
                      {p.hora && (
                        <span className="font-bold text-[var(--lep-navy)]">
                          · {p.hora}
                        </span>
                      )}
                    </div>
                    <p className="truncate font-semibold text-[var(--lep-navy)]">
                      {localLabel} <span className="text-[var(--lep-text-muted)]">vs</span>{" "}
                      {visLabel}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={`Cancha para ${localLabel} vs ${visLabel}`}
                      disabled={soloLectura || ocupado}
                      value={valorActual}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBorradorCancha((prev) => ({ ...prev, [p.id]: val }));
                        guardarCancha(p.id, val);
                      }}
                      className="rounded-md border bg-white px-2 py-1 text-xs font-bold text-[var(--lep-navy)] disabled:opacity-50"
                      style={{ borderColor: "var(--lep-border-strong)" }}
                    >
                      <option value="">Sin cancha</option>
                      {Array.from({ length: Math.max(4, canchasSede) }, (_, i) => String(i + 1)).map(
                        (num) => (
                          <option key={num} value={num}>
                            Cancha {num}
                          </option>
                        ),
                      )}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
