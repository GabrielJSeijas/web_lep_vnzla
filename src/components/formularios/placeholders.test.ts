import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// DEC-10: todo campo de los formularios lleva su texto de ejemplo. Esta prueba
// revisa los .tsx para que un campo nuevo sin placeholder se note.

const RAIZ = join(__dirname, "..", "..");

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) return archivos(ruta);
    return ruta.endsWith(".tsx") ? [ruta] : [];
  });
}

/** Etiquetas JSX `<Nombre ...>` con sus atributos; respeta las llaves {…} (llevan `=>`). */
function etiquetas(codigo: string, nombre: string) {
  const resultado: string[] = [];
  const inicio = new RegExp(`<${nombre}(?=[\\s/>])`, "g");
  for (let m = inicio.exec(codigo); m; m = inicio.exec(codigo)) {
    let i = m.index + m[0].length;
    let profundidad = 0;
    for (; i < codigo.length; i++) {
      const c = codigo[i];
      if (c === "{") profundidad++;
      else if (c === "}") profundidad--;
      else if (c === ">" && profundidad === 0) break;
    }
    resultado.push(codigo.slice(m.index, i + 1));
  }
  return resultado;
}

const sinEjemplo = (etiqueta: string) => /type="(date|time|hidden)"/.test(etiqueta);

describe("placeholders de los formularios (DEC-10)", () => {
  const todos = archivos(RAIZ).filter((f) => !f.endsWith("placeholders.test.ts"));

  it("revisa un número razonable de campos", () => {
    const campos = todos.flatMap((f) => etiquetas(readFileSync(f, "utf8"), "Texto"));
    expect(campos.length).toBeGreaterThan(40);
  });

  it("cada Texto y AreaTexto tiene placeholder (salvo fecha y hora)", () => {
    const faltan: string[] = [];
    for (const f of todos) {
      const codigo = readFileSync(f, "utf8");
      for (const nombre of ["Texto", "AreaTexto"]) {
        for (const e of etiquetas(codigo, nombre)) {
          if (!sinEjemplo(e) && !e.includes("placeholder=")) faltan.push(`${f.replace(RAIZ, "src")}: ${e.slice(0, 90)}`);
        }
      }
    }
    expect(faltan).toEqual([]);
  });

  it("cada Lista dice qué elegir (vacio)", () => {
    const faltan: string[] = [];
    for (const f of todos) {
      for (const e of etiquetas(readFileSync(f, "utf8"), "Lista")) {
        if (!e.includes("vacio=")) faltan.push(`${f.replace(RAIZ, "src")}: ${e.slice(0, 90)}`);
      }
    }
    expect(faltan).toEqual([]);
  });

  it("teléfono, cédula y marcadores no usan type=number", () => {
    const mal: string[] = [];
    for (const f of todos) {
      for (const nombre of ["Texto", "Suelto"]) {
        for (const e of etiquetas(readFileSync(f, "utf8"), nombre)) {
          if (/type="number"/.test(e)) mal.push(`${f.replace(RAIZ, "src")}: ${e.slice(0, 90)}`);
        }
      }
    }
    expect(mal).toEqual([]);
  });
});
