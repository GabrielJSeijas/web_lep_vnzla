"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Texto } from "@/components/formularios/campos";
import {
  CLASE_PAQUETE,
  ETIQUETA_PAQUETE,
  PAQUETES_PATROCINIO,
  etiquetaEdicionCorta,
  type EdicionRef,
  type NivelPatrocinio,
  type PaquetePatrocinio,
  type TipoRelacionPatrocinio,
} from "@/lib/admin/empresas";
import { PH } from "@/lib/placeholders";
import { crearMarca, editarMarca, eliminarMarca, subirLogoMarca } from "@/server/actions/admin/patrocinio";
import { FormAdmin } from "../FormAdmin";
import { BOTON_CONTORNO } from "../preinscripciones/piezas";
import { useToast } from "../ToastProvider";
import { Tarjeta } from "../ui";
import { MiniLogoEmpresa } from "./MiniLogoEmpresa";

export type OpcionEdicionAdmin = EdicionRef & { estado: { nombre: string } };

export type EmpresaDetalle = {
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

type Alcance = "CIRCUITO" | "REGIONAL";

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

export function FormularioEmpresa({
  empresa,
  ediciones,
}: {
  empresa?: EmpresaDetalle;
  ediciones: OpcionEdicionAdmin[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [pendiente, iniciar] = useTransition();
  const esNueva = !empresa;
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

  const nombre = empresa ? empresa.marca || empresa.nombre : "";
  const logoActual = empresa ? empresa.patrocinante?.logoUrl || empresa.logoUrl : null;
  const puedeBorrar = empresa ? empresa.equipos === 0 && empresa.preinscripciones === 0 : false;

  return (
    <div className="flex flex-col gap-5">
      <Tarjeta>
        <FormAdmin
          accion={esNueva ? crearMarca : editarMarca.bind(null, empresa.id)}
          enviar={esNueva ? "Crear empresa" : "Guardar cambios"}
          limpiar={esNueva}
        >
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
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                      PNG, JPG o WebP (máx. 5 MB). Si falla otro campo al guardar, verifica que el
                      archivo siga seleccionado.
                    </span>
                  </label>
                ) : (
                  <div className="flex flex-col gap-1 text-sm font-semibold">
                    <span>Logo</span>
                    <div className="flex items-center gap-3">
                      <MiniLogoEmpresa url={logoActual} nombre={nombre} grande />
                      <label className={`${BOTON_CONTORNO} min-h-10 cursor-pointer text-xs`}>
                        {pendiente
                          ? "Subiendo…"
                          : logoActual
                            ? "Cambiar logo"
                            : "Subir logo"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="sr-only"
                          disabled={pendiente}
                          onChange={(e) => {
                            const archivo = e.target.files?.[0];
                            if (!archivo) return;
                            const fd = new FormData();
                            fd.set("logo", archivo);
                            iniciar(async () => {
                              const r = await subirLogoMarca(empresa.id, fd);
                              if (r.ok) toast.ok(r.mensaje ?? "Logo actualizado.");
                              else toast.error(r.mensaje ?? "No pudimos subir el logo.");
                              router.refresh();
                            });
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                    <span className="text-xs font-normal text-[var(--lep-text-muted)]">
                      Se guarda al instante al elegir el archivo (PNG, JPG o WebP, máx. 5 MB).
                    </span>
                  </div>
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
        </FormAdmin>
      </Tarjeta>

      {!esNueva && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {puedeBorrar ? (
            <button
              type="button"
              disabled={pendiente}
              onClick={() => {
                if (!window.confirm(`¿Eliminar la empresa «${nombre}»? No se puede deshacer.`)) {
                  return;
                }
                iniciar(async () => {
                  const r = await eliminarMarca(empresa.id);
                  if (r.ok) {
                    toast.ok(r.mensaje ?? "Empresa eliminada.");
                    router.push("/admin/empresas");
                    router.refresh();
                  } else {
                    toast.error(r.mensaje ?? "No pudimos eliminar la empresa.");
                  }
                });
              }}
              className={`${BOTON_CONTORNO} min-h-10 text-xs text-[var(--lep-danger)]`}
            >
              Eliminar empresa
            </button>
          ) : (
            <p className="text-xs text-[var(--lep-text-muted)]">
              No se puede eliminar: tiene {empresa.equipos}{" "}
              {empresa.equipos === 1 ? "equipo" : "equipos"} y {empresa.preinscripciones}{" "}
              {empresa.preinscripciones === 1 ? "inscripción" : "inscripciones"}.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
