import { describe, expect, it } from "vitest";
import {
  calcularCanchasPorPartido,
  formatearHoraBloque,
  horariosDeFormato,
  normalizarFormatoTorneo,
  opcionesHorarioDeEdicion,
  partidosPorSerieDe,
  primerBloqueLibre,
  validarHorasBloques,
} from "./formato-torneo";

describe("formato-torneo", () => {
  it("normaliza CARACAS e INTERIOR correctamente", () => {
    expect(normalizarFormatoTorneo("CARACAS")).toBe("CARACAS");
    expect(normalizarFormatoTorneo("INTERIOR")).toBe("INTERIOR");
    expect(normalizarFormatoTorneo("REGIONES")).toBe("INTERIOR");
  });

  it("define 3 partidos por serie en Caracas y 2 en Regiones", () => {
    expect(partidosPorSerieDe("CARACAS")).toBe(3);
    expect(partidosPorSerieDe("INTERIOR")).toBe(2);
  });

  it("define horarios 10:30/14:00/17:30 en Caracas y 17:30/20:00 en Regiones", () => {
    expect(horariosDeFormato("CARACAS").map((h) => h.value)).toEqual([
      "10:30",
      "14:00",
      "17:30",
    ]);
    expect(horariosDeFormato("INTERIOR").map((h) => h.value)).toEqual([
      "17:30",
      "20:00",
    ]);
  });
});

describe("bloques horarios por edición y tope de canchas (S3)", () => {
  it("formatea horas 24h en formato am/pm legible", () => {
    expect(formatearHoraBloque("10:00")).toBe("10:00 am");
    expect(formatearHoraBloque("12:00")).toBe("12:00 pm");
    expect(formatearHoraBloque("13:30")).toBe("1:30 pm");
    expect(formatearHoraBloque("17:30")).toBe("5:30 pm");
    expect(formatearHoraBloque("00:15")).toBe("12:15 am");
  });

  it("valida horas únicas en rango 1..6 y las ordena", () => {
    expect(validarHorasBloques(["17:00", "10:00", "13:30"])).toEqual({
      ok: true,
      horas: ["10:00", "13:30", "17:00"],
    });
    expect(validarHorasBloques([]).ok).toBe(false);
    expect(validarHorasBloques(["10:00", "10:00"]).ok).toBe(false);
    expect(validarHorasBloques(["25:00"]).ok).toBe(false);
    expect(
      validarHorasBloques(["08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"]).ok,
    ).toBe(false);
  });

  it("usa horas personalizadas de la edición o hace fallback al formato", () => {
    expect(opcionesHorarioDeEdicion("CARACAS", []).map((h) => h.value)).toEqual([
      "10:30",
      "14:00",
      "17:30",
    ]);
    expect(opcionesHorarioDeEdicion("CARACAS", ["17:00", "10:00"])).toEqual([
      { value: "10:00", label: "10:00 am" },
      { value: "17:00", label: "5:00 pm" },
    ]);
  });

  it("asigna Cancha 1..N por bloque y marca exceso cuando supera Sede.canchas", () => {
    const mapa = calcularCanchasPorPartido(
      [
        { uid: "a", jornada: 1, hora: "10:30" },
        { uid: "b", jornada: 1, hora: "10:30" },
        { uid: "c", jornada: 1, hora: "10:30" },
        { uid: "d", jornada: 1, hora: "14:00" },
      ],
      "10:30",
      2,
    );
    expect(mapa.get("a")).toEqual({ numero: 1, excede: false });
    expect(mapa.get("b")).toEqual({ numero: 2, excede: false });
    expect(mapa.get("c")).toEqual({ numero: 3, excede: true });
    expect(mapa.get("d")).toEqual({ numero: 1, excede: false });
  });

  it("elige el primer bloque con cancha libre o null cuando todos están llenos", () => {
    const opciones = opcionesHorarioDeEdicion("INTERIOR", []);
    const llenos = [
      { jornada: 1, hora: "17:30" },
      { jornada: 1, hora: "17:30" },
    ];
    expect(primerBloqueLibre(llenos, 1, opciones, "17:30", 2)).toBe("20:00");

    const todosLlenos = [
      ...llenos,
      { jornada: 1, hora: "20:00" },
      { jornada: 1, hora: "20:00" },
    ];
    expect(primerBloqueLibre(todosLlenos, 1, opciones, "17:30", 2)).toBeNull();
  });
});
