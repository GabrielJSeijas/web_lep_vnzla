import Link from "next/link";
import { Etiqueta, estiloFiltro, Tarjeta, Titulo, Vacio } from "@/components/admin/ui";
import { requirePanel } from "@/server/auth/guardas";
import { listarEdiciones, listarCategorias, listarPreinscripciones } from "@/server/queries/admin/panel";
import type { SituacionPreinscripcion } from "@prisma/client";

export const metadata = { title: "Preinscripciones" };

const SITUACIONES = { NUEVA: "Nuevas", APROBADA: "Aprobadas", DEVUELTA: "Devueltas" } as const;

export default async function Bandeja({ searchParams }: PageProps<"/admin/preinscripciones">) {
  await requirePanel();
  const q = await searchParams;
  const un = (k: string) => (typeof q[k] === "string" && q[k] ? (q[k] as string) : undefined);
  const sit = un("situacion");
  const situacion = sit && sit in SITUACIONES ? (sit as SituacionPreinscripcion) : undefined;

  const [filas, ediciones, categorias] = await Promise.all([
    listarPreinscripciones({ edicionId: un("edicion") ? Number(un("edicion")) : undefined, situacion, categoria: un("categoria") }),
    listarEdiciones(),
    listarCategorias(),
  ]);

  return (
    <>
      <Titulo sub="Revisa cada preinscripción, apruébala o devuélvela con una nota.">Preinscripciones</Titulo>
      <form method="get" className="mb-5 flex flex-wrap gap-2">
        <select name="situacion" defaultValue={un("situacion") ?? ""} className={estiloFiltro} aria-label="Situación">
          <option value="">Todas</option>
          {Object.entries(SITUACIONES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        </select>
        <select name="edicion" defaultValue={un("edicion") ?? ""} className={estiloFiltro} aria-label="Edición">
          <option value="">Todas las ediciones</option>
          {ediciones.map((e) => <option key={e.id} value={e.id}>{e.ciudad} · {e.numero}.ª</option>)}
        </select>
        <select name="categoria" defaultValue={un("categoria") ?? ""} className={estiloFiltro} aria-label="Categoría">
          <option value="">Todas las categorías</option>
          {categorias.map((c) => <option key={c.id} value={c.codigo}>{c.nombre}</option>)}
        </select>
        <button className="t-boton min-h-11 rounded-lg border-2 border-marino px-4 text-[13px] text-marino">Filtrar</button>
      </form>
      {filas.length === 0 ? (
        <Vacio>No hay preinscripciones con estos filtros.</Vacio>
      ) : (
        <div className="grid gap-3">
          {filas.map((p) => (
            <Link key={p.id} href={`/admin/preinscripciones/${p.id}`}>
              <Tarjeta className="flex flex-wrap items-center justify-between gap-3 transition hover:shadow-[0_10px_30px_rgb(22_41_110/0.15)]">
                <div>
                  <p className="font-extrabold text-marino">{p.empresa}</p>
                  <p className="text-sm">{p.edicion.ciudad} · {p.categorias.join(", ")} · {p.contacto}</p>
                  <p className="text-xs text-texto/80">{new Intl.DateTimeFormat("es-VE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Caracas" }).format(p.creadaEn)}</p>
                </div>
                <Etiqueta tono={p.situacion === "NUEVA" ? "real" : p.situacion === "APROBADA" ? "lima" : "error"}>{SITUACIONES[p.situacion]}</Etiqueta>
              </Tarjeta>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
