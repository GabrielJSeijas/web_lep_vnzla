-- CreateEnum
CREATE TYPE "Formato" AS ENUM ('INTERIOR', 'CARACAS');

-- CreateEnum
CREATE TYPE "SituacionEdicion" AS ENUM ('PROXIMAMENTE', 'INSCRIPCIONES_ABIERTAS', 'EN_JUEGO', 'FINALIZADA');

-- CreateEnum
CREATE TYPE "SituacionEquipo" AS ENUM ('PREINSCRITO', 'APROBADO', 'DEVUELTO', 'RETIRADO');

-- CreateEnum
CREATE TYPE "SituacionPartido" AS ENUM ('PROGRAMADO', 'JUGADO', 'WO', 'ANULADO');

-- CreateEnum
CREATE TYPE "Posicion" AS ENUM ('DRIVE', 'REVES', 'INDISTINTO');

-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ADMIN', 'MESA_TECNICA', 'EQUIPO', 'PATROCINANTE');

-- CreateEnum
CREATE TYPE "NivelPatrocinio" AS ENUM ('CIRCUITO', 'REGIONAL', 'ALIADO');

-- CreateEnum
CREATE TYPE "TipoBolsa" AS ENUM ('BUSCO_EQUIPO', 'BUSCO_JUGADOR');

-- CreateEnum
CREATE TYPE "SituacionPreinscripcion" AS ENUM ('NUEVA', 'APROBADA', 'DEVUELTA');

-- CreateTable
CREATE TABLE "Estado" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "tieneParada2027" BOOLEAN NOT NULL DEFAULT false,
    "fotoUrl" TEXT,

    CONSTRAINT "Estado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sede" (
    "id" SERIAL NOT NULL,
    "estadoId" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "ciudad" TEXT NOT NULL,
    "direccion" TEXT,
    "lat" DECIMAL(9,6),
    "lng" DECIMAL(9,6),
    "canchas" INTEGER,
    "fotos" TEXT[],
    "contacto" TEXT,
    "estacionamiento" TEXT,

    CONSTRAINT "Sede_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Categoria" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "descripcion" TEXT,
    "esIniciacion" BOOLEAN NOT NULL DEFAULT false,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Categoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Edicion" (
    "id" SERIAL NOT NULL,
    "estadoId" INTEGER NOT NULL,
    "sedeId" INTEGER,
    "ciudad" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "temporada" INTEGER NOT NULL,
    "fechaInicio" DATE NOT NULL,
    "fechaFin" DATE NOT NULL,
    "cierreInscripciones" DATE,
    "situacion" "SituacionEdicion" NOT NULL DEFAULT 'PROXIMAMENTE',
    "formato" "Formato" NOT NULL,
    "precioJugador" DECIMAL(10,2) NOT NULL,
    "minimoEquipo" DECIMAL(10,2) NOT NULL,
    "minimoJugadores" INTEGER NOT NULL,
    "partidosGarantizados" INTEGER NOT NULL,
    "partidosFinal" INTEGER NOT NULL,
    "cupoEquipos" INTEGER,

    CONSTRAINT "Edicion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EdicionCategoria" (
    "edicionId" INTEGER NOT NULL,
    "categoriaId" INTEGER NOT NULL,

    CONSTRAINT "EdicionCategoria_pkey" PRIMARY KEY ("edicionId","categoriaId")
);

-- CreateTable
CREATE TABLE "Empresa" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "marca" TEXT,
    "sector" TEXT NOT NULL,
    "logoUrl" TEXT,
    "contacto" TEXT,
    "whatsapp" TEXT,
    "correo" TEXT,
    "mostrarEnCarrusel" BOOLEAN NOT NULL DEFAULT false,
    "ordenCarrusel" INTEGER NOT NULL DEFAULT 0,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Empresa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Equipo" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "edicionId" INTEGER NOT NULL,
    "categoriaId" INTEGER NOT NULL,
    "sufijo" TEXT NOT NULL DEFAULT '',
    "capitan" TEXT,
    "situacion" "SituacionEquipo" NOT NULL DEFAULT 'PREINSCRITO',
    "posicionFinal" INTEGER,
    "usuarioId" INTEGER,

    CONSTRAINT "Equipo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Jugador" (
    "id" SERIAL NOT NULL,
    "equipoId" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "cedula" TEXT NOT NULL,
    "categoriaDeclaradaId" INTEGER,
    "posicion" "Posicion",

    CONSTRAINT "Jugador_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Partido" (
    "id" SERIAL NOT NULL,
    "edicionId" INTEGER NOT NULL,
    "categoriaId" INTEGER NOT NULL,
    "jornada" INTEGER NOT NULL,
    "localId" INTEGER NOT NULL,
    "visitanteId" INTEGER NOT NULL,
    "fecha" DATE,
    "hora" TEXT,
    "cancha" TEXT,
    "esFinal" BOOLEAN NOT NULL DEFAULT false,
    "situacion" "SituacionPartido" NOT NULL DEFAULT 'PROGRAMADO',
    "ganadorId" INTEGER,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Partido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartidoSet" (
    "partidoId" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "juegosLocal" INTEGER NOT NULL,
    "juegosVisitante" INTEGER NOT NULL,
    "superTiebreak" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PartidoSet_pkey" PRIMARY KEY ("partidoId","numero")
);

-- CreateTable
CREATE TABLE "Patrocinante" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "nivel" "NivelPatrocinio" NOT NULL,
    "logoUrl" TEXT,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "usuarioId" INTEGER,

    CONSTRAINT "Patrocinante_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PatrocinioEdicion" (
    "patrocinanteId" INTEGER NOT NULL,
    "edicionId" INTEGER NOT NULL,

    CONSTRAINT "PatrocinioEdicion_pkey" PRIMARY KEY ("patrocinanteId","edicionId")
);

-- CreateTable
CREATE TABLE "SolicitudPatrocinio" (
    "id" SERIAL NOT NULL,
    "empresa" TEXT NOT NULL,
    "sector" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "cargo" TEXT,
    "whatsapp" TEXT NOT NULL,
    "correo" TEXT NOT NULL,
    "nivel" "NivelPatrocinio" NOT NULL,
    "ciudades" TEXT[],
    "objetivo" TEXT,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atendida" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "SolicitudPatrocinio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Preinscripcion" (
    "id" SERIAL NOT NULL,
    "edicionId" INTEGER NOT NULL,
    "empresa" TEXT NOT NULL,
    "marca" TEXT,
    "sector" TEXT NOT NULL,
    "categorias" TEXT[],
    "contacto" TEXT NOT NULL,
    "cargo" TEXT,
    "whatsapp" TEXT NOT NULL,
    "correo" TEXT NOT NULL,
    "jugadores" JSONB,
    "comoSupo" TEXT,
    "aceptaContacto" BOOLEAN NOT NULL,
    "origen" TEXT,
    "situacion" "SituacionPreinscripcion" NOT NULL DEFAULT 'NUEVA',
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Preinscripcion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SolicitudAviso" (
    "id" SERIAL NOT NULL,
    "correo" TEXT NOT NULL,
    "empresa" TEXT,
    "estadoId" INTEGER NOT NULL,
    "edicionId" INTEGER,
    "avisado" BOOLEAN NOT NULL DEFAULT false,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SolicitudAviso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PublicacionBolsa" (
    "id" SERIAL NOT NULL,
    "tipo" "TipoBolsa" NOT NULL,
    "estadoId" INTEGER NOT NULL,
    "ciudad" TEXT NOT NULL,
    "categoriaId" INTEGER NOT NULL,
    "posicion" "Posicion",
    "nombre" TEXT NOT NULL,
    "nota" TEXT,
    "contacto" TEXT NOT NULL,
    "aceptaPublicar" BOOLEAN NOT NULL,
    "aprobada" BOOLEAN NOT NULL DEFAULT false,
    "caducaEn" TIMESTAMP(3) NOT NULL,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PublicacionBolsa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cifra" (
    "id" SERIAL NOT NULL,
    "valor" TEXT NOT NULL,
    "etiqueta" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Cifra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Usuario" (
    "id" SERIAL NOT NULL,
    "usuario" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "rol" "Rol" NOT NULL,
    "correo" TEXT,
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Visita" (
    "id" BIGSERIAL NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pagina" TEXT NOT NULL,
    "origen" TEXT,
    "ciudadAprox" TEXT,

    CONSTRAINT "Visita_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImpresionMarca" (
    "id" BIGSERIAL NOT NULL,
    "patrocinanteId" INTEGER NOT NULL,
    "pagina" TEXT NOT NULL,
    "seccion" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "clics" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ImpresionMarca_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Estado_nombre_key" ON "Estado"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Estado_slug_key" ON "Estado"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Estado_codigo_key" ON "Estado"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Sede_estadoId_slug_key" ON "Sede"("estadoId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "Categoria_nombre_key" ON "Categoria"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Categoria_codigo_key" ON "Categoria"("codigo");

-- CreateIndex
CREATE INDEX "Edicion_situacion_idx" ON "Edicion"("situacion");

-- CreateIndex
CREATE INDEX "Edicion_fechaInicio_idx" ON "Edicion"("fechaInicio");

-- CreateIndex
CREATE UNIQUE INDEX "Edicion_estadoId_temporada_numero_key" ON "Edicion"("estadoId", "temporada", "numero");

-- CreateIndex
CREATE INDEX "Empresa_nombre_idx" ON "Empresa"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Equipo_usuarioId_key" ON "Equipo"("usuarioId");

-- CreateIndex
CREATE INDEX "Equipo_edicionId_categoriaId_idx" ON "Equipo"("edicionId", "categoriaId");

-- CreateIndex
CREATE UNIQUE INDEX "Equipo_edicionId_categoriaId_empresaId_sufijo_key" ON "Equipo"("edicionId", "categoriaId", "empresaId", "sufijo");

-- CreateIndex
CREATE INDEX "Jugador_cedula_idx" ON "Jugador"("cedula");

-- CreateIndex
CREATE INDEX "Partido_edicionId_categoriaId_idx" ON "Partido"("edicionId", "categoriaId");

-- CreateIndex
CREATE INDEX "Partido_fecha_idx" ON "Partido"("fecha");

-- CreateIndex
CREATE UNIQUE INDEX "Patrocinante_empresaId_key" ON "Patrocinante"("empresaId");

-- CreateIndex
CREATE UNIQUE INDEX "Patrocinante_usuarioId_key" ON "Patrocinante"("usuarioId");

-- CreateIndex
CREATE INDEX "Preinscripcion_edicionId_situacion_idx" ON "Preinscripcion"("edicionId", "situacion");

-- CreateIndex
CREATE INDEX "PublicacionBolsa_estadoId_aprobada_caducaEn_idx" ON "PublicacionBolsa"("estadoId", "aprobada", "caducaEn");

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_usuario_key" ON "Usuario"("usuario");

-- CreateIndex
CREATE INDEX "Visita_fecha_idx" ON "Visita"("fecha");

-- CreateIndex
CREATE INDEX "ImpresionMarca_patrocinanteId_fecha_idx" ON "ImpresionMarca"("patrocinanteId", "fecha");

-- AddForeignKey
ALTER TABLE "Sede" ADD CONSTRAINT "Sede_estadoId_fkey" FOREIGN KEY ("estadoId") REFERENCES "Estado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Edicion" ADD CONSTRAINT "Edicion_estadoId_fkey" FOREIGN KEY ("estadoId") REFERENCES "Estado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Edicion" ADD CONSTRAINT "Edicion_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "Sede"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EdicionCategoria" ADD CONSTRAINT "EdicionCategoria_edicionId_fkey" FOREIGN KEY ("edicionId") REFERENCES "Edicion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EdicionCategoria" ADD CONSTRAINT "EdicionCategoria_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Equipo" ADD CONSTRAINT "Equipo_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Equipo" ADD CONSTRAINT "Equipo_edicionId_fkey" FOREIGN KEY ("edicionId") REFERENCES "Edicion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Equipo" ADD CONSTRAINT "Equipo_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Equipo" ADD CONSTRAINT "Equipo_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jugador" ADD CONSTRAINT "Jugador_equipoId_fkey" FOREIGN KEY ("equipoId") REFERENCES "Equipo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jugador" ADD CONSTRAINT "Jugador_categoriaDeclaradaId_fkey" FOREIGN KEY ("categoriaDeclaradaId") REFERENCES "Categoria"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Partido" ADD CONSTRAINT "Partido_edicionId_fkey" FOREIGN KEY ("edicionId") REFERENCES "Edicion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Partido" ADD CONSTRAINT "Partido_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Partido" ADD CONSTRAINT "Partido_localId_fkey" FOREIGN KEY ("localId") REFERENCES "Equipo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Partido" ADD CONSTRAINT "Partido_visitanteId_fkey" FOREIGN KEY ("visitanteId") REFERENCES "Equipo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Partido" ADD CONSTRAINT "Partido_ganadorId_fkey" FOREIGN KEY ("ganadorId") REFERENCES "Equipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartidoSet" ADD CONSTRAINT "PartidoSet_partidoId_fkey" FOREIGN KEY ("partidoId") REFERENCES "Partido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Patrocinante" ADD CONSTRAINT "Patrocinante_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Patrocinante" ADD CONSTRAINT "Patrocinante_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatrocinioEdicion" ADD CONSTRAINT "PatrocinioEdicion_patrocinanteId_fkey" FOREIGN KEY ("patrocinanteId") REFERENCES "Patrocinante"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatrocinioEdicion" ADD CONSTRAINT "PatrocinioEdicion_edicionId_fkey" FOREIGN KEY ("edicionId") REFERENCES "Edicion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Preinscripcion" ADD CONSTRAINT "Preinscripcion_edicionId_fkey" FOREIGN KEY ("edicionId") REFERENCES "Edicion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudAviso" ADD CONSTRAINT "SolicitudAviso_estadoId_fkey" FOREIGN KEY ("estadoId") REFERENCES "Estado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudAviso" ADD CONSTRAINT "SolicitudAviso_edicionId_fkey" FOREIGN KEY ("edicionId") REFERENCES "Edicion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PublicacionBolsa" ADD CONSTRAINT "PublicacionBolsa_estadoId_fkey" FOREIGN KEY ("estadoId") REFERENCES "Estado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PublicacionBolsa" ADD CONSTRAINT "PublicacionBolsa_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImpresionMarca" ADD CONSTRAINT "ImpresionMarca_patrocinanteId_fkey" FOREIGN KEY ("patrocinanteId") REFERENCES "Patrocinante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
