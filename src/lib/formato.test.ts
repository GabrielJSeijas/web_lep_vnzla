import { describe, expect, it } from "vitest";
import { rangoCorto, rangoFechas, textoFormato } from "./formato";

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
      "Cinco días, de martes a sábado, desde las 5:30 de la tarde. Seis partidos garantizados y dos más si llegas a la final. Mínimo cuatro jugadores por equipo. 60 $ por jugador, todo incluido, mínimo 240 $ por equipo. Se factura a la empresa en bolívares a la tasa del BCV.",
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
      "Siete sábados seguidos, desde las 10:30 de la mañana. Dieciocho partidos garantizados y seis más si llegas a la final. Mínimo diez jugadores por equipo. 85 $ + IVA por jugador, mínimo 850 $ por equipo. Se factura a la empresa en bolívares a la tasa del BCV.",
    );
  });
});

describe("etiquetas visibles de formato", () => {
  it("usa «Regiones» y no «interior» en los textos", async () => {
    const { CALENDARIO_FORMATO } = await import("./formato");
    expect(CALENDARIO_FORMATO.INTERIOR.nombre).toBe("Formato Regiones");
    expect(Object.values(CALENDARIO_FORMATO.INTERIOR).join(" ").toLowerCase()).not.toContain("interior");
  });
});
