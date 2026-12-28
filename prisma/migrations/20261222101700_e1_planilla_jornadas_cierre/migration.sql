-- CreateEnum
CREATE TYPE "EstadoJornadas" AS ENUM ('BORRADOR', 'PUBLICADAS');

-- AlterEnum
ALTER TYPE "RondaEliminatoria" ADD VALUE 'TERCER_PUESTO';

-- DropForeignKey
ALTER TABLE "Partido" DROP CONSTRAINT "Partido_localId_fkey";

-- DropForeignKey
ALTER TABLE "Partido" DROP CONSTRAINT "Partido_visitanteId_fkey";

-- AlterTable
ALTER TABLE "Edicion" ADD COLUMN     "cerradaEn" TIMESTAMP(3),
ADD COLUMN     "cerradaPor" TEXT,
ADD COLUMN     "estadoJornadas" "EstadoJornadas" NOT NULL DEFAULT 'BORRADOR',
ADD COLUMN     "jornadasPublicadasEn" TIMESTAMP(3),
ADD COLUMN     "jornadasPublicadasPor" TEXT,
ADD COLUMN     "snapshotCierre" JSONB;

-- AlterTable
ALTER TABLE "Equipo" ADD COLUMN     "logoUrl" TEXT;

-- AlterTable
ALTER TABLE "Jugador" ADD COLUMN     "apellido" TEXT,
ADD COLUMN     "celular" TEXT,
ADD COLUMN     "correo" TEXT,
ADD COLUMN     "fechaNacimiento" DATE,
ADD COLUMN     "instagram" TEXT;

-- AlterTable
ALTER TABLE "Partido" ADD COLUMN     "etiqueta" TEXT,
ADD COLUMN     "motivoExcepcion" TEXT,
ALTER COLUMN "localId" DROP NOT NULL,
ALTER COLUMN "visitanteId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Preinscripcion" ADD COLUMN     "capitanCorreo" TEXT,
ADD COLUMN     "capitanNombre" TEXT,
ADD COLUMN     "capitanTelefono" TEXT,
ADD COLUMN     "delegadoCorreo" TEXT,
ADD COLUMN     "delegadoEsCapitan" BOOLEAN,
ADD COLUMN     "delegadoNombre" TEXT,
ADD COLUMN     "delegadoTelefono" TEXT,
ADD COLUMN     "facturacionApellido" TEXT,
ADD COLUMN     "facturacionDireccion" TEXT,
ADD COLUMN     "facturacionNombre" TEXT,
ADD COLUMN     "facturacionRazonSocial" TEXT,
ADD COLUMN     "facturacionRif" TEXT,
ADD COLUMN     "facturacionTelefono" TEXT,
ADD COLUMN     "instagramEmpresa" TEXT;

-- AlterTable
ALTER TABLE "ConfiguracionWeb" ADD COLUMN     "minJugadoresCaracas" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "minJugadoresInterior" INTEGER NOT NULL DEFAULT 4;

-- AddForeignKey
ALTER TABLE "Partido" ADD CONSTRAINT "Partido_localId_fkey" FOREIGN KEY ("localId") REFERENCES "Equipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Partido" ADD CONSTRAINT "Partido_visitanteId_fkey" FOREIGN KEY ("visitanteId") REFERENCES "Equipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;
