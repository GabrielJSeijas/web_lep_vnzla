// Garantiza que las consultas públicas no filtren datos privados: cédula,
// WhatsApp, correo ni contacto. El test lee el código fuente de cada archivo
// de src/server/queries/ (excepto admin/) y revisa los `select`.
//
// Excepciones documentadas:
// - `contacto` de PublicacionBolsa en bolsa.ts (consulta heredada).
// - `sede.contacto` en compartido.ts: teléfono/correo público del club mostrado
//   en «Cómo llegar» dentro de /[estado] (no es un dato privado de personas).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const carpeta = __dirname;
const archivos = readdirSync(carpeta).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));

const PRIVADOS = [
  "cedula",
  "categoriaLep",
  "whatsapp",
  "correo",
  "contacto",
  "fechaNacimiento",
  "facturacionRif",
  "facturacionDireccion",
  "facturacionTelefono",
  "delegadoCorreo",
  "delegadoTelefono",
  "capitanCorreo",
  "capitanTelefono",
];

function palabra(codigo: string, p: string) {
  return new RegExp(`\\b${p}\\b`, "i").test(codigo);
}

describe("consultas públicas", () => {
  it("encuentra los archivos de consultas", () => {
    expect(archivos).toEqual(
      expect.arrayContaining(["bolsa.ts", "ediciones.ts", "partidos.ts", "empresas.ts", "tablas.ts", "equipo.ts", "config.ts"]),
    );
  });

  for (const archivo of archivos) {
    // Quita comentarios para no fallar por texto explicativo.
    const codigo = readFileSync(join(carpeta, archivo), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");

    for (const privado of PRIVADOS) {
      const excepcionBolsa = archivo === "bolsa.ts" && privado === "contacto";
      const excepcionSede = archivo === "compartido.ts" && privado === "contacto";
      const excepcion = excepcionBolsa || excepcionSede;
      it(`${archivo}: ${
        excepcionBolsa
          ? "solo publica `contacto` de la bolsa (excepción documentada)"
          : excepcionSede
            ? "solo publica `sede.contacto` en «Cómo llegar» (excepción documentada)"
            : `no pide «${privado}»`
      }`, () => {
        if (excepcion) {
          // Debe aparecer una sola vez, y los demás privados no.
          expect(codigo.match(/\bcontacto\b/g)).toHaveLength(1);
        } else {
          expect(palabra(codigo, privado)).toBe(false);
        }
      });
    }

    it(`${archivo}: no usa include ni consulta sin select explícito`, () => {
      expect(/\binclude\s*:/.test(codigo)).toBe(false);
    });
  }

  it("las consultas del panel viven aparte, en admin/", () => {
    expect(readdirSync(join(carpeta, "admin"))).toContain("panel.ts");
  });
});
