-- CreateEnum
CREATE TYPE "NivelCategoriaPadel" AS ENUM ('PRIMERA', 'SEGUNDA', 'TERCERA', 'CUARTA', 'QUINTA', 'SEXTA', 'SEPTIMA');

-- AlterTable
ALTER TABLE "Edicion" ADD COLUMN     "horasBloques" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Equipo" ADD COLUMN     "logoOriginalUrl" TEXT;

-- AlterTable
ALTER TABLE "Jugador" DROP COLUMN "posicion",
ADD COLUMN     "categoriaFederacion" "NivelCategoriaPadel",
ADD COLUMN     "categoriaLep" "NivelCategoriaPadel",
ALTER COLUMN "cedula" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Preinscripcion" ADD COLUMN     "delegadoCargo" TEXT,
ADD COLUMN     "equipoId" INTEGER,
ADD COLUMN     "logoOriginalUrl" TEXT,
ADD COLUMN     "logoUrl" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Preinscripcion_equipoId_key" ON "Preinscripcion"("equipoId");

-- AddForeignKey
ALTER TABLE "Preinscripcion" ADD CONSTRAINT "Preinscripcion_equipoId_fkey" FOREIGN KEY ("equipoId") REFERENCES "Equipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;
