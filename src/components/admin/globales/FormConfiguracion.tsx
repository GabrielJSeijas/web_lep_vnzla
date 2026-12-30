"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { guardarMinJugadoresParaAprobar } from "@/server/actions/admin/configuracion";
import { BOTON_LIMA, INPUT } from "../preinscripciones/piezas";
import { useToast } from "../ToastProvider";
import { useUnsavedChanges } from "../UnsavedChangesProvider";

/**
 * Mínimo de jugadores para aprobar una inscripción. El botón solo se habilita si hay cambios.
 */
export function FormConfiguracion({
  minimoGuardado,
  minimoDisponible,
  ultimoCambio,
}: {
  minimoGuardado: number;
  minimoDisponible: boolean;
  ultimoCambio: string | null;
}) {
  const [minimo, setMinimo] = useState(String(minimoGuardado));
  const [pendiente, empezar] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const { setHasUnsavedChanges } = useUnsavedChanges();

  const sucio = minimoDisponible && minimo !== String(minimoGuardado);
  const minimoInvalido = minimo !== "" && !/^\d{1,2}$/.test(minimo);

  useEffect(() => {
    setHasUnsavedChanges(sucio);
    return () => setHasUnsavedChanges(false);
  }, [sucio, setHasUnsavedChanges]);

  function guardar() {
    if (minimoInvalido || minimo === "") return toast.error("El mínimo es un número entero desde 0.");
    empezar(async () => {
      const rMin = await guardarMinJugadoresParaAprobar(Number(minimo));
      if (!rMin.ok) return toast.error(rMin.mensaje ?? "No pudimos guardar el mínimo de jugadores.");
      toast.ok("Configuración guardada.");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <label htmlFor="min-jugadores" className="mb-1 block text-lg font-extrabold text-[var(--lep-navy)]">
          Mínimo de jugadores para aprobar una inscripción
        </label>
        <p className="mb-2 text-sm text-[var(--lep-text-muted)]">
          Con 0 se puede aprobar sin jugadores aprobados. No cambia las inscripciones ya aprobadas.
        </p>
        <input
          id="min-jugadores"
          inputMode="numeric"
          maxLength={2}
          value={minimo}
          disabled={!minimoDisponible}
          onChange={(e) => setMinimo(e.target.value.replace(/\D/g, ""))}
          className={`${INPUT} max-w-32`}
          aria-describedby="min-ayuda"
        />
        <p id="min-ayuda" className="mt-1 text-xs text-[var(--lep-text-muted)]">
          {minimoDisponible
            ? "Número entero desde 0."
            : "Disponible cuando el backend lo integre. Mientras tanto no se exige mínimo."}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--lep-border)] pt-4">
        <p className="text-xs text-[var(--lep-text-muted)]">
          {ultimoCambio ? `Última modificación: ${ultimoCambio}.` : "Aún sin cambios guardados."}
        </p>
        <button
          type="button"
          disabled={!sucio || pendiente || minimoInvalido}
          onClick={guardar}
          className={BOTON_LIMA}
        >
          {pendiente ? "Guardando…" : "Guardar configuración"}
        </button>
      </div>
    </div>
  );
}
