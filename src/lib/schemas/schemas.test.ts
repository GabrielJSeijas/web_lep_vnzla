import { describe, expect, it } from "vitest";
import { erroresPorCampo, esquemaBolsa, esquemaMinJugadores, esquemaPreinscripcionV2, FALTA_DATO, telefonoVE } from "./index";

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

describe("esquemaPreinscripcionV2", () => {
  const v2 = esquemaPreinscripcionV2();
  const completa = {
    ...base,
    facturacionRazonSocial: "Inversiones Acme, C.A.", facturacionRif: "J-12345678-9", facturacionDireccion: "Av. Principal, Caracas",
    facturacionNombre: "Ana", facturacionApellido: "Pérez", facturacionTelefono: "0414-123.45.67",
    contactoNombre: "Ana", contactoApellido: "Pérez", cargo: "Gerente",
    capitanNombre: "Luis", capitanCorreo: "luis@example.com", capitanTelefono: "0414-123.45.67",
    delegadoNombrePila: "Eva", delegadoApellido: "Rojas", delegadoCargo: "Analista",
    delegadoNombre: "Eva", delegadoCorreo: "eva@example.com", delegadoTelefono: "0414-123.45.67",
    instagramEmpresa: "@acme",
  };
  const jugadorV2 = { nombre: "Luis", apellido: "Gómez", cedula: "12345678", categoria: "6A", fechaNacimiento: "1990-05-20", celular: "0414-123.45.67", correo: "luis@example.com", instagram: "@luis" };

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
  it("pide una sola categoría por formulario", () => {
    expect(v2.safeParse({ ...completa, categorias: ["6A", "7A"] }).success).toBe(false);
    expect(v2.safeParse({ ...completa, categorias: [] }).success).toBe(false);
  });
  it("revisa razón social, RIF y dirección", () => {
    const e = erroresPorCampo(v2.safeParse({ ...completa, facturacionRazonSocial: "", facturacionRif: "123", facturacionDireccion: "" }).error!);
    expect(e.facturacionRazonSocial).toBeTruthy();
    expect(e.facturacionRif).toBeTruthy();
    expect(e.facturacionDireccion).toBeTruthy();
  });
  it("delegado y capitán llevan correo y celular", () => {
    const e = erroresPorCampo(v2.safeParse({ ...completa, delegadoCorreo: "", capitanTelefono: "" }).error!);
    expect(e.delegadoCorreo).toBeTruthy();
    expect(e.capitanTelefono).toBeTruthy();
  });
  it("el jugador necesita fecha de nacimiento válida", () => {
    const r = (f: string) => v2.safeParse({ ...completa, jugadores: [{ ...jugadorV2, fechaNacimiento: f }] }).success;
    expect(r("")).toBe(false);
    expect(r("2999-01-01")).toBe(false);
    expect(r("2024-01-01")).toBe(false);
    expect(r("1990-05-20")).toBe(true);
  });
  it("acepta hasta 14 jugadores y rechaza el 15", () => {
    const n = (k: number) => Array.from({ length: k }, () => jugadorV2);
    expect(v2.safeParse({ ...completa, jugadores: n(14) }).success).toBe(true);
    expect(v2.safeParse({ ...completa, jugadores: n(15) }).success).toBe(false);
  });
  it("el jugador necesita celular y correo", () => {
    const r = v2.safeParse({ ...completa, jugadores: [{ ...jugadorV2, celular: "", correo: "" }] });
    const e = erroresPorCampo(r.error!);
    expect(e["jugadores.0.celular"]).toBeTruthy();
    expect(e["jugadores.0.correo"]).toBeTruthy();
  });
});

describe("esquemaPreinscripcionV2: campos obligatorios", () => {
  const v2 = esquemaPreinscripcionV2();
  const completa = {
    ...base, facturacionRazonSocial: "Acme, C.A.", facturacionRif: "J-12345678-9", facturacionDireccion: "Av. Principal, Caracas",
    facturacionNombre: "Ana", facturacionApellido: "Pérez", facturacionTelefono: "0414-123.45.67",
    contactoNombre: "Ana", contactoApellido: "Pérez", cargo: "Gerente",
    capitanNombre: "Ana Pérez", capitanCorreo: "ana@example.com", capitanTelefono: "0414-123.45.67",
    delegadoNombrePila: "Eva", delegadoApellido: "Rojas", delegadoCargo: "Analista",
    delegadoNombre: "Eva Rojas", delegadoCorreo: "eva@example.com", delegadoTelefono: "0414-123.45.67",
    instagramEmpresa: "@acme",
  };
  it("un campo vacío muestra el aviso único en positivo", () => {
    const e = erroresPorCampo(
      v2.safeParse({ ...completa, empresa: "", cargo: "", whatsapp: "", correo: "", instagramEmpresa: "", delegadoCargo: "", delegadoApellido: "" }).error!,
    );
    for (const k of ["empresa", "cargo", "whatsapp", "correo", "instagramEmpresa", "delegadoCargo", "delegadoApellido"]) {
      expect(e[k]).toBe(FALTA_DATO);
    }
  });
  it("un dato mal escrito conserva su aviso propio", () => {
    const e = erroresPorCampo(v2.safeParse({ ...completa, correo: "sin-arroba", whatsapp: "123" }).error!);
    expect(e.correo).toBe("Escribe un correo válido");
    expect(e.whatsapp).toMatch(/código de área/);
  });
  it("el Instagram del jugador es obligatorio", () => {
    const j = { nombre: "Luis", apellido: "Gómez", cedula: "12345678", categoria: "6A", fechaNacimiento: "1990-05-20", celular: "0414-123.45.67", correo: "luis@example.com", instagram: "" };
    const e = erroresPorCampo(v2.safeParse({ ...completa, jugadores: [j] }).error!);
    expect(e["jugadores.0.instagram"]).toBe(FALTA_DATO);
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
