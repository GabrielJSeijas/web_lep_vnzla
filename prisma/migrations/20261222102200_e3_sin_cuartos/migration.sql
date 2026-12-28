-- Elimina CUARTOS de RondaEliminatoria (nunca hay cuartos de final; siempre semifinal, 3.º y 4.º, final).
DELETE FROM "Partido" WHERE "ronda"::text = 'CUARTOS';

CREATE TYPE "RondaEliminatoria_new" AS ENUM ('SEMIFINAL', 'TERCER_PUESTO', 'FINAL');
ALTER TABLE "Partido" ALTER COLUMN "ronda" TYPE "RondaEliminatoria_new" USING ("ronda"::text::"RondaEliminatoria_new");
ALTER TYPE "RondaEliminatoria" RENAME TO "RondaEliminatoria_old";
ALTER TYPE "RondaEliminatoria_new" RENAME TO "RondaEliminatoria";
DROP TYPE "RondaEliminatoria_old";
