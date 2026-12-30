"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import type { NivelPatrocinio } from "@/lib/admin/empresas";
import type { Resultado } from "@/lib/resultado";
import { alternarCarrusel, alternarNivelMarca, guardarOrdenCarrusel } from "@/server/actions/admin/patrocinio";
import { useToast } from "../ToastProvider";
import { MiniLogoEmpresa } from "../empresas/MiniLogoEmpresa";

export type EmpresaCarruselFila = {
  id: number;
  nombre: string;
  marca: string | null;
  logoUrl: string | null;
  mostrarEnCarrusel: boolean;
  ordenCarrusel: number;
  patrocinante: {
    id: number;
    nivel: NivelPatrocinio;
    logoUrl: string | null;
    orden: number;
  } | null;
};

type Filtro = "todas" | "en" | "sin";
const nombreDe = (m: EmpresaCarruselFila) => m.marca || m.nombre;
const esPrincipal = (m: EmpresaCarruselFila) =>
  m.patrocinante != null && m.patrocinante.nivel !== "ALIADO";
const esAliado = (m: EmpresaCarruselFila) => m.patrocinante?.nivel === "ALIADO";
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

function InputOrden({
  prefijo,
  valorInicial,
  etiqueta,
  deshabilitado,
  onGuardar,
}: {
  prefijo: string;
  valorInicial: number;
  etiqueta: string;
  deshabilitado: boolean;
  onGuardar: (n: number) => void;
}) {
  const base = Math.max(1, valorInicial);
  const [valor, setValor] = useState(String(base));

  function confirmar(candidato?: number) {
    const num = candidato ?? Number(valor);
    if (!Number.isInteger(num) || num < 1 || num > 999) {
      setValor(String(base));
      return;
    }
    if (num === valorInicial) {
      setValor(String(num));
      return;
    }
    setValor(String(num));
    onGuardar(num);
  }

  return (
    <div className="inline-flex h-8 items-center overflow-hidden rounded-lg border border-[var(--lep-border-strong)] bg-white shadow-2xs">
      <span className="flex h-full items-center border-r border-[var(--lep-border)] bg-[var(--lep-surface-muted)] px-2 text-[10px] font-extrabold text-[var(--lep-navy)]">
        {prefijo}
      </span>
      <button
        type="button"
        disabled={deshabilitado || base <= 1}
        aria-label={`Subir prioridad (${etiqueta})`}
        onClick={() => confirmar(Math.max(1, base - 1))}
        className="flex h-full w-6 items-center justify-center text-xs font-black text-[var(--lep-navy)] transition hover:bg-[var(--lep-surface-muted)] disabled:cursor-not-allowed disabled:opacity-30"
      >
        −
      </button>
      <input
        type="text"
        inputMode="numeric"
        maxLength={3}
        value={valor}
        disabled={deshabilitado}
        aria-label={etiqueta}
        onChange={(e) => setValor(e.target.value.replace(/\D/g, ""))}
        onBlur={() => confirmar()}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            confirmar();
          }
        }}
        className="h-full w-8 bg-transparent text-center font-mono text-xs font-extrabold text-[var(--lep-navy)] focus:outline-none"
      />
      <button
        type="button"
        disabled={deshabilitado || base >= 999}
        aria-label={`Bajar prioridad (${etiqueta})`}
        onClick={() => confirmar(Math.min(999, base + 1))}
        className="flex h-full w-6 items-center justify-center text-xs font-black text-[var(--lep-navy)] transition hover:bg-[var(--lep-surface-muted)] disabled:cursor-not-allowed disabled:opacity-30"
      >
        +
      </button>
    </div>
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

  const principales = useMemo(
    () =>
      empresas
        .filter(esPrincipal)
        .sort(
          (a, b) =>
            a.patrocinante!.orden - b.patrocinante!.orden ||
            nombreDe(a).localeCompare(nombreDe(b), "es"),
        ),
    [empresas],
  );
  const aliados = useMemo(
    () =>
      empresas
        .filter(esAliado)
        .sort(
          (a, b) =>
            a.patrocinante!.orden - b.patrocinante!.orden ||
            nombreDe(a).localeCompare(nombreDe(b), "es"),
        ),
    [empresas],
  );
  const equipos = useMemo(
    () =>
      empresas
        .filter((m) => m.mostrarEnCarrusel)
        .sort(
          (a, b) =>
            a.ordenCarrusel - b.ordenCarrusel || nombreDe(a).localeCompare(nombreDe(b), "es"),
        ),
    [empresas],
  );

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return empresas.filter((m) => {
      const enCarrusel = esPrincipal(m) || esAliado(m) || m.mostrarEnCarrusel;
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
    <div className="flex flex-col gap-6">
      <section aria-label="Vista previa en portada" className="rounded-2xl bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[var(--lep-navy)]">
            Vista previa en portada (sobre blanco)
          </h2>
          <p className="text-xs text-[var(--lep-text-muted)]">
            Así aparecen los 3 carruseles en orden jerárquico.
          </p>
        </div>
        <div className="mt-2">
          <FilaVista titulo="Patrocinantes principales" marcas={principales} />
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
                Los interruptores y el orden actualizan la portada al instante. Menor número sale
                primero (en empate, orden alfabético). Para editar datos o logos, ve a{" "}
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
            <table className="w-full min-w-[660px] text-sm">
              <thead>
                <tr className="border-b border-[var(--lep-border)] bg-[var(--lep-surface-muted)] text-left text-xs font-extrabold tracking-wide text-[var(--lep-text-muted)] uppercase">
                  <th className="px-5 py-3">Marca</th>
                  <th className="px-3 py-3 text-center">Principal</th>
                  <th className="px-3 py-3 text-center">Aliado</th>
                  <th className="px-3 py-3 text-center">Equipo</th>
                  <th className="px-5 py-3 text-right">Orden</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((m) => {
                  const nombre = nombreDe(m);
                  const activoP = esPrincipal(m);
                  const activoA = esAliado(m);
                  const activoE = m.mostrarEnCarrusel;
                  return (
                    <tr
                      key={m.id}
                      className="border-b border-[var(--lep-border)] last:border-b-0"
                    >
                      <td className="px-5 py-2.5">
                        <div className="flex items-center gap-3">
                          <MiniLogoEmpresa url={logoDe(m)} nombre={nombre} grande />
                          <span className="font-extrabold text-[var(--lep-navy)]">{nombre}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <Interruptor
                          activo={activoP}
                          etiqueta={`${nombre} en principales`}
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
                      <td className="px-3 py-2.5 text-center">
                        <Interruptor
                          activo={activoE}
                          etiqueta={`${nombre} en equipos`}
                          deshabilitado={pendiente}
                          onCambiar={() => correr(() => alternarCarrusel(m.id))}
                        />
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        {!activoP && !activoA && !activoE ? (
                          <span className="text-xs text-[var(--lep-text-soft)]">—</span>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {(activoP || activoA) && (
                              <InputOrden
                                key={`p-${m.id}-${m.patrocinante!.orden}`}
                                prefijo={activoP ? "P" : "A"}
                                valorInicial={m.patrocinante!.orden}
                                etiqueta={`Orden de ${nombre} en ${activoP ? "principales" : "aliados"}`}
                                deshabilitado={pendiente}
                                onGuardar={(n) =>
                                  correr(() =>
                                    guardarOrdenCarrusel(m.id, { ordenPatrocinante: n }),
                                  )
                                }
                              />
                            )}
                            {activoE && (
                              <InputOrden
                                key={`e-${m.id}-${m.ordenCarrusel}`}
                                prefijo="E"
                                valorInicial={m.ordenCarrusel}
                                etiqueta={`Orden de ${nombre} en equipos`}
                                deshabilitado={pendiente}
                                onGuardar={(n) =>
                                  correr(() => guardarOrdenCarrusel(m.id, { ordenEquipos: n }))
                                }
                              />
                            )}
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
