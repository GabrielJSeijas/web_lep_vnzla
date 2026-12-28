import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import type { FaseParada, ParadaResumen } from "@/components/admin/SelectorParada";
import { ToastProvider } from "@/components/admin/ToastProvider";
import { UnsavedChangesProvider } from "@/components/admin/UnsavedChangesProvider";
import { COOKIE_PARADA_ACTIVA } from "@/lib/admin/rutas";
import { jugadoresPorRevisar } from "@/server/adapters/panel/equipos";
import { requirePanel } from "@/server/auth/guardas";
import { db } from "@/server/db";
import { listarEdiciones } from "@/server/queries/admin/panel";
import { tieneGrillaOficial as consultarTieneGrillaOficial } from "@/server/queries/fase2";

function mapearFase(situacion: string): FaseParada {
  if (situacion === "EN_JUEGO") return "EN_JUEGO";
  if (situacion === "FINALIZADA") return "FINALIZADA";
  return "PRE_TORNEO";
}

export default function PanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ToastProvider>
      <UnsavedChangesProvider>
        <Suspense fallback={<div className="min-h-dvh bg-[#f5f7fa]" />}>
          <PanelLayoutContenido>{children}</PanelLayoutContenido>
        </Suspense>
      </UnsavedChangesProvider>
    </ToastProvider>
  );
}

async function PanelLayoutContenido({
  children,
}: {
  children: ReactNode;
}) {
  const [sesion, ediciones, jar] = await Promise.all([
    requirePanel(),
    listarEdiciones(),
    cookies(),
  ]);

  const paradas: ParadaResumen[] = ediciones.map((e) => ({
    id: e.id,
    ciudad: e.ciudad,
    estadoNombre: e.estado.nombre,
    situacion: e.situacion,
    fase: mapearFase(e.situacion),
    formato: e.formato === "CARACAS" ? "CARACAS" : "REGIONES",
    numero: e.numero,
    temporada: e.temporada,
  }));

  const cookieId = Number(jar.get(COOKIE_PARADA_ACTIVA)?.value) || undefined;
  const edicionActiva =
    ediciones.find((e) => e.id === cookieId) ??
    ediciones.find((e) => e.situacion === "EN_JUEGO") ??
    ediciones[0] ??
    null;

  const paradaActiva = edicionActiva
    ? paradas.find((p) => p.id === edicionActiva.id) ?? null
    : null;

  let bolsaPorRevisar = 0;
  let jugadoresPendientes = 0;
  let tieneGrillaOficial = false;

  if (edicionActiva) {
    const [bolsaCount, grillaOficial, pendientesCount] = await Promise.all([
      db.publicacionBolsa.count({
        where: {
          aprobada: false,
          caducaEn: { gt: new Date() },
          OR: [
            { edicionId: edicionActiva.id },
            { edicionId: null, estadoId: edicionActiva.estadoId },
          ],
        },
      }),
      consultarTieneGrillaOficial(edicionActiva.id),
      jugadoresPorRevisar(edicionActiva.id),
    ]);
    bolsaPorRevisar = bolsaCount;
    tieneGrillaOficial = grillaOficial;
    jugadoresPendientes = pendientesCount;
  }

  const badges = {
    preinscripcionesNuevas: edicionActiva?._count.preinscripciones ?? 0,
    jugadoresPendientes,
    bolsaPorRevisar,
  };

  return (
    <AdminShell
      usuario={sesion.usuario}
      rol={sesion.rol === "ADMIN" ? "ADMIN" : "MESA_TECNICA"}
      paradas={paradas}
      paradaActiva={paradaActiva}
      badges={badges}
      tieneGrillaOficial={tieneGrillaOficial}
    >
      {children}
    </AdminShell>
  );
}