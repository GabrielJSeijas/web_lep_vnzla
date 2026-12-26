-- CreateEnum
CREATE TYPE "TipoEventoPartido" AS ENUM ('CREACION_CRUCE', 'ASIGNACION_HORARIO', 'MOVIMIENTO_CANCHA', 'CARGA_RESULTADO', 'CORRECCION_RESULTADO', 'REAPERTURA_LLAVE', 'INVALIDACION_CASCADA', 'RESTAURACION_VERSION', 'CAMBIO_FASE_EDICION', 'EXCEPCION_CONFLICTO');

-- CreateEnum
CREATE TYPE "EstadoLlave" AS ENUM ('BORRADOR', 'OFICIAL', 'ARCHIVADA');

-- CreateEnum
CREATE TYPE "FasePartido" AS ENUM ('GRUPOS', 'ELIMINATORIA');

-- CreateEnum
CREATE TYPE "RondaEliminatoria" AS ENUM ('CUARTOS', 'SEMIFINAL', 'FINAL');

-- CreateEnum
CREATE TYPE "SlotSiguiente" AS ENUM ('LOCAL', 'VISITANTE');

-- AlterTable
ALTER TABLE "Partido" ADD COLUMN     "bloqueHorarioId" INTEGER,
ADD COLUMN     "esVigente" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "estadoLlave" "EstadoLlave" NOT NULL DEFAULT 'BORRADOR',
ADD COLUMN     "fase" "FasePartido" NOT NULL DEFAULT 'GRUPOS',
ADD COLUMN     "ronda" "RondaEliminatoria",
ADD COLUMN     "siguientePartidoId" INTEGER,
ADD COLUMN     "slotSiguiente" "SlotSiguiente",
ADD COLUMN     "versionLlave" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "BloqueHorario" (
    "id" SERIAL NOT NULL,
    "edicionId" INTEGER NOT NULL,
    "sedeId" INTEGER NOT NULL,
    "jornada" INTEGER NOT NULL,
    "fecha" DATE NOT NULL,
    "horaInicio" TEXT NOT NULL,
    "horaFin" TEXT NOT NULL,
    "partidosPorBloque" INTEGER NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "BloqueHorario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventoPartido" (
    "id" SERIAL NOT NULL,
    "edicionId" INTEGER NOT NULL,
    "partidoId" INTEGER,
    "tipo" "TipoEventoPartido" NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "usuarioId" INTEGER,
    "usuario" TEXT NOT NULL,
    "motivo" TEXT,
    "valorAnterior" JSONB,
    "valorNuevo" JSONB,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventoPartido_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BloqueHorario_edicionId_jornada_idx" ON "BloqueHorario"("edicionId", "jornada");

-- CreateIndex
CREATE INDEX "BloqueHorario_sedeId_fecha_idx" ON "BloqueHorario"("sedeId", "fecha");

-- CreateIndex
CREATE INDEX "EventoPartido_edicionId_creadoEn_idx" ON "EventoPartido"("edicionId", "creadoEn");

-- CreateIndex
CREATE INDEX "EventoPartido_partidoId_version_idx" ON "EventoPartido"("partidoId", "version");

-- CreateIndex
CREATE INDEX "Partido_edicionId_fase_esVigente_idx" ON "Partido"("edicionId", "fase", "esVigente");

-- CreateIndex
CREATE INDEX "Partido_bloqueHorarioId_cancha_idx" ON "Partido"("bloqueHorarioId", "cancha");

-- AddForeignKey
ALTER TABLE "Partido" ADD CONSTRAINT "Partido_bloqueHorarioId_fkey" FOREIGN KEY ("bloqueHorarioId") REFERENCES "BloqueHorario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Partido" ADD CONSTRAINT "Partido_siguientePartidoId_fkey" FOREIGN KEY ("siguientePartidoId") REFERENCES "Partido"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BloqueHorario" ADD CONSTRAINT "BloqueHorario_edicionId_fkey" FOREIGN KEY ("edicionId") REFERENCES "Edicion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BloqueHorario" ADD CONSTRAINT "BloqueHorario_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "Sede"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoPartido" ADD CONSTRAINT "EventoPartido_edicionId_fkey" FOREIGN KEY ("edicionId") REFERENCES "Edicion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoPartido" ADD CONSTRAINT "EventoPartido_partidoId_fkey" FOREIGN KEY ("partidoId") REFERENCES "Partido"("id") ON DELETE SET NULL ON UPDATE CASCADE;
