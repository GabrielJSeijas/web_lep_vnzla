import { describe, expect, it } from "vitest";
import {
  esEdicionEnJuego,
  esEdicionEnPreTorneo,
  esEdicionFinalizada,
  obtenerFaseOperativa,
  puedeEditarEdicion,
  puedeTransicionarFaseEdicion,
} from "./ediciones-fase";

describe("RF-01 · Ediciones dinámicas y etapas independientes", () => {
  it("deriva la fase operativa exclusivamente desde Edicion.situacion", () => {
    expect(obtenerFaseOperativa("PROXIMAMENTE")).toBe("PRE_TORNEO");
    expect(obtenerFaseOperativa("INSCRIPCIONES_ABIERTAS")).toBe("PRE_TORNEO");
    expect(obtenerFaseOperativa("INSCRIPCIONES_CERRADAS")).toBe("PRE_TORNEO");
    expect(obtenerFaseOperativa("EN_JUEGO")).toBe("EN_JUEGO");
    expect(obtenerFaseOperativa("FINALIZADA")).toBe("FINALIZADO");
  });

  it("permite ediciones simultáneas en fases distintas de forma independiente", () => {
    const edicionCaracas = "EN_JUEGO" as const;
    const edicionValencia = "INSCRIPCIONES_ABIERTAS" as const;
    const edicionMaracaibo = "FINALIZADA" as const;

    expect(esEdicionEnJuego(edicionCaracas)).toBe(true);
    expect(esEdicionEnPreTorneo(edicionValencia)).toBe(true);
    expect(esEdicionFinalizada(edicionMaracaibo)).toBe(true);

    // MESA_TECNICA puede editar Caracas y Valencia, pero NO Maracaibo
    expect(puedeEditarEdicion("MESA_TECNICA", edicionCaracas)).toBe(true);
    expect(puedeEditarEdicion("MESA_TECNICA", edicionValencia)).toBe(true);
    expect(puedeEditarEdicion("MESA_TECNICA", edicionMaracaibo)).toBe(false);

    // ADMIN puede editar cualquiera
    expect(puedeEditarEdicion("ADMIN", edicionMaracaibo)).toBe(true);

    // EQUIPO y PATROCINANTE nunca editan
    expect(puedeEditarEdicion("EQUIPO", edicionCaracas)).toBe(false);
    expect(puedeEditarEdicion("PATROCINANTE", edicionCaracas)).toBe(false);
  });
});

describe("DEC-08 · Matriz de transiciones de fase por rol", () => {
  it("bloquea a MESA_TECNICA en Fase 1 -> Fase 2 y permite a ADMIN", () => {
    expect(puedeTransicionarFaseEdicion("MESA_TECNICA", "PROXIMAMENTE", "EN_JUEGO").ok).toBe(false);
    expect(puedeTransicionarFaseEdicion("MESA_TECNICA", "INSCRIPCIONES_ABIERTAS", "EN_JUEGO").ok).toBe(false);
    expect(puedeTransicionarFaseEdicion("ADMIN", "PROXIMAMENTE", "EN_JUEGO").ok).toBe(true);
    expect(puedeTransicionarFaseEdicion("ADMIN", "INSCRIPCIONES_ABIERTAS", "EN_JUEGO").ok).toBe(true);
  });

  it("permite a MESA_TECNICA y ADMIN pasar de Fase 2 -> Fase 3", () => {
    expect(puedeTransicionarFaseEdicion("MESA_TECNICA", "EN_JUEGO", "FINALIZADA").ok).toBe(true);
    expect(puedeTransicionarFaseEdicion("ADMIN", "EN_JUEGO", "FINALIZADA").ok).toBe(true);
    expect(puedeTransicionarFaseEdicion("EQUIPO", "EN_JUEGO", "FINALIZADA").ok).toBe(false);
  });

  it("bloquea a MESA_TECNICA al salir de FINALIZADA", () => {
    expect(puedeTransicionarFaseEdicion("MESA_TECNICA", "FINALIZADA", "EN_JUEGO").ok).toBe(false);
    expect(puedeTransicionarFaseEdicion("ADMIN", "FINALIZADA", "EN_JUEGO").ok).toBe(true);
  });

  it("rechaza transiciones hacia la misma situación", () => {
    expect(puedeTransicionarFaseEdicion("ADMIN", "EN_JUEGO", "EN_JUEGO").ok).toBe(false);
  });
});
