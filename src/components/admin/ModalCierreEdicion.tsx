"use client";

import { useEffect, useId, useRef, useState } from "react";
import { frasePara, puedeConfirmarCierre, type ResumenCierre } from "@/lib/fase3/contratos";
import { resumenDeCierre } from "@/server/actions/admin/fase3";
import { IconoAlerta } from "./Iconos";

const BOTON = "min-h-11 rounded-lg px-4 text-sm font-extrabold";

/**
 * Cierre de edición: muestra lo que lo impide (bloqueos), lo que solo avisa, y pide escribir
 * la frase de confirmación. El motivo es obligatorio. El permiso lo valida el servidor.
 */
export function ModalCierreEdicion({
  abierto, edicionId, ciudad, cargando, onCancelar, onConfirmar,
}: {
  abierto: boolean; edicionId: number; ciudad: string; cargando: boolean;
  onCancelar: () => void; onConfirmar: (motivo: string) => void;
}) {
  if (!abierto) return null;
  return <Interior edicionId={edicionId} ciudad={ciudad} cargando={cargando} onCancelar={onCancelar} onConfirmar={onConfirmar} />;
}

function Interior({ edicionId, ciudad, cargando, onCancelar, onConfirmar }: Omit<Parameters<typeof ModalCierreEdicion>[0], "abierto">) {
  const [resumen, setResumen] = useState<ResumenCierre | null>(null);
  const [fallo, setFallo] = useState(false);
  const [frase, setFrase] = useState("");
  const [motivo, setMotivo] = useState("");
  const idTitulo = useId();
  const primero = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let vivo = true;
    resumenDeCierre(edicionId).then((r) => vivo && (r ? setResumen(r) : setFallo(true)), () => vivo && setFallo(true));
    return () => { vivo = false; };
  }, [edicionId]);
  useEffect(() => { if (resumen) primero.current?.focus(); }, [resumen]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === "Escape" && !cargando) onCancelar(); };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [cargando, onCancelar]);

  const bloqueos = resumen?.bloqueos ?? [];
  const listo = resumen !== null && puedeConfirmarCierre(bloqueos, frase, ciudad) && motivo.trim().length > 0 && !cargando;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4" style={{ background: "rgba(9, 21, 48, 0.56)" }}
      role="dialog" aria-modal="true" aria-labelledby={idTitulo}
      onClick={(e) => { if (e.target === e.currentTarget && !cargando) onCancelar(); }}>
      <div className="max-h-[92dvh] w-full max-w-[520px] overflow-y-auto rounded-t-2xl border bg-[var(--lep-surface)] sm:rounded-2xl" style={{ borderColor: "var(--lep-danger-border)" }}>
        <div className="flex items-start gap-2.5 border-b px-5 py-4" style={{ background: "var(--lep-danger-bg)", borderColor: "var(--lep-danger-border)" }}>
          <IconoAlerta size={18} className="mt-0.5 shrink-0" />
          <div>
            <h2 id={idTitulo} className="text-base font-extrabold text-[var(--lep-navy)]">Finalizar {ciudad}</h2>
            <p className="mt-1 text-sm text-[var(--lep-text-muted)]">
              Mesa técnica queda en solo lectura y no podrá corregir resultados. No se hace sola al cargar el último partido.
            </p>
          </div>
        </div>

        <div className="space-y-4 px-5 py-4">
          {!resumen && !fallo && <p role="status" className="text-sm text-[var(--lep-text-muted)]">Revisando la parada…</p>}
          {fallo && <p role="alert" className="text-sm font-bold text-[var(--lep-danger)]">No pudimos revisar la parada. Cierra e inténtalo de nuevo.</p>}

          {bloqueos.length > 0 && (
            <section aria-label="Lo que impide finalizar" className="rounded-lg border p-3" style={{ borderColor: "var(--lep-danger-border)", background: "var(--lep-danger-bg)" }}>
              <p className="text-sm font-extrabold text-[var(--lep-danger)]">No se puede finalizar todavía</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{bloqueos.map((b) => <li key={b.clave}>{b.texto}</li>)}</ul>
            </section>
          )}
          {resumen && resumen.avisos.length > 0 && (
            <section aria-label="Avisos" className="rounded-lg border p-3 text-sm" style={{ borderColor: "var(--lep-border-strong)", background: "var(--lep-surface-muted)" }}>
              <p className="font-extrabold text-[var(--lep-navy)]">Avisos (no impiden finalizar)</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-[var(--lep-text-muted)]">{resumen.avisos.map((a) => <li key={a.clave}>{a.texto}</li>)}</ul>
            </section>
          )}

          {resumen && (
            <>
              <label className="block">
                <span className="text-sm font-bold">Motivo (obligatorio)</span>
                <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} placeholder="Ej.: terminó la final y se cargaron todos los resultados"
                  className="mt-1 w-full rounded-lg border p-2 text-base" style={{ borderColor: "var(--lep-border-strong)" }} />
              </label>
              <label className="block">
                <span className="text-sm font-bold">Para confirmar, escribe <b className="font-extrabold">{frasePara(ciudad)}</b></span>
                <input ref={primero} value={frase} onChange={(e) => setFrase(e.target.value)} autoComplete="off" disabled={bloqueos.length > 0}
                  placeholder={frasePara(ciudad)} className="mt-1 min-h-11 w-full rounded-lg border px-3 text-base disabled:opacity-50" style={{ borderColor: "var(--lep-border-strong)" }} />
              </label>
            </>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t px-5 py-3" style={{ borderColor: "var(--lep-border)" }}>
          <button type="button" onClick={onCancelar} disabled={cargando} className={`${BOTON} border`} style={{ borderColor: "var(--lep-border-strong)" }}>Cancelar</button>
          <button type="button" onClick={() => onConfirmar(motivo.trim())} disabled={!listo} className={`${BOTON} text-white disabled:opacity-50`} style={{ background: "var(--lep-danger)" }}>
            {cargando ? "Finalizando…" : "Finalizar parada"}
          </button>
        </div>
      </div>
    </div>
  );
}
