"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  CLASE_PAQUETE,
  ETIQUETA_PAQUETE,
  etiquetaEdicionCorta,
  resumirAlcance,
  type PaquetePatrocinio,
} from "@/lib/admin/empresas";
import { BOTON_LIMA } from "../preinscripciones/piezas";
import type { EmpresaDetalle, OpcionEdicionAdmin } from "./CamposEmpresa";
import { MiniLogoEmpresa } from "./MiniLogoEmpresa";

export type { OpcionEdicionAdmin };
export type EmpresaFila = EmpresaDetalle;

type FiltroRelacion = "todas" | "patrocinantes" | "aliados" | "equipos";

const nombreDe = (m: EmpresaFila) => m.marca || m.nombre;
const esPatrocinanteActivo = (m: EmpresaFila) => Boolean(m.patrocinante?.esPatrocinante);
const esAliadoActivo = (m: EmpresaFila) => Boolean(m.patrocinante?.esAliado);
const tieneEquipos = (m: EmpresaFila) => m.equipos > 0;
const logoDe = (m: EmpresaFila) => m.patrocinante?.logoUrl || m.logoUrl;

function BadgePaquete({ paquete }: { paquete: PaquetePatrocinio }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-extrabold tracking-wide uppercase ${CLASE_PAQUETE[paquete]}`}
    >
      {ETIQUETA_PAQUETE[paquete]}
    </span>
  );
}

export function GestorEmpresas({
  empresas,
  ediciones,
  enlaceCarruseles,
}: {
  empresas: EmpresaFila[];
  ediciones: OpcionEdicionAdmin[];
  enlaceCarruseles?: React.ReactNode;
}) {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<FiltroRelacion>("todas");
  const [edicionFiltro, setEdicionFiltro] = useState<string>("todas");

  const cuentas = useMemo(
    () => ({
      todas: empresas.length,
      patrocinantes: empresas.filter(esPatrocinanteActivo).length,
      aliados: empresas.filter(esAliadoActivo).length,
      equipos: empresas.filter(tieneEquipos).length,
    }),
    [empresas],
  );

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return empresas.filter((m) => {
      if (filtro === "patrocinantes" && !esPatrocinanteActivo(m)) return false;
      if (filtro === "aliados" && !esAliadoActivo(m)) return false;
      if (filtro === "equipos") {
        if (!tieneEquipos(m)) return false;
        if (edicionFiltro !== "todas") {
          const eid = Number(edicionFiltro);
          if (!m.edicionesJugadas.some((ed) => ed.id === eid)) return false;
        }
      }
      return !q || `${m.nombre} ${m.marca ?? ""} ${m.sector}`.toLowerCase().includes(q);
    });
  }, [empresas, busqueda, filtro, edicionFiltro]);

  function cambiarFiltro(nuevo: FiltroRelacion) {
    setFiltro(nuevo);
    if (nuevo !== "equipos") setEdicionFiltro("todas");
  }

  const pildora = (f: FiltroRelacion, texto: string) => (
    <button
      key={f}
      type="button"
      aria-pressed={filtro === f}
      onClick={() => cambiarFiltro(f)}
      className={`min-h-10 px-3.5 text-xs font-extrabold whitespace-nowrap transition sm:text-sm ${
        filtro === f
          ? "bg-[var(--lep-navy)] text-white"
          : "bg-white text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
      }`}
    >
      {texto} ({cuentas[f]})
    </button>
  );

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-extrabold md:text-3xl"
            style={{ color: "var(--lep-navy, #0f2147)" }}
          >
            Empresas
          </h1>
          <p className="mt-1 text-sm" style={{ color: "var(--lep-text-muted, #5b677c)" }}>
            Directorio maestro de marcas, patrocinantes, aliados y equipos.
          </p>
          <p className="mt-0.5 text-xs" style={{ color: "var(--lep-text-muted, #5b677c)" }}>
            Para activar qué logos salen en los carruseles de portada, ve a{" "}
            {enlaceCarruseles ?? (
              <span className="font-bold text-[var(--lep-navy)]">Carruseles</span>
            )}
            .
          </p>
        </div>
        <Link href="/admin/empresas/nueva" className={`${BOTON_LIMA} min-h-11 shrink-0`}>
          + Nueva empresa
        </Link>
      </header>

      <section aria-label="Directorio de empresas" className="overflow-hidden rounded-2xl bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--lep-border)] p-5">
          <div>
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar empresa, marca o sector…"
              aria-label="Buscar empresa, marca o sector"
              className="min-h-10 w-64 max-w-full rounded-lg border border-[var(--lep-border-strong)] bg-white px-3 text-sm"
            />
            <p className="mt-1 text-[11px] text-[var(--lep-text-muted)]">
              Haz clic en una empresa para abrir su ficha y editar sus datos, logo y roles.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Filtrar por relación"
              className="flex divide-x divide-[var(--lep-border-strong)] overflow-hidden rounded-lg border border-[var(--lep-border-strong)]"
            >
              {pildora("todas", "Todas")}
              {pildora("patrocinantes", "Patrocinantes")}
              {pildora("aliados", "Aliados")}
              {pildora("equipos", "Equipos")}
            </div>

            {filtro === "equipos" && (
              <select
                aria-label="Filtrar equipos por edición"
                value={edicionFiltro}
                onChange={(e) => setEdicionFiltro(e.target.value)}
                className="min-h-10 rounded-lg border border-[var(--lep-border-strong)] bg-white px-3 text-xs font-bold text-[var(--lep-navy)]"
              >
                <option value="todas">Todas las ediciones</option>
                {ediciones.map((ed) => (
                  <option key={ed.id} value={String(ed.id)}>
                    {etiquetaEdicionCorta(ed)} · {ed.temporada}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {visibles.length === 0 ? (
          <p className="px-5 py-8 text-sm text-[var(--lep-text-muted)]">
            No hay empresas con esos filtros.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b border-[var(--lep-border)] bg-[var(--lep-surface-muted)] text-left text-xs font-extrabold tracking-wide text-[var(--lep-text-muted)] uppercase">
                  <th className="px-5 py-3">Empresa</th>
                  <th className="px-3 py-3">Relación</th>
                  <th className="px-3 py-3">Alcance y nivel</th>
                  <th className="px-5 py-3">Ediciones jugadas</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((m) => {
                  const nombre = nombreDe(m);
                  const alcances = m.patrocinante ? resumirAlcance(m.patrocinante) : [];
                  return (
                    <tr
                      key={m.id}
                      role="link"
                      tabIndex={0}
                      onClick={() => router.push(`/admin/empresas/${m.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          router.push(`/admin/empresas/${m.id}`);
                        }
                      }}
                      className="cursor-pointer border-b border-[var(--lep-border)] align-middle transition last:border-b-0 hover:bg-[var(--lep-surface-muted)]/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--lep-navy)]"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <MiniLogoEmpresa url={logoDe(m)} nombre={nombre} grande />
                          <div className="min-w-0">
                            <p className="font-extrabold text-[var(--lep-navy)]">{nombre}</p>
                            {m.marca && m.marca !== m.nombre && (
                              <p className="text-xs text-[var(--lep-text-muted)]">{m.nombre}</p>
                            )}
                            <p className="text-[11px] text-[var(--lep-text-soft)]">{m.sector}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          {esPatrocinanteActivo(m) && (
                            <span className="inline-flex rounded-full bg-[#0f2147] px-2.5 py-0.5 text-[11px] font-bold text-[#c3e72e]">
                              Patrocinante
                            </span>
                          )}
                          {esAliadoActivo(m) && (
                            <span className="inline-flex rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-800">
                              Aliado
                            </span>
                          )}
                          {tieneEquipos(m) && (
                            <span className="inline-flex rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-[var(--lep-navy)]">
                              Equipo
                            </span>
                          )}
                          {!esPatrocinanteActivo(m) && !esAliadoActivo(m) && !tieneEquipos(m) && (
                            <span className="text-xs text-[var(--lep-text-soft)]">—</span>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3.5">
                        {alcances.length === 0 ? (
                          <span className="text-xs text-[var(--lep-text-soft)]">—</span>
                        ) : (
                          <ul className="flex flex-col gap-1.5">
                            {alcances.map((a, idx) => (
                              <li
                                key={`${a.texto}-${idx}`}
                                className="flex flex-wrap items-center gap-1.5"
                              >
                                <span className="text-xs font-semibold text-[var(--lep-navy)]">
                                  {a.texto}
                                </span>
                                {a.paquete && <BadgePaquete paquete={a.paquete} />}
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        {m.edicionesJugadas.length === 0 ? (
                          <span className="text-xs text-[var(--lep-text-soft)]">—</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {m.edicionesJugadas.map((ed) => (
                              <span
                                key={ed.id}
                                className="inline-flex rounded-md border border-[var(--lep-border)] bg-[var(--lep-surface-muted)] px-2 py-0.5 text-[11px] font-semibold text-[var(--lep-navy)]"
                              >
                                {etiquetaEdicionCorta(ed)}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
