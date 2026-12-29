"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/admin/ToastProvider";
import type { OpcionHorario } from "@/lib/jornadas/formato-torneo";
import { editarSeriePublicadaAction } from "@/server/actions/admin/armar-torneo";
import type { PartidoHorarioCaracas } from "./HorariosGrillaCaracasView";

export interface EquipoOpcionCategoria {
  id: number;
  nombre: string;
}

export function ModalEditarSeriePublicada({
  serie,
  numerosJornada,
  opcionesHorario,
  totalCanchas,
  equiposCategoria,
  onCerrar,
}: {
  serie: PartidoHorarioCaracas;
  numerosJornada: number[];
  opcionesHorario: OpcionHorario[];
  totalCanchas: number;
  equiposCategoria: EquipoOpcionCategoria[];
  onCerrar: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [ocupado, iniciar] = useTransition();

  const [jornada, setJornada] = useState(String(serie.jornada));
  const [hora, setHora] = useState(serie.hora ?? "");
  const [cancha, setCancha] = useState(serie.cancha ?? "");
  const [localId, setLocalId] = useState(serie.localId ? String(serie.localId) : "");
  const [visitanteId, setVisitanteId] = useState(
    serie.visitanteId ? String(serie.visitanteId) : "",
  );
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);

  const jornadasOpciones = [
    ...new Set([...numerosJornada, Math.max(...numerosJornada, serie.jornada) + 1]),
  ].sort((a, b) => a - b);

  const canchasOpciones = Array.from({ length: Math.max(1, totalCanchas) }, (_, i) =>
    String(i + 1),
  );

  const tieneResultados = serie.duelos.some(
    (d) => d.situacion === "JUGADO" || d.situacion === "WO",
  );

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    iniciar(async () => {
      const r = await editarSeriePublicadaAction({
        partidoBaseId: serie.id,
        jornada: Number(jornada),
        hora: hora || null,
        cancha: cancha || null,
        localId: localId ? Number(localId) : null,
        visitanteId: visitanteId ? Number(visitanteId) : null,
        motivo,
      });
      if (!r.ok) {
        setError(r.mensaje ?? "No se pudo actualizar la serie.");
        return;
      }
      toast.ok(r.mensaje ?? "Serie actualizada.");
      onCerrar();
      router.refresh();
    });
  }

  const label = "block text-xs font-extrabold uppercase tracking-wide text-[#0f2147]";
  const input =
    "mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-semibold text-[#0f2147] outline-none focus:border-[#1e45ae]";

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end justify-center bg-[rgba(9,21,48,0.56)] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-editar-serie"
    >
      <form
        onSubmit={enviar}
        className="max-h-dvh w-full max-w-[520px] overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl"
      >
        <h2 id="titulo-editar-serie" className="text-lg font-extrabold text-[#0f2147]">
          Editar serie publicada
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          {serie.categoriaNombre} · Los resultados, sets y alineaciones ya cargados{" "}
          <strong>se conservan intactos</strong>. Todo cambio queda en el historial.
        </p>

        {tieneResultados && (
          <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">
            Esta serie ya tiene resultados cargados. Si cambias solo jornada, hora o cancha, los marcadores quedan exactamente iguales.
          </div>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className={label}>
            Jornada
            <select
              className={input}
              value={jornada}
              onChange={(e) => setJornada(e.target.value)}
            >
              {jornadasOpciones.map((j) => (
                <option key={j} value={j}>
                  Jornada {j}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Hora
            <select
              className={input}
              value={hora}
              onChange={(e) => setHora(e.target.value)}
            >
              <option value="">Sin hora</option>
              {opcionesHorario.map((h) => (
                <option key={h.value} value={h.value}>
                  {h.label}
                </option>
              ))}
              {hora && !opcionesHorario.some((h) => h.value === hora) && (
                <option value={hora}>{hora}</option>
              )}
            </select>
          </label>
          <label className={label}>
            Cancha
            <select
              className={input}
              value={cancha}
              onChange={(e) => setCancha(e.target.value)}
            >
              <option value="">Sin cancha</option>
              {canchasOpciones.map((c) => (
                <option key={c} value={c}>
                  Cancha {c}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className={label}>
            Equipo local
            <select
              className={input}
              value={localId}
              onChange={(e) => setLocalId(e.target.value)}
            >
              <option value="">Por definir / regla</option>
              {equiposCategoria.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.nombre}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Equipo visitante
            <select
              className={input}
              value={visitanteId}
              onChange={(e) => setVisitanteId(e.target.value)}
            >
              <option value="">Por definir / regla</option>
              {equiposCategoria.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className={`${label} mt-3`}>
          Motivo del cambio *
          <input
            required
            className={input}
            placeholder="Ej. Ajuste por disponibilidad de sede o cambio de cancha"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
        </label>

        {error && (
          <p role="alert" className="mt-3 text-xs font-bold text-[#c81e1e]">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onCerrar}
            className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-[#0f2147] hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={ocupado}
            className="cursor-pointer rounded-lg bg-[#c3e72e] px-4 py-2 text-xs font-extrabold text-[#0f2147] disabled:opacity-50"
          >
            {ocupado ? "Guardando…" : "Guardar cambio"}
          </button>
        </div>
      </form>
    </div>
  );
}
