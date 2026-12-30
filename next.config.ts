import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // El logo del formulario viaja en una Server Action (hasta 5 MB). El valor por defecto es 1 MB.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  images: {
    qualities: [75, 90],
  },
  // La vista /resultados se eliminó: los enlaces viejos llevan al inicio.
  async redirects() {
    return [{ source: "/resultados", destination: "/", permanent: true }];
  },
  async headers() {
    const seguridad = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
    ];
    return [
      { source: "/:path*", headers: seguridad },
      // Datos de equipo: nunca en caché compartida ni en buscadores.
      {
        source: "/equipo/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
