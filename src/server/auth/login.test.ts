import { describe, expect, it } from "vitest";
import { MAX_POR_IP, MAX_POR_PAR, MAX_POR_USUARIO, superaLimites } from "./login";

describe("límites de intentos de login", () => {
  it("bloquea al llegar a 5 fallos del mismo usuario desde la misma IP", () => {
    expect(superaLimites({ par: MAX_POR_PAR - 1, usuario: 4, ip: 4 })).toBe(false);
    expect(superaLimites({ par: MAX_POR_PAR, usuario: 5, ip: 5 })).toBe(true);
  });
  it("otra IP no queda bloqueada por los fallos de un tercero contra el mismo usuario", () => {
    expect(superaLimites({ par: 0, usuario: 10, ip: 0 })).toBe(false);
  });
  it("un ataque distribuido contra un usuario se frena por el tope del usuario", () => {
    expect(superaLimites({ par: 1, usuario: MAX_POR_USUARIO, ip: 1 })).toBe(true);
  });
  it("una IP que prueba muchos usuarios se frena por el tope de la IP", () => {
    expect(superaLimites({ par: 1, usuario: 1, ip: MAX_POR_IP })).toBe(true);
  });
});
