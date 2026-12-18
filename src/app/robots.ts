import type { MetadataRoute } from "next";

// Los buscadores no entran al panel ni al área de equipos.
export default function robots(): MetadataRoute.Robots {
  const base = process.env.SITIO_URL ?? "https://lepve.com";
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/equipo", "/api"] },
    sitemap: `${base}/sitemap.xml`,
  };
}
