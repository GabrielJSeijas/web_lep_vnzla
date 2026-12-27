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

describe("esquemaPreinscripcionV2 (solo campos de la planilla)", () => {
  const v2 = esquemaPreinscripcionV2();
  const completa = {
    empresa: "Acme", marca: "Acme Padel", edicionId: "1", categorias: ["6A"], aceptaContacto: true, jugadores: [],
    facturacionRazonSocial: "Inversiones Acme, C.A.", facturacionRif: "J-12345678-9", facturacionDireccion: "Av. Principal, Caracas",
    facturacionNombre: "Ana Pérez",
    delegadoNombre: "Eva Rojas", delegadoCorreo: "eva@example.com", delegadoTelefono: "0414-123.45.67",
    capitanNombre: "Luis Gómez", capitanCorreo: "luis@example.com", capitanTelefono: "0414-123.45.67",
    contacto: "Luis Gómez", correo: "luis@example.com", whatsapp: "0414-123.45.67",
  };
  const jugador = { nombre: "Luis Gómez", cedula: "12345678", categoria: "6A", fechaNacimiento: "1990-05-20", celular: "0414-123.45.67", correo: "luis@example.com" };

  it("acepta la planilla sin sector y con los datos de la guía en blanco (Instagram, cargos)", () => {
    const r = v2.safeParse(completa);
    expect(r.success).toBe(true);
    expect(r.data?.sector).toBe("Otro");
    expect(v2.safeParse({ ...completa, jugadores: [jugador] }).success).toBe(true);
  });
  it("Instagram y cargos son opcionales: vacíos o llenos se aceptan", () => {
    expect(v2.safeParse({ ...completa, instagramEmpresa: "", cargo: "", delegadoCargo: "" }).success).toBe(true);
    expect(v2.safeParse({ ...completa, instagramEmpresa: "@acme", cargo: "Gerente", delegadoCargo: "Analista", jugadores: [{ ...jugador, instagram: "@luis" }] }).success).toBe(true);
    expect(v2.safeParse({ ...completa, jugadores: [{ ...jugador, instagram: "" }] }).success).toBe(true);
  });
  it("no pide el mínimo de jugadores", () => {
    expect(erroresPorCampo(v2.safeParse({ ...completa, facturacionNombre: "" }).error!).jugadores).toBeUndefined();
  });
  it("pide una sola categoría por formulario", () => {
    expect(v2.safeParse({ ...completa, categorias: ["6A", "7A"] }).success).toBe(false);
    expect(v2.safeParse({ ...completa, categorias: [] }).success).toBe(false);
  });
  it("un campo vacío muestra el aviso único en positivo", () => {
    const e = erroresPorCampo(
      v2.safeParse({ ...completa, empresa: "", marca: "", facturacionRazonSocial: "", facturacionNombre: "", delegadoNombre: "", delegadoCorreo: "", capitanTelefono: "" }).error!,
    );
    for (const k of ["empresa", "marca", "facturacionRazonSocial", "facturacionNombre", "delegadoNombre", "delegadoCorreo", "capitanTelefono"]) {
      expect(e[k]).toBe(FALTA_DATO);
    }
  });
  it("un dato mal escrito conserva su aviso propio", () => {
    const e = erroresPorCampo(v2.safeParse({ ...completa, delegadoCorreo: "sin-arroba", capitanTelefono: "123", facturacionRif: "123" }).error!);
    expect(e.delegadoCorreo).toBe("Escribe un correo válido");
    expect(e.capitanTelefono).toMatch(/código de área/);
    expect(e.facturacionRif).toBeTruthy();
  });
  it("el jugador lleva nombre y apellidos en una casilla, cédula, correo, nacimiento y celular", () => {
    expect(v2.safeParse({ ...completa, jugadores: [jugador] }).success).toBe(true);
    const e = erroresPorCampo(v2.safeParse({ ...completa, jugadores: [{ ...jugador, nombre: "", cedula: "", correo: "", celular: "", fechaNacimiento: "" }] }).error!);
    for (const k of ["nombre", "cedula", "correo", "celular", "fechaNacimiento"]) expect(e[`jugadores.0.${k}`]).toBe(FALTA_DATO);
  });
  it("la fecha de nacimiento debe ser válida", () => {
    const r = (f: string) => v2.safeParse({ ...completa, jugadores: [{ ...jugador, fechaNacimiento: f }] }).success;
    expect(r("2999-01-01")).toBe(false);
    expect(r("2024-01-01")).toBe(false);
    expect(r("1990-05-20")).toBe(true);
  });
  it("acepta hasta 14 jugadores y rechaza el 15", () => {
    const n = (k: number) => Array.from({ length: k }, () => jugador);
    expect(v2.safeParse({ ...completa, jugadores: n(14) }).success).toBe(true);
    expect(v2.safeParse({ ...completa, jugadores: n(15) }).success).toBe(false);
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
