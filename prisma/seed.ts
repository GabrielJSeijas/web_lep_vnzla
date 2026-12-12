// Datos base de la temporada 2027 (guía de construcción, secciones 4 y 5).
// Ejecutar: npx prisma db seed
import { PrismaClient, Formato, SituacionEdicion } from "@prisma/client";

const prisma = new PrismaClient();

// Única fuente de verdad de los dos formatos. La UI lee estos valores
// desde la edición en la BD; aquí solo sirven para crearla.
export const FORMATOS = {
  INTERIOR: {
    precioJugador: 60,
    minimoEquipo: 240,
    minimoJugadores: 4,
    partidosGarantizados: 6,
    partidosFinal: 2,
  },
  CARACAS: {
    precioJugador: 85,
    minimoEquipo: 850,
    minimoJugadores: 10,
    partidosGarantizados: 18,
    partidosFinal: 6,
  },
} as const;

const estados = [
  { nombre: "Anzoátegui", slug: "anzoategui", codigo: "ANZ" },
  { nombre: "Caracas", slug: "caracas", codigo: "CCS" },
  { nombre: "Bolívar", slug: "bolivar", codigo: "BOL" },
  { nombre: "Zulia", slug: "zulia", codigo: "ZUL" },
  { nombre: "Carabobo", slug: "carabobo", codigo: "CAR" },
  { nombre: "Táchira", slug: "tachira", codigo: "TAC" },
  { nombre: "Nueva Esparta", slug: "nueva-esparta", codigo: "NES" },
];

const categorias = [
  { nombre: "7.ª", codigo: "7A", esIniciacion: true, orden: 1 },
  { nombre: "6.ª", codigo: "6A", esIniciacion: false, orden: 2 },
  { nombre: "Suma 11", codigo: "S11", esIniciacion: false, orden: 3 },
  { nombre: "Master 45", codigo: "M45", esIniciacion: false, orden: 4 },
];

// numero: n.º de edición histórico en Caracas (4.ª y 5.ª); en el interior es la 1.ª.
const paradas: Array<{
  estado: string; ciudad: string; numero: number;
  inicio: string; fin: string; formato: Formato;
  situacion: SituacionEdicion;
}> = [
  { estado: "anzoategui", ciudad: "Lechería", numero: 1, inicio: "2027-02-23", fin: "2027-02-27", formato: "INTERIOR", situacion: "INSCRIPCIONES_ABIERTAS" },
  { estado: "caracas", ciudad: "Caracas", numero: 4, inicio: "2027-03-06", fin: "2027-04-24", formato: "CARACAS", situacion: "PROXIMAMENTE" },
  { estado: "bolivar", ciudad: "Puerto Ordaz", numero: 1, inicio: "2027-05-18", fin: "2027-05-22", formato: "INTERIOR", situacion: "PROXIMAMENTE" },
  { estado: "zulia", ciudad: "Maracaibo", numero: 1, inicio: "2027-06-15", fin: "2027-06-19", formato: "INTERIOR", situacion: "PROXIMAMENTE" },
  { estado: "carabobo", ciudad: "Valencia", numero: 1, inicio: "2027-07-13", fin: "2027-07-17", formato: "INTERIOR", situacion: "PROXIMAMENTE" },
  { estado: "tachira", ciudad: "San Cristóbal", numero: 1, inicio: "2027-08-10", fin: "2027-08-14", formato: "INTERIOR", situacion: "PROXIMAMENTE" },
  { estado: "caracas", ciudad: "Caracas", numero: 5, inicio: "2027-10-02", fin: "2027-11-13", formato: "CARACAS", situacion: "PROXIMAMENTE" },
  { estado: "nueva-esparta", ciudad: "Margarita", numero: 1, inicio: "2027-12-14", fin: "2027-12-18", formato: "INTERIOR", situacion: "PROXIMAMENTE" },
];

const cifras = [
  { valor: "3", etiqueta: "ediciones jugadas", orden: 1 },
  { valor: "40+", etiqueta: "empresas participantes", orden: 2 },
  { valor: "7", etiqueta: "ciudades en 2027", orden: 3 },
  { valor: "1", etiqueta: "intercambio internacional", orden: 4 },
];

async function main() {
  if ((await prisma.cifra.count()) === 0) {
    await prisma.cifra.createMany({ data: cifras });
  }

  for (const e of estados) {
    await prisma.estado.upsert({
      where: { slug: e.slug },
      update: {},
      create: { ...e, tieneParada2027: true },
    });
  }

  for (const c of categorias) {
    await prisma.categoria.upsert({ where: { codigo: c.codigo }, update: {}, create: c });
  }
  const cats = await prisma.categoria.findMany();

  const anz = await prisma.estado.findUniqueOrThrow({ where: { slug: "anzoategui" } });
  const laMarina = await prisma.sede.upsert({
    where: { estadoId_slug: { estadoId: anz.id, slug: "la-marina" } },
    update: {},
    create: { estadoId: anz.id, nombre: "La Marina", slug: "la-marina", ciudad: "Lechería" },
  });

  for (const p of paradas) {
    const estado = await prisma.estado.findUniqueOrThrow({ where: { slug: p.estado } });
    const f = FORMATOS[p.formato];
    await prisma.edicion.upsert({
      where: { estadoId_temporada_numero: { estadoId: estado.id, temporada: 2027, numero: p.numero } },
      update: {},
      create: {
        estadoId: estado.id,
        sedeId: p.estado === "anzoategui" ? laMarina.id : null, // resto: "Sede por confirmar"
        ciudad: p.ciudad,
        numero: p.numero,
        temporada: 2027,
        fechaInicio: new Date(p.inicio),
        fechaFin: new Date(p.fin),
        situacion: p.situacion,
        formato: p.formato,
        ...f,
        categorias: { create: cats.map((c) => ({ categoriaId: c.id })) },
      },
    });
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
