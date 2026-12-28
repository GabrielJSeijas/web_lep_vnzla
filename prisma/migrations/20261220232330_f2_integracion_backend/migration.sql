-- CreateEnum
CREATE TYPE "EstadoJugador" AS ENUM ('PENDIENTE', 'APROBADO', 'RECHAZADO');

-- CreateEnum
CREATE TYPE "EstadoConflictoHorario" AS ENUM ('CONFLICTO_PENDIENTE', 'EXCEPCION_CONFIRMADA');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TipoEventoPartido" ADD VALUE 'RETIRO_EQUIPO';
ALTER TYPE "TipoEventoPartido" ADD VALUE 'ALTA_JUGADOR_EXPRESS';
ALTER TYPE "TipoEventoPartido" ADD VALUE 'DESCARTE_BORRADOR';

-- AlterTable
ALTER TABLE "ConfiguracionWeb" ADD COLUMN     "minJugadoresParaAprobar" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Equipo" ADD COLUMN     "grupo" TEXT NOT NULL DEFAULT 'A';

-- AlterTable
ALTER TABLE "EventoPartido" ADD COLUMN     "categoriaId" INTEGER;

-- AlterTable
ALTER TABLE "Jugador" ADD COLUMN     "estado" "EstadoJugador" NOT NULL DEFAULT 'APROBADO',
ADD COLUMN     "notaRechazo" TEXT;

-- AlterTable
ALTER TABLE "Partido" ADD COLUMN     "estadoConflicto" "EstadoConflictoHorario",
ADD COLUMN     "grupo" TEXT NOT NULL DEFAULT 'A',
ADD COLUMN     "ordenEnSerie" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "serieId" TEXT;

-- AlterTable
ALTER TABLE "PublicacionBolsa" ADD COLUMN     "edicionId" INTEGER;

-- CreateTable
CREATE TABLE "PartidoJugador" (
    "id" SERIAL NOT NULL,
    "partidoId" INTEGER NOT NULL,
    "jugadorId" INTEGER NOT NULL,
    "equipoId" INTEGER NOT NULL,
    "lado" "SlotSiguiente" NOT NULL,

    CONSTRAINT "PartidoJugador_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PartidoJugador_partidoId_lado_idx" ON "PartidoJugador"("partidoId", "lado");

-- CreateIndex
CREATE INDEX "PartidoJugador_jugadorId_idx" ON "PartidoJugador"("jugadorId");

-- CreateIndex
CREATE UNIQUE INDEX "PartidoJugador_partidoId_jugadorId_key" ON "PartidoJugador"("partidoId", "jugadorId");

-- CreateIndex
CREATE INDEX "Equipo_edicionId_categoriaId_grupo_idx" ON "Equipo"("edicionId", "categoriaId", "grupo");

-- CreateIndex
CREATE INDEX "EventoPartido_edicionId_categoriaId_creadoEn_idx" ON "EventoPartido"("edicionId", "categoriaId", "creadoEn");

-- CreateIndex
CREATE INDEX "Jugador_equipoId_estado_idx" ON "Jugador"("equipoId", "estado");

-- CreateIndex
CREATE INDEX "Partido_edicionId_categoriaId_grupo_idx" ON "Partido"("edicionId", "categoriaId", "grupo");

-- CreateIndex
CREATE INDEX "Partido_edicionId_categoriaId_serieId_idx" ON "Partido"("edicionId", "categoriaId", "serieId");

-- CreateIndex
CREATE INDEX "PublicacionBolsa_edicionId_aprobada_caducaEn_idx" ON "PublicacionBolsa"("edicionId", "aprobada", "caducaEn");

-- AddForeignKey
ALTER TABLE "PartidoJugador" ADD CONSTRAINT "PartidoJugador_partidoId_fkey" FOREIGN KEY ("partidoId") REFERENCES "Partido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartidoJugador" ADD CONSTRAINT "PartidoJugador_jugadorId_fkey" FOREIGN KEY ("jugadorId") REFERENCES "Jugador"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartidoJugador" ADD CONSTRAINT "PartidoJugador_equipoId_fkey" FOREIGN KEY ("equipoId") REFERENCES "Equipo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoPartido" ADD CONSTRAINT "EventoPartido_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PublicacionBolsa" ADD CONSTRAINT "PublicacionBolsa_edicionId_fkey" FOREIGN KEY ("edicionId") REFERENCES "Edicion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
