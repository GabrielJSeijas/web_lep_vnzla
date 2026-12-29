import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  calcularChecklistInscripcion,
  etiquetaNivelPadel,
  NIVELES_CATEGORIA_PADEL,
  puedeEditarMiInscripcion,
  puedeVerTorneoEquipo,
} from "./preinscripcion";

describe("preinscripcion · reglas de las 2 vistas del portal /equipo", () => {
  it("oculta Torneo y Rivales mientras el torneo no está EN_JUEGO", () => {
    expect(puedeVerTorneoEquipo("PREINSCRITO", "INSCRIPCIONES_ABIERTAS")).toBe(false);
    expect(puedeVerTorneoEquipo("APROBADO", "PROXIMAMENTE")).toBe(false);
    expect(puedeVerTorneoEquipo("APROBADO", "INSCRIPCIONES_ABIERTAS")).toBe(false);
  });

  it("oculta Torneo y Rivales si el equipo no está APROBADO aunque la edición esté EN_JUEGO", () => {
    expect(puedeVerTorneoEquipo("PREINSCRITO", "EN_JUEGO")).toBe(false);
    expect(puedeVerTorneoEquipo("DEVUELTO", "EN_JUEGO")).toBe(false);
    expect(puedeVerTorneoEquipo("RETIRADO", "EN_JUEGO")).toBe(false);
  });

  it("habilita Torneo y Rivales solo cuando está APROBADO y la edición está EN_JUEGO o FINALIZADA", () => {
    expect(puedeVerTorneoEquipo("APROBADO", "EN_JUEGO")).toBe(true);
    expect(puedeVerTorneoEquipo("APROBADO", "FINALIZADA")).toBe(true);
  });

  it("permite editar datos propios mientras no esté EN_JUEGO/FINALIZADA ni RETIRADO", () => {
    expect(puedeEditarMiInscripcion("PREINSCRITO", "INSCRIPCIONES_ABIERTAS")).toBe(true);
    expect(puedeEditarMiInscripcion("DEVUELTO", "INSCRIPCIONES_ABIERTAS")).toBe(true);
    expect(puedeEditarMiInscripcion("APROBADO", "INSCRIPCIONES_ABIERTAS")).toBe(true);
    expect(puedeEditarMiInscripcion("APROBADO", "EN_JUEGO")).toBe(false);
    expect(puedeEditarMiInscripcion("APROBADO", "FINALIZADA")).toBe(false);
    expect(puedeEditarMiInscripcion("RETIRADO", "INSCRIPCIONES_ABIERTAS")).toBe(false);
  });
});

describe("preinscripcion · niveles de categoría de pádel (1.ª a 7.ª)", () => {
  it("contiene exactamente las 7 opciones sin FK", () => {
    expect(NIVELES_CATEGORIA_PADEL).toHaveLength(7);
    expect(etiquetaNivelPadel("PRIMERA")).toBe("1.ª");
    expect(etiquetaNivelPadel("CUARTA")).toBe("4.ª");
    expect(etiquetaNivelPadel("SEPTIMA")).toBe("7.ª");
    expect(etiquetaNivelPadel(null)).toBeNull();
  });
});

describe("preinscripcion · checklist de datos faltantes", () => {
  it("marca como faltantes logo, cargo, cédula y categoría Federación cuando faltan", () => {
    const res = calcularChecklistInscripcion({
      empresa: "Mi Empresa",
      marca: "Equipo Demo",
      instagramEmpresa: "",
      facturacionRazonSocial: "Mi Empresa CA",
      facturacionRif: "J123456789",
      facturacionDireccion: "Av. Principal",
      facturacionNombre: "Ana",
      delegadoNombre: "Ana",
      delegadoCargo: "",
      delegadoCorreo: "ana@empresa.com",
      delegadoTelefono: "+584141234567",
      capitanNombre: "Luis",
      capitanCorreo: "luis@empresa.com",
      capitanTelefono: "+584141234568",
      minimoJugadores: 2,
      jugadores: [{ nombre: "Luis", cedula: null, fechaNacimiento: "1990-01-01", celular: "+58414", categoriaFederacion: null }],
    });

    expect(res.completo).toBe(false);
    const claves = res.faltantes.map((f) => f.clave);
    expect(claves).toContain("logoUrl");
    expect(claves).toContain("instagramEmpresa");
    expect(claves).toContain("delegadoCargo");
    expect(claves).toContain("jugadoresMinimo");
    expect(claves).toContain("jugadoresCedula");
    expect(claves).toContain("jugadoresCategoriaFed");
  });

  it("reporta completo cuando todos los campos y jugadores están llenos", () => {
    const res = calcularChecklistInscripcion({
      logoUrl: "/uploads/logos/a.png",
      empresa: "Mi Empresa",
      marca: "Equipo Demo",
      instagramEmpresa: "@demo",
      facturacionRazonSocial: "Mi Empresa CA",
      facturacionRif: "J123456789",
      facturacionDireccion: "Av. Principal",
      facturacionNombre: "Ana",
      delegadoNombre: "Ana",
      delegadoCargo: "Gerente",
      delegadoCorreo: "ana@empresa.com",
      delegadoTelefono: "+584141234567",
      capitanNombre: "Luis",
      capitanCorreo: "luis@empresa.com",
      capitanTelefono: "+584141234568",
      minimoJugadores: 1,
      jugadores: [
        {
          nombre: "Luis",
          cedula: "V12345678",
          fechaNacimiento: "1990-01-01",
          celular: "+584141234567",
          categoriaFederacion: "QUINTA",
        },
      ],
    });

    expect(res.completo).toBe(true);
    expect(res.faltantes).toHaveLength(0);
    expect(res.completados).toBe(res.total);
  });
});

describe("seguridad S0b · blindaje estricto de categoriaLep y posicion", () => {
  const archivosPortalEquipo = [
    join(process.cwd(), "src/server/actions/mi-inscripcion.ts"),
    join(process.cwd(), "src/components/equipo/MiInscripcionView.tsx"),
    join(process.cwd(), "src/server/actions/inscripcion.ts"),
  ];

  for (const ruta of archivosPortalEquipo) {
    it(`${ruta.split(/[\\/]/).pop()} no referencia categoriaLep ni posicion de jugador`, () => {
      const codigo = readFileSync(ruta, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, "");
      expect(/\bcategoriaLep\b/i.test(codigo)).toBe(false);
      expect(/\bposicion\b/i.test(codigo)).toBe(false);
    });
  }
});
