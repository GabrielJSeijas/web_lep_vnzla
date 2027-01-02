"use client";

import { useRouter } from "next/navigation";
import { Fragment, useMemo, useState, useTransition } from "react";
import { Texto } from "@/components/formularios/campos";
import {
  CLASE_PAQUETE,
  ETIQUETA_PAQUETE,
  PAQUETES_PATROCINIO,
  etiquetaEdicionCorta,
  resumirAlcance,
  type EdicionRef,
  type NivelPatrocinio,
  type PaquetePatrocinio,
  type TipoRelacionPatrocinio,
} from "@/lib/admin/empresas";
import { PH } from "@/lib/placeholders";
import type { Resultado } from "@/lib/resultado";
import { crearMarca, editarMarca, eliminarMarca, subirLogoMarca } from "@/server/actions/admin/patrocinio";
import { FormAdmin } from "../FormAdmin";
import { BOTON_CONTORNO, BOTON_LIMA } from "../preinscripciones/piezas";
import { useToast } from "../ToastProvider";
import { Tarjeta } from "../ui";
import { MiniLogoEmpresa } from "./MiniLogoEmpresa";

export type OpcionEdicionAdmin = EdicionRef & { estado: { nombre: string } };

export type EmpresaFila = {
  id: number;
  nombre: string;
  marca: string | null;
  sector: string;
  logoUrl: string | null;
  mostrarEnCarrusel: boolean;
  ordenCarrusel: number;
  patrocinante: {
    id: number;
    nivel: NivelPatrocinio;
    paquete: PaquetePatrocinio | null;
    esPatrocinante: boolean;
    esAliado: boolean;
    aliadoPorParada: boolean;
    paqueteAliado: PaquetePatrocinio | null;
    logoUrl: string | null;
    orden: number;
    ediciones: {
      edicionId: number;
      tipo: TipoRelacionPatrocinio;
      paquete: PaquetePatrocinio | null;
      edicion: EdicionRef;
    }[];
  } | null;
  edicionesJugadas: EdicionRef[];
  equipos: number;
  preinscripciones: number;
};

type FiltroRelacion = "todas" | "patrocinantes" | "aliados" | "equipos";
type Alcance = "CIRCUITO" | "REGIONAL";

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

function BloqueFormulario({
  titulo,
  descripcion,
  children,
}: {
  titulo: string;
  descripcion: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--lep-border)] bg-white p-4">
      <div>
        <h3 className="text-xs font-extrabold tracking-wide text-[var(--lep-navy)] uppercase">
          {titulo}
        </h3>
        <p className="mt-0.5 text-xs text-[var(--lep-text-muted)]">{descripcion}</p>
      </div>
      {children}
    </div>
  );
}

function TarjetaRol({
  titulo,
  subtitulo,
  activo,
  onToggle,
  alcance,
  onAlcance,
  paqueteCircuito,
  onPaqueteCircuito,
  ediciones,
  seleccionEdiciones,
  onToggleEdicion,
  onPaqueteEdicion,
}: {
  titulo: string;
  subtitulo: string;
  activo: boolean;
  onToggle: () => void;
  alcance: Alcance;
  onAlcance: (a: Alcance) => void;
  paqueteCircuito: PaquetePatrocinio | "";
  onPaqueteCircuito: (p: PaquetePatrocinio | "") => void;
  ediciones: OpcionEdicionAdmin[];
  seleccionEdiciones: Record<number, PaquetePatrocinio | "">;
  onToggleEdicion: (id: number) => void;
  onPaqueteEdicion: (id: number, p: PaquetePatrocinio | "") => void;
}) {
  const botonAlcance = (valor: Alcance, etiqueta: string) => (
    <button
      key={valor}
      type="button"
      aria-pressed={alcance === valor}
      onClick={() => onAlcance(valor)}
      className={`min-h-9 rounded-lg border px-3 text-xs font-extrabold transition ${
        alcance === valor
          ? "border-[var(--lep-navy)] bg-[var(--lep-navy)] text-white"
          : "border-[var(--lep-border-strong)] bg-white text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
      }`}
    >
      {etiqueta}
    </button>
  );

  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border p-4 transition ${
        activo
          ? "border-[var(--lep-navy)]/30 bg-[var(--lep-surface-muted)]/50"
          : "border-[var(--lep-border)] bg-white"
      }`}
    >
      <label className="flex cursor-pointer items-start gap-2.5">
        <input
          type="checkbox"
          checked={activo}
          onChange={onToggle}
          className="mt-0.5 size-4 accent-[var(--lep-navy)]"
        />
        <div>
          <p className="text-sm font-extrabold text-[var(--lep-navy)]">{titulo}</p>
          <p className="text-xs text-[var(--lep-text-muted)]">{subtitulo}</p>
        </div>
      </label>

      {activo && (
        <div className="flex flex-col gap-3 border-t border-[var(--lep-border)] pt-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label={`Alcance de ${titulo}`}>
            {botonAlcance("CIRCUITO", "Todo el circuito")}
            {botonAlcance("REGIONAL", "Por parada")}
          </div>

          {alcance === "CIRCUITO" ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[var(--lep-navy)]">
                Nivel comercial (todo el circuito)
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onPaqueteCircuito("")}
                  className={`min-h-8 rounded-full border px-3 text-[11px] font-bold transition ${
                    paqueteCircuito === ""
                      ? "border-[var(--lep-navy)] bg-[var(--lep-navy)] text-white"
                      : "border-[var(--lep-border-strong)] bg-white text-[var(--lep-text-muted)]"
                  }`}
                >
                  Sin definir
                </button>
                {PAQUETES_PATROCINIO.map((pq) => (
                  <button
                    key={pq}
                    type="button"
                    onClick={() => onPaqueteCircuito(pq)}
                    className={`min-h-8 rounded-full border px-3 text-[11px] font-extrabold uppercase transition ${
                      paqueteCircuito === pq
                        ? CLASE_PAQUETE[pq]
                        : "border-[var(--lep-border-strong)] bg-white text-[var(--lep-navy)] hover:bg-[var(--lep-surface-muted)]"
                    }`}
                  >
                    {ETIQUETA_PAQUETE[pq]}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-bold text-[var(--lep-navy)]">
                Selecciona las paradas y su nivel (pueden variar por ciudad):
              </p>
              {ediciones.length === 0 ? (
                <p className="text-xs text-[var(--lep-text-muted)]">No hay ediciones creadas aún.</p>
              ) : (
                <ul className="divide-y divide-[var(--lep-border)] rounded-lg border border-[var(--lep-border)] bg-white">
                  {ediciones.map((ed) => {
                    const marcada = ed.id in seleccionEdiciones;
                    return (
                      <li
                        key={ed.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                      >
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[var(--lep-navy)]">
                          <input
                            type="checkbox"
                            checked={marcada}
                            onChange={() => onToggleEdicion(ed.id)}
                            className="size-4 accent-[var(--lep-navy)]"
                          />
                          <span>
                            {etiquetaEdicionCorta(ed)}{" "}
                            <span className="font-normal text-[var(--lep-text-muted)]">
                              · {ed.temporada}
                            </span>
                          </span>
                        </label>
                        {marcada && (
                          <select
                            aria-label={`Nivel ${titulo} en ${etiquetaEdicionCorta(ed)}`}
                            value={seleccionEdiciones[ed.id] ?? ""}
                            onChange={(e) =>
                              onPaqueteEdicion(ed.id, e.target.value as PaquetePatrocinio | "")
                            }
                            className="min-h-8 rounded-lg border border-[var(--lep-border-strong)] bg-white px-2 text-xs font-bold text-[var(--lep-navy)]"
                          >
                            <option value="">Sin definir</option>
                            {PAQUETES_PATROCINIO.map((pq) => (
                              <option key={pq} value={pq}>
                                {ETIQUETA_PAQUETE[pq]}
                              </option>
                            ))}
                          </select>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CamposEmpresa({
  empresa,
  ediciones,
  esNueva,
  pendienteLogo,
  onSubirLogo,
}: {
  empresa?: EmpresaFila;
  ediciones: OpcionEdicionAdmin[];
  esNueva?: boolean;
  pendienteLogo?: boolean;
  onSubirLogo?: (archivo: File) => void;
}) {
  const p = empresa?.patrocinante;
  const [esPat, setEsPat] = useState(Boolean(p?.esPatrocinante));
  const [esAli, setEsAli] = useState(Boolean(p?.esAliado));
  const [alcancePat, setAlcancePat] = useState<Alcance>(
    p?.nivel === "REGIONAL" ? "REGIONAL" : "CIRCUITO",
  );
  const [alcanceAli, setAlcanceAli] = useState<Alcance>(
    p?.aliadoPorParada ? "REGIONAL" : "CIRCUITO",
  );
  const [paquetePat, setPaquetePat] = useState<PaquetePatrocinio | "">(p?.paquete ?? "");
  const [paqueteAli, setPaqueteAli] = useState<PaquetePatrocinio | "">(p?.paqueteAliado ?? "");

  const [edsPat, setEdsPat] = useState<Record<number, PaquetePatrocinio | "">>(() => {
    const mapa: Record<number, PaquetePatrocinio | ""> = {};
    for (const pe of p?.ediciones ?? []) {
      if (pe.tipo === "PATROCINANTE") mapa[pe.edicionId] = pe.paquete ?? "";
    }
    return mapa;
  });

  const [edsAli, setEdsAli] = useState<Record<number, PaquetePatrocinio | "">>(() => {
    const mapa: Record<number, PaquetePatrocinio | ""> = {};
    for (const pe of p?.ediciones ?? []) {
      if (pe.tipo === "ALIADO") mapa[pe.edicionId] = pe.paquete ?? "";
    }
    return mapa;
  });

  const edicionesPatJson = useMemo(
    () =>
      JSON.stringify(
        Object.entries(edsPat).map(([id, pq]) => ({
          edicionId: Number(id),
          paquete: pq || null,
        })),
      ),
    [edsPat],
  );

  const edicionesAliJson = useMemo(
    () =>
      JSON.stringify(
        Object.entries(edsAli).map(([id, pq]) => ({
          edicionId: Number(id),
          paquete: pq || null,
        })),
      ),
    [edsAli],
  );

  const toggleEnMapa = (
    setter: React.Dispatch<React.SetStateAction<Record<number, PaquetePatrocinio | "">>>,
    id: number,
  ) =>
    setter((prev) => {
      if (id in prev) {
        const copia = { ...prev };
        delete copia[id];
        return copia;
      }
      return { ...prev, [id]: "" };
    });

  return (
    <div className="flex flex-col gap-4">
      <input type="hidden" name="rolesForm" value="1" />
      <input type="hidden" name="esPatrocinante" value={esPat ? "1" : "0"} />
      <input type="hidden" name="esAliado" value={esAli ? "1" : "0"} />
      <input type="hidden" name="alcancePatrocinante" value={alcancePat} />
      <input type="hidden" name="alcanceAliado" value={alcanceAli} />
      <input type="hidden" name="paquetePatrocinante" value={paquetePat} />
      <input type="hidden" name="paqueteAliado" value={paqueteAli} />
      <input type="hidden" name="edicionesPatrocinanteJson" value={edicionesPatJson} />
      <input type="hidden" name="edicionesAliadoJson" value={edicionesAliJson} />

      <BloqueFormulario
        titulo="1. Datos de la empresa"
        descripcion="Identidad básica que se reutiliza en equipos, tablas, facturas y carruseles."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Texto
            etiqueta="Nombre"
            nombre="nombre"
            placeholder={PH.nombreEmpresa}
            defaultValue={empresa?.nombre ?? ""}
            ayuda="Nombre legal o interno de la empresa. Se usa si «Marca» está vacío."
            required
          />
          <Texto
            etiqueta="Marca (opcional)"
            nombre="marca"
            placeholder={PH.marca}
            defaultValue={empresa?.marca ?? ""}
            ayuda="Nombre comercial visible en la web y el panel."
          />
          <Texto
            etiqueta="Sector (opcional)"
            nombre="sector"
            placeholder={PH.sector}
            defaultValue={empresa?.sector ?? ""}
            ayuda="Rubro de la empresa (si queda vacío guarda «Por definir»)."
          />
          {esNueva ? (
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Logo (opcional)
              <input
                type="file"
                name="logo"
                accept="image/png,image/jpeg,image/webp"
                className="min-h-11 rounded-lg border border-[var(--lep-border-strong)] bg-white p-2 text-sm"
              />
              <span className="text-xs font-normal text-[var(--lep-text-muted)]">
                PNG, JPG o WebP (máx. 5 MB). Se mostrará sobre fondo blanco.
              </span>
            </label>
          ) : (
            empresa &&
            onSubirLogo && (
              <div className="flex flex-col gap-1 text-sm font-semibold">
                <span>Logo</span>
                <div className="flex items-center gap-3">
                  <MiniLogoEmpresa url={logoDe(empresa)} nombre={nombreDe(empresa)} grande />
                  <label className={`${BOTON_CONTORNO} min-h-10 cursor-pointer text-xs`}>
                    {pendienteLogo
                      ? "Subiendo…"
                      : logoDe(empresa)
                        ? "Cambiar logo"
                        : "Subir logo"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      disabled={pendienteLogo}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        onSubirLogo(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
                <span className="text-xs font-normal text-[var(--lep-text-muted)]">
                  Se guarda al instante al elegir el archivo (PNG, JPG o WebP, máx. 5 MB).
                </span>
              </div>
            )
          )}
        </div>
      </BloqueFormulario>

      <BloqueFormulario
        titulo="2. Roles comerciales (puedes activar ambos a la vez)"
        descripcion="Una misma empresa puede ser Patrocinante, Aliado y Equipo simultáneamente. Desactivar un rol no borra el histórico de paradas."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <TarjetaRol
            titulo="Patrocinante"
            subtitulo="Patrocinio principal de todo el circuito o por parada."
            activo={esPat}
            onToggle={() => setEsPat((v) => !v)}
            alcance={alcancePat}
            onAlcance={setAlcancePat}
            paqueteCircuito={paquetePat}
            onPaqueteCircuito={setPaquetePat}
            ediciones={ediciones}
            seleccionEdiciones={edsPat}
            onToggleEdicion={(id) => toggleEnMapa(setEdsPat, id)}
            onPaqueteEdicion={(id, pq) => setEdsPat((prev) => ({ ...prev, [id]: pq }))}
          />
          <TarjetaRol
            titulo="Aliado"
            subtitulo="Alianza comercial de todo el circuito o por parada."
            activo={esAli}
            onToggle={() => setEsAli((v) => !v)}
            alcance={alcanceAli}
            onAlcance={setAlcanceAli}
            paqueteCircuito={paqueteAli}
            onPaqueteCircuito={setPaqueteAli}
            ediciones={ediciones}
            seleccionEdiciones={edsAli}
            onToggleEdicion={(id) => toggleEnMapa(setEdsAli, id)}
            onPaqueteEdicion={(id, pq) => setEdsAli((prev) => ({ ...prev, [id]: pq }))}
          />
        </div>
        {esNueva && (
          <label className="mt-1 flex min-h-10 cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--lep-navy)]">
            <input type="checkbox" name="equipo" className="size-4 accent-[var(--lep-navy)]" />
            Mostrar de una vez en el carrusel de Equipos en portada
          </label>
        )}
      </BloqueFormulario>
    </div>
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
  const toast = useToast();
  const [pendiente, iniciar] = useTransition();
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<FiltroRelacion>("todas");
  const [edicionFiltro, setEdicionFiltro] = useState<string>("todas");
  const [nueva, setNueva] = useState(false);
  const [editando, setEditando] = useState<number | null>(null);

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

  function correr(fn: () => Promise<Resultado>) {
    iniciar(async () => {
      const r = await fn();
      if (r.ok) toast.ok(r.mensaje ?? "Listo.");
      else toast.error(Object.values(r.errores ?? {})[0] ?? r.mensaje ?? "No pudimos completar la acción.");
      router.refresh();
    });
  }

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
        <button
          type="button"
          onClick={() => setNueva((v) => !v)}
          className={`${BOTON_LIMA} min-h-11 shrink-0`}
          aria-expanded={nueva}
        >
          {nueva ? "Cerrar formulario" : "+ Nueva empresa"}
        </button>
      </header>

      {nueva && (
        <Tarjeta className="bg-[var(--lep-surface-muted)]">
          <h2 className="mb-3 text-lg font-extrabold text-[var(--lep-navy)]">Nueva empresa</h2>
          <FormAdmin accion={crearMarca} enviar="Crear empresa" limpiar>
            <CamposEmpresa ediciones={ediciones} esNueva />
          </FormAdmin>
        </Tarjeta>
      )}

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
              Haz clic en una fila para editar sus datos, logo, roles, alcance y nivel.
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
                  const abierto = editando === m.id;
                  const puedeBorrar = m.equipos === 0 && m.preinscripciones === 0;
                  const alcances = m.patrocinante ? resumirAlcance(m.patrocinante) : [];
                  return (
                    <Fragment key={m.id}>
                      <tr
                        role="button"
                        tabIndex={0}
                        aria-expanded={abierto}
                        onClick={() => setEditando(abierto ? null : m.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setEditando(abierto ? null : m.id);
                          }
                        }}
                        className={`cursor-pointer border-b border-[var(--lep-border)] align-middle transition last:border-b-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--lep-navy)] ${
                          abierto
                            ? "bg-[var(--lep-surface-muted)]"
                            : "hover:bg-[var(--lep-surface-muted)]/60"
                        }`}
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

                      {abierto && (
                        <tr className="border-b border-[var(--lep-border)] bg-[var(--lep-surface-muted)] last:border-b-0">
                          <td colSpan={4} className="px-5 py-5">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-extrabold text-[var(--lep-navy)]">
                                Editando {nombre}
                              </p>
                              <button
                                type="button"
                                onClick={() => setEditando(null)}
                                className="text-xs font-bold text-[var(--lep-navy)] underline"
                              >
                                Cerrar panel
                              </button>
                            </div>
                            <FormAdmin accion={editarMarca.bind(null, m.id)} enviar="Guardar cambios">
                              <CamposEmpresa
                                empresa={m}
                                ediciones={ediciones}
                                pendienteLogo={pendiente}
                                onSubirLogo={(archivo) => {
                                  const fd = new FormData();
                                  fd.set("logo", archivo);
                                  correr(() => subirLogoMarca(m.id, fd));
                                }}
                              />
                            </FormAdmin>
                            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--lep-border)] pt-3">
                              {puedeBorrar ? (
                                <button
                                  type="button"
                                  disabled={pendiente}
                                  onClick={() => {
                                    if (
                                      window.confirm(
                                        `¿Eliminar la empresa «${nombre}»? No se puede deshacer.`,
                                      )
                                    ) {
                                      correr(() => eliminarMarca(m.id));
                                    }
                                  }}
                                  className={`${BOTON_CONTORNO} min-h-10 text-xs text-[var(--lep-danger)]`}
                                >
                                  Eliminar empresa
                                </button>
                              ) : (
                                <p className="text-xs text-[var(--lep-text-muted)]">
                                  No se puede eliminar: tiene {m.equipos}{" "}
                                  {m.equipos === 1 ? "equipo" : "equipos"} y {m.preinscripciones}{" "}
                                  {m.preinscripciones === 1 ? "inscripción" : "inscripciones"}.
                                </p>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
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
