import { describe, expect, it } from "vitest";
import {
  aprobarSinAlertas, cedulasSinAlertas, contarCola, contarDecisiones, faltantesParaAprobar, filtroColaDe,
  filtrarCola, filtrarEquipos, ordenarEquipos, puedeAprobar, type ItemCola, type ItemEquipo,
} from "./revision";

const jugs = [
  { cedula: "V1", alertas: [] as string[] },
  { cedula: "V2", alertas: ["Cédula repetida"] },
  { cedula: "V3", alertas: [] as string[] },
];

describe("mínimo de jugadores para aprobar", () => {
  it("con mínimo 0 se puede aprobar con 0 aprobados", () => {
    expect(puedeAprobar(0, 0)).toBe(true);
    expect(faltantesParaAprobar(0, 0)).toBe(0);
  });
  it("con mínimo mayor que 0 hay que alcanzarlo", () => {
    expect(puedeAprobar(5, 4)).toBe(false);
    expect(faltantesParaAprobar(5, 4)).toBe(1);
    expect(puedeAprobar(5, 5)).toBe(true);
    expect(puedeAprobar(5, 9)).toBe(true);
    expect(faltantesParaAprobar(5, 9)).toBe(0);
  });
});

describe("decisiones por jugador", () => {
  it("cuenta aprobados, rechazados y sin revisar", () => {
    expect(contarDecisiones(jugs, { V1: "aprobado", V2: "rechazado" })).toEqual({ aprobados: 1, rechazados: 1, sinRevisar: 1 });
    expect(contarDecisiones(jugs, {})).toEqual({ aprobados: 0, rechazados: 0, sinRevisar: 3 });
  });
  it("«Aprobar sin alertas» nunca toca filas con alertas ni las ya decididas", () => {
    expect(cedulasSinAlertas(jugs, {})).toEqual(["V1", "V3"]);
    const r = aprobarSinAlertas(jugs, { V3: "rechazado" });
    expect(r).toEqual({ V3: "rechazado", V1: "aprobado" });
    expect(r.V2).toBeUndefined();
  });
  it("sin alertas en ninguna fila aprueba todas", () => {
    const limpios = [{ cedula: "A", alertas: [] }, { cedula: "B", alertas: [] }];
    expect(aprobarSinAlertas(limpios, {})).toEqual({ A: "aprobado", B: "aprobado" });
  });
});

const cola: ItemCola[] = [
  { id: 1, empresa: "Distribuidora Andina", marca: null, contacto: "María Pérez", situacion: "NUEVA", creadaEn: "2026-12-10T10:00:00Z", categorias: ["6A"] },
  { id: 2, empresa: "Banco Sol", marca: "Sol", contacto: "José", situacion: "DEVUELTA", creadaEn: "2026-12-12T10:00:00Z", categorias: ["7A", "S11"] },
  { id: 3, empresa: "Textiles Ávila", marca: null, contacto: "Ana", situacion: "NUEVA", creadaEn: "2026-12-14T10:00:00Z", categorias: ["M45"] },
  { id: 4, empresa: "Agro Sur", marca: null, contacto: "Luis", situacion: "APROBADA", creadaEn: "2026-12-01T10:00:00Z", categorias: ["6A"] },
];

describe("cola de preinscripciones", () => {
  it("el filtro inicial es «nueva» y lo desconocido cae ahí", () => {
    expect(filtroColaDe(undefined)).toBe("nueva");
    expect(filtroColaDe("cualquier cosa")).toBe("nueva");
    expect(filtroColaDe("aprobada")).toBe("aprobada");
  });
  it("filtra por situación y ordena de más nueva a más vieja", () => {
    expect(filtrarCola(cola, "nueva", "").map((i) => i.id)).toEqual([3, 1]);
    expect(filtrarCola(cola, "todas", "").map((i) => i.id)).toEqual([3, 2, 1, 4]);
  });
  it("busca sin tildes ni mayúsculas, por empresa, contacto o categoría", () => {
    expect(filtrarCola(cola, "todas", "avila").map((i) => i.id)).toEqual([3]);
    expect(filtrarCola(cola, "todas", "maria").map((i) => i.id)).toEqual([1]);
    expect(filtrarCola(cola, "todas", "s11").map((i) => i.id)).toEqual([2]);
    expect(filtrarCola(cola, "nueva", "banco")).toEqual([]);
  });
  it("cuenta cada píldora", () => {
    expect(contarCola(cola)).toEqual({ todas: 4, nueva: 2, devuelta: 1, aprobada: 1 });
  });
});

const equipos: ItemEquipo[] = [
  { id: 1, nombre: "Zeta", situacion: "APROBADO", pendientes: 0, categoriaId: 1 },
  { id: 2, nombre: "Alfa", situacion: "APROBADO", pendientes: 0, categoriaId: 2 },
  { id: 3, nombre: "Medio", situacion: "APROBADO", pendientes: 2, categoriaId: 1 },
  { id: 4, nombre: "Baja", situacion: "RETIRADO", pendientes: 0, categoriaId: 1 },
];

describe("cola de equipos", () => {
  it("ordena con pendientes → aprobados A-Z → retirados", () => {
    expect(ordenarEquipos(equipos).map((e) => e.id)).toEqual([3, 2, 1, 4]);
  });
  it("oculta retirados salvo que se pidan", () => {
    expect(filtrarEquipos(equipos, {}).map((e) => e.id)).toEqual([3, 2, 1]);
    expect(filtrarEquipos(equipos, { verRetirados: true }).map((e) => e.id)).toEqual([3, 2, 1, 4]);
  });
  it("«con pendientes» solo deja equipos con jugadores por revisar", () => {
    expect(filtrarEquipos(equipos, { soloPendientes: true }).map((e) => e.id)).toEqual([3]);
  });
  it("filtra por categoría y por texto", () => {
    expect(filtrarEquipos(equipos, { categoriaId: 1 }).map((e) => e.id)).toEqual([3, 1]);
    expect(filtrarEquipos(equipos, { texto: "alf" }).map((e) => e.id)).toEqual([2]);
  });
});
