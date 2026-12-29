import { describe, expect, it } from "vitest";
import { elegirParadaDestacada, elegirParadasDestacadas } from "./parada-destacada";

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

describe("elegirParadasDestacadas", () => {
  const p = (id: number, slug: string, situacion: Parameters<typeof elegirParadaDestacada>[0][number]["situacion"], dia: number) => ({
    id, situacion, estado: { slug }, fechaInicio: new Date(Date.UTC(2027, 0, dia)),
  });
  const todas = [
    p(1, "anzoategui", "INSCRIPCIONES_ABIERTAS", 10),
    p(2, "caracas", "PROXIMAMENTE", 20),
    p(3, "bolivar", "PROXIMAMENTE", 30),
    p(4, "caracas", "PROXIMAMENTE", 40),
  ];
  it("elige las dos que empiezan antes: Lechería y Caracas", () => {
    expect(elegirParadasDestacadas(todas).map((x) => x.id)).toEqual([1, 2]);
  });
  it("terminada Lechería pasan Caracas y Puerto Ordaz", () => {
    const r = elegirParadasDestacadas(todas.map((x) => (x.id === 1 ? { ...x, situacion: "FINALIZADA" as const } : x)));
    expect(r.map((x) => x.id)).toEqual([2, 3]);
  });
  it("una puede estar en juego y la otra en inscripciones", () => {
    const r = elegirParadasDestacadas(todas.map((x) => (x.id === 2 ? { ...x, situacion: "EN_JUEGO" as const } : x)));
    expect(r.map((x) => x.situacion)).toEqual(["INSCRIPCIONES_ABIERTAS", "EN_JUEGO"]);
  });
  it("Caracas no ocupa los dos lugares con sus dos ediciones", () => {
    const solo = [p(2, "caracas", "EN_JUEGO", 5), p(4, "caracas", "PROXIMAMENTE", 40)];
    expect(elegirParadasDestacadas(solo).map((x) => x.id)).toEqual([2]);
  });
  it("sin candidatas devuelve vacío", () => {
    expect(elegirParadasDestacadas([])).toEqual([]);
    expect(elegirParadasDestacadas([p(1, "caracas", "FINALIZADA", 1)])).toEqual([]);
  });
});
