"use client";

import { useEffect, useMemo, useState } from "react";
import { IconoAlerta, IconoCheck, IconoCerrar } from "@/components/admin/Iconos";
import type { ConfigHorariosParada } from "./tipos";
import {
  calcularCapacidadHorarios,
  DURACION_PARTIDO_DEFAULT_MIN,
  DURACION_SERIE_DEFAULT_MIN,
  HORA_FIN_DEFAULT,
  HORA_INICIO_DEFAULT,
  sumarMinutosHora,
} from "./utilidades";

export interface ModalConfigurarHorariosProps {
  abierto: boolean;
  configInicial: ConfigHorariosParada | null;
  fechaInicioEdicion: string;
  fechaFinEdicion: string;
  canchasSedeDefault: number;
  seriesAUbicar: number;
  hayResultadosCargados: boolean;
  guardando: boolean;
  onCerrar: () => void;
  onConfirmar: (config: ConfigHorariosParada) => void;
}

function sumarDiasIso(iso: string, dias: number): string {
  const base = iso ? new Date(`${iso}T12:00:00Z`) : new Date();
  base.setUTCDate(base.getUTCDate() + dias);
  return base.toISOString().slice(0, 10);
}

function construirConfigInicial(
  configInicial: ConfigHorariosParada | null,
  fechaInicio: string,
  fechaFin: string,
  canchasSede: number,
): ConfigHorariosParada {
  if (configInicial) {
    return {
      ...configInicial,
      fechasPorJornada: configInicial.fechasPorJornada.map((f) => ({ ...f })),
    };
  }
  const f1 = fechaInicio || new Date().toISOString().slice(0, 10);
  const f2 = fechaFin && fechaFin !== f1 ? fechaFin : sumarDiasIso(f1, 1);
  return {
    horaInicio: HORA_INICIO_DEFAULT,
    horaFin: HORA_FIN_DEFAULT,
    numCanchas: Math.max(1, canchasSede || 4),
    duracionSerieMin: DURACION_SERIE_DEFAULT_MIN,
    duracionPartidoMin: DURACION_PARTIDO_DEFAULT_MIN,
    fechasPorJornada: [
      { jornada: 1, fecha: f1 },
      { jornada: 2, fecha: f2 },
    ],
  };
}

export function ModalConfigurarHorarios(props: ModalConfigurarHorariosProps) {
  if (!props.abierto) return null;
  return <ModalConfigurarHorariosInner {...props} />;
}

function ModalConfigurarHorariosInner({
  configInicial,
  fechaInicioEdicion,
  fechaFinEdicion,
  canchasSedeDefault,
  seriesAUbicar,
  hayResultadosCargados,
  guardando,
  onCerrar,
  onConfirmar,
}: ModalConfigurarHorariosProps) {
  const [config, setConfig] = useState<ConfigHorariosParada>(() =>
    construirConfigInicial(
      configInicial,
      fechaInicioEdicion,
      fechaFinEdicion,
      canchasSedeDefault,
    ),
  );
  const [confirmandoRegenerar, setConfirmandoRegenerar] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !guardando) onCerrar();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [guardando, onCerrar]);

  const cap = useMemo(
    () => calcularCapacidadHorarios(config, seriesAUbicar),
    [config, seriesAUbicar],
  );

  function anadirJornada() {
    setConfig((prev) => {
      const ultima = prev.fechasPorJornada[prev.fechasPorJornada.length - 1];
      const nextNum = (ultima?.jornada ?? 0) + 1;
      const nextFecha = sumarDiasIso(ultima?.fecha ?? fechaInicioEdicion, 1);
      return {
        ...prev,
        fechasPorJornada: [
          ...prev.fechasPorJornada,
          { jornada: nextNum, fecha: nextFecha },
        ],
      };
    });
  }

  function eliminarJornada(jornada: number) {
    setConfig((prev) => {
      if (prev.fechasPorJornada.length <= 1) return prev;
      return {
        ...prev,
        fechasPorJornada: prev.fechasPorJornada
          .filter((f) => f.jornada !== jornada)
          .map((f, idx) => ({ ...f, jornada: idx + 1 })),
      };
    });
  }

  function ampliarHorario() {
    setConfig((prev) => {
      const extendida = sumarMinutosHora(prev.horaFin, 210);
      return {
        ...prev,
        horaFin: extendida > prev.horaFin ? extendida : "23:59",
      };
    });
  }

  function handleGenerarClick() {
    if (hayResultadosCargados && !confirmandoRegenerar) {
      setConfirmandoRegenerar(true);
      return;
    }
    onConfirmar(config);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lep-cfg-horarios-title"
      className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-4"
      style={{ background: "rgba(9, 21, 48, 0.56)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !guardando) onCerrar();
      }}
    >
      <div
        className="flex max-h-[100dvh] w-full flex-col overflow-hidden rounded-none border sm:max-h-[92dvh] sm:max-w-[880px] sm:rounded-[14px]"
        style={{
          background: "var(--lep-surface, #ffffff)",
          borderColor: "var(--lep-border, #e2e8f0)",
          boxShadow: "0 26px 60px rgba(9, 21, 48, 0.30)",
        }}
      >
        {/* Cabecera */}
        <div
          className="flex shrink-0 items-start justify-between gap-3 border-b px-5 py-4 sm:px-6"
          style={{ borderBottomColor: "var(--lep-border, #e2e8f0)" }}
        >
          <div>
            <h2
              id="lep-cfg-horarios-title"
              className="text-[17px] font-extrabold sm:text-[19px]"
              style={{ color: "var(--lep-navy, #0f2147)" }}
            >
              Configurar horarios y canchas
            </h2>
            <p
              className="mt-0.5 text-[12px] sm:text-[12.5px]"
              style={{ color: "var(--lep-text-muted, #5b677c)" }}
            >
              Cada serie (3 partidos secuenciales) se asigna completa a 1 cancha y 1 bloque horario.
            </p>
          </div>
          <button
            type="button"
            disabled={guardando}
            onClick={onCerrar}
            aria-label="Cerrar configurador de horarios"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[8px] border"
            style={{
              background: "var(--lep-surface, #ffffff)",
              borderColor: "var(--lep-border, #e2e8f0)",
              color: "var(--lep-text-muted, #5b677c)",
            }}
          >
            <IconoCerrar size={16} />
          </button>
        </div>

        {/* Cuerpo 2 columnas */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto md:grid-cols-[1.25fr_1fr]">
          {/* Izquierda: campos */}
          <div
            className="flex flex-col gap-4 border-b p-5 md:border-b-0 md:border-r sm:p-6"
            style={{ borderColor: "var(--lep-border, #e2e8f0)" }}
          >
            <div>
              <div
                className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.06em]"
                style={{ color: "var(--lep-text-muted, #5b677c)" }}
              >
                Rango horario diario
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span
                    className="text-[12px] font-bold"
                    style={{ color: "var(--lep-navy, #0f2147)" }}
                  >
                    Inicio
                  </span>
                  <input
                    type="time"
                    value={config.horaInicio}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, horaInicio: e.target.value }))
                    }
                    className="lep-tabular h-10 rounded-[8px] border bg-white px-3 text-[13px] font-bold"
                    style={{
                      borderColor: "var(--lep-border-strong, #cbd5e1)",
                      color: "var(--lep-navy, #0f2147)",
                    }}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span
                    className="text-[12px] font-bold"
                    style={{ color: "var(--lep-navy, #0f2147)" }}
                  >
                    Fin
                  </span>
                  <input
                    type="time"
                    value={config.horaFin}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, horaFin: e.target.value }))
                    }
                    className="lep-tabular h-10 rounded-[8px] border bg-white px-3 text-[13px] font-bold"
                    style={{
                      borderColor: "var(--lep-border-strong, #cbd5e1)",
                      color: "var(--lep-navy, #0f2147)",
                    }}
                  />
                </label>
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <span
                className="text-[12px] font-bold"
                style={{ color: "var(--lep-navy, #0f2147)" }}
              >
                Canchas disponibles{" "}
                <span className="font-normal text-[#5b677c]">
                  (precargado de sede)
                </span>
              </span>
              <input
                type="number"
                min={1}
                max={24}
                value={config.numCanchas}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    numCanchas: Math.max(1, Math.min(24, Number(e.target.value) || 1)),
                  }))
                }
                className="lep-tabular h-10 w-[160px] rounded-[8px] border bg-white px-3 text-[13px] font-bold"
                style={{
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              />
            </label>

            <div>
              <div
                className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.06em]"
                style={{ color: "var(--lep-text-muted, #5b677c)" }}
              >
                Duraciones (editables)
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span
                    className="text-[12px] font-bold"
                    style={{ color: "var(--lep-navy, #0f2147)" }}
                  >
                    Serie (3 partidos, min)
                  </span>
                  <input
                    type="number"
                    min={60}
                    max={480}
                    value={config.duracionSerieMin}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        duracionSerieMin: Math.max(60, Number(e.target.value) || 210),
                      }))
                    }
                    className="lep-tabular h-10 rounded-[8px] border bg-white px-3 text-[13px] font-bold"
                    style={{
                      borderColor: "var(--lep-border-strong, #cbd5e1)",
                      color: "var(--lep-navy, #0f2147)",
                    }}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span
                    className="text-[12px] font-bold"
                    style={{ color: "var(--lep-navy, #0f2147)" }}
                  >
                    Partido individual (min)
                  </span>
                  <input
                    type="number"
                    min={20}
                    max={180}
                    value={config.duracionPartidoMin}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        duracionPartidoMin: Math.max(20, Number(e.target.value) || 70),
                      }))
                    }
                    className="lep-tabular h-10 rounded-[8px] border bg-white px-3 text-[13px] font-bold"
                    style={{
                      borderColor: "var(--lep-border-strong, #cbd5e1)",
                      color: "var(--lep-navy, #0f2147)",
                    }}
                  />
                </label>
              </div>
            </div>

            <div>
              <div
                className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.06em]"
                style={{ color: "var(--lep-text-muted, #5b677c)" }}
              >
                Fechas por jornada
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {config.fechasPorJornada.map((fj) => (
                  <div key={fj.jornada} className="flex items-end gap-1.5">
                    <label className="flex flex-1 flex-col gap-1">
                      <span
                        className="text-[12px] font-bold"
                        style={{ color: "var(--lep-navy, #0f2147)" }}
                      >
                        Jornada {fj.jornada}
                      </span>
                      <input
                        type="date"
                        value={fj.fecha}
                        onChange={(e) =>
                          setConfig((p) => ({
                            ...p,
                            fechasPorJornada: p.fechasPorJornada.map((x) =>
                              x.jornada === fj.jornada
                                ? { ...x, fecha: e.target.value }
                                : x,
                            ),
                          }))
                        }
                        className="h-10 rounded-[8px] border bg-white px-2.5 text-[12.5px] font-bold"
                        style={{
                          borderColor: "var(--lep-border-strong, #cbd5e1)",
                          color: "var(--lep-navy, #0f2147)",
                        }}
                      />
                    </label>
                    {config.fechasPorJornada.length > 1 && (
                      <button
                        type="button"
                        onClick={() => eliminarJornada(fj.jornada)}
                        aria-label={`Eliminar jornada ${fj.jornada}`}
                        className="flex h-10 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[8px] border text-[13px] font-bold"
                        style={{
                          borderColor: "var(--lep-border, #e2e8f0)",
                          color: "var(--lep-text-muted, #5b677c)",
                        }}
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={anadirJornada}
                className="mt-2.5 h-8 cursor-pointer rounded-[7px] border bg-white px-3 text-[12px] font-bold"
                style={{
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                + Añadir jornada
              </button>
            </div>
          </div>

          {/* Derecha: capacidad en vivo */}
          <div
            className="flex flex-col gap-3.5 p-5 sm:p-6"
            style={{ background: "var(--lep-surface-muted, #f8fafc)" }}
          >
            <div
              className="text-[11px] font-extrabold uppercase tracking-[0.06em]"
              style={{ color: "var(--lep-text-muted, #5b677c)" }}
            >
              Capacidad en vivo
            </div>

            <div
              className="lep-tabular flex flex-col gap-2.5 rounded-[12px] border p-4 text-[13px]"
              style={{
                background: "var(--lep-surface, #ffffff)",
                borderColor: "var(--lep-border, #e2e8f0)",
                color: "var(--lep-text-muted, #5b677c)",
              }}
            >
              <div className="flex items-center justify-between">
                <span>Bloques por día</span>
                <strong style={{ color: "var(--lep-navy, #0f2147)" }}>
                  {cap.bloquesPorDia} bloques
                </strong>
              </div>
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between">
                  <span>Series por día</span>
                  <strong style={{ color: "var(--lep-navy, #0f2147)" }}>
                    {cap.seriesPorDia} series
                  </strong>
                </div>
                <span className="text-[11px]" style={{ color: "var(--lep-text-soft, #8592a6)" }}>
                  {config.numCanchas} canchas × {cap.bloquesPorDia} bloques (
                  {cap.bloquesDetalle.map((b) => b.horaInicio).join(" · ") || "sin espacio"})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Partidos por día</span>
                <strong style={{ color: "var(--lep-navy, #0f2147)" }}>
                  {cap.partidosPorDia} partidos
                </strong>
              </div>
              <div className="my-0.5 h-px" style={{ background: "var(--lep-border, #e2e8f0)" }} />
              <div className="flex items-center justify-between">
                <span>Series a ubicar</span>
                <strong style={{ color: "var(--lep-navy, #0f2147)" }}>
                  {cap.seriesAUbicar} series
                </strong>
              </div>
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between">
                  <span>Capacidad total</span>
                  <strong style={{ color: "var(--lep-navy, #0f2147)" }}>
                    {cap.capacidadTotal} series
                  </strong>
                </div>
                <span className="text-[11px]" style={{ color: "var(--lep-text-soft, #8592a6)" }}>
                  {config.fechasPorJornada.length} jornada
                  {config.fechasPorJornada.length === 1 ? "" : "s"} ×{" "}
                  {cap.seriesPorDia} series/día
                </span>
              </div>
            </div>

            {cap.suficiente ? (
              <div
                className="flex items-start gap-2 rounded-[9px] border px-3 py-2.5 text-[12px] font-semibold"
                style={{
                  background: "#f1f5f9",
                  borderColor: "var(--lep-border-strong, #cbd5e1)",
                  color: "var(--lep-navy, #0f2147)",
                }}
              >
                <IconoCheck size={15} className="mt-0.5 shrink-0" />
                <span>
                  Capacidad suficiente: sobran <strong>{cap.holgura}</strong>{" "}
                  espacio{cap.holgura === 1 ? "" : "s"} de holgura. Nunca se divide una serie.
                </span>
              </div>
            ) : (
              <div
                role="alert"
                className="flex flex-col gap-2 rounded-[9px] border px-3 py-2.5 text-[12px]"
                style={{
                  background: "var(--lep-danger-bg, #fef2f2)",
                  borderColor: "var(--lep-danger-border, #f5c2c2)",
                  color: "var(--lep-danger, #c81e1e)",
                }}
              >
                <div className="flex items-start gap-1.5 font-bold">
                  <IconoAlerta size={15} className="mt-0.5 shrink-0" />
                  <span>
                    Faltan {cap.faltan} serie{cap.faltan === 1 ? "" : "s"} por ubicar. Nunca se divide una serie.
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={ampliarHorario}
                    className="h-7 cursor-pointer rounded-[6px] border bg-white px-2 text-[11px] font-extrabold"
                    style={{
                      borderColor: "var(--lep-danger-border, #f5c2c2)",
                      color: "var(--lep-danger, #c81e1e)",
                    }}
                  >
                    Ampliar horario
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((p) => ({
                        ...p,
                        numCanchas: Math.min(24, p.numCanchas + 1),
                      }))
                    }
                    className="h-7 cursor-pointer rounded-[6px] border bg-white px-2 text-[11px] font-extrabold"
                    style={{
                      borderColor: "var(--lep-danger-border, #f5c2c2)",
                      color: "var(--lep-danger, #c81e1e)",
                    }}
                  >
                    +1 cancha
                  </button>
                  <button
                    type="button"
                    onClick={anadirJornada}
                    className="h-7 cursor-pointer rounded-[6px] border bg-white px-2 text-[11px] font-extrabold"
                    style={{
                      borderColor: "var(--lep-danger-border, #f5c2c2)",
                      color: "var(--lep-danger, #c81e1e)",
                    }}
                  >
                    +1 jornada
                  </button>
                </div>
              </div>
            )}

            {confirmandoRegenerar && (
              <div
                role="alert"
                className="rounded-[9px] border px-3 py-2.5 text-[12px] font-bold"
                style={{
                  background: "var(--lep-danger-bg, #fef2f2)",
                  borderColor: "var(--lep-danger-border, #f5c2c2)",
                  color: "var(--lep-danger, #c81e1e)",
                }}
              >
                Ya existen resultados cargados en esta parada. Al regenerar la grilla se reasignarán los bloques horarios (los marcadores no se borran). Pulsa de nuevo para confirmar.
              </div>
            )}
          </div>
        </div>

        {/* Pie */}
        <div
          className="flex shrink-0 flex-col-reverse gap-2 border-t px-5 py-3.5 sm:flex-row sm:justify-end sm:px-6"
          style={{
            background: "var(--lep-surface, #ffffff)",
            borderTopColor: "var(--lep-border, #e2e8f0)",
          }}
        >
          <button
            type="button"
            disabled={guardando}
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
            type="button"
            disabled={guardando || cap.bloquesPorDia === 0}
            onClick={handleGenerarClick}
            className="h-11 cursor-pointer rounded-[8px] px-5 text-[12px] font-extrabold uppercase tracking-[0.03em] disabled:cursor-not-allowed disabled:opacity-50 sm:h-9"
            style={{
              background: "var(--lep-lime, #c4f200)",
              color: "var(--lep-navy, #0f2147)",
            }}
          >
            {guardando
              ? "Generando…"
              : confirmandoRegenerar
                ? "Confirmar y regenerar"
                : "Generar grilla"}
          </button>
        </div>
      </div>
    </div>
  );
}
