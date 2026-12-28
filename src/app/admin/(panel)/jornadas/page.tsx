import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, SkeletonMatriz, Titulo } from "@/components/admin/ui";
import {
  JornadasDrawCaracasView,
  type CategoriaDrawCaracas,
  type PartidoDrawCaracas,
} from "@/components/jornadas/JornadasDrawCaracasView";
import { TableroJornadasView } from "@/components/jornadas/TableroJornadasView";
import { rutaArmarTorneo } from "@/lib/admin/rutas";
import { nombreEquipo } from "@/lib/formato";
import { obtenerTableroJornadas } from "@/server/adapters/jornadas";
import { resolverParadaActiva } from "@/server/adapters/panel/parada";
import { requirePanel } from "@/server/auth/guardas";
import { db } from "@/server/db";

export const metadata = { title: "Jornadas" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/admin/jornadas">["searchParams"] }) {
  const sesion = await requirePanel();
  const { edicion } = await resolverParadaActiva(await searchParams);
  if (!edicion) return <EmptyState titulo="Aún no hay paradas" descripcion="Cuando exista una parada, aquí verás sus jornadas." />;

  // Vista limpia tipo draw unificada para Caracas y Regiones (INTERIOR).
  if (edicion.formato === "CARACAS" || edicion.formato === "INTERIOR") {
    const edMeta = await db.edicion.findUnique({
      where: { id: edicion.id },
      select: { estadoJornadas: true, ciudad: true, formato: true },
    });

    if (edMeta?.estadoJornadas !== "PUBLICADAS") {
      return (
        <>
          <Titulo sub="Vista de los enfrentamientos por categoría y jornada.">
            Jornadas
          </Titulo>
          <EmptyState
            titulo="Las jornadas aún no están publicadas"
            descripcion={
              sesion.rol === "ADMIN"
                ? "Arma los grupos pares, los enfrentamientos y los horarios desde Armar torneo y publícalo para verlo aquí."
                : "El administrador todavía está armando las jornadas de esta parada."
            }
            accionPrincipal={
              sesion.rol === "ADMIN" ? (
                <Link
                  href={rutaArmarTorneo(edicion.id)}
                  className="inline-flex rounded-lg px-4 py-2 text-sm font-extrabold text-[var(--lep-navy)]"
                  style={{ background: "var(--lep-lime)" }}
                >
                  Ir a Armar torneo
                </Link>
              ) : undefined
            }
          />
        </>
      );
    }

    const partidosDb = await db.partido.findMany({
      where: { edicionId: edicion.id, esVigente: true, estadoLlave: "OFICIAL", ordenEnSerie: 1 },
      orderBy: [{ jornada: "asc" }, { fase: "asc" }, { hora: "asc" }, { id: "asc" }],
      select: {
        id: true,
        categoriaId: true,
        grupo: true,
        jornada: true,
        fecha: true,
        hora: true,
        cancha: true,
        fase: true,
        ronda: true,
        etiqueta: true,
        situacion: true,
        localId: true,
        visitanteId: true,
        ganadorId: true,
        reglaLocal: true,
        reglaVisitante: true,
        categoria: { select: { id: true, nombre: true, orden: true } },
        local: { select: { sufijo: true, logoUrl: true, empresa: { select: { nombre: true, marca: true, logoUrl: true } } } },
        visitante: { select: { sufijo: true, logoUrl: true, empresa: { select: { nombre: true, marca: true, logoUrl: true } } } },
        ganador: { select: { sufijo: true, empresa: { select: { nombre: true, marca: true } } } },
      },
    });

    const catMap = new Map<number, { id: number; nombre: string; orden: number; grupos: Set<string> }>();
    const partidos: PartidoDrawCaracas[] = partidosDb.map((p) => {
      const prev = catMap.get(p.categoriaId);
      if (prev) {
        if (p.fase === "GRUPOS") prev.grupos.add(p.grupo || "A");
      } else {
        catMap.set(p.categoriaId, {
          id: p.categoria.id,
          nombre: p.categoria.nombre,
          orden: p.categoria.orden,
          grupos: new Set(p.fase === "GRUPOS" ? [p.grupo || "A"] : []),
        });
      }
      return {
        id: p.id,
        categoriaId: p.categoriaId,
        grupo: p.grupo || "A",
        jornada: p.jornada,
        fecha: p.fecha ? p.fecha.toISOString().slice(0, 10) : null,
        hora: p.hora,
        cancha: p.cancha,
        fase: p.fase === "ELIMINATORIA" ? "ELIMINATORIA" : "GRUPOS",
        ronda:
          p.ronda === "SEMIFINAL" || p.ronda === "TERCER_PUESTO" || p.ronda === "FINAL"
            ? p.ronda
            : null,
        etiqueta: p.etiqueta,
        situacion: p.situacion,
        localNombre: p.local ? nombreEquipo(p.local) : null,
        localLogo: p.local ? (p.local.logoUrl ?? p.local.empresa.logoUrl) : null,
        visitanteNombre: p.visitante ? nombreEquipo(p.visitante) : null,
        visitanteLogo: p.visitante ? (p.visitante.logoUrl ?? p.visitante.empresa.logoUrl) : null,
        reglaLocal: p.reglaLocal,
        reglaVisitante: p.reglaVisitante,
        ganadorNombre: p.ganador ? nombreEquipo(p.ganador) : null,
        localId: p.localId,
        visitanteId: p.visitanteId,
        ganadorId: p.ganadorId,
      };
    });

    const categorias: CategoriaDrawCaracas[] = [...catMap.values()]
      .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre))
      .map((c) => ({ id: c.id, nombre: c.nombre, grupos: [...c.grupos].sort() }));

    return (
      <>
        <Titulo sub="Enfrentamientos oficiales por categoría y jornada.">
          Jornadas · {edMeta.ciudad}
        </Titulo>
        <JornadasDrawCaracasView
          edicionId={edicion.id}
          edicionNombre={edMeta.ciudad}
          formato={edMeta.formato === "CARACAS" ? "CARACAS" : "INTERIOR"}
          categorias={categorias}
          partidos={partidos}
        />
      </>
    );
  }

  const tablero = await obtenerTableroJornadas(edicion.id);
  if (!tablero) {
    return <EmptyState titulo="Jornadas aún no está disponible" descripcion="Estará activo cuando se integre el guardado de la programación." />;
  }
  return (
    <>
      <Titulo sub="Arma a mano qué equipos juegan en cada cancha y bloque. Al publicar, Torneo usa esta grilla.">Jornadas</Titulo>
      <TableroJornadasView key={`${edicion.id}:${tablero.estado}`} inicial={tablero} edicionId={edicion.id} edicionFinalizada={edicion.situacion === "FINALIZADA"} />
    </>
  );
}

export default function Jornadas({ searchParams }: PageProps<"/admin/jornadas">) {
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
