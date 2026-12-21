import { describe, expect, it } from "vitest";
import { elegirParadaDestacada } from "./parada-destacada";

const e = (id: number, situacion: Parameters<typeof elegirParadaDestacada>[0][number]["situacion"], dia: number) => ({
  id, situacion, fechaInicio: new Date(Date.UTC(2027, 0, dia)),
});

describe("elegirParadaDestacada", () => {
  it("prefiere la de inscripciones abiertas más próxima", () => {
    const r = elegirParadaDestacada([e(1, "PROXIMAMENTE", 1), e(2, "INSCRIPCIONES_ABIERTAS", 20), e(3, "INSCRIPCIONES_ABIERTAS", 10)]);
    expect(r?.id).toBe(3);
  });
  it("sin abiertas, usa la que está en juego y luego la próxima por abrir", () => {
    expect(elegirParadaDestacada([e(1, "PROXIMAMENTE", 1), e(2, "EN_JUEGO", 20)])?.id).toBe(2);
    expect(elegirParadaDestacada([e(1, "PROXIMAMENTE", 9), e(2, "PROXIMAMENTE", 3)])?.id).toBe(2);
  });
  it("las finalizadas no se destacan y sin candidatas devuelve null", () => {
    expect(elegirParadaDestacada([e(1, "FINALIZADA", 1)])).toBeNull();
    expect(elegirParadaDestacada([])).toBeNull();
  });
});
