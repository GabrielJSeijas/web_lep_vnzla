import { describe, expect, it } from "vitest";
import { elegirParadaDestacada, elegirParadasDestacadas } from "./parada-destacada";

const e = (id: number, situacion: Parameters<typeof elegirParadaDestacada>[0][number]["situacion"], dia: number) => ({
  id, situacion, fechaInicio: new Date(Date.UTC(2027, 0, dia)),
});

describe("elegirParadaDestacada", () => {
  it("solo considera EN_JUEGO e INSCRIPCIONES_ABIERTAS y prioriza EN_JUEGO", () => {
    const r = elegirParadaDestacada([
      e(1, "PROXIMAMENTE", 1),
      e(2, "INSCRIPCIONES_ABIERTAS", 5),
      e(3, "EN_JUEGO", 10),
    ]);
    expect(r?.id).toBe(3);
  });

  it("ignora PROXIMAMENTE y FINALIZADA aunque tengan fecha más cercana", () => {
    expect(elegirParadaDestacada([e(1, "FINALIZADA", 1), e(2, "PROXIMAMENTE", 2), e(3, "INSCRIPCIONES_ABIERTAS", 9)])?.id).toBe(3);
  });

  it("sin paradas en EN_JUEGO ni INSCRIPCIONES_ABIERTAS devuelve null", () => {
    expect(elegirParadaDestacada([e(1, "FINALIZADA", 1), e(2, "PROXIMAMENTE", 5)])).toBeNull();
    expect(elegirParadaDestacada([])).toBeNull();
  });
});

describe("elegirParadasDestacadas", () => {
  const p = (id: number, slug: string, situacion: Parameters<typeof elegirParadaDestacada>[0][number]["situacion"], dia: number) => ({
    id, situacion, estado: { slug }, fechaInicio: new Date(Date.UTC(2027, 0, dia)),
  });

  it("excluye PROXIMAMENTE y FINALIZADA aunque sean las más cercanas", () => {
    const todas = [
      p(1, "anzoategui", "PROXIMAMENTE", 10),
      p(2, "caracas", "INSCRIPCIONES_ABIERTAS", 20),
      p(3, "bolivar", "PROXIMAMENTE", 30),
    ];
    expect(elegirParadasDestacadas(todas).map((x) => x.id)).toEqual([2]);
  });

  it("pone EN_JUEGO primero (izquierda) e INSCRIPCIONES_ABIERTAS después (derecha)", () => {
    const todas = [
      p(1, "caracas", "INSCRIPCIONES_ABIERTAS", 5),
      p(2, "anzoategui", "EN_JUEGO", 20),
    ];
    expect(elegirParadasDestacadas(todas).map((x) => x.id)).toEqual([2, 1]);
  });

  it("desempata por fechaInicio más próxima y respeta máximo 2", () => {
    const todas = [
      p(1, "bolivar", "INSCRIPCIONES_ABIERTAS", 30),
      p(2, "anzoategui", "INSCRIPCIONES_ABIERTAS", 10),
      p(3, "caracas", "INSCRIPCIONES_ABIERTAS", 20),
    ];
    expect(elegirParadasDestacadas(todas).map((x) => x.id)).toEqual([2, 3]);
  });

  it("una finalizada deja paso a la siguiente con inscripciones abiertas", () => {
    const todas = [
      p(1, "anzoategui", "FINALIZADA", 5),
      p(2, "caracas", "EN_JUEGO", 15),
      p(3, "bolivar", "INSCRIPCIONES_ABIERTAS", 25),
    ];
    expect(elegirParadasDestacadas(todas).map((x) => x.id)).toEqual([2, 3]);
  });

  it("incluye INSCRIPCIONES_CERRADAS después de EN_JUEGO y excluye PROXIMAMENTE y FINALIZADA", () => {
    const todas = [
      p(1, "anzoategui", "PROXIMAMENTE", 10),
      p(2, "caracas", "INSCRIPCIONES_CERRADAS", 20),
      p(3, "bolivar", "EN_JUEGO", 30),
    ];
    expect(elegirParadasDestacadas(todas).map((x) => x.id)).toEqual([3, 2]);
  });

  it("Caracas no ocupa los dos lugares con sus dos ediciones", () => {
    const solo = [p(2, "caracas", "EN_JUEGO", 5), p(4, "caracas", "INSCRIPCIONES_ABIERTAS", 40)];
    expect(elegirParadasDestacadas(solo).map((x) => x.id)).toEqual([2]);
  });

  it("sin paradas en EN_JUEGO ni INSCRIPCIONES_ABIERTAS devuelve vacío", () => {
    expect(elegirParadasDestacadas([])).toEqual([]);
    expect(elegirParadasDestacadas([p(1, "caracas", "FINALIZADA", 1), p(2, "anzoategui", "PROXIMAMENTE", 10)])).toEqual([]);
  });
});
