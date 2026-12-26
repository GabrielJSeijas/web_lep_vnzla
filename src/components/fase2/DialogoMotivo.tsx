"use client";

import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import type { Resultado } from "@/lib/resultado";
import { MensajeResultado } from "@/components/admin/FormAdmin";
import { PH } from "@/lib/placeholders";

type Tono = "contorno" | "peligro" | "principal";

const estilos: Record<Tono, string> = {
  contorno:
    "border-[#cbd5e1] bg-white text-[#0f2147] hover:bg-[#f8fafc]",
  peligro:
    "border-[#f5c2c2] bg-white text-[#c81e1e] hover:bg-[#fef2f2]",
  principal:
    "border-[#c4f200] bg-[#c4f200] text-[#0f2147] hover:brightness-95",
};

/**
 * Botón que abre una ventana de confirmación y pide un motivo antes de ejecutar.
 * Conserva exactamente el contrato existente y la validación del servidor.
 */
export function DialogoMotivo({
  boton,
  titulo,
  descripcion,
  confirmar,
  tono = "contorno",
  casilla,
  ayudaMotivo,
  ejecutar,
  className = "",
  children,
}: {
  boton: string;
  titulo: string;
  descripcion: ReactNode;
  confirmar: string;
  tono?: Tono;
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
  const falta = !motivo.trim()
    ? "Escribe el motivo para continuar"
    : casilla && !acepta
      ? "Marca la casilla para confirmar"
      : null;
  const [intento, setIntento] = useState(false);

  function abrir() {
    setRes(null);
    setResFuera(null);
    setIntento(false);
    ref.current?.showModal();
  }

  function enviar() {
    setIntento(true);
    if (falta) return;
    empezar(async () => {
      const r = await ejecutar(motivo.trim());
      if (r.ok) {
        ref.current?.close();
        setMotivo("");
        setAcepta(false);
        setRes(null);
        setResFuera(r);
      } else {
        setRes(r);
      }
    });
  }

  const esPeligro = tono === "peligro";

  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        onClick={abrir}
        className={`min-h-11 cursor-pointer rounded-[8px] border px-4 text-[12px] font-extrabold uppercase tracking-[0.03em] sm:min-h-9 ${estilos[tono]} ${className}`}
      >
        {boton}
      </button>
      {resFuera && <MensajeResultado res={resFuera} />}
      <dialog
        ref={ref}
        aria-labelledby={`${id}-titulo`}
        className={`m-auto w-[min(32rem,calc(100vw-2rem))] overflow-hidden rounded-[14px] border bg-white p-0 text-[#0f172a] shadow-[0_24px_60px_rgba(9,21,48,0.32)] backdrop:bg-[#091530]/60 ${
          esPeligro ? "border-[#f5c2c2]" : "border-[#e2e8f0]"
        }`}
      >
        <div
          className={`border-b px-6 py-4 ${
            esPeligro
              ? "border-[#f5c2c2] bg-[#fef2f2]"
              : "border-[#e2e8f0] bg-[#f8fafc]"
          }`}
        >
          <h2
            id={`${id}-titulo`}
            className={`text-[17px] font-extrabold ${
              esPeligro ? "text-[#c81e1e]" : "text-[#0f2147]"
            }`}
          >
            {titulo}
          </h2>
        </div>

        <div className="flex flex-col gap-4 px-6 py-5">
          <div className="text-[13px] text-[#0f172a]">{descripcion}</div>
          {children}
          <div>
            <label
              htmlFor={`${id}-motivo`}
              className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.05em] text-[#0f2147]"
            >
              Motivo (obligatorio)
            </label>
            <textarea
              id={`${id}-motivo`}
              rows={3}
              autoFocus
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder={PH.motivo}
              aria-invalid={
                errorMotivo || (intento && !motivo.trim()) ? true : undefined
              }
              aria-describedby={`${id}-motivo-ayuda`}
              className="w-full resize-none rounded-[8px] border border-[#cbd5e1] bg-white px-3.5 py-2.5 text-[13px] text-[#0f172a] placeholder:text-[#8592a6] aria-invalid:border-[#c81e1e]"
            />
            <p
              id={`${id}-motivo-ayuda`}
              className={`mt-1.5 text-[12px] ${
                errorMotivo || (intento && !motivo.trim())
                  ? "font-semibold text-[#c81e1e]"
                  : "text-[#5b677c]"
              }`}
            >
              {errorMotivo ??
                (intento && !motivo.trim()
                  ? "Escribe el motivo para continuar"
                  : (ayudaMotivo ??
                    "Queda guardado en el historial con tu usuario y la fecha."))}
            </p>
          </div>
          {casilla && (
            <label className="flex cursor-pointer items-start gap-2.5 text-[13px] font-semibold text-[#0f172a]">
              <input
                type="checkbox"
                checked={acepta}
                onChange={(e) => setAcepta(e.target.checked)}
                aria-invalid={intento && !acepta ? true : undefined}
                className="mt-0.5 size-4 shrink-0 accent-[#0f2147]"
              />
              {casilla}
            </label>
          )}
          {intento && casilla && !acepta && motivo.trim() && (
            <p className="text-[12px] font-semibold text-[#c81e1e]">
              Marca la casilla para confirmar
            </p>
          )}
          {res && !res.ok && (
            <MensajeResultado res={{ ...res, errores: undefined }} />
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 border-t border-[#e2e8f0] bg-[#f8fafc] px-6 py-3.5">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="min-h-11 cursor-pointer rounded-[8px] border border-[#cbd5e1] bg-white px-4 text-[12.5px] font-bold text-[#0f2147] hover:bg-[#f8fafc] sm:min-h-9"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={pendiente}
            onClick={enviar}
            className={`min-h-11 cursor-pointer rounded-[8px] border px-4 text-[12px] font-extrabold uppercase tracking-[0.03em] disabled:opacity-60 sm:min-h-9 ${
              estilos[tono === "contorno" ? "principal" : tono]
            }`}
          >
            {pendiente ? "…" : confirmar}
          </button>
        </div>
      </dialog>
    </span>
  );
}