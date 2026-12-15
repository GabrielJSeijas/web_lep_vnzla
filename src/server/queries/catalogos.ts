import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { TAGS } from "@/lib/tags";
import { db } from "../db";

export async function getCategorias() {
  "use cache";
  cacheLife("days");
  return db.categoria.findMany({
    orderBy: { orden: "asc" },
    select: { id: true, nombre: true, codigo: true },
  });
}

export async function getCifras() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.cifras, TAGS.portada);
  return db.cifra.findMany({
    orderBy: { orden: "asc" },
    select: { id: true, valor: true, etiqueta: true },
  });
}

export async function getSede(estadoSlug: string, sedeSlug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.sedes);
  return db.sede.findFirst({
    where: { slug: sedeSlug, estado: { slug: estadoSlug } },
    select: {
      nombre: true,
      ciudad: true,
      direccion: true,
      canchas: true,
      estacionamiento: true,
      estado: { select: { nombre: true, slug: true } },
    },
  });
}
