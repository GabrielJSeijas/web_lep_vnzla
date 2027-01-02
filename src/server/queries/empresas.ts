import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { TAGS } from "@/lib/tags";
import { db } from "../db";
import { logo } from "./compartido";

export type { Logo } from "./compartido";

export async function getEmpresasCarrusel() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.empresas, TAGS.portada);
  const empresas = await db.empresa.findMany({
    where: { mostrarEnCarrusel: true },
    select: { id: true, nombre: true, marca: true, logoUrl: true },
  });
  return empresas
    .map((e) => logo(e.id, e, e.logoUrl))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** Empresas con equipo inscrito en la temporada: solo nombre y logo. Es lo único que el público ve de los equipos. */
export async function getEmpresasInscritas() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.empresas, TAGS.ediciones);
  const empresas = await db.empresa.findMany({
    where: { equipos: { some: { situacion: "APROBADO", edicion: { temporada: 2027 } } } },
    orderBy: { nombre: "asc" },
    select: { id: true, nombre: true, marca: true, logoUrl: true },
  });
  return empresas.map((e) => logo(e.id, e, e.logoUrl));
}
