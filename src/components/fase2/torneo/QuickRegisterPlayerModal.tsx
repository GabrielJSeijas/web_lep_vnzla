"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { IconoAlerta, IconoCerrar } from "@/components/admin/Iconos";
import { ejecutarRegistrarJugadorExpress } from "./adaptador";
import type { JugadorNomina, PosicionJugador } from "./tipos";

export interface CategoriaOption {
  id: number;
  nombre: string;
}

export interface QuickRegisterPlayerModalProps {
  abierto: boolean;
  edicionId: number;
  equipoId: number;
  equipoNombre: string;
  categoriaSerieId: number;
  categoriaSerieNombre: string;
  categorias: CategoriaOption[];
  /** Nómina conocida en la parada para alertar choques de cédula/categoría. */
  nominaExistente: JugadorNomina[];
  usuario: string;
  onCerrar: () => void;
  onRegistrado: (jugador: JugadorNomina) => void;
}

function normalizarCedula(val: string): string {
  return val.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

export function QuickRegisterPlayerModal(props: QuickRegisterPlayerModalProps) {
  if (!props.abierto) return null;
  return (
    <QuickRegisterPlayerModalInner
      key={`${props.equipoId}-${props.categoriaSerieId}`}
      {...props}
    />
  );
}

function QuickRegisterPlayerModalInner({
  edicionId,
  equipoId,
  equipoNombre,
  categoriaSerieId,
  categoriaSerieNombre,
  categorias,
  nominaExistente,
  usuario,
  onCerrar,
  onRegistrado,
}: QuickRegisterPlayerModalProps) {
  const [nombre, setNombre] = useState("");
  const [cedula, setCedula] = useState("");
  const [categoriaDeclaradaId, setCategoriaDeclaradaId] = useState<string>(
    String(categoriaSerieId),
  );
  const [posicion, setPosicion] = useState<PosicionJugador>("INDISTINTO");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCerrar();
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onCerrar]);

  const alertaChoque = useMemo(() => {
    const cedNorm = normalizarCedula(cedula);
    const alertas: string[] = [];

    if (cedNorm.length >= 5) {
      const duplicado = nominaExistente.find(
        (j) => normalizarCedula(j.cedula) === cedNorm,
      );
      if (duplicado) {
        const mismoEquipo = duplicado.equipoId === equipoId;
        alertas.push(
          mismoEquipo
            ? `La cédula ${duplicado.cedula} ya existe en este equipo (${duplicado.nombre}).`
            : `La cédula ${duplicado.cedula} ya está registrada en otro equipo de la parada (${duplicado.nombre}).`,
        );
      }
    }

    const catSelId = Number(categoriaDeclaradaId) || null;
    if (catSelId !== null && catSelId !== categoriaSerieId) {
      const catSel = categorias.find((c) => c.id === catSelId)?.nombre ?? "otra";
      alertas.push(
        `Categoría declarada (${catSel}) distinta a la categoría de la serie (${categoriaSerieNombre}).`,
      );
    }

    return alertas.length > 0 ? alertas.join(" ") : null;
  }, [
    categoriaDeclaradaId,
    categoriaSerieId,
    categoriaSerieNombre,
    categorias,
    cedula,
    equipoId,
    nominaExistente,
  ]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const nom = nombre.trim();
    const ced = cedula.trim();
    if (nom.length < 3) {
      setError("Escribe el nombre y apellido del jugador.");
      return;
    }
    if (normalizarCedula(ced).length < 5) {
      setError("Ingresa una cédula válida (ej. V-18456789).");
      return;
    }
    setError(null);

    const catId = Number(categoriaDeclaradaId) || null;
    const catNombre =
      categorias.find((c) => c.id === catId)?.nombre ?? categoriaSerieNombre;

    setGuardando(true);
    try {
      const res = await ejecutarRegistrarJugadorExpress({
        edicionId,
        equipoId,
        nombre: nom,
        cedula: ced,
        categoriaDeclaradaId: catId,
        categoriaDeclaradaNombre: catNombre,
        posicion,
        alertaChoque,
        usuario,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onRegistrado(res.jugador);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lep-quick-player-title"
      className="fixed inset-0 z-[75] flex items-end justify-center p-0 sm:items-center sm:p-4"
      style={{ background: "rgba(9, 21, 48, 0.58)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="flex w-full flex-col overflow-hidden rounded-t-[16px] border sm:max-w-[460px] sm:rounded-[14px]"
        style={{
          background: "var(--lep-surface, #ffffff)",
          borderColor: "var(--lep-border, #e2e8f0)",
          boxShadow: "0 24px 56px rgba(9, 21, 48, 0.30)",
        }}
      >
        <div
          className="flex items-start justify-between gap-3 border-b px-5 py-4"
          style={{
            background: "var(--lep-surface-muted, #f8fafc)",
            borderBottomColor: "var(--lep-border, #e2e8f0)",
          }}
        >
          <div>
            <h2
              id="lep-quick-player-title"
              className="text-[16px] font-extrabold leading-snug"
              style={{ color: "var(--lep-navy, #0f2147)" }}
            >
              Registro rápido de jugador
            </h2>
            <p
              className="mt-0.5 text-[12px]"
              style={{ color: "var(--lep-text-muted, #5b677c)" }}
            >
              Alta directa como <strong>APROBADO</strong> en{" "}
              <strong>{equipoNombre}</strong> · registra ticket inmutable.
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar registro rápido"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[7px] border"
            style={{
              background: "var(--lep-surface, #ffffff)",
              borderColor: "var(--lep-border, #e2e8f0)",
              color: "var(--lep-text-muted, #5b677c)",
            }}
          >
            <IconoCerrar size={15} />
          </button>
        </div>

        <div className="flex flex-col gap-3.5 px-5 py-4 text-[13px]">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="qr-nombre"
              className="text-[11px] font-extrabold uppercase tracking-[0.04em]"
              style={{ color: "var(--lep-navy, #0f2147)" }}
            >
              Nombre y apellido
            </label>
            <input
              id="qr-nombre"
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="ej. Carlos Mendoza"
              autoFocus
              className="h-10 rounded-[8px] border px-3 text-[13px] outline-none"
              style={{
                borderColor: "var(--lep-border-strong, #cbd5e1)",
                color: "var(--lep-text, #0f172a)",
              }}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="qr-cedula"
              className="text-[11px] font-extrabold uppercase tracking-[0.04em]"
              style={{ color: "var(--lep-navy, #0f2147)" }}
            >
              Cédula
            </label>
            <input
              id="qr-cedula"
              type="text"
              value={cedula}
              onChange={(e) => setCedula(e.target.value)}
              placeholder="ej. V-18456789"
              className="h-10 rounded-[8px] border px-3 font-mono text-[13px] outline-none"
              style={{
                borderColor: "var(--lep-border-strong, #cbd5e1)",
                color: "var(--lep-text, #0f172a)",
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="qr-categoria"
                className="text-[11px] font-extrabold uppercase tracking-[0.04em]"
                style={{ color: "var(--lep-navy, #0f2147)" }}
              >
                Categoría declarada
              </label>
              <select
                id="qr-categoria"
                value={categoriaDeclaradaId}
                onChange={(e) => setCategoriaDeclaradaId(e.target.value)}
                className="h-10 rounded-[8px] border bg-white px-2.5 text-[13px] outline-none"
                style={{
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="qr-posicion"
                className="text-[11px] font-extrabold uppercase tracking-[0.04em]"
                style={{ color: "var(--lep-navy, #0f2147)" }}
              >
                Posición
              </label>
              <select
                id="qr-posicion"
                value={posicion}
                onChange={(e) => setPosicion(e.target.value as PosicionJugador)}
                className="h-10 rounded-[8px] border bg-white px-2.5 text-[13px] outline-none"
                style={{
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                <option value="DRIVE">Drive</option>
                <option value="REVES">Revés</option>
                <option value="INDISTINTO">Indistinto</option>
              </select>
            </div>
          </div>

          {alertaChoque && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[9px] border px-3 py-2.5 text-[12px] font-semibold"
              style={{
                background: "var(--lep-danger-bg, #fef2f2)",
                borderColor: "var(--lep-danger-border, #f5c2c2)",
                color: "var(--lep-danger, #c81e1e)",
              }}
            >
              <IconoAlerta size={15} className="mt-0.5 shrink-0" />
              <span>{alertaChoque}</span>
            </div>
          )}

          {error && (
            <p
              className="text-[12px] font-bold"
              style={{ color: "var(--lep-danger, #c81e1e)" }}
            >
              {error}
            </p>
          )}
        </div>

        <div
          className="flex flex-col-reverse gap-2 border-t px-5 py-3.5 sm:flex-row sm:justify-end"
          style={{
            background: "var(--lep-surface-muted, #f8fafc)",
            borderTopColor: "var(--lep-border, #e2e8f0)",
          }}
        >
          <button
            type="button"
            onClick={onCerrar}
            className="h-10 cursor-pointer rounded-[8px] border px-4 text-[12.5px] font-bold sm:h-9"
            style={{
              background: "var(--lep-surface, #ffffff)",
              borderColor: "var(--lep-border-strong, #cbd5e1)",
              color: "var(--lep-navy, #0f2147)",
            }}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando}
            className="h-10 cursor-pointer rounded-[8px] px-4 text-[12px] font-extrabold uppercase tracking-[0.03em] disabled:opacity-60 sm:h-9"
            style={{
              background: "var(--lep-lime, #c4f200)",
              color: "var(--lep-navy, #0f2147)",
            }}
          >
            {guardando ? "Registrando…" : "Registrar y seleccionar"}
          </button>
        </div>
      </form>
    </div>
  );
}
