import { describe, expect, it } from "vitest";
import { erroresPorCampo, esquemaBolsa, esquemaMinJugadores, esquemaPreinscripcionV2, FALTA_DATO, telefonoVE } from "./index";

describe("telefonoVE", () => {
  it("acepta formato con código de área y lo limpia", () => {
    expect(telefonoVE.parse("+58 (422) 709-2066")).toBe("+584227092066");
  });
  it("rechaza un número sin código de área", () => {
    expect(telefonoVE.safeParse("7092066").success).toBe(false);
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

describe("esquemaPreinscripcionV2 (envío incompleto permitido)", () => {
  const v2 = esquemaPreinscripcionV2();
  /** Lo mínimo para enviar: empresa, equipo, edición, categoría, datos del capitán y la casilla. */
  const minima = {
    empresa: "Acme", marca: "Acme Padel", edicionId: "1", categorias: ["6A"], aceptaContacto: true, jugadores: [],
    capitanNombre: "Luis Gómez", capitanCorreo: "luis@example.com", capitanTelefono: "0414-123.45.67",
    contacto: "Luis Gómez", correo: "luis@example.com", whatsapp: "0414-123.45.67",
  };
  const completa = {
    ...minima,
    facturacionRazonSocial: "Inversiones Acme, C.A.", facturacionRif: "J-12345678-9", facturacionDireccion: "Av. Principal, Caracas",
    facturacionNombre: "Ana Pérez",
    delegadoNombre: "Eva Rojas", delegadoCorreo: "eva@example.com", delegadoTelefono: "0414-123.45.67",
  };
  const jugador = {
    nombre: "Luis Gómez", cedula: "12345678", categoria: "6A", categoriaFederacion: "SEXTA",
    fechaNacimiento: "1990-05-20", celular: "0414-123.45.67",
  };

  it("acepta lo mínimo: empresa, equipo, categoría y capitán", () => {
    const r = v2.safeParse(minima);
    expect(r.success).toBe(true);
    expect(r.data?.sector).toBe("Otro");
    expect(r.data?.facturacionRif).toBeUndefined();
    expect(r.data?.delegadoNombre).toBeUndefined();
  });
  it("acepta la planilla completa con jugadores", () => {
    expect(v2.safeParse({ ...completa, jugadores: [jugador] }).success).toBe(true);
  });
  it("sigue pidiendo los datos del capitán con el aviso único", () => {
    const e = erroresPorCampo(
      v2.safeParse({ ...minima, empresa: "", marca: "", capitanNombre: "", capitanCorreo: "", capitanTelefono: "" }).error!,
    );
    for (const k of ["empresa", "marca", "capitanNombre", "capitanCorreo", "capitanTelefono"]) expect(e[k]).toBe(FALTA_DATO);
  });
  it("delegado y facturación vacíos no bloquean el envío", () => {
    const vacios = { delegadoNombre: "", delegadoCorreo: "", delegadoTelefono: "", facturacionRazonSocial: "", facturacionRif: "", facturacionDireccion: "", facturacionNombre: "" };
    expect(v2.safeParse({ ...minima, ...vacios }).success).toBe(true);
  });
  it("un dato opcional mal escrito conserva su aviso propio", () => {
    const e = erroresPorCampo(
      v2.safeParse({ ...minima, delegadoCorreo: "sin-arroba", delegadoTelefono: "123", facturacionRif: "123" }).error!,
    );
    expect(e.delegadoCorreo).toBe("Escribe un correo válido");
    expect(e.delegadoTelefono).toMatch(/código de área/);
    expect(e.facturacionRif).toBeTruthy();
  });
  it("Instagram y cargos se aceptan vacíos o llenos", () => {
    expect(v2.safeParse({ ...minima, instagramEmpresa: "", cargo: "", delegadoCargo: "" }).success).toBe(true);
    expect(v2.safeParse({ ...minima, instagramEmpresa: "@acme", cargo: "Gerente", delegadoCargo: "Analista" }).success).toBe(true);
  });
  it("pide una sola categoría por formulario", () => {
    expect(v2.safeParse({ ...minima, categorias: ["6A", "7A"] }).success).toBe(false);
    expect(v2.safeParse({ ...minima, categorias: [] }).success).toBe(false);
  });
  it("de un jugador solo hace falta el nombre; lo demás se completa después", () => {
    const r = v2.safeParse({ ...minima, jugadores: [{ nombre: "Luis Gómez" }] });
    expect(r.success).toBe(true);
    expect(r.data?.jugadores[0].cedula).toBeUndefined();
    expect(v2.safeParse({ ...minima, jugadores: [{ nombre: "Luis Gómez", cedula: "", fechaNacimiento: "", celular: "", categoriaFederacion: "" }] }).success).toBe(true);
  });
  it("un jugador sin nombre muestra el aviso único", () => {
    const e = erroresPorCampo(v2.safeParse({ ...minima, jugadores: [{ nombre: "", cedula: "12345678" }] }).error!);
    expect(e["jugadores.0.nombre"]).toBe(FALTA_DATO);
  });
  it("valida cédula y fecha de nacimiento solo si se escriben", () => {
    const r = (j: object) => v2.safeParse({ ...minima, jugadores: [{ nombre: "Luis Gómez", ...j }] }).success;
    expect(r({ cedula: "abc" })).toBe(false);
    expect(r({ fechaNacimiento: "2999-01-01" })).toBe(false);
    expect(r({ fechaNacimiento: "2024-01-01" })).toBe(false);
    expect(r({ fechaNacimiento: "1990-05-20" })).toBe(true);
  });
  it("la categoría de federación va de 1.ª a 7.ª y acepta vacía", () => {
    const r = (c: unknown) => v2.safeParse({ ...minima, jugadores: [{ nombre: "Luis Gómez", categoriaFederacion: c }] }).success;
    expect(r("PRIMERA")).toBe(true);
    expect(r("SEPTIMA")).toBe(true);
    expect(r(null)).toBe(true);
    expect(r("")).toBe(true);
    expect(r("OCTAVA")).toBe(false);
  });
  it("no deja pasar la categoría LEP del jugador", () => {
    const r = v2.safeParse({ ...minima, jugadores: [{ nombre: "Luis Gómez", categoriaLep: "PRIMERA" }] });
    expect(r.success).toBe(true);
    expect(r.data?.jugadores[0]).not.toHaveProperty("categoriaLep");
  });
  it("acepta hasta 14 jugadores y rechaza el 15", () => {
    const n = (k: number) => Array.from({ length: k }, () => jugador);
    expect(v2.safeParse({ ...minima, jugadores: n(14) }).success).toBe(true);
    expect(v2.safeParse({ ...minima, jugadores: n(15) }).success).toBe(false);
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
