import type { MetadataRoute } from "next";
import { SLUGS_ESTADOS } from "@/data/ciudades";

// Solo rutas públicas reales. /admin y /equipo quedan fuera.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.SITIO_URL ?? "https://lepve.com";
  const fijas = ["", "/inscripcion", "/bases", "/resultados", "/patrocinio", "/bolsa"];
  return [...fijas, ...SLUGS_ESTADOS.map((s) => `/${s}`)].map((ruta) => ({ url: `${base}${ruta}` }));
}
