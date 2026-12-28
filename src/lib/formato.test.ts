import { describe, expect, it } from "vitest";
import { etiquetaEdicion, etiquetaParada, formatearBloques, lineaPartidos, rangoCorto, rangoFechas, textoFormato } from "./formato";

const f = (s: string) => new Date(s);

describe("rangoFechas", () => {
  it("mismo mes", () => {
    expect(rangoFechas(f("2027-02-23"), f("2027-02-27"))).toBe(
      "23 al 27 de febrero",
    );
  });
  it("meses distintos", () => {
    expect(rangoFechas(f("2027-03-06"), f("2027-04-24"))).toBe(
      "6 de marzo al 24 de abril",
    );
  });
  it("versión corta", () => {
    expect(rangoCorto(f("2027-12-14"), f("2027-12-18"))).toBe("14–18 dic");
  });
});

describe("textoFormato", () => {
  it("interior", () => {
    expect(
      textoFormato({
        formato: "INTERIOR",
        precioJugador: 60,
        minimoEquipo: 240,
        minimoJugadores: 4,
        partidosGarantizados: 6,
        partidosFinal: 2,
      }),
    ).toBe(
      "Cinco días, de martes a sábado, desde las 5:30 de la tarde. Seis partidos garantizados y dos más si llegas a la final. Mínimo cuatro jugadores por equipo. Todo incluido: 60\u00a0$ por jugador, mínimo 240\u00a0$ por equipo. Se factura a la empresa en bolívares a la tasa del BCV.",
    );
  });
  it("Caracas", () => {
    expect(
      textoFormato({
        formato: "CARACAS",
        precioJugador: 85,
        minimoEquipo: 850,
        minimoJugadores: 10,
        partidosGarantizados: 18,
        partidosFinal: 6,
      }),
    ).toBe(
      "Siete sábados seguidos, desde las 10:30 de la mañana. Dieciocho partidos garantizados y seis más si llegas a la final. Mínimo diez jugadores por equipo. Todo incluido: 85\u00a0$ por jugador, mínimo 850\u00a0$ por equipo. Se factura a la empresa en bolívares a la tasa del BCV.",
    );
  });
});

describe("etiquetas visibles de formato", () => {
  it("usa «Regiones» y no «interior» en los textos", async () => {
    const { CALENDARIO_FORMATO } = await import("./formato");
    expect(CALENDARIO_FORMATO.INTERIOR.nombre).toBe("Formato en las regiones");
    expect(Object.values(CALENDARIO_FORMATO.INTERIOR).join(" ").toLowerCase()).not.toContain("interior");
  });
});

describe("textos de la diseñadora (26-12)", () => {
  const caracas = [
    { inicio: "10:30", fin: "14:00" },
    { inicio: "14:00", fin: "17:30" },
    { inicio: "17:30", fin: "21:00" },
  ];
  const regiones = [
    { inicio: "17:30", fin: "19:30" },
    { inicio: "20:00", fin: "22:00" },
  ];
  it("línea de horario de Caracas", () => {
    expect(formatearBloques("CARACAS", caracas)).toBe(
      "Tres bloques: 10:30 a. m. a 2:00 p. m., 2:00 a 5:30 p. m. y 5:30 a 9:00 p. m.",
    );
  });
  it("línea de horario de las regiones", () => {
    expect(formatearBloques("INTERIOR", regiones)).toBe("Dos bloques de dos horas desde las 5:30 p. m.");
  });
  it("si los bloques se mueven media hora, la línea los sigue", () => {
    expect(formatearBloques("INTERIOR", [{ inicio: "18:00", fin: "20:00" }, { inicio: "20:30", fin: "22:30" }])).toBe(
      "Dos bloques de dos horas desde las 6:00 p. m.",
    );
  });
  it("partidos garantizados", () => {
    expect(lineaPartidos({ partidosGarantizados: 18, partidosFinal: 6 })).toBe("18 partidos garantizados, 6 más si llegas a la final");
    expect(lineaPartidos({ partidosGarantizados: 6, partidosFinal: 2 })).toBe("6 partidos garantizados, 2 más si llegas a la final");
  });
  it("etiqueta de parada con edición", () => {
    expect(etiquetaParada({ ciudad: "Caracas", numero: 4 })).toBe("Caracas · 4.ª edición");
  });
  it("las listas de Caracas llevan la edición y las demás, el estado", () => {
    const base = { sede: null, fechaInicio: f("2027-03-06"), fechaFin: f("2027-04-24") };
    expect(etiquetaEdicion({ ...base, estado: { nombre: "Caracas", slug: "caracas" }, ciudad: "Caracas", numero: 4 })).toBe(
      "Caracas · 4.ª edición · Sede por confirmar · 6 de marzo al 24 de abril",
    );
    expect(etiquetaEdicion({ ...base, estado: { nombre: "Anzoátegui", slug: "anzoategui" }, ciudad: "Lechería", numero: 1 })).toMatch(/^Anzoátegui · /);
  });
});
