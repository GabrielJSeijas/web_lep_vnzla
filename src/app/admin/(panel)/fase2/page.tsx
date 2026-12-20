import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_PARADA_ACTIVA, rutaTorneoInteligente } from "@/lib/admin/rutas";
import { requirePanel } from "@/server/auth/guardas";
import { db } from "@/server/db";
import { listarEdiciones } from "@/server/queries/admin/panel";
import { modoFase2 } from "@/server/queries/fase2";

export default async function Fase2({ searchParams }: PageProps<"/admin/fase2">) {
  await requirePanel();
  const [q, ediciones, jar] = await Promise.all([
    searchParams,
    listarEdiciones(),
    cookies(),
  ]);

  const uno = (v: string | string[] | undefined) =>
    Number(Array.isArray(v) ? v[0] : v) || undefined;
  const edicionCandidata =
    uno(q.edicion) ?? (Number(jar.get(COOKIE_PARADA_ACTIVA)?.value) || undefined);
  const edicionId = ediciones.some((e) => e.id === edicionCandidata)
    ? edicionCandidata
    : (ediciones.find((e) => e.situacion === "EN_JUEGO")?.id ?? ediciones[0]?.id);

  let tieneGrillaOficial = false;
  if (edicionId && modoFase2() === "real") {
    try {
      const count = await db.partido.count({
        where: {
          edicionId,
          esVigente: true,
          situacion: { not: "ANULADO" },
          bloqueHorarioId: { not: null },
        },
      });
      tieneGrillaOficial = count > 0;
    } catch {
      tieneGrillaOficial = false;
    }
  }

  const base = rutaTorneoInteligente(tieneGrillaOficial);
  const params = new URLSearchParams();
  for (const k of ["edicion", "categoria"]) {
    if (typeof q[k] === "string" && q[k]) params.set(k, q[k]);
  }
  redirect(`${base}${params.size ? `?${params}` : ""}`);
}
