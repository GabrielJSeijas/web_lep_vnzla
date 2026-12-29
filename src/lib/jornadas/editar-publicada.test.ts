import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { esquemaEditarSeriePublicada } from "./editar-publicada";

describe("esquemaEditarSeriePublicada (S4)", () => {
  it("acepta editar jornada, hora, cancha y rivales con motivo", () => {
    const r = esquemaEditarSeriePublicada.safeParse({
      partidoBaseId: 12,
      jornada: 3,
      hora: "14:00",
      cancha: "2",
      localId: 5,
      visitanteId: 8,
      motivo: "Reprogramado por lluvia",
    });
    expect(r.success).toBe(true);
  });

  it("exige motivo obligatorio", () => {
    expect(
      esquemaEditarSeriePublicada.safeParse({
        partidoBaseId: 12,
        jornada: 1,
        hora: "10:30",
        cancha: "1",
        motivo: "",
      }).success,
    ).toBe(false);
  });

  it("rechaza el mismo equipo en ambos lados y horas inválidas", () => {
    expect(
      esquemaEditarSeriePublicada.safeParse({
        partidoBaseId: 12,
        jornada: 1,
        hora: "10:30",
        localId: 5,
        visitanteId: 5,
        motivo: "Cambio",
      }).success,
    ).toBe(false);

    expect(
      esquemaEditarSeriePublicada.safeParse({
        partidoBaseId: 12,
        jornada: 1,
        hora: "25:99",
        motivo: "Cambio",
      }).success,
    ).toBe(false);
  });

  it("editarSeriePublicadaAction nunca borra PartidoSet ni PartidoJugador", () => {
    const codigo = readFileSync(
      join(process.cwd(), "src/server/actions/admin/armar-torneo.ts"),
      "utf8",
    );
    const idx = codigo.indexOf("export async function editarSeriePublicadaAction");
    expect(idx).toBeGreaterThan(-1);
    const bloque = codigo.slice(idx);
    expect(bloque).not.toMatch(/partidoSet\.delete|partidoJugador\.delete|sets:\s*\{\s*delete/);
    expect(bloque).toMatch(/eventoPartido\.create/);
  });
});
