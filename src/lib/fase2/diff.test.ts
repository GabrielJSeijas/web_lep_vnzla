import { describe, expect, it } from "vitest";
import { diffPayload } from "./diff";

describe("diff de tickets", () => {
  it("marca lo que cambió, lo nuevo y lo que se quitó", () => {
    const { filas } = diffPayload({ cancha: "Cancha 2", hora: "10:30" }, { cancha: "Cancha 4", hora: "10:30", bloqueHorarioId: 3 });
    const por = Object.fromEntries(filas.map((f) => [f.clave, f]));
    expect(por.cancha).toMatchObject({ antes: "Cancha 2", despues: "Cancha 4", cambio: "cambiado", etiqueta: "Cancha" });
    expect(por.hora.cambio).toBe("igual");
    expect(por.bloqueHorarioId).toMatchObject({ antes: null, despues: "3", cambio: "nuevo" });
  });

  it("lo que cambió va primero", () => {
    const { filas } = diffPayload({ a: 1, b: 1 }, { a: 1, b: 2 });
    expect(filas[0].clave).toBe("b");
  });

  it("sin payload anterior todo es nuevo", () => {
    const { filas } = diffPayload(null, { sets: ["6-3", "6-4"], ganadorId: 12 });
    expect(filas.every((f) => f.cambio === "nuevo")).toBe(true);
    expect(filas.find((f) => f.clave === "sets")?.despues).toBe("6-3, 6-4");
  });

  it("aplana objetos anidados", () => {
    const { filas } = diffPayload({ marcador: { local: 6 } }, { marcador: { local: 7 } });
    expect(filas[0]).toMatchObject({ clave: "marcador.local", antes: "6", despues: "7" });
  });

  it("oculta cédula, correo, whatsapp y contacto, también anidados", () => {
    const { filas, datosOcultos } = diffPayload(
      { jugador: { nombre: "Ana", cedula: "V12345678" } },
      { jugador: { nombre: "Ana", Cedula: "V1", correo: "a@b.com", whatsapp: "+58414", contacto: "x" }, cancha: "1" },
    );
    expect(datosOcultos).toBe(true);
    const texto = JSON.stringify(filas);
    for (const privado of ["V12345678", "a@b.com", "+58414", "cedula", "correo", "whatsapp", "contacto"]) {
      expect(texto.toLowerCase()).not.toContain(privado.toLowerCase());
    }
  });

  it("sin datos privados no avisa de nada oculto", () => {
    expect(diffPayload(null, { cancha: "1" }).datosOcultos).toBe(false);
  });
});
