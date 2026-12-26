"use client";

import { useState } from "react";
import { IconoCheck, IconoCerrar, IconoCopiar } from "./Iconos";

export interface CredentialsModalProps {
  abierto: boolean;
  titulo: string;
  subtitulo?: string;
  usuario: string;
  clave: string;
  resumen?: string;
  telefonoWhatsApp?: string | null;
  mensajeWhatsApp: string;
  logoUrl?: string | null;
  onClose: () => void;
}

function normalizarWhatsApp(telefono: string): string {
  return telefono.replace(/\D/g, "");
}

export function CredentialsModal(props: CredentialsModalProps) {
  if (!props.abierto) return null;
  return <CredentialsModalInner {...props} />;
}

function CredentialsModalInner({
  titulo,
  subtitulo,
  usuario,
  clave,
  resumen,
  telefonoWhatsApp,
  mensajeWhatsApp,
  logoUrl,
  onClose,
}: CredentialsModalProps) {
  const [haCopiado, setHaCopiado] = useState(false);
  const [copiadoCampo, setCopiadoCampo] = useState<
    "usuario" | "clave" | "wa" | null
  >(null);
  const [confirmandoCierre, setConfirmandoCierre] = useState(false);

  async function copiar(texto: string, campo: "usuario" | "clave" | "wa") {
    try {
      await navigator.clipboard.writeText(texto);
      setHaCopiado(true);
      setCopiadoCampo(campo);
      setConfirmandoCierre(false);
    } catch {
      /* fallback silencioso si el navegador bloquea clipboard */
    }
  }

  function intentarCerrar() {
    if (!haCopiado && !confirmandoCierre) {
      setConfirmandoCierre(true);
      return;
    }
    onClose();
  }

  const telLimpio = telefonoWhatsApp
    ? normalizarWhatsApp(telefonoWhatsApp)
    : "";
  const urlWhatsApp = telLimpio
    ? `https://wa.me/${telLimpio}?text=${encodeURIComponent(mensajeWhatsApp)}`
    : null;

  return (
    /* Backdrop bloqueado: clic afuera NO cierra para no perder la clave */
    <div
      className="fixed inset-0 z-[75] flex items-end justify-center p-0 sm:items-center sm:p-4"
      style={{ background: "rgba(9, 21, 48, 0.58)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lep-cred-title"
    >
      <div
        className="w-full max-w-[500px] overflow-hidden rounded-t-[16px] border border-t-[4px] sm:rounded-[16px]"
        style={{
          background: "var(--lep-surface, #ffffff)",
          borderColor: "var(--lep-border, #e2e8f0)",
          borderTopColor: "var(--lep-navy, #0f2147)",
          boxShadow: "0 24px 60px rgba(9, 21, 48, 0.34)",
        }}
      >
        <div
          className="flex items-center justify-between gap-3 border-b bg-white px-5 py-4"
          style={{
            borderBottomColor: "var(--lep-border, #e2e8f0)",
            color: "var(--lep-navy, #0f2147)",
          }}
        >
          <div className="flex items-center gap-3.5">
            {logoUrl ? (
              <div className="flex h-12 w-16 shrink-0 items-center justify-center bg-white">
                <img
                  src={logoUrl}
                  alt={subtitulo ?? titulo}
                  className="h-full w-full object-contain"
                />
              </div>
            ) : (
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]"
                style={{
                  background: "var(--lep-lime, #c4f200)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                <IconoCheck size={20} />
              </div>
            )}
            <div>
              <h2
                id="lep-cred-title"
                className="text-[16px] font-extrabold leading-tight"
                style={{ color: "var(--lep-navy, #0f2147)" }}
              >
                {titulo}
              </h2>
              {subtitulo && (
                <p
                  className="mt-0.5 text-[12px] font-semibold"
                  style={{ color: "var(--lep-text-muted, #5b677c)" }}
                >
                  {subtitulo}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={intentarCerrar}
            aria-label="Cerrar modal de credenciales"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[7px] text-[#5b677c] hover:bg-[#f1f5f9] hover:text-[#0f2147]"
          >
            <IconoCerrar size={16} />
          </button>
        </div>

        <div className="flex flex-col gap-3.5 px-5 py-4">
          <div
            className="rounded-[9px] border px-3 py-2 text-[12px] font-bold"
            style={{
              background: "var(--lep-danger-bg, #fef2f2)",
              borderColor: "var(--lep-danger-border, #f5c2c2)",
              color: "var(--lep-danger, #c81e1e)",
            }}
          >
            Esta clave se muestra una sola vez. Cópiala o compártela ahora.
          </div>

          <div
            className="flex flex-col gap-2.5 rounded-[12px] border p-3.5"
            style={{
              background: "var(--lep-surface-muted, #f8fafc)",
              borderColor: "var(--lep-border-strong, #cbd5e1)",
            }}
          >
            <div className="flex items-center justify-between gap-2 border-b border-dashed border-[#e2e8f0] pb-2.5">
              <span
                className="text-[11px] font-bold uppercase tracking-[0.05em]"
                style={{ color: "var(--lep-text-muted, #5b677c)" }}
              >
                Usuario
              </span>
              <div className="flex items-center gap-2">
                <code
                  className="rounded-[6px] border px-2.5 py-1 font-mono text-[13px] font-extrabold"
                  style={{
                    background: "var(--lep-surface, #ffffff)",
                    borderColor: "var(--lep-border, #e2e8f0)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  {usuario}
                </code>
                <button
                  type="button"
                  onClick={() => void copiar(usuario, "usuario")}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[7px] border px-2.5 text-[11.5px] font-bold"
                  style={{
                    background: "var(--lep-surface, #ffffff)",
                    borderColor: "var(--lep-border-strong, #cbd5e1)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  {copiadoCampo === "usuario" ? (
                    <IconoCheck size={13} />
                  ) : (
                    <IconoCopiar size={13} />
                  )}
                  {copiadoCampo === "usuario" ? "Copiado" : "Copiar"}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-bold uppercase tracking-[0.05em]"
                style={{ color: "var(--lep-text-muted, #5b677c)" }}
              >
                Clave
              </span>
              <div className="flex items-center gap-2">
                <code
                  className="rounded-[6px] border px-2.5 py-1 font-mono text-[13px] font-extrabold"
                  style={{
                    background: "var(--lep-surface, #ffffff)",
                    borderColor: "var(--lep-border, #e2e8f0)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  {clave}
                </code>
                <button
                  type="button"
                  onClick={() => void copiar(clave, "clave")}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[7px] border px-2.5 text-[11.5px] font-bold"
                  style={{
                    background: "var(--lep-surface, #ffffff)",
                    borderColor: "var(--lep-border-strong, #cbd5e1)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  {copiadoCampo === "clave" ? (
                    <IconoCheck size={13} />
                  ) : (
                    <IconoCopiar size={13} />
                  )}
                  {copiadoCampo === "clave" ? "Copiado" : "Copiar"}
                </button>
              </div>
            </div>

            {resumen && (
              <div
                className="border-t border-dashed border-[#e2e8f0] pt-2 text-[12px] font-bold"
                style={{ color: "var(--lep-navy, #0f2147)" }}
              >
                {resumen}
              </div>
            )}
          </div>

          <div
            className="whitespace-pre-line rounded-[10px] border p-3 text-[12px]"
            style={{
              background: "var(--lep-surface-muted, #f8fafc)",
              borderColor: "var(--lep-border, #e2e8f0)",
              color: "var(--lep-text-muted, #5b677c)",
            }}
          >
            {mensajeWhatsApp}
          </div>
        </div>

        <div
          className="flex flex-col gap-2 border-t px-5 py-3.5"
          style={{
            background: "var(--lep-surface-muted, #f8fafc)",
            borderTopColor: "var(--lep-border, #e2e8f0)",
          }}
        >
          <button
            type="button"
            onClick={() => void copiar(mensajeWhatsApp, "wa")}
            className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[8px] text-[12.5px] font-extrabold uppercase tracking-[0.03em]"
            style={{
              background: "var(--lep-lime, #c4f200)",
              color: "var(--lep-navy, #0f2147)",
            }}
          >
            {copiadoCampo === "wa" ? (
              <IconoCheck size={16} />
            ) : (
              <IconoCopiar size={16} />
            )}
            {copiadoCampo === "wa"
              ? "Copiado para WhatsApp"
              : "Copiar para WhatsApp"}
          </button>

          {confirmandoCierre ? (
            <div
              className="flex flex-col gap-2 rounded-[8px] border p-2.5 text-[12px] sm:flex-row sm:items-center sm:justify-between"
              style={{
                background: "var(--lep-danger-bg, #fef2f2)",
                borderColor: "var(--lep-danger-border, #f5c2c2)",
                color: "var(--lep-danger, #c81e1e)",
              }}
            >
              <span className="font-bold">
                Aún no has copiado la clave. ¿Cerrar igual?
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmandoCierre(false)}
                  className="h-9 cursor-pointer rounded-[7px] border px-3 text-[11.5px] font-bold"
                  style={{
                    background: "#ffffff",
                    borderColor: "var(--lep-border-strong, #cbd5e1)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  Volver
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 cursor-pointer rounded-[7px] border px-3 text-[11.5px] font-bold"
                  style={{
                    background: "#ffffff",
                    borderColor: "var(--lep-danger-border, #f5c2c2)",
                    color: "var(--lep-danger, #c81e1e)",
                  }}
                >
                  Cerrar sin copiar
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              {urlWhatsApp && (
                <a
                  href={urlWhatsApp}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setHaCopiado(true)}
                  className="flex h-10 flex-1 items-center justify-center rounded-[8px] border text-[12px] font-bold"
                  style={{
                    background: "var(--lep-surface, #ffffff)",
                    borderColor: "var(--lep-border-strong, #cbd5e1)",
                    color: "var(--lep-navy, #0f2147)",
                  }}
                >
                  Abrir WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={intentarCerrar}
                className="flex h-10 flex-1 cursor-pointer items-center justify-center rounded-[8px] text-[12px] font-bold"
                style={{
                  background: "var(--lep-navy, #0f2147)",
                  color: "#ffffff",
                }}
              >
                Cerrar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}