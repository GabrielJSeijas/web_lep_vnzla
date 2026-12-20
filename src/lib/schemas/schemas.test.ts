import { describe, expect, it } from "vitest";
import { erroresPorCampo, esquemaMinJugadores, esquemaPreinscripcion, telefonoVE } from "./index";

const base = {
  empresa: "Acme",
  sector: "Otro",
  edicionId: "1",
  categorias: ["6A"],
  contacto: "Ana",
  whatsapp: "0414-123.45.67",
  correo: "ana@example.com",
  jugadores: [],
  aceptaContacto: true,
};
const jugador = { nombre: "Luis", cedula: "V-12.345.678", categoria: "6A", posicion: "DRIVE" };

describe("telefonoVE", () => {
  it("acepta formato con código de área y lo limpia", () => {
    expect(telefonoVE.parse("+58 (422) 709-2066")).toBe("+584227092066");
  });
  it("rechaza un número sin código de área", () => {
    expect(telefonoVE.safeParse("7092066").success).toBe(false);
  });
});

describe("esquemaPreinscripcion", () => {
  const caracas = esquemaPreinscripcion({ minimoJugadores: 10, formato: "CARACAS" });

  it("se puede enviar sin jugadores", () => {
    expect(caracas.safeParse(base).success).toBe(true);
  });
  it("si hay jugadores exige el mínimo de la parada", () => {
    const r = caracas.safeParse({ ...base, jugadores: [jugador] });
    expect(r.success).toBe(false);
    expect(erroresPorCampo(r.error!).jugadores).toContain("diez");
  });
  it("pide el WhatsApp con el texto de la guía", () => {
    const r = caracas.safeParse({ ...base, whatsapp: "" });
    expect(erroresPorCampo(r.error!).whatsapp).toBe(
      "Falta tu WhatsApp para poder escribirte",
    );
  });
});

describe("esquemaMinJugadores", () => {
  it("acepta 0 y enteros positivos", () => {
    expect(esquemaMinJugadores.safeParse({ minJugadoresParaAprobar: 0 }).success).toBe(true);
    expect(esquemaMinJugadores.safeParse({ minJugadoresParaAprobar: 4 }).success).toBe(true);
  });

  it("rechaza negativos y decimales", () => {
    expect(esquemaMinJugadores.safeParse({ minJugadoresParaAprobar: -1 }).success).toBe(false);
    expect(esquemaMinJugadores.safeParse({ minJugadoresParaAprobar: 2.5 }).success).toBe(false);
  });
});
