import { describe, expect, it } from "vitest";
import { CONFIG_POR_DEFECTO } from "./config";

describe("configuración de la web", () => {
  it("sin fila en la base, la web arranca en Pre-LEP y con resultados privados", () => {
    expect(CONFIG_POR_DEFECTO).toEqual({ etapa: "PRE_LEP", resultadosPublicos: false });
  });
});
