import { describe, expect, it } from "vitest";
import { elegirParadaDestacada } from "./parada-destacada";

const e = (id: number, situacion: Parameters<typeof elegirParadaDestacada>[0][number]["situacion"], dia: number) => ({
  id, situacion, fechaInicio: new Date(Date.UTC(2027, 0, dia)),
});

describe("elegirParadaDestacada", () => {
  it("elige siempre la parada no finalizada más próxima en empezar", () => {
    const r = elegirParadaDestacada([
      e(1, "PROXIMAMENTE", 1),
      e(2, "INSCRIPCIONES_ABIERTAS", 20),
      e(3, "EN_JUEGO", 10),
    ]);
    expect(r?.id).toBe(1);
  });
  it("ignora las finalizadas aunque tengan fecha más cercana", () => {
    expect(elegirParadaDestacada([e(1, "FINALIZADA", 1), e(2, "PROXIMAMENTE", 9)])?.id).toBe(2);
  });
  it("sin candidatas devuelve null", () => {
    expect(elegirParadaDestacada([e(1, "FINALIZADA", 1)])).toBeNull();
    expect(elegirParadaDestacada([])).toBeNull();
  });
});
