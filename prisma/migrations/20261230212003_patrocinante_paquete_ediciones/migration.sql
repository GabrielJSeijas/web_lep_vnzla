-- CreateEnum
CREATE TYPE "PaquetePatrocinio" AS ENUM ('SILVER', 'GOLD', 'PLATINUM');

-- AlterTable
ALTER TABLE "Patrocinante" ADD COLUMN     "paquete" "PaquetePatrocinio";

-- CreateTable
CREATE TABLE "PatrocinanteEdicion" (
    "id" SERIAL NOT NULL,
    "patrocinanteId" INTEGER NOT NULL,
    "edicionId" INTEGER NOT NULL,
    "paquete" "PaquetePatrocinio",

    CONSTRAINT "PatrocinanteEdicion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PatrocinanteEdicion_edicionId_idx" ON "PatrocinanteEdicion"("edicionId");

-- CreateIndex
CREATE UNIQUE INDEX "PatrocinanteEdicion_patrocinanteId_edicionId_key" ON "PatrocinanteEdicion"("patrocinanteId", "edicionId");

-- AddForeignKey
ALTER TABLE "PatrocinanteEdicion" ADD CONSTRAINT "PatrocinanteEdicion_patrocinanteId_fkey" FOREIGN KEY ("patrocinanteId") REFERENCES "Patrocinante"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatrocinanteEdicion" ADD CONSTRAINT "PatrocinanteEdicion_edicionId_fkey" FOREIGN KEY ("edicionId") REFERENCES "Edicion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
