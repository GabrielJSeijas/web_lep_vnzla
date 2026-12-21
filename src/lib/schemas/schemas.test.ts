import { describe, expect, it } from "vitest";
import { erroresPorCampo, esquemaBolsa, esquemaMinJugadores, esquemaPreinscripcion, esquemaPreinscripcionV2, telefonoVE } from "./index";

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
  const caracas = esquemaPreinscripcion();

  it("se puede enviar sin jugadores", () => {
    expect(caracas.safeParse(base).success).toBe(true);
  });
  it("no exige mínimo de jugadores para enviar", () => {
    expect(caracas.safeParse({ ...base, jugadores: [jugador] }).success).toBe(true);
  });
  it("el jugador ya no necesita posición", () => {
    const { posicion: _p, ...sinPosicion } = jugador;
    void _p;
    expect(caracas.safeParse({ ...base, jugadores: [sinPosicion] }).success).toBe(true);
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

describe("esquemaPreinscripcionV2", () => {
  const v2 = esquemaPreinscripcionV2();
  const completa = {
    ...base,
    facturacionNombre: "Ana", facturacionApellido: "Pérez", facturacionTelefono: "0414-123.45.67",
    capitanNombre: "Luis", capitanTelefono: "0414-123.45.67",
    delegadoNombre: "Eva", delegadoTelefono: "0414-123.45.67",
  };
  const jugadorV2 = { nombre: "Luis", apellido: "Gómez", cedula: "12345678", categoria: "6A", celular: "0414-123.45.67", correo: "luis@example.com" };

  it("acepta la planilla completa sin mínimo de jugadores", () => {
    expect(v2.safeParse(completa).success).toBe(true);
    expect(v2.safeParse({ ...completa, jugadores: [jugadorV2] }).success).toBe(true);
  });
  it("avisa qué falta de facturación y de capitán, sin pedir mínimo", () => {
    const r = v2.safeParse({ ...completa, facturacionNombre: "", capitanNombre: "" });
    const e = erroresPorCampo(r.error!);
    expect(e.facturacionNombre).toBeTruthy();
    expect(e.capitanNombre).toBeTruthy();
    expect(e.jugadores).toBeUndefined();
  });
  it("el jugador necesita celular y correo", () => {
    const r = v2.safeParse({ ...completa, jugadores: [{ ...jugadorV2, celular: "", correo: "" }] });
    const e = erroresPorCampo(r.error!);
    expect(e["jugadores.0.celular"]).toBeTruthy();
    expect(e["jugadores.0.correo"]).toBeTruthy();
  });
});

describe("esquemaBolsa", () => {
  const b = { nombre: "Ana", categoria: "6A", edicionId: "1", correo: "ana@example.com", telefono: "0414-123.45.67", aceptaPublicar: true };
  it("quien busca equipo debe indicar posición (drive, revés o indistinto)", () => {
    expect(esquemaBolsa.safeParse({ ...b, tipo: "BUSCO_EQUIPO" }).success).toBe(false);
    expect(esquemaBolsa.safeParse({ ...b, tipo: "BUSCO_EQUIPO", posicion: "INDISTINTO" }).success).toBe(true);
  });
  it("un equipo que busca jugador no indica posición", () => {
    expect(esquemaBolsa.safeParse({ ...b, tipo: "BUSCO_JUGADOR" }).success).toBe(true);
  });
});
