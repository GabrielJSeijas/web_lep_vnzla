"use client";

import { useState, useTransition } from "react";
import { NIVELES_CATEGORIA_PADEL } from "@/lib/equipo/preinscripcion";
import type { EquipoVista } from "@/server/adapters/panel/equipos";
import type { EstadoJugador, JugadorEquipoVista } from "@/server/adapters/panel/tipos";
import { crearJugadorAdmin, editarJugadorAdmin } from "@/server/actions/panel/equipos";
import { BOTON_CONTORNO, BOTON_LIMA, INPUT } from "../preinscripciones/piezas";
import { useToast } from "../ToastProvider";

export function ModalJugadorAdmin({
  equipoId,
  equipos,
  categorias,
  jugador,
  onCerrar,
  onGuardado,
}: {
  equipoId: number;
  equipos: EquipoVista[];
  categorias: { id: number; nombre: string; codigo: string }[];
  jugador: JugadorEquipoVista | null;
  onCerrar: () => void;
  onGuardado: (mensaje: string) => void;
}) {
  const toast = useToast();
  const [pendiente, empezar] = useTransition();
  const [nombre, setNombre] = useState(jugador?.nombre ?? "");
  const [apellido, setApellido] = useState(jugador?.apellido ?? "");
  const [cedula, setCedula] = useState(jugador?.cedula ?? "");
  const [fechaNacimiento, setFechaNacimiento] = useState(jugador?.fechaNacimiento ?? "");
  const [celular, setCelular] = useState(jugador?.celular ?? "");
  const [correo, setCorreo] = useState(jugador?.correo ?? "");
  const [instagram, setInstagram] = useState(jugador?.instagram ?? "");
  const [categoriaDeclaradaId, setCategoriaDeclaradaId] = useState(
    jugador?.categoriaDeclaradaId ? String(jugador.categoriaDeclaradaId) : "",
  );
  const [categoriaFederacion, setCategoriaFederacion] = useState(jugador?.categoriaFederacion ?? "");
  const [categoriaLep, setCategoriaLep] = useState(jugador?.categoriaLep ?? "");
  const [estado, setEstado] = useState<EstadoJugador>(jugador?.estado ?? "APROBADO");
  const [notaRechazo, setNotaRechazo] = useState(jugador?.notaRechazo ?? "");
  const [equipoDestinoId, setEquipoDestinoId] = useState(String(equipoId));
  const [errores, setErrores] = useState<Record<string, string>>({});

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErrores({});
    const payload = {
      nombre,
      apellido: apellido || null,
      cedula: cedula || null,
      fechaNacimiento: fechaNacimiento || null,
      celular: celular || null,
      correo: correo || null,
      instagram: instagram || null,
      categoriaDeclaradaId: categoriaDeclaradaId ? Number(categoriaDeclaradaId) : null,
      categoriaFederacion: categoriaFederacion || null,
      categoriaLep: categoriaLep || null,
      estado,
      notaRechazo: estado === "RECHAZADO" ? notaRechazo || null : null,
      ...(jugador ? { equipoDestinoId: Number(equipoDestinoId) } : {}),
    };

    empezar(async () => {
      const r = jugador
        ? await editarJugadorAdmin(equipoId, jugador.id, payload)
        : await crearJugadorAdmin(equipoId, payload);
      if (r.ok) {
        onGuardado(r.mensaje ?? "Jugador guardado.");
      } else {
        setErrores(r.errores ?? {});
        toast.error(r.mensaje ?? (r.errores ? Object.values(r.errores)[0] : "No pudimos guardar el jugador."));
      }
    });
  }

  const label = "text-xs font-bold text-[var(--lep-text-muted)]";
  const err = (k: string) =>
    errores[k] ? (
      <p role="alert" className="mt-1 text-[12px] font-semibold text-[var(--lep-danger)]">
        {errores[k]}
      </p>
    ) : null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end justify-center bg-[rgba(9,21,48,0.56)] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-modal-jugador"
    >
      <form
        onSubmit={enviar}
        noValidate
        className="max-h-dvh w-full max-w-[640px] overflow-y-auto rounded-t-2xl bg-[var(--lep-surface)] p-5 sm:rounded-2xl"
      >
        <h2 id="titulo-modal-jugador" className="text-lg font-extrabold text-[var(--lep-navy)]">
          {jugador ? `Editar jugador: ${jugador.nombre}` : "Agregar jugador"}
        </h2>
        <p className="mt-0.5 text-xs text-[var(--lep-text-muted)]">
          Puedes guardar aunque falten datos (como cédula) y completarlos después.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label>
            <span className={label}>Nombre *</span>
            <input className={INPUT} value={nombre} onChange={(e) => setNombre(e.target.value)} />
            {err("nombre")}
          </label>
          <label>
            <span className={label}>Apellido</span>
            <input className={INPUT} value={apellido} onChange={(e) => setApellido(e.target.value)} />
          </label>
          <label>
            <span className={label}>Cédula (opcional)</span>
            <input className={INPUT} placeholder="V-12345678" value={cedula} onChange={(e) => setCedula(e.target.value)} />
            {err("cedula")}
          </label>
          <label>
            <span className={label}>Fecha de nacimiento</span>
            <input type="date" className={INPUT} value={fechaNacimiento} onChange={(e) => setFechaNacimiento(e.target.value)} />
            {err("fechaNacimiento")}
          </label>
          <label>
            <span className={label}>Teléfono / celular</span>
            <input className={INPUT} placeholder="0414-1234567" value={celular} onChange={(e) => setCelular(e.target.value)} />
          </label>
          <label>
            <span className={label}>Correo</span>
            <input type="email" className={INPUT} value={correo} onChange={(e) => setCorreo(e.target.value)} />
            {err("correo")}
          </label>
          <label>
            <span className={label}>Instagram</span>
            <input className={INPUT} placeholder="@usuario" value={instagram} onChange={(e) => setInstagram(e.target.value)} />
          </label>
          <label>
            <span className={label}>Categoría declarada</span>
            <select className={INPUT} value={categoriaDeclaradaId} onChange={(e) => setCategoriaDeclaradaId(e.target.value)}>
              <option value="">Sin especificar</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={label}>Categoría Federación</span>
            <select className={INPUT} value={categoriaFederacion} onChange={(e) => setCategoriaFederacion(e.target.value)}>
              <option value="">Sin especificar</option>
              {NIVELES_CATEGORIA_PADEL.map((n) => (
                <option key={n.valor} value={n.valor}>
                  {n.etiqueta}
                </option>
              ))}
            </select>
          </label>
          <label className="rounded-lg border border-[var(--lep-navy)]/20 bg-[var(--lep-surface-muted)] p-2">
            <span className="block text-xs font-extrabold text-[var(--lep-navy)]">
              Categoría LEP (solo Admin / Mesa técnica)
            </span>
            <select
              className={`${INPUT} mt-1 bg-white`}
              value={categoriaLep}
              onChange={(e) => setCategoriaLep(e.target.value)}
            >
              <option value="">Sin asignar</option>
              {NIVELES_CATEGORIA_PADEL.map((n) => (
                <option key={n.valor} value={n.valor}>
                  {n.etiqueta}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={label}>Estado</span>
            <select className={INPUT} value={estado} onChange={(e) => setEstado(e.target.value as EstadoJugador)}>
              <option value="APROBADO">Aprobado</option>
              <option value="PENDIENTE">Pendiente</option>
              <option value="RECHAZADO">Rechazado</option>
            </select>
          </label>
          {jugador && (
            <label>
              <span className={label}>Equipo en esta parada</span>
              <select className={INPUT} value={equipoDestinoId} onChange={(e) => setEquipoDestinoId(e.target.value)}>
                {equipos
                  .filter((eq) => eq.situacion !== "RETIRADO")
                  .map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      {eq.nombre} ({eq.categoria})
                    </option>
                  ))}
              </select>
            </label>
          )}
          {estado === "RECHAZADO" && (
            <label className="sm:col-span-2">
              <span className={label}>Motivo de rechazo</span>
              <input className={INPUT} value={notaRechazo} onChange={(e) => setNotaRechazo(e.target.value)} />
            </label>
          )}
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" className={BOTON_CONTORNO} onClick={onCerrar}>
            Cancelar
          </button>
          <button type="submit" className={BOTON_LIMA} disabled={pendiente}>
            {pendiente ? "Guardando…" : jugador ? "Guardar cambios" : "Agregar jugador"}
          </button>
        </div>
      </form>
    </div>
  );
}
