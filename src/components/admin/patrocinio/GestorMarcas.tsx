"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Texto } from "@/components/formularios/campos";
import { PH } from "@/lib/placeholders";
import type { Resultado } from "@/lib/resultado";
import { alternarCarrusel, alternarNivelMarca, crearMarca, editarMarca, eliminarMarca, subirLogoMarca } from "@/server/actions/admin/patrocinio";
import { FormAdmin } from "../FormAdmin";
import { BOTON_CONTORNO, BOTON_LIMA } from "../preinscripciones/piezas";
import { useToast } from "../ToastProvider";
import { Tarjeta } from "../ui";

export type MarcaFila = {
  id: number;
  nombre: string;
  marca: string | null;
  sector: string;
  logoUrl: string | null;
  mostrarEnCarrusel: boolean;
  ordenCarrusel: number;
  patrocinante: { id: number; nivel: "CIRCUITO" | "REGIONAL" | "ALIADO"; logoUrl: string | null; orden: number } | null;
  equipos: number;
  preinscripciones: number;
};

type Filtro = "todas" | "en" | "sin";
const nombreDe = (m: MarcaFila) => m.marca || m.nombre;
const esPrincipal = (m: MarcaFila) => m.patrocinante != null && m.patrocinante.nivel !== "ALIADO";
const esAliado = (m: MarcaFila) => m.patrocinante?.nivel === "ALIADO";
const logoDe = (m: MarcaFila) => m.patrocinante?.logoUrl || m.logoUrl;

/** Interruptor tipo iPhone: encendido en lima, apagado en gris. */
function Interruptor({ activo, etiqueta, deshabilitado, onCambiar }: { activo: boolean; etiqueta: string; deshabilitado?: boolean; onCambiar: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      disabled={deshabilitado}
      onClick={onCambiar}
      className="inline-flex min-h-11 min-w-11 items-center justify-center disabled:opacity-60"
    >
      <span className={`relative inline-block h-7 w-12 rounded-full transition-colors ${activo ? "bg-[#c3e72e]" : "bg-slate-300"}`}>
        <span className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform ${activo ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}

function MiniLogo({ url, nombre, grande }: { url: string | null; nombre: string; grande?: boolean }) {
  const caja = grande ? "size-12" : "h-10 w-16";
  const marco = url ? "border-transparent p-0.5" : "border-dashed border-[var(--lep-border)] p-1";
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-md border bg-white ${caja} ${marco}`}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`Logo de ${nombre}`} className="max-h-full max-w-full object-contain" />
      ) : (
        <span className="text-[9px] leading-tight font-extrabold text-[var(--lep-text-soft)]">SIN LOGO</span>
      )}
    </span>
  );
}

function FilaVista({ titulo, marcas }: { titulo: string; marcas: MarcaFila[] }) {
  return (
    <div className="flex flex-col gap-2 border-b border-[var(--lep-border)] py-3 last:border-b-0 sm:flex-row sm:items-center sm:gap-4">
      <p className="w-52 shrink-0 text-xs font-extrabold tracking-wide text-[var(--lep-text-muted)] uppercase">{titulo} ({marcas.length})</p>
      {marcas.length === 0 ? (
        <p className="text-xs text-[var(--lep-text-muted)]">Sin marcas activas</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {marcas.map((m) => (
            <li key={m.id} title={nombreDe(m)}><MiniLogo url={logoDe(m)} nombre={nombreDe(m)} /></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function GestorMarcas({ marcas }: { marcas: MarcaFila[] }) {
  const router = useRouter();
  const toast = useToast();
  const [pendiente, iniciar] = useTransition();
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [nueva, setNueva] = useState(false);
  const [editando, setEditando] = useState<number | null>(null);

  const principales = useMemo(() => marcas.filter(esPrincipal).sort((a, b) => a.patrocinante!.orden - b.patrocinante!.orden), [marcas]);
  const aliados = useMemo(() => marcas.filter(esAliado).sort((a, b) => a.patrocinante!.orden - b.patrocinante!.orden), [marcas]);
  const equipos = useMemo(() => marcas.filter((m) => m.mostrarEnCarrusel).sort((a, b) => a.ordenCarrusel - b.ordenCarrusel || a.nombre.localeCompare(b.nombre, "es")), [marcas]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return marcas.filter((m) => {
      const enCarrusel = esPrincipal(m) || esAliado(m) || m.mostrarEnCarrusel;
      if (filtro === "en" && !enCarrusel) return false;
      if (filtro === "sin" && enCarrusel) return false;
      return !q || `${m.nombre} ${m.marca ?? ""}`.toLowerCase().includes(q);
    });
  }, [marcas, busqueda, filtro]);

  function correr(fn: () => Promise<Resultado>) {
    iniciar(async () => {
      const r = await fn();
      if (r.ok) toast.ok(r.mensaje ?? "Listo.");
      else toast.error(Object.values(r.errores ?? {})[0] ?? r.mensaje ?? "No pudimos completar la acción.");
      router.refresh();
    });
  }

  const pildora = (f: Filtro, texto: string) => (
    <button
      key={f}
      type="button"
      aria-pressed={filtro === f}
      onClick={() => setFiltro(f)}
      className={`min-h-11 px-4 text-sm font-bold ${filtro === f ? "bg-[var(--lep-navy)] text-white" : "bg-white text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"}`}
    >
      {texto}
    </button>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <button type="button" onClick={() => setNueva((v) => !v)} className={`${BOTON_LIMA} min-h-11`} aria-expanded={nueva}>
          + Nueva empresa
        </button>
      </div>

      {nueva && (
        <Tarjeta>
          <h2 className="mb-3 text-lg font-extrabold text-[var(--lep-navy)]">Nueva empresa</h2>
          <FormAdmin accion={crearMarca} enviar="Crear empresa" limpiar>
            <div className="grid gap-4 sm:grid-cols-2">
              <Texto
                etiqueta="Nombre"
                nombre="nombre"
                placeholder={PH.nombreEmpresa}
                ayuda="Nombre legal o interno de la empresa. Se usa si «Marca» está vacío."
                required
              />
              <Texto
                etiqueta="Marca (opcional)"
                nombre="marca"
                placeholder={PH.marca}
                ayuda="Nombre comercial visible en la web y el panel (equipos, tablas y vista previa)."
              />
              <Texto
                etiqueta="Sector (opcional)"
                nombre="sector"
                placeholder="Por definir"
                ayuda="Rubro de la empresa (dato interno; vacío guarda «Por definir»)."
              />
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Logo (PNG, JPG o WebP, máx. 5 MB)
                <input type="file" name="logo" accept="image/png,image/jpeg,image/webp" className="min-h-11 rounded-lg border border-[var(--lep-border-strong)] bg-white p-2 text-sm" />
              </label>
            </div>
            <fieldset className="flex flex-wrap gap-5 text-sm font-semibold">
              <legend className="mb-1 text-xs font-extrabold tracking-wide text-[var(--lep-text-muted)] uppercase">Mostrar en</legend>
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="principal" /> Principales</label>
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="aliado" /> Aliados</label>
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="equipo" /> Equipos</label>
            </fieldset>
            <p className="text-xs text-[var(--lep-text-muted)]">Una marca no puede ser principal y aliada a la vez; si marcas las dos, queda como principal.</p>
          </FormAdmin>
        </Tarjeta>
      )}

      <section aria-label="Vista previa en portada" className="rounded-2xl bg-white p-5 shadow-xs">
        <h2 className="text-lg font-extrabold text-[var(--lep-navy)]">Vista previa en portada (sobre blanco)</h2>
        <div className="mt-2">
          <FilaVista titulo="Patrocinantes principales" marcas={principales} />
          <FilaVista titulo="Aliados" marcas={aliados} />
          <FilaVista titulo="Equipos" marcas={equipos} />
        </div>
      </section>

      <section aria-label="Todas las empresas" className="overflow-hidden rounded-2xl bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <h2 className="text-lg font-extrabold text-[var(--lep-navy)]">Todas las empresas <span className="text-sm font-semibold text-[var(--lep-text-muted)]">({visibles.length})</span></h2>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar marca o empresa…"
              aria-label="Buscar marca o empresa"
              className="min-h-11 w-64 max-w-full rounded-lg border border-[var(--lep-border-strong)] bg-white px-3 text-sm"
            />
            <div role="group" aria-label="Filtrar" className="flex divide-x divide-[var(--lep-border-strong)] overflow-hidden rounded-lg border border-[var(--lep-border-strong)]">
              {pildora("todas", "Todas")}
              {pildora("en", "En carrusel")}
              {pildora("sin", "Sin carrusel")}
            </div>
          </div>
        </div>

        {visibles.length === 0 ? (
          <p className="px-5 pb-8 text-sm text-[var(--lep-text-muted)]">No hay marcas con ese filtro.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-y border-[var(--lep-border)] bg-[var(--lep-surface-muted)] text-left text-xs font-extrabold tracking-wide text-[var(--lep-text-muted)] uppercase">
                  <th className="px-5 py-3">Marca</th>
                  <th className="px-3 py-3 text-center">Principal</th>
                  <th className="px-3 py-3 text-center">Aliado</th>
                  <th className="px-3 py-3 text-center">Equipo</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((m) => {
                  const nombre = nombreDe(m);
                  const abierto = editando === m.id;
                  const puedeBorrar = m.equipos === 0 && m.preinscripciones === 0;
                  return (
                    <tr key={m.id} className="border-b border-[var(--lep-border)] align-top last:border-b-0">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <MiniLogo url={logoDe(m)} nombre={nombre} grande />
                          <div className="min-w-0">
                            <p className="font-extrabold text-[var(--lep-navy)]">{nombre}</p>
                            <div className="flex flex-wrap items-center gap-x-3">
                              <label className="inline-flex min-h-11 cursor-pointer items-center text-xs font-bold text-[var(--lep-navy)] underline">
                                {logoDe(m) ? "Cambiar logo" : "Subir logo"}
                                <input
                                  type="file"
                                  accept="image/png,image/jpeg,image/webp"
                                  className="sr-only"
                                  disabled={pendiente}
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (!f) return;
                                    const fd = new FormData();
                                    fd.set("logo", f);
                                    correr(() => subirLogoMarca(m.id, fd));
                                    e.target.value = "";
                                  }}
                                />
                              </label>
                              <button type="button" onClick={() => setEditando(abierto ? null : m.id)} aria-expanded={abierto} className="min-h-11 text-xs font-bold text-[var(--lep-navy)] underline">
                                {abierto ? "Cerrar" : "Editar"}
                              </button>
                            </div>
                          </div>
                        </div>
                        {abierto && (
                          <div className="mt-2 rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface-muted)] p-4">
                            <FormAdmin accion={editarMarca.bind(null, m.id)} enviar="Guardar cambios">
                              <div className="grid gap-4 sm:grid-cols-2">
                                <Texto
                                  etiqueta="Nombre"
                                  nombre="nombre"
                                  placeholder={PH.nombreEmpresa}
                                  defaultValue={m.nombre}
                                  ayuda="Nombre legal o interno de la empresa. Se usa si «Marca» está vacío."
                                  required
                                />
                                <Texto
                                  etiqueta="Marca"
                                  nombre="marca"
                                  placeholder={PH.marca}
                                  defaultValue={m.marca ?? ""}
                                  ayuda="Nombre comercial visible en la web y el panel (equipos, tablas y vista previa)."
                                />
                                <Texto
                                  etiqueta="Sector"
                                  nombre="sector"
                                  placeholder={PH.sector}
                                  defaultValue={m.sector}
                                  ayuda="Rubro de la empresa (dato interno; vacío guarda «Por definir»)."
                                />
                                {(esPrincipal(m) || esAliado(m)) && (
                                  <Texto
                                    etiqueta={esPrincipal(m) ? "Orden en Principales" : "Orden en Aliados"}
                                    nombre="ordenPatrocinante"
                                    filtro="entero"
                                    maxLength={3}
                                    placeholder={PH.orden}
                                    defaultValue={m.patrocinante!.orden}
                                    ayuda="Posición en este carrusel (0, 1, 2…). Menor número sale primero; en empate, orden alfabético."
                                  />
                                )}
                                {m.mostrarEnCarrusel && (
                                  <Texto
                                    etiqueta="Orden en Equipos"
                                    nombre="ordenEquipos"
                                    filtro="entero"
                                    maxLength={3}
                                    placeholder={PH.orden}
                                    defaultValue={m.ordenCarrusel}
                                    ayuda="Posición en este carrusel (0, 1, 2…). Menor número sale primero; en empate, orden alfabético."
                                  />
                                )}
                                {esPrincipal(m) && (
                                  <label className="flex flex-col gap-1 text-sm font-semibold">
                                    Nivel
                                    <select name="nivel" defaultValue={m.patrocinante!.nivel} className="min-h-11 rounded-lg border border-[var(--lep-border-strong)] bg-white px-3">
                                      <option value="CIRCUITO">Patrocinante del circuito</option>
                                      <option value="REGIONAL">Patrocinante regional</option>
                                    </select>
                                    <span className="text-xs font-normal text-[var(--lep-text-muted)]">
                                      Define si patrocina todo el circuito o solo una parada.
                                    </span>
                                  </label>
                                )}
                              </div>
                              {!esPrincipal(m) && !esAliado(m) && !m.mostrarEnCarrusel && (
                                <p className="mt-3 text-xs text-[var(--lep-text-muted)]">
                                  Enciende un interruptor para definir su posición en el carrusel.
                                </p>
                              )}
                            </FormAdmin>
                            <div className="mt-3 border-t border-[var(--lep-border)] pt-3">
                              {puedeBorrar ? (
                                <button
                                  type="button"
                                  disabled={pendiente}
                                  onClick={() => { if (window.confirm(`¿Eliminar la marca «${nombre}»? No se puede deshacer.`)) correr(() => eliminarMarca(m.id)); }}
                                  className={`${BOTON_CONTORNO} min-h-11 text-[var(--lep-danger)]`}
                                >
                                  Eliminar marca
                                </button>
                              ) : (
                                <p className="text-xs text-[var(--lep-text-muted)]">
                                  No se puede eliminar: tiene {m.equipos} {m.equipos === 1 ? "equipo" : "equipos"} y {m.preinscripciones} {m.preinscripciones === 1 ? "inscripción" : "inscripciones"}. Apaga sus interruptores para sacarla de los carruseles.
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <Interruptor activo={esPrincipal(m)} etiqueta={`${nombre} en principales`} deshabilitado={pendiente} onCambiar={() => correr(() => alternarNivelMarca(m.id, "principal"))} />
                      </td>
                      <td className="px-3 py-3 text-center">
                        <Interruptor activo={esAliado(m)} etiqueta={`${nombre} en aliados`} deshabilitado={pendiente} onCambiar={() => correr(() => alternarNivelMarca(m.id, "aliado"))} />
                      </td>
                      <td className="px-3 py-3 text-center">
                        <Interruptor activo={m.mostrarEnCarrusel} etiqueta={`${nombre} en equipos`} deshabilitado={pendiente} onCambiar={() => correr(() => alternarCarrusel(m.id))} />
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
