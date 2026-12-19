import { describe, expect, it } from "vitest";
import { categoriaElegida, posicionDe, type MiEquipo } from "./equipo";

const cats = [{ id: 1 }, { id: 2 }, { id: 3 }];

describe("filtro de categoría del área de equipo", () => {
  it("usa la categoría pedida si existe en la edición del equipo", () => {
    expect(categoriaElegida("2", cats, 1)).toBe(2);
  });
  it("vuelve a la categoría propia si el valor no existe, no es número o viene manipulado", () => {
    expect(categoriaElegida("99", cats, 1)).toBe(1);
    expect(categoriaElegida("abc", cats, 1)).toBe(1);
    expect(categoriaElegida(undefined, cats, 1)).toBe(1);
    expect(categoriaElegida("1; DROP TABLE", cats, 1)).toBe(1);
  });
  it("si llegan varios valores toma el primero", () => {
    expect(categoriaElegida(["3", "1"], cats, 1)).toBe(3);
  });
});

describe("posición del equipo", () => {
  const mi = { id: 20, categoriaId: 1 } as MiEquipo;
  const fila = (equipoId: number) => ({ equipoId, equipo: "x", retirado: false, jugados: 0, ganados: 0, perdidos: 0, seriesGanadas: 0, setsFavor: 0, setsContra: 0, juegosFavor: 0, juegosContra: 0, puntos: 0 });
  it("devuelve el lugar dentro de su categoría", () => {
    const tablas = [{ categoriaId: 1, filas: [fila(10), fila(20), fila(30)], honor: null }];
    expect(posicionDe(tablas, mi)).toMatchObject({ lugar: 2, de: 3 });
  });
  it("sin tabla o sin el equipo, no hay posición", () => {
    expect(posicionDe([], mi)).toBeNull();
    expect(posicionDe([{ categoriaId: 1, filas: [fila(10)], honor: null }], mi)).toBeNull();
    expect(posicionDe([{ categoriaId: 2, filas: [fila(20)], honor: null }], mi)).toBeNull();
  });
});
