// Crea (o actualiza la clave de) los usuarios ADMIN y MESA_TECNICA desde .env.
// Ejecutar: npm run db:seed-usuarios
import { PrismaClient, type Rol } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function requerida(nombre: string) {
  const v = process.env[nombre];
  if (!v) {
    console.error(`Falta ${nombre} en .env. Mira .env.example para ver los valores que hacen falta.`);
    process.exit(1);
  }
  return v;
}

const usuarios: { usuario: string; clave: string; rol: Rol }[] = [
  { usuario: requerida("ADMIN_USUARIO"), clave: requerida("ADMIN_CLAVE"), rol: "ADMIN" },
  { usuario: requerida("MESA_USUARIO"), clave: requerida("MESA_CLAVE"), rol: "MESA_TECNICA" },
];

async function main() {
  for (const u of usuarios) {
    if (u.clave.length < 10) {
      console.error(`La clave de ${u.usuario} necesita al menos 10 caracteres.`);
      process.exit(1);
    }
    const passwordHash = await bcrypt.hash(u.clave, 12);
    const existia = await prisma.usuario.findUnique({ where: { usuario: u.usuario }, select: { id: true } });
    await prisma.usuario.upsert({
      where: { usuario: u.usuario },
      create: { usuario: u.usuario, passwordHash, rol: u.rol },
      // Cambiar la clave cierra las sesiones abiertas de ese usuario.
      update: { passwordHash, rol: u.rol, activo: true, tokenVersion: { increment: 1 } },
    });
    console.log(`${existia ? "Actualizado" : "Creado"}: ${u.usuario} (${u.rol})`);
  }
}

main().finally(() => prisma.$disconnect());
