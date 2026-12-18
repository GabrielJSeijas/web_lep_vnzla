-- CreateEnum
CREATE TYPE "EtapaWeb" AS ENUM ('PRE_LEP', 'IN_SEASON', 'POST_LEP');

-- CreateTable
CREATE TABLE "ConfiguracionWeb" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "etapa" "EtapaWeb" NOT NULL DEFAULT 'PRE_LEP',
    "resultadosPublicos" BOOLEAN NOT NULL DEFAULT false,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,
    "actualizadoPor" TEXT,

    CONSTRAINT "ConfiguracionWeb_pkey" PRIMARY KEY ("id")
);

-- Fila por defecto: etapa PRE_LEP y resultados privados.
INSERT INTO "ConfiguracionWeb" ("id", "etapa", "resultadosPublicos", "actualizadoEn") VALUES (1, 'PRE_LEP', false, CURRENT_TIMESTAMP);
