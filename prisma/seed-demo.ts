// Datos de demostración para probar el sitio y el panel.
//   npm run db:seed-demo        crea los datos demo
//   npm run db:limpiar-demo     borra SOLO lo demo
// Todo lo demo se reconoce por el prefijo «DEMO» en el nombre de la empresa,
// el correo @demo.lep o el usuario demo_*; nada más se toca.
import { PrismaClient, type EstadoJugador } from "@prisma/client";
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
  const partidoIds = partidos.map((p) => p.id);
  const preins = await prisma.preinscripcion.findMany({ where: { empresa: { startsWith: "DEMO" } }, select: { id: true } });
  const bolsa = await prisma.publicacionBolsa.findMany({ where: { nombre: { startsWith: "DEMO" } }, select: { id: true } });
  const usuarios = await prisma.usuario.findMany({ where: { usuario: { startsWith: "demo_" } }, select: { id: true, usuario: true } });

  const edicionesDemo = await prisma.edicion.findMany({ where: { ciudad: { startsWith: "DEMO" } }, select: { id: true } });
  const auditoria = (entidad: string, ids: number[]) =>
    prisma.auditoria.deleteMany({ where: { entidad, entidadId: { in: ids } } });

  await prisma.$transaction([
    prisma.eventoPartido.deleteMany({ where: { partidoId: { in: partidoIds } } }),
    prisma.partido.deleteMany({ where: { id: { in: partidoIds } } }), // sets y alineaciones caen en cascada
    prisma.equipo.deleteMany({ where: { id: { in: equipoIds } } }), // jugadores en cascada
    prisma.preinscripcion.deleteMany({ where: { id: { in: preins.map((p) => p.id) } } }),
    prisma.empresa.deleteMany({ where: { id: { in: empresaIds } } }),
    prisma.edicion.deleteMany({ where: { id: { in: edicionesDemo.map((e) => e.id) } } }), // categorías en cascada
    prisma.publicacionBolsa.deleteMany({ where: { id: { in: bolsa.map((b) => b.id) } } }),
    prisma.solicitudAviso.deleteMany({ where: { correo: { endsWith: "@demo.lep" } } }),
    prisma.solicitudPatrocinio.deleteMany({ where: { empresa: { startsWith: "DEMO" } } }),
    prisma.usuario.deleteMany({ where: { id: { in: usuarios.map((u) => u.id) } } }),
    prisma.intentoLogin.deleteMany({ where: { usuario: { startsWith: "demo_" } } }),
    auditoria("Partido", partidoIds),
    auditoria("Equipo", equipoIds),
    auditoria("Preinscripcion", preins.map((p) => p.id)),
    auditoria("Empresa", empresaIds),
    auditoria("PublicacionBolsa", bolsa.map((b) => b.id)),
    auditoria("Usuario", usuarios.map((u) => u.id)),
  ]);
  console.log(
    `Demo borrada: ${empresaIds.length} empresas, ${equipoIds.length} equipos, ${partidos.length} partidos, ` +
      `${edicionesDemo.length} ediciones, ${preins.length} preinscripciones, ${bolsa.length} publicaciones de bolsa, ${usuarios.length} usuarios.`,
  );
}

async function sembrar() {
  const edicion = await prisma.edicion.findFirstOrThrow({
    where: { temporada: 2027, estado: { slug: "anzoategui" } },
    select: { id: true, estadoId: true },
  });
  const cat = await prisma.categoria.findUniqueOrThrow({ where: { codigo: "6A" }, select: { id: true } });
  const cat7 = await prisma.categoria.findUniqueOrThrow({ where: { codigo: "7A" }, select: { id: true } });
  const credenciales: string[] = [];

  /** Empresa demo con equipos por sufijo/grupo; cada equipo recibe usuario opcional y 4 jugadores aprobados. */
  async function empresaConEquipos(
    nombre: string,
    i: number,
    edicionId: number,
    entradas: { sufijo: string; grupo: string; conPendiente?: boolean }[],
    conUsuario: boolean,
    categoriaIdOverride?: number,
  ) {
    const targetCatId = categoriaIdOverride ?? cat.id;
    const empresa = await prisma.empresa.create({
      data: { nombre, sector: "Tecnología", contacto: "Contacto Demo", whatsapp: "+584140000000", correo: `${i}@demo.lep` },
    });
    const ids: number[] = [];
    for (const ent of entradas) {
      let usuarioId: number | undefined;
      if (conUsuario) {
        const usuario = `demo_equipo_${edicionId}_${i}${ent.sufijo.toLowerCase()}`;
        const clave = randomBytes(9).toString("base64url");
        usuarioId = (await prisma.usuario.create({ data: { usuario, passwordHash: await bcrypt.hash(clave, 12), rol: "EQUIPO" } })).id;
        credenciales.push(`${nombre}${ent.sufijo ? " " + ent.sufijo : ""}: ${usuario} / ${clave}`);
      }
      const e = await prisma.equipo.create({
        data: {
          empresaId: empresa.id,
          edicionId,
          categoriaId: targetCatId,
          sufijo: ent.sufijo,
          grupo: ent.grupo,
          situacion: "APROBADO",
          usuarioId,
        },
      });
      ids.push(e.id);
      const posiciones = ["DRIVE", "REVES", "DRIVE", "REVES"] as const;
      for (let n = 1; n <= 4; n++) {
        await prisma.jugador.create({
          data: {
            equipoId: e.id,
            nombre: `Jugador ${n} Demo ${e.id}`,
            cedula: `V9${String(e.id).padStart(4, "0")}${String(n).padStart(2, "0")}`,
            categoriaDeclaradaId: targetCatId,
            posicion: posiciones[n - 1],
            estado: "APROBADO",
          },
        });
      }
      if (ent.conPendiente) {
        await prisma.jugador.create({
          data: {
            equipoId: e.id,
            nombre: "Postulante Demo Pendiente",
            cedula: `V9${String(e.id).padStart(4, "0")}99`,
            categoriaDeclaradaId: cat.id,
            posicion: "INDISTINTO",
            estado: "PENDIENTE" as EstadoJugador,
          },
        });
      }
    }
    return ids;
  }

  // Categoría 6A multi-grupo (A y B): 5 empresas, 6 equipos (Alfa lleva A en Grupo A y B en Grupo B).
  // Alfa A incluye 1 jugador en estado PENDIENTE para probar el badge de Equipos y cola W-05.
  const grupoA: number[] = [];
  const grupoB: number[] = [];
  const [alfaA, alfaB] = await empresaConEquipos(
    "DEMO Alfa",
    0,
    edicion.id,
    [
      { sufijo: "A", grupo: "A", conPendiente: true },
      { sufijo: "B", grupo: "B" },
    ],
    true,
  );
  grupoA.push(alfaA);
  grupoB.push(alfaB);
  grupoA.push(...(await empresaConEquipos("DEMO Beta", 1, edicion.id, [{ sufijo: "", grupo: "A" }], true)));
  grupoA.push(...(await empresaConEquipos("DEMO Gamma", 2, edicion.id, [{ sufijo: "", grupo: "A" }], true)));
  grupoB.push(...(await empresaConEquipos("DEMO Delta", 3, edicion.id, [{ sufijo: "", grupo: "B" }], true)));
  grupoB.push(...(await empresaConEquipos("DEMO Omega", 4, edicion.id, [{ sufijo: "", grupo: "B" }], true)));

  // Categoría 7A sin grupos ni partidos: lista para probar 5A (Generar → Mover → Descartar + F5 → Publicar).
  await empresaConEquipos("DEMO Zeta", 5, edicion.id, [{ sufijo: "", grupo: "A" }], false, cat7.id);
  await empresaConEquipos("DEMO Sigma", 6, edicion.id, [{ sufijo: "", grupo: "A" }], false, cat7.id);

  const fechaJ1 = hoy();
  const fechaJ2 = new Date(fechaJ1.getTime() + 86_400_000);
  const horasDuelo = ["10:30", "11:40", "12:50"] as const;

  type DueloSeed = {
    sets: [number, number][];
    woGanador?: number;
    situacion?: "PROGRAMADO" | "JUGADO" | "WO" | "ANULADO";
  };

  async function crearSerie(params: {
    grupo: "A" | "B";
    jornada: number;
    etiqueta: string;
    localId: number;
    visitanteId: number;
    fecha: Date;
    cancha: string;
    duelos: [DueloSeed, DueloSeed, DueloSeed];
  }) {
    const serieId = `G-${edicion.id}-${cat.id}-${params.grupo}-J${params.jornada}-${params.etiqueta}-${Math.min(params.localId, params.visitanteId)}-${Math.max(params.localId, params.visitanteId)}`;
    for (let i = 0; i < 3; i++) {
      const d = params.duelos[i];
      const situacion = d.situacion ?? (d.woGanador ? "WO" : d.sets.length ? "JUGADO" : "PROGRAMADO");
      const ganadorId =
        situacion === "WO"
          ? (d.woGanador ?? null)
          : situacion === "JUGADO"
            ? d.sets.filter(([a, b]) => a > b).length > d.sets.length / 2
              ? params.localId
              : params.visitanteId
            : null;
      await prisma.partido.create({
        data: {
          edicionId: edicion.id,
          categoriaId: cat.id,
          grupo: params.grupo,
          serieId,
          ordenEnSerie: i + 1,
          jornada: params.jornada,
          localId: params.localId,
          visitanteId: params.visitanteId,
          fecha: params.fecha,
          hora: horasDuelo[i],
          cancha: params.cancha,
          fase: "GRUPOS",
          estadoLlave: "OFICIAL",
          esVigente: true,
          situacion,
          ganadorId,
          sets: {
            create: d.sets.map(([l, v], idx) => ({
              numero: idx + 1,
              juegosLocal: l,
              juegosVisitante: v,
              superTiebreak: idx === 2,
            })),
          },
        },
      });
    }
  }

  // Grupo A (series completas de 3 duelos: D1, D2, D3)
  await crearSerie({
    grupo: "A",
    jornada: 1,
    etiqueta: "A1",
    localId: grupoA[0],
    visitanteId: grupoA[1],
    fecha: fechaJ1,
    cancha: "Cancha 1",
    duelos: [
      { sets: [[6, 3], [6, 4]] },
      { sets: [[6, 4], [3, 6], [10, 7]] },
      { sets: [], woGanador: grupoA[1] },
    ],
  });
  await crearSerie({
    grupo: "A",
    jornada: 1,
    etiqueta: "A2",
    localId: grupoA[2],
    visitanteId: grupoA[0],
    fecha: fechaJ1,
    cancha: "Cancha 2",
    duelos: [
      { sets: [[6, 4], [6, 4]] },
      { sets: [[4, 6], [4, 6]] },
      { sets: [[6, 4], [6, 3]] },
    ],
  });
  await crearSerie({
    grupo: "A",
    jornada: 2,
    etiqueta: "A3",
    localId: grupoA[1],
    visitanteId: grupoA[2],
    fecha: fechaJ2,
    cancha: "Cancha 1",
    duelos: [{ sets: [] }, { sets: [] }, { sets: [] }],
  });

  // Grupo B (series completas de 3 duelos: D1, D2, D3)
  await crearSerie({
    grupo: "B",
    jornada: 1,
    etiqueta: "B1",
    localId: grupoB[0],
    visitanteId: grupoB[1],
    fecha: fechaJ1,
    cancha: "Cancha 3",
    duelos: [
      { sets: [[6, 2], [6, 3]] },
      { sets: [[6, 4], [6, 2]] },
      { sets: [[6, 1], [6, 4]] },
    ],
  });
  await crearSerie({
    grupo: "B",
    jornada: 1,
    etiqueta: "B2",
    localId: grupoB[1],
    visitanteId: grupoB[2],
    fecha: fechaJ1,
    cancha: "Cancha 4",
    duelos: [
      { sets: [[6, 3], [6, 4]] },
      { sets: [[4, 6], [3, 6]] },
      { sets: [[3, 6], [4, 6]] },
    ],
  });
  await crearSerie({
    grupo: "B",
    jornada: 2,
    etiqueta: "B3",
    localId: grupoB[0],
    visitanteId: grupoB[2],
    fecha: fechaJ2,
    cancha: "Cancha 2",
    duelos: [{ sets: [] }, { sets: [] }, { sets: [] }],
  });

  // Edición demo FINALIZADA con final y tercer puesto: es lo que alimenta el Cuadro de Honor
  // (etapa Post-LEP). Se borra por completo con `db:limpiar-demo`.
  const finalizada = await prisma.edicion.create({
    data: {
      estadoId: edicion.estadoId, ciudad: "DEMO Parada final", numero: 99, temporada: 2027,
      fechaInicio: new Date("2027-01-05T00:00:00.000Z"), fechaFin: new Date("2027-01-09T00:00:00.000Z"),
      situacion: "FINALIZADA", formato: "INTERIOR", precioJugador: 60, minimoEquipo: 240, minimoJugadores: 4,
      partidosGarantizados: 6, partidosFinal: 2,
      categorias: { create: [{ categoriaId: cat.id }] },
    },
  });
  const finalistas: number[] = [];
  for (const [i, nombre] of ["DEMO Campeón", "DEMO Subcampeón", "DEMO Tercero"].entries()) {
    finalistas.push(...(await empresaConEquipos(nombre, 10 + i, finalizada.id, [{ sufijo: "", grupo: "A" }], false)));
  }
  await prisma.equipo.update({ where: { id: finalistas[2] }, data: { posicionFinal: 3 } });
  const jugado = (l: number, v: number, sets: [number, number][], esFinal: boolean, tag: string) =>
    prisma.partido.create({
      data: {
        edicionId: finalizada.id,
        categoriaId: cat.id,
        grupo: "A",
        serieId: `F-${finalizada.id}-${tag}`,
        ordenEnSerie: 1,
        jornada: esFinal ? 3 : 1,
        localId: l,
        visitanteId: v,
        esFinal,
        fase: esFinal ? "ELIMINATORIA" : "GRUPOS",
        ronda: esFinal ? "FINAL" : null,
        estadoLlave: "OFICIAL",
        esVigente: true,
        situacion: "JUGADO",
        ganadorId: l,
        sets: { create: sets.map(([a, b], i) => ({ numero: i + 1, juegosLocal: a, juegosVisitante: b })) },
      },
    });
  await jugado(finalistas[0], finalistas[2], [[6, 2], [6, 3]], false, "G1");
  await jugado(finalistas[1], finalistas[2], [[6, 4], [6, 4]], false, "G2");
  await jugado(finalistas[0], finalistas[1], [[6, 4], [7, 5]], true, "FIN");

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

  const base = {
    estadoId: edicion.estadoId,
    edicionId: edicion.id,
    ciudad: "Lechería",
    categoriaId: cat.id,
    aceptaPublicar: true,
    caducaEn: new Date(Date.now() + 20 * 86_400_000),
  };
  await prisma.publicacionBolsa.create({ data: { ...base, tipo: "BUSCO_EQUIPO", nombre: "DEMO Pedro", posicion: "DRIVE", contacto: "0414-0000001", aprobada: true } });
  await prisma.publicacionBolsa.create({ data: { ...base, tipo: "BUSCO_JUGADOR", nombre: "DEMO Pendiente", posicion: "REVES", contacto: "0414-0000002", aprobada: false } });
  await prisma.solicitudAviso.create({ data: { correo: "aviso@demo.lep", empresa: "DEMO Aviso", estadoId: edicion.estadoId, edicionId: edicion.id } });

  console.log("Demo creada (6A multi-grupo A/B con series D1–D3 y jugador PENDIENTE en DEMO Alfa A). Usuarios con rol EQUIPO (no entran al panel):");
  for (const c of credenciales) console.log("  " + c);
}

(process.argv[2] === "limpiar" ? limpiar() : sembrar()).finally(() => prisma.$disconnect());
