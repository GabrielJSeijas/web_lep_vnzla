import { describe, expect, it } from "vitest";
import {
  cambiarCanchas, choqueAlColocar, colocarEquipo, detectarChoques, inicialesDe, intercambiarCasillas,
  partidosPorEquipo, puedeEditar, quitarEquipo, resumenAvisos, tableroVacio,
} from "./reglas";
import type { EquipoLogo } from "./tipos";

const eq = (id: string, nombre = `Equipo ${id}`): EquipoLogo => ({ id, nombre, logoUrl: null, iniciales: inicialesDe(nombre) });
const equipos = ["1", "2", "3", "4"].map((i) => eq(i));
const base = () => tableroVacio({ edicionId: "10", formato: "CARACAS", equipos, canchas: 2 });
const hueco = (t: ReturnType<typeof base>, j: number, b: number, c: number) => t.jornadas[j].bloques[b].huecos[c];

describe("tableroVacio", () => {
  it("Caracas: 6 jornadas de grupos con 3 bloques y una de eliminatorias con 3.º y 4.º", () => {
    const t = base();
    expect(t.jornadas).toHaveLength(7);
    expect(t.jornadas[0].bloques).toHaveLength(3);
    const rondas = t.jornadas[6].bloques.flatMap((b) => b.huecos.map((h) => h.ronda));
    expect(rondas).toEqual(["SEMIFINAL", "SEMIFINAL", "TERCER_PUESTO", "FINAL"]);
    expect(t.estado).toBe("BORRADOR");
  });
  it("Regiones: 5 días", () => {
    expect(tableroVacio({ edicionId: "1", formato: "REGIONES", equipos, canchas: 2 }).jornadas.filter((j) => j.numero <= 5)).toHaveLength(5);
  });
});

describe("colocar y choques", () => {
  it("coloca un equipo en un hueco vacío", () => {
    const t = base();
    const h = hueco(t, 0, 0, 0);
    const r = colocarEquipo(t, "j1", h.id, "local", equipos[0]);
    expect(r.choque).toBeNull();
    expect(hueco(r.tablero, 0, 0, 0).local?.id).toBe("1");
  });
  it("un equipo no puede estar en dos huecos del mismo bloque sin motivo", () => {
    let t = colocarEquipo(base(), "j1", hueco(base(), 0, 0, 0).id, "local", equipos[0]).tablero;
    const h2 = hueco(t, 0, 0, 1);
    const sin = colocarEquipo(t, "j1", h2.id, "local", equipos[0]);
    expect(sin.choque).toBe("EQUIPO_EN_DOS_HUECOS");
    expect(hueco(sin.tablero, 0, 0, 1).local).toBeNull();
    t = colocarEquipo(t, "j1", h2.id, "local", equipos[0], "Cambio de última hora").tablero;
    expect(hueco(t, 0, 0, 1).excepcion?.motivo).toBe("Cambio de última hora");
    expect(detectarChoques(t.jornadas[0])[0].justificado).toBe(true);
  });
  it("en otro bloque de la misma jornada sí puede, pero queda como aviso de repetido", () => {
    let t = colocarEquipo(base(), "j1", hueco(base(), 0, 0, 0).id, "local", equipos[0]).tablero;
    t = colocarEquipo(t, "j1", hueco(t, 0, 1, 0).id, "local", equipos[0]).tablero;
    expect(detectarChoques(t.jornadas[0])).toHaveLength(0);
    expect(resumenAvisos(t).equiposRepetidos[0]).toEqual({ jornada: 1, equipos: ["Equipo 1"] });
  });
  it("el mismo equipo en ambos lados es choque", () => {
    const t = colocarEquipo(base(), "j1", hueco(base(), 0, 0, 0).id, "local", equipos[0]).tablero;
    expect(choqueAlColocar(t, "j1", hueco(t, 0, 0, 0).id, "visitante", "1")).toBe("MISMO_EQUIPO_AMBOS_LADOS");
  });
  it("quita e intercambia", () => {
    let t = colocarEquipo(base(), "j1", hueco(base(), 0, 0, 0).id, "local", equipos[0]).tablero;
    t = colocarEquipo(t, "j1", hueco(t, 0, 0, 1).id, "visitante", equipos[1]).tablero;
    t = intercambiarCasillas(t, { huecoId: hueco(t, 0, 0, 0).id, lado: "local" }, { huecoId: hueco(t, 0, 0, 1).id, lado: "visitante" });
    expect(hueco(t, 0, 0, 0).local?.id).toBe("2");
    expect(hueco(t, 0, 0, 1).visitante?.id).toBe("1");
    t = quitarEquipo(t, hueco(t, 0, 0, 0).id, "local");
    expect(hueco(t, 0, 0, 0).local).toBeNull();
  });
});

describe("canchas", () => {
  it("sube y baja, pero no quita una cancha con partido", () => {
    let t = base();
    const sube = cambiarCanchas(t, "j1", "j1-b1", 1);
    expect(sube.ok && sube.tablero.jornadas[0].bloques[0].canchas).toBe(3);
    if (sube.ok) t = sube.tablero;
    t = colocarEquipo(t, "j1", t.jornadas[0].bloques[0].huecos[2].id, "local", equipos[0]).tablero;
    const baja = cambiarCanchas(t, "j1", "j1-b1", -1);
    expect(baja.ok).toBe(false);
  });
  it("no baja de una cancha", () => {
    const t = tableroVacio({ edicionId: "1", formato: "CARACAS", equipos, canchas: 1 });
    expect(cambiarCanchas(t, "j1", "j1-b1", -1).ok).toBe(false);
  });
});

describe("avisos, lista por equipo y edición", () => {
  it("cuenta huecos vacíos y equipos sin partido en jornadas de grupos", () => {
    const a = resumenAvisos(base());
    expect(a.huecosVacios).toBeGreaterThan(0);
    expect(a.equiposSinPartido[0].equipos).toHaveLength(4);
    expect(a.equiposSinPartido.map((x) => x.jornada)).not.toContain(7);
  });
  it("la lista por equipo incluye a todos, incluso sin partidos", () => {
    let t = colocarEquipo(base(), "j1", hueco(base(), 0, 0, 0).id, "local", equipos[0]).tablero;
    t = colocarEquipo(t, "j1", hueco(t, 0, 0, 0).id, "visitante", equipos[1]).tablero;
    const l = partidosPorEquipo(t);
    expect(l).toHaveLength(4);
    expect(l[0].partidos[0].rival?.id).toBe("2");
    expect(l[3].partidos).toHaveLength(0);
  });
  it("publicadas o edición finalizada: no se edita", () => {
    expect(puedeEditar({ estado: "BORRADOR" })).toBe(true);
    expect(puedeEditar({ estado: "PUBLICADAS" })).toBe(false);
    expect(puedeEditar({ estado: "BORRADOR" }, undefined, true)).toBe(false);
  });
  it("iniciales", () => {
    expect(inicialesDe("Banco Andino")).toBe("BA");
    expect(inicialesDe("Acme")).toBe("AC");
  });
});
