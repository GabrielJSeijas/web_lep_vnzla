-- AlterTable
ALTER TABLE "Sede" ADD COLUMN     "url" TEXT;

-- Enlace de La Marina Sport Club (solo si está vacío).
UPDATE "Sede" SET "url" = 'https://www.instagram.com/lamarinasportclub/' WHERE "slug" = 'la-marina' AND "url" IS NULL;
