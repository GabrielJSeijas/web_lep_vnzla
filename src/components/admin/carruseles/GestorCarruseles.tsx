"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import type { Resultado } from "@/lib/resultado";
import { alternarCarrusel, alternarNivelMarca } from "@/server/actions/admin/patrocinio";
import { useToast } from "../ToastProvider";
import { MiniLogoEmpresa } from "../empresas/MiniLogoEmpresa";

export type EmpresaCarruselFila = {
  id: number;
  nombre: string;
  marca: string | null;
  logoUrl: string | null;
  mostrarEnCarrusel: boolean;
  patrocinante: {
    id: number;
    esPatrocinante: boolean;
    esAliado: boolean;
    logoUrl: string | null;
  } | null;
};

type Filtro = "todas" | "en" | "sin";
const nombreDe = (m: EmpresaCarruselFila) => m.marca || m.nombre;
const esPatrocinante = (m: EmpresaCarruselFila) => Boolean(m.patrocinante?.esPatrocinante);
const esAliado = (m: EmpresaCarruselFila) => Boolean(m.patrocinante?.esAliado);
const logoDe = (m: EmpresaCarruselFila) => m.patrocinante?.logoUrl || m.logoUrl;

/** Interruptor tipo iPhone: encendido en lima, apagado en gris. */
function Interruptor({
  activo,
  etiqueta,
  deshabilitado,
  onCambiar,
}: {
  activo: boolean;
  etiqueta: string;
  deshabilitado?: boolean;
  onCambiar: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      disabled={deshabilitado}
      onClick={onCambiar}
      className="inline-flex min-h-10 min-w-11 items-center justify-center disabled:opacity-60"
    >
      <span
        className={`relative inline-block h-6 w-11 rounded-full transition-colors ${
          activo ? "bg-[#c3e72e]" : "bg-slate-300"
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform ${
            activo ? "translate-x-5" : ""
          }`}
        />
      </span>
    </button>
  );
}

function FilaVista({ titulo, marcas }: { titulo: string; marcas: EmpresaCarruselFila[] }) {
  return (
    <div className="flex flex-col gap-2 border-b border-[var(--lep-border)] py-3 last:border-b-0 sm:flex-row sm:items-center sm:gap-4">
      <p className="w-56 shrink-0 text-xs font-extrabold tracking-wide text-[var(--lep-text-muted)] uppercase">
        {titulo} ({marcas.length})
      </p>
      {marcas.length === 0 ? (
        <p className="text-xs text-[var(--lep-text-muted)]">Sin marcas activas</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {marcas.map((m) => (
            <li key={m.id} title={nombreDe(m)}>
              <MiniLogoEmpresa url={logoDe(m)} nombre={nombreDe(m)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function GestorCarruseles({ empresas }: { empresas: EmpresaCarruselFila[] }) {
  const router = useRouter();
  const toast = useToast();
  const [pendiente, iniciar] = useTransition();
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");

  const ordenarAlfabeticamente = (lista: EmpresaCarruselFila[]) =>
    [...lista].sort((a, b) => nombreDe(a).localeCompare(nombreDe(b), "es"));

  const patrocinantes = useMemo(
    () => ordenarAlfabeticamente(empresas.filter(esPatrocinante)),
    [empresas],
  );
  const aliados = useMemo(
    () => ordenarAlfabeticamente(empresas.filter(esAliado)),
    [empresas],
  );
  const equipos = useMemo(
    () => ordenarAlfabeticamente(empresas.filter((m) => m.mostrarEnCarrusel)),
    [empresas],
  );

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return empresas.filter((m) => {
      const enCarrusel = esPatrocinante(m) || esAliado(m) || m.mostrarEnCarrusel;
      if (filtro === "en" && !enCarrusel) return false;
      if (filtro === "sin" && enCarrusel) return false;
      return !q || `${m.nombre} ${m.marca ?? ""}`.toLowerCase().includes(q);
    });
  }, [empresas, busqueda, filtro]);

  function correr(fn: () => Promise<Resultado>) {
    iniciar(async () => {
      const r = await fn();
      if (r.ok) toast.ok(r.mensaje ?? "Listo.");
      else
        toast.error(
          Object.values(r.errores ?? {})[0] ?? r.mensaje ?? "No pudimos completar la acción.",
        );
      router.refresh();
    });
  }

  const pildora = (f: Filtro, texto: string) => (
    <button
      key={f}
      type="button"
      aria-pressed={filtro === f}
      onClick={() => setFiltro(f)}
      className={`min-h-10 px-4 text-xs font-extrabold sm:text-sm ${
        filtro === f
          ? "bg-[var(--lep-navy)] text-white"
          : "bg-white text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
      }`}
    >
      {texto}
    </button>
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs font-semibold text-blue-950">
        Orden automático: jerarquía <span className="font-extrabold">Patrocinantes → Aliados → Equipos</span>, y orden alfabético dentro de cada fila.
      </div>

      <section aria-label="Vista previa en portada" className="rounded-2xl bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[var(--lep-navy)]">
            Vista previa en portada (sobre blanco)
          </h2>
          <p className="text-xs text-[var(--lep-text-muted)]">
            Una misma marca puede aparecer en varios carruseles a la vez.
          </p>
        </div>
        <div className="mt-2">
          <FilaVista titulo="Patrocinantes" marcas={patrocinantes} />
          <FilaVista titulo="Aliados" marcas={aliados} />
          <FilaVista titulo="Equipos" marcas={equipos} />
        </div>
      </section>

      <section aria-label="Todas las empresas" className="overflow-hidden rounded-2xl bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-[var(--lep-border)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[var(--lep-navy)]">
                Todas las empresas{" "}
                <span className="text-sm font-semibold text-[var(--lep-text-muted)]">
                  ({visibles.length})
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-[var(--lep-text-muted)]">
                Los interruptores actualizan la portada al instante y no borran el histórico de
                paradas. Para editar datos, alcance o logos, ve a{" "}
                <Link href="/admin/empresas" className="font-bold text-[var(--lep-navy)] underline">
                  Empresas
                </Link>
                .
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar empresa o marca…"
                aria-label="Buscar empresa o marca"
                className="min-h-10 w-60 max-w-full rounded-lg border border-[var(--lep-border-strong)] bg-white px-3 text-sm"
              />
              <div
                role="group"
                aria-label="Filtrar"
                className="flex divide-x divide-[var(--lep-border-strong)] overflow-hidden rounded-lg border border-[var(--lep-border-strong)]"
              >
                {pildora("todas", "Todas")}
                {pildora("en", "En carrusel")}
                {pildora("sin", "Sin carrusel")}
              </div>
            </div>
          </div>
        </div>

        {visibles.length === 0 ? (
          <p className="px-5 py-8 text-sm text-[var(--lep-text-muted)]">
            No hay empresas con ese filtro.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-[var(--lep-border)] bg-[var(--lep-surface-muted)] text-left text-xs font-extrabold tracking-wide text-[var(--lep-text-muted)] uppercase">
                  <th className="px-5 py-3">Empresa</th>
                  <th className="px-3 py-3 text-center">Patrocinantes</th>
                  <th className="px-3 py-3 text-center">Aliados</th>
                  <th className="px-5 py-3 text-center">Equipos</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((m) => {
                  const nombre = nombreDe(m);
                  const activoP = esPatrocinante(m);
                  const activoA = esAliado(m);
                  const activoE = m.mostrarEnCarrusel;
                  const roles = [
                    activoP ? "Patrocinante" : null,
                    activoA ? "Aliado" : null,
                    activoE ? "Equipo" : null,
                  ].filter(Boolean);
                  return (
                    <tr
                      key={m.id}
                      className="border-b border-[var(--lep-border)] last:border-b-0"
                    >
                      <td className="px-5 py-2.5">
                        <div className="flex items-center gap-3">
                          <MiniLogoEmpresa url={logoDe(m)} nombre={nombre} grande />
                          <div className="min-w-0">
                            <p className="font-extrabold text-[var(--lep-navy)]">{nombre}</p>
                            {roles.length > 0 && (
                              <p className="text-[11px] text-[var(--lep-text-muted)]">
                                {roles.join(" · ")}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <Interruptor
                          activo={activoP}
                          etiqueta={`${nombre} en patrocinantes`}
                          deshabilitado={pendiente}
                          onCambiar={() => correr(() => alternarNivelMarca(m.id, "principal"))}
                        />
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <Interruptor
                          activo={activoA}
                          etiqueta={`${nombre} en aliados`}
                          deshabilitado={pendiente}
                          onCambiar={() => correr(() => alternarNivelMarca(m.id, "aliado"))}
                        />
                      </td>
                      <td className="px-5 py-2.5 text-center">
                        <Interruptor
                          activo={activoE}
                          etiqueta={`${nombre} en equipos`}
                          deshabilitado={pendiente}
                          onCambiar={() => correr(() => alternarCarrusel(m.id))}
                        />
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
