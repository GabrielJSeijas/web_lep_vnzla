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
    orderBy: [{ ordenCarrusel: "asc" }, { nombre: "asc" }],
    select: { id: true, nombre: true, marca: true, logoUrl: true },
  });
  return empresas.map((e) => logo(e.id, e, e.logoUrl));
}
