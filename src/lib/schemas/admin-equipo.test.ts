import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { esquemaJugadorAdmin } from "./admin-equipo";

describe("esquemaJugadorAdmin (S1)", () => {
  it("permite guardar jugador incompleto sin cédula ni categorías", () => {
    const r = esquemaJugadorAdmin.safeParse({ nombre: "Carlos Pérez" });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.cedula).toBeNull();
    expect(r.data.categoriaFederacion).toBeNull();
    expect(r.data.categoriaLep).toBeNull();
    expect(r.data.estado).toBe("APROBADO");
  });

  it("normaliza cédula venezolana y acepta niveles 1.ª–7.ª en categoriaFederacion y categoriaLep", () => {
    const r = esquemaJugadorAdmin.safeParse({
      nombre: "Ana",
      apellido: "Rivas",
      cedula: "v-12.345.678",
      categoriaFederacion: "CUARTA",
      categoriaLep: "QUINTA",
      estado: "APROBADO",
      equipoDestinoId: "7",
    });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.cedula).toBe("V12345678");
    expect(r.data.categoriaFederacion).toBe("CUARTA");
    expect(r.data.categoriaLep).toBe("QUINTA");
    expect(r.data.equipoDestinoId).toBe(7);
  });

  it("rechaza cédula inválida, correo inválido y niveles fuera de 1.ª–7.ª", () => {
    expect(esquemaJugadorAdmin.safeParse({ nombre: "Luis", cedula: "123" }).success).toBe(false);
    expect(esquemaJugadorAdmin.safeParse({ nombre: "Luis", correo: "no-es-correo" }).success).toBe(false);
    expect(esquemaJugadorAdmin.safeParse({ nombre: "Luis", categoriaLep: "OCTAVA" }).success).toBe(false);
    expect(esquemaJugadorAdmin.safeParse({ nombre: "Luis", categoriaFederacion: "PRO" }).success).toBe(false);
  });

  it("ignora el campo posicion (eliminado de jugadores)", () => {
    const r = esquemaJugadorAdmin.safeParse({ nombre: "Pedro", posicion: "DRIVE" });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect("posicion" in r.data).toBe(false);
  });

  it("no guarda cedula ni valores de categoriaLep en el JSON de Auditoria de acciones admin", () => {
    const codigo = readFileSync(
      join(process.cwd(), "src/server/actions/panel/equipos.ts"),
      "utf8",
    );
    const bloquesRegistrar = codigo.match(/await registrar\([\s\S]*?\);/g) ?? [];
    expect(bloquesRegistrar.length).toBeGreaterThanOrEqual(4);
    for (const bloque of bloquesRegistrar) {
      expect(/\bcedula\s*:/.test(bloque)).toBe(false);
      expect(/\bcategoriaLep\s*:/.test(bloque)).toBe(false);
    }
  });

  it("eliminarJugadorAdmin conserva partidos previos pasando a RECHAZADO si ya tiene alineaciones", () => {
    const codigo = readFileSync(
      join(process.cwd(), "src/server/actions/panel/equipos.ts"),
      "utf8",
    );
    const idx = codigo.indexOf("export async function eliminarJugadorAdmin");
    expect(idx).toBeGreaterThan(-1);
    const bloque = codigo.slice(idx, codigo.indexOf("export async function subirLogoEquipoAdmin", idx));
    expect(bloque).toContain("db.partidoJugador.count");
    expect(bloque).toContain('estado: "RECHAZADO"');
  });

  it("guardarSerieCompletaAction permite conservar jugadores ya asignados aunque ya no estén APROBADO", () => {
    const codigo = readFileSync(
      join(process.cwd(), "src/server/actions/admin/manejar-serie.ts"),
      "utf8",
    );
    expect(codigo).toContain("yaAsignadosLocal");
    expect(codigo).toContain("yaAsignadosVis");
  });
});
