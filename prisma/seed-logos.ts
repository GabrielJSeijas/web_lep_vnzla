// Carga las empresas del tablero de cierre 2026 desde el manifest de logos.
// Ejecutar: npm run db:seed-logos  (se puede repetir sin duplicar).
// Lo que ya existe solo actualiza el nombre: si se quita una empresa del
// carrusel desde la base de datos, este script no la vuelve a activar.
import { NivelPatrocinio, PrismaClient } from "@prisma/client";
import manifiesto from "../public/logos/empresas/manifest.json";

const prisma = new PrismaClient();

const nivelPorGrupo: Array<[string, NivelPatrocinio]> = [
  ["Patrocinante principal", "CIRCUITO"],
  ["Aliado", "ALIADO"],
];

async function main() {
  const ordenPorNivel = new Map<NivelPatrocinio, number>();

  for (const [i, m] of manifiesto.entries()) {
    const nombre =
      m.nombre.replace(/\s*\(verificar[^)]*\)/, "").trim() || "Por confirmar";

    const existente = await prisma.empresa.findFirst({
      where: { logoUrl: m.archivo },
      select: { id: true },
    });
    const empresa = existente
      ? await prisma.empresa.update({
          where: { id: existente.id },
          data: { nombre },
          select: { id: true },
        })
      : await prisma.empresa.create({
          data: {
            nombre,
            logoUrl: m.archivo,
            sector: "Por confirmar",
            mostrarEnCarrusel: true,
            ordenCarrusel: i + 1,
          },
          select: { id: true },
        });

    const nivel = nivelPorGrupo.find(([grupo]) =>
      m.grupo_tablero_2026.startsWith(grupo),
    )?.[1];
    if (!nivel) continue;

    const orden = (ordenPorNivel.get(nivel) ?? 0) + 1;
    ordenPorNivel.set(nivel, orden);
    await prisma.patrocinante.upsert({
      where: { empresaId: empresa.id },
      update: {},
      create: { empresaId: empresa.id, nivel, orden },
    });
  }

  console.log({
    empresas: await prisma.empresa.count(),
    enCarrusel: await prisma.empresa.count({ where: { mostrarEnCarrusel: true } }),
    circuito: await prisma.patrocinante.count({ where: { nivel: "CIRCUITO" } }),
    aliados: await prisma.patrocinante.count({ where: { nivel: "ALIADO" } }),
  });
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
