-- CreateEnum
CREATE TYPE "TipoRelacionPatrocinio" AS ENUM ('PATROCINANTE', 'ALIADO');

-- DropIndex
DROP INDEX "PatrocinanteEdicion_patrocinanteId_edicionId_key";

-- AlterTable
ALTER TABLE "Patrocinante" ADD COLUMN     "aliadoPorParada" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "esAliado" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "esPatrocinante" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "paqueteAliado" "PaquetePatrocinio";

-- Backfill existing rows from legacy `nivel`
UPDATE "Patrocinante" SET "esPatrocinante" = true WHERE "nivel" IN ('CIRCUITO', 'REGIONAL');
UPDATE "Patrocinante" SET "esAliado" = true WHERE "nivel" = 'ALIADO';

-- AlterTable
ALTER TABLE "PatrocinanteEdicion" ADD COLUMN     "tipo" "TipoRelacionPatrocinio" NOT NULL DEFAULT 'PATROCINANTE';

-- Backfill existing edition rows belonging to ALIADO sponsors
UPDATE "PatrocinanteEdicion" pe
SET "tipo" = 'ALIADO'
FROM "Patrocinante" p
WHERE pe."patrocinanteId" = p."id" AND p."nivel" = 'ALIADO';

-- CreateIndex
CREATE UNIQUE INDEX "PatrocinanteEdicion_patrocinanteId_edicionId_tipo_key" ON "PatrocinanteEdicion"("patrocinanteId", "edicionId", "tipo");
