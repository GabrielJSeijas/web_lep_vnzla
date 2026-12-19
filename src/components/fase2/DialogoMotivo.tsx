"use client";

import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import type { Resultado } from "@/lib/resultado";
import { MensajeResultado } from "@/components/admin/FormAdmin";
import { PH } from "@/lib/placeholders";

type Tono = "contorno" | "peligro" | "principal";

const estilos: Record<Tono, string> = {
  contorno: "border-marino text-marino hover:bg-marino/5",
  peligro: "border-error text-error hover:bg-error/5",
  principal: "border-lima bg-lima text-marino hover:brightness-95",
};

/**
 * Botón que abre una ventana de confirmación y pide un motivo antes de ejecutar.
 * No decide nada: manda el motivo a la acción y muestra lo que responda el
 * servidor (el motivo mínimo, los permisos y las fases los valida el backend).
 */
export function DialogoMotivo({
  boton, titulo, descripcion, confirmar, tono = "contorno", casilla, ayudaMotivo, ejecutar, className = "", children,
}: {
  boton: string;
  titulo: string;
  descripcion: ReactNode;
  confirmar: string;
  tono?: Tono;
  /** Casilla extra de confirmación explícita (por ejemplo, al finalizar una edición). */
  casilla?: string;
  ayudaMotivo?: string;
  ejecutar: (motivo: string) => Promise<Resultado>;
  className?: string;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [motivo, setMotivo] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [res, setRes] = useState<Resultado | null>(null);
  const [resFuera, setResFuera] = useState<Resultado | null>(null);
  const [pendiente, empezar] = useTransition();
  const errorMotivo = res && !res.ok ? res.errores?.motivo : undefined;
  const falta = !motivo.trim() ? "Escribe el motivo para continuar" : casilla && !acepta ? "Marca la casilla para confirmar" : null;
  const [intento, setIntento] = useState(false);

  function abrir() {
    setRes(null); setResFuera(null); setIntento(false);
    ref.current?.showModal();
  }
  function enviar() {
    setIntento(true);
    if (falta) return;
    empezar(async () => {
      const r = await ejecutar(motivo.trim());
      if (r.ok) {
        ref.current?.close();
        setMotivo(""); setAcepta(false); setRes(null); setResFuera(r);
      } else setRes(r);
    });
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" onClick={abrir} className={`t-boton min-h-11 rounded-lg border-2 px-4 text-[13px] ${estilos[tono]} ${className}`}>
        {boton}
      </button>
      {resFuera && <MensajeResultado res={resFuera} />}
      <dialog
        ref={ref}
        aria-labelledby={`${id}-titulo`}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl bg-blanco p-0 text-texto shadow-[0_20px_60px_rgb(22_41_110/0.35)] backdrop:bg-marino/60"
      >
        <div className="flex flex-col gap-4 p-6">
          <h2 id={`${id}-titulo`} className="text-xl font-extrabold text-marino">{titulo}</h2>
          <div className="text-sm">{descripcion}</div>
          {children}
          <div>
            <label htmlFor={`${id}-motivo`} className="mb-1.5 block text-sm font-bold">Motivo</label>
            <textarea
              id={`${id}-motivo`}
              rows={3}
              autoFocus
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder={PH.motivo}
              aria-invalid={errorMotivo || (intento && !motivo.trim()) ? true : undefined}
              aria-describedby={`${id}-motivo-ayuda`}
              className="w-full rounded-lg border border-marino/15 bg-blanco px-4 py-3 text-base text-marino placeholder:text-texto/50 aria-invalid:border-error"
            />
            <p id={`${id}-motivo-ayuda`} className={`mt-1.5 text-[13px] ${errorMotivo || (intento && !motivo.trim()) ? "font-semibold text-error" : "text-texto/80"}`}>
              {errorMotivo ?? (intento && !motivo.trim() ? "Escribe el motivo para continuar" : (ayudaMotivo ?? "Queda guardado en el historial con tu usuario y la fecha."))}
            </p>
          </div>
          {casilla && (
            <label className="flex cursor-pointer items-start gap-3 text-sm font-semibold">
              <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} aria-invalid={intento && !acepta ? true : undefined} className="mt-1 size-4 shrink-0 accent-real" />
              {casilla}
            </label>
          )}
          {intento && casilla && !acepta && motivo.trim() && <p className="text-[13px] font-semibold text-error">Marca la casilla para confirmar</p>}
          {res && !res.ok && <MensajeResultado res={{ ...res, errores: undefined }} />}
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => ref.current?.close()} className="t-boton min-h-11 rounded-lg border-2 border-marino px-4 text-[13px] text-marino hover:bg-marino/5">
              Cancelar
            </button>
            <button type="button" disabled={pendiente} onClick={enviar} className={`t-boton min-h-11 rounded-lg border-2 px-4 text-[13px] disabled:opacity-60 ${estilos[tono === "contorno" ? "principal" : tono]}`}>
              {pendiente ? "…" : confirmar}
            </button>
          </div>
        </div>
      </dialog>
    </span>
  );
}
