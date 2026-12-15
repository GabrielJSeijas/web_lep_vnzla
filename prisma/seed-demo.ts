// Datos de demostración para probar el sitio y el panel.
//   npm run db:seed-demo        crea los datos demo
//   npm run db:limpiar-demo     borra SOLO lo demo
// Todo lo demo se reconoce por el prefijo «DEMO» en el nombre de la empresa,
// el correo @demo.lep o el usuario demo_*; nada más se toca.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const prisma = new PrismaClient();
const hoy = () => new Date(new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10) + "T00:00:00.000Z");

async function limpiar() {
  const empresas = await prisma.empresa.findMany({ where: { nombre: { startsWith: "DEMO" } }, select: { id: true } });
  const empresaIds = empresas.map((e) => e.id);
  const equipos = await prisma.equipo.findMany({ where: { empresaId: { in: empresaIds } }, select: { id: true } });
  const equipoIds = equipos.map((e) => e.id);
  const partidos = await prisma.partido.findMany({
    where: { OR: [{ localId: { in: equipoIds } }, { visitanteId: { in: equipoIds } }] },
    select: { id: true },
  });
  const preins = await prisma.preinscripcion.findMany({ where: { empresa: { startsWith: "DEMO" } }, select: { id: true } });
  const bolsa = await prisma.publicacionBolsa.findMany({ where: { nombre: { startsWith: "DEMO" } }, select: { id: true } });
  const usuarios = await prisma.usuario.findMany({ where: { usuario: { startsWith: "demo_" } }, select: { id: true, usuario: true } });

  const auditoria = (entidad: string, ids: number[]) =>
    prisma.auditoria.deleteMany({ where: { entidad, entidadId: { in: ids } } });

  await prisma.$transaction([
    prisma.partido.deleteMany({ where: { id: { in: partidos.map((p) => p.id) } } }), // los sets caen en cascada
    prisma.equipo.deleteMany({ where: { id: { in: equipoIds } } }), // jugadores en cascada
    prisma.preinscripcion.deleteMany({ where: { id: { in: preins.map((p) => p.id) } } }),
    prisma.empresa.deleteMany({ where: { id: { in: empresaIds } } }),
    prisma.publicacionBolsa.deleteMany({ where: { id: { in: bolsa.map((b) => b.id) } } }),
    prisma.solicitudAviso.deleteMany({ where: { correo: { endsWith: "@demo.lep" } } }),
    prisma.solicitudPatrocinio.deleteMany({ where: { empresa: { startsWith: "DEMO" } } }),
    prisma.usuario.deleteMany({ where: { id: { in: usuarios.map((u) => u.id) } } }),
    prisma.intentoLogin.deleteMany({ where: { usuario: { startsWith: "demo_" } } }),
    auditoria("Partido", partidos.map((p) => p.id)),
    auditoria("Equipo", equipoIds),
    auditoria("Preinscripcion", preins.map((p) => p.id)),
    auditoria("Empresa", empresaIds),
    auditoria("PublicacionBolsa", bolsa.map((b) => b.id)),
    auditoria("Usuario", usuarios.map((u) => u.id)),
  ]);
  console.log(
    `Demo borrada: ${empresaIds.length} empresas, ${equipoIds.length} equipos, ${partidos.length} partidos, ` +
      `${preins.length} preinscripciones, ${bolsa.length} publicaciones de bolsa, ${usuarios.length} usuarios.`,
  );
}

async function sembrar() {
  const edicion = await prisma.edicion.findFirstOrThrow({
    where: { temporada: 2027, estado: { slug: "anzoategui" } },
    select: { id: true, estadoId: true },
  });
  const cat = await prisma.categoria.findUniqueOrThrow({ where: { codigo: "6A" }, select: { id: true } });

  const nombres = ["DEMO Alfa", "DEMO Beta", "DEMO Gamma", "DEMO Delta"];
  const equipos: number[] = [];
  for (const [i, nombre] of nombres.entries()) {
    const empresa = await prisma.empresa.create({
      data: { nombre, sector: "Tecnología", contacto: "Contacto Demo", whatsapp: "+584140000000", correo: `${i}@demo.lep` },
    });
    // La primera empresa lleva dos equipos (A y B) para probar el sufijo.
    for (const sufijo of i === 0 ? ["A", "B"] : [""]) {
      const e = await prisma.equipo.create({
        data: { empresaId: empresa.id, edicionId: edicion.id, categoriaId: cat.id, sufijo, situacion: "APROBADO" },
      });
      equipos.push(e.id);
      await prisma.jugador.create({
        data: { equipoId: e.id, nombre: `Jugador Demo ${e.id}`, cedula: `V9${String(e.id).padStart(7, "0")}`, categoriaDeclaradaId: cat.id, posicion: "DRIVE" },
      });
    }
  }

  const partido = (localId: number, visitanteId: number, sets: [number, number][], extra: object = {}) =>
    prisma.partido.create({
      data: {
        edicionId: edicion.id, categoriaId: cat.id, jornada: 1, localId, visitanteId,
        fecha: hoy(), hora: "17:00", cancha: "Cancha 1",
        situacion: sets.length ? "JUGADO" : "PROGRAMADO",
        ganadorId: sets.length ? (sets.filter(([a, b]) => a > b).length > sets.length / 2 ? localId : visitanteId) : null,
        sets: { create: sets.map(([l, v], i) => ({ numero: i + 1, juegosLocal: l, juegosVisitante: v })) },
        ...extra,
      },
    });
  await partido(equipos[0], equipos[1], [[6, 3], [6, 4]]);
  await partido(equipos[2], equipos[3], [[6, 4], [3, 6], [10, 7]], { hora: "18:00", cancha: "Cancha 2" });
  await partido(equipos[0], equipos[2], [], { hora: "19:00" });

  await prisma.preinscripcion.create({
    data: {
      edicionId: edicion.id, empresa: "DEMO Épsilon", sector: "Banca y finanzas", categorias: ["6A"],
      contacto: "Ana Demo", whatsapp: "+584141111111", correo: "epsilon@demo.lep",
      jugadores: [
        { nombre: "Luis Demo", cedula: "V9100001", categoria: "6A", posicion: "DRIVE" },
        { nombre: "Eva Demo", cedula: "V9100002", categoria: "7A", posicion: "REVES" },
        { nombre: "Raúl Demo", cedula: "V9100003", categoria: "6A", posicion: "INDISTINTO" },
        { nombre: "Mar Demo", cedula: "V9100004", categoria: "6A", posicion: "REVES" },
      ],
      aceptaContacto: true,
    },
  });

  const base = { estadoId: edicion.estadoId, ciudad: "Lechería", categoriaId: cat.id, aceptaPublicar: true, caducaEn: new Date(Date.now() + 20 * 86_400_000) };
  await prisma.publicacionBolsa.create({ data: { ...base, tipo: "BUSCO_EQUIPO", nombre: "DEMO Pedro", posicion: "DRIVE", contacto: "0414-0000001", aprobada: true } });
  await prisma.publicacionBolsa.create({ data: { ...base, tipo: "BUSCO_JUGADOR", nombre: "DEMO Pendiente", posicion: "REVES", contacto: "0414-0000002", aprobada: false } });
  await prisma.solicitudAviso.create({ data: { correo: "aviso@demo.lep", empresa: "DEMO Aviso", estadoId: edicion.estadoId, edicionId: edicion.id } });

  const clave = randomBytes(9).toString("base64url");
  await prisma.usuario.create({ data: { usuario: "demo_equipo", passwordHash: await bcrypt.hash(clave, 12), rol: "EQUIPO" } });
  console.log("Demo creada. Usuario de prueba con rol EQUIPO (no entra al panel): demo_equipo /", clave);
}

(process.argv[2] === "limpiar" ? limpiar() : sembrar()).finally(() => prisma.$disconnect());
