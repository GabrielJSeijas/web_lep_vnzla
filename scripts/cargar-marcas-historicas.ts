// Carga a la base los logos que hoy salen del archivo fijo src/data/patrocinantes.ts:
// patrocinantes principales, aliados y equipos de la temporada 2026.
// Ejecutar: npm run db:cargar-marcas   (se puede repetir sin duplicar).
// Una marca que ya existe (mismo logo o mismo nombre) NO se toca: si se apagó un interruptor
// desde el panel, este script no la vuelve a encender.
// Nunca se corre contra producción sin revisar antes DATABASE_URL.
import { NivelPatrocinio, PrismaClient } from "@prisma/client";
import { PATROCINANTES_2026 } from "../src/data/patrocinantes";

const prisma = new PrismaClient();

type Grupo = { nombre: string; logoUrl: string | null };

async function cargar(grupo: Grupo[], tipo: "principal" | "aliado" | "equipo") {
  let creadas = 0;
  let orden = 0;
  for (const g of grupo) {
    orden += 1;
    const existente = await prisma.empresa.findFirst({
      where: { OR: [{ nombre: { equals: g.nombre, mode: "insensitive" } }, ...(g.logoUrl ? [{ logoUrl: g.logoUrl }] : [])] },
      select: { id: true },
    });
    if (existente) continue;
    const empresa = await prisma.empresa.create({
      data: {
        nombre: g.nombre,
        sector: "Por definir",
        logoUrl: g.logoUrl,
        mostrarEnCarrusel: tipo === "equipo",
        ordenCarrusel: tipo === "equipo" ? orden : 0,
      },
      select: { id: true },
    });
    if (tipo !== "equipo") {
      const nivel: NivelPatrocinio = tipo === "principal" ? "CIRCUITO" : "ALIADO";
      await prisma.patrocinante.create({ data: { empresaId: empresa.id, nivel, orden } });
    }
    creadas += 1;
  }
  return creadas;
}

async function main() {
  const host = new URL(process.env.DATABASE_URL ?? "postgresql://x@localhost/x").hostname;
  console.log(`Base de datos: ${host}`);
  const p = await cargar(PATROCINANTES_2026.principales, "principal");
  const a = await cargar(PATROCINANTES_2026.aliados, "aliado");
  const e = await cargar(PATROCINANTES_2026.equipos, "equipo");
  console.log({ principalesNuevos: p, aliadosNuevos: a, equiposNuevos: e });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
