import { describe, expect, it } from "vitest";
import { asignarCanchasAutomatico, validarCambioCancha } from "./auto-canchas";

describe("auto-canchas", () => {
  it("asigna canchas libres 1..N por bloque (jornada + hora) sin repetir cancha", () => {
    const res = asignarCanchasAutomatico(
      [
        { id: 1, jornada: 1, hora: "10:30", cancha: null },
        { id: 2, jornada: 1, hora: "10:30", cancha: null },
        { id: 3, jornada: 1, hora: "10:30", cancha: null },
        { id: 4, jornada: 1, hora: "14:00", cancha: null },
        { id: 5, jornada: 1, hora: "14:00", cancha: null },
      ],
      5,
    );

    expect(res.cambios).toEqual([
      { id: 1, cancha: "1" },
      { id: 2, cancha: "2" },
      { id: 3, cancha: "3" },
      { id: 4, cancha: "1" },
      { id: 5, cancha: "2" },
    ]);
    expect(res.sinCancha).toBe(0);
  });

  it("respeta canchas ya asignadas manualmente y deja excedente sin cancha", () => {
    const res = asignarCanchasAutomatico(
      [
        { id: 1, jornada: 1, hora: "10:30", cancha: "3" },
        { id: 2, jornada: 1, hora: "10:30", cancha: null },
        { id: 3, jornada: 1, hora: "10:30", cancha: null },
        { id: 4, jornada: 1, hora: "10:30", cancha: null },
      ],
      3,
    );

    expect(res.cambios).toEqual([
      { id: 2, cancha: "1" },
      { id: 3, cancha: "2" },
    ]);
    expect(res.sinCancha).toBe(1);
  });

  it("detecta choque si otra partida ya ocupa esa cancha en el mismo bloque", () => {
    const bloque = [
      { id: 1, jornada: 1, hora: "10:30", cancha: "1" },
      { id: 2, jornada: 1, hora: "10:30", cancha: "2" },
    ];
    expect(validarCambioCancha(bloque, 2, "1")).toEqual({
      ok: false,
      ocupadaPorId: 1,
    });
    expect(validarCambioCancha(bloque, 2, "3")).toEqual({ ok: true });
    expect(validarCambioCancha(bloque, 2, null)).toEqual({ ok: true });
    expect(validarCambioCancha(bloque, 2, "2")).toEqual({ ok: true });
  });
});
