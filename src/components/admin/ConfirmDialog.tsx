"use client";

import { useEffect, useState, type ReactNode } from "react";
import { IconoAlerta, IconoCerrar } from "./Iconos";

export type ConfirmDialogVariante =
  | "simple"
  | "motivo"
  | "bloqueo"
  | "cascada";

export interface ConfirmDialogProps {
  abierto: boolean;
  variante: ConfirmDialogVariante;
  titulo: string;
  descripcion?: ReactNode;
  detalles?: string[];
  nodosAfectados?: string[];
  etiquetaMotivo?: string;
  placeholderMotivo?: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  cargando?: boolean;
  riesgo?: boolean;
  onCancelar: () => void;
  onConfirmar?: (motivo: string) => void;
}

export function ConfirmDialog(props: ConfirmDialogProps) {
  if (!props.abierto) return null;
  return <ConfirmDialogInner {...props} />;
}

function ConfirmDialogInner({
  variante,
  titulo,
  descripcion,
  detalles,
  nodosAfectados,
  etiquetaMotivo = "Motivo (obligatorio)",
  placeholderMotivo = "Describe brevemente el motivo del cambio…",
  textoConfirmar,
  textoCancelar = "Cancelar",
  cargando = false,
  riesgo = false,
  onCancelar,
  onConfirmar,
}: ConfirmDialogProps) {
  const [motivo, setMotivo] = useState("");
  const requiereMotivo = variante === "motivo" || variante === "cascada";
  const esAlerta = riesgo || variante === "cascada" || variante === "bloqueo";
  const invalido = requiereMotivo && motivo.trim().length === 0;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !cargando) onCancelar();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cargando, onCancelar]);

  const labelConfirm =
    textoConfirmar ??
    (variante === "bloqueo"
      ? "Entendido"
      : variante === "cascada"
        ? "Reabrir llave desde esta ronda"
        : "Confirmar");

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-4"
      style={{ background: "rgba(9, 21, 48, 0.56)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lep-confirm-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !cargando) onCancelar();
      }}
    >
      <div
        className="w-full overflow-hidden rounded-t-[16px] border sm:rounded-[14px]"
        style={{
          maxWidth: variante === "cascada" ? "580px" : "480px",
          background: "var(--lep-surface, #ffffff)",
          borderColor: esAlerta
            ? "var(--lep-danger-border, #f5c2c2)"
            : "var(--lep-border, #e2e8f0)",
          boxShadow: "0 24px 56px rgba(9, 21, 48, 0.30)",
        }}
      >
        <div
          className="flex items-start justify-between gap-3 border-b px-5 py-4"
          style={{
            background: esAlerta
              ? "var(--lep-danger-bg, #fef2f2)"
              : "var(--lep-surface-muted, #f8fafc)",
            borderBottomColor: esAlerta
              ? "var(--lep-danger-border, #f5c2c2)"
              : "var(--lep-border, #e2e8f0)",
          }}
        >
          <div className="flex items-start gap-2.5">
            {esAlerta && (
              <IconoAlerta
                size={18}
                className="mt-0.5 shrink-0"
              />
            )}
            <h2
              id="lep-confirm-title"
              className="text-[16px] font-extrabold leading-snug"
              style={{
                color: esAlerta
                  ? "var(--lep-danger, #c81e1e)"
                  : "var(--lep-navy, #0f2147)",
              }}
            >
              {titulo}
            </h2>
          </div>
          <button
            type="button"
            disabled={cargando}
            onClick={onCancelar}
            aria-label="Cerrar diálogo"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[7px] border"
            style={{
              borderColor: "var(--lep-border, #e2e8f0)",
              color: "var(--lep-text-muted, #5b677c)",
              background: "var(--lep-surface, #ffffff)",
            }}
          >
            <IconoCerrar size={15} />
          </button>
        </div>

        <div className="flex flex-col gap-3.5 px-5 py-4 text-[13px]">
          {descripcion && (
            <div style={{ color: "var(--lep-text, #0f172a)" }}>
              {descripcion}
            </div>
          )}

          {detalles && detalles.length > 0 && (
            <ul
              className="flex flex-col gap-1.5 rounded-[10px] border px-3.5 py-2.5 text-[12.5px]"
              style={{
                background: "var(--lep-surface-muted, #f8fafc)",
                borderColor: "var(--lep-border, #e2e8f0)",
                color: "var(--lep-text, #0f172a)",
              }}
            >
              {detalles.map((linea, idx) => (
                <li key={idx}>· {linea}</li>
              ))}
            </ul>
          )}

          {variante === "cascada" &&
            nodosAfectados &&
            nodosAfectados.length > 0 && (
              <div
                className="flex flex-col gap-1 rounded-[10px] border px-3.5 py-3 font-mono text-[12px]"
                style={{
                  background: "var(--lep-surface-muted, #f8fafc)",
                  borderColor: "var(--lep-border, #e2e8f0)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                {nodosAfectados.map((nodo, idx) => (
                  <div key={idx}>· {nodo}</div>
                ))}
              </div>
            )}

          {requiereMotivo && (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="lep-confirm-motivo"
                className="text-[11px] font-extrabold uppercase tracking-[0.05em]"
                style={{ color: "var(--lep-navy, #0f2147)" }}
              >
                {etiquetaMotivo}
              </label>
              <textarea
                id="lep-confirm-motivo"
                rows={3}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder={placeholderMotivo}
                autoFocus
                disabled={cargando}
                className="w-full resize-none rounded-[8px] border px-3 py-2 text-[13px] outline-none"
                style={{
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                  color: "var(--lep-text, #0f172a)",
                  background: "var(--lep-surface, #ffffff)",
                }}
              />
            </div>
          )}
        </div>

        <div
          className="flex flex-col-reverse gap-2 border-t px-5 py-3.5 sm:flex-row sm:justify-end"
          style={{
            background: "var(--lep-surface-muted, #f8fafc)",
            borderTopColor: "var(--lep-border, #e2e8f0)",
          }}
        >
          {variante === "bloqueo" ? (
            <button
              type="button"
              onClick={onCancelar}
              className="h-11 cursor-pointer rounded-[8px] px-5 text-[12px] font-extrabold uppercase tracking-[0.03em] sm:h-9"
              style={{
                background: "var(--lep-navy, #0f2147)",
                color: "#ffffff",
              }}
            >
              {labelConfirm}
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={cargando}
                onClick={onCancelar}
                className="h-11 cursor-pointer rounded-[8px] border px-4 text-[12.5px] font-bold sm:h-9"
                style={{
                  background: "var(--lep-surface, #ffffff)",
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                {textoCancelar}
              </button>
              <button
                type="button"
                disabled={cargando || invalido}
                onClick={() => onConfirmar?.(motivo.trim())}
                className="h-11 cursor-pointer rounded-[8px] border px-4 text-[12px] font-extrabold uppercase tracking-[0.03em] disabled:cursor-not-allowed disabled:opacity-50 sm:h-9"
                style={
                  esAlerta
                    ? {
                        background: "var(--lep-surface, #ffffff)",
                        borderColor: "var(--lep-danger-border, #f5c2c2)",
                        color: "var(--lep-danger, #c81e1e)",
                      }
                    : {
                        background: "var(--lep-lime, #c4f200)",
                        borderColor: "var(--lep-lime, #c4f200)",
                        color: "var(--lep-navy, #0f2147)",
                      }
                }
              >
                {cargando ? "Procesando…" : labelConfirm}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}