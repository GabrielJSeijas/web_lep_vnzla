"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  calcularChecklistInscripcion,
  etiquetaNivelPadel,
  NIVELES_CATEGORIA_PADEL,
  type NivelCategoriaPadelValor,
} from "@/lib/equipo/preinscripcion";
import {
  actualizarDatosMiInscripcion,
  eliminarJugadorMiEquipo,
  guardarJugadorMiEquipo,
  subirLogoMiEquipo,
  type JugadorMiInscripcion,
  type MiInscripcionDatos,
} from "@/server/actions/mi-inscripcion";

const INPUT =
  "mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#16296e] outline-none focus:border-[#1e45ae] focus:ring-2 focus:ring-[#1e45ae]/15 disabled:bg-slate-100";
const LABEL = "block text-xs font-extrabold uppercase tracking-wide text-slate-600";
const BTN_PRIMARY =
  "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-[#16296e] px-5 text-sm font-black text-white transition hover:bg-[#1e45ae] disabled:cursor-not-allowed disabled:opacity-50";
const BTN_OUTLINE =
  "inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-[#16296e] transition hover:bg-slate-50 disabled:opacity-50";

type FormJugador = {
  id?: number;
  nombre: string;
  apellido: string;
  cedula: string;
  fechaNacimiento: string;
  celular: string;
  instagram: string;
  categoriaFederacion: string;
};

const JUGADOR_VACIO: FormJugador = {
  nombre: "",
  apellido: "",
  cedula: "",
  fechaNacimiento: "",
  celular: "",
  instagram: "",
  categoriaFederacion: "",
};

export function MiInscripcionView({ datos }: { datos: MiInscripcionDatos }) {
  const router = useRouter();
  const [guardando, iniciar] = useTransition();
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "err"; texto: string } | null>(null);
  const [logoUrl, setLogoUrl] = useState(datos.logoUrl);

  const [form, setForm] = useState({
    empresa: datos.empresa,
    marca: datos.marca,
    instagramEmpresa: datos.instagramEmpresa,
    facturacionRazonSocial: datos.facturacionRazonSocial,
    facturacionRif: datos.facturacionRif,
    facturacionDireccion: datos.facturacionDireccion,
    facturacionNombre: datos.facturacionNombre,
    facturacionTelefono: datos.facturacionTelefono,
    delegadoNombre: datos.delegadoNombre,
    delegadoCargo: datos.delegadoCargo,
    delegadoCorreo: datos.delegadoCorreo,
    delegadoTelefono: datos.delegadoTelefono,
    capitanNombre: datos.capitanNombre,
    capitanCorreo: datos.capitanCorreo,
    capitanTelefono: datos.capitanTelefono,
  });

  const [editorJugador, setEditorJugador] = useState<FormJugador | null>(null);

  const checklist = calcularChecklistInscripcion({
    logoUrl,
    ...form,
    minimoJugadores: datos.minimoJugadores,
    jugadores: datos.jugadores,
  });
  const porcentaje = checklist.total > 0 ? Math.round((checklist.completados / checklist.total) * 100) : 100;

  function guardarDatos(e: FormEvent) {
    e.preventDefault();
    setMensaje(null);
    iniciar(async () => {
      const res = await actualizarDatosMiInscripcion(form);
      if (res.ok) {
        setMensaje({ tipo: "ok", texto: res.mensaje ?? "Datos guardados." });
        router.refresh();
      } else {
        setMensaje({ tipo: "err", texto: res.mensaje ?? "No se pudieron guardar los datos." });
      }
    });
  }

  function subirLogo(archivo: File | null) {
    if (!archivo) return;
    setMensaje(null);
    const fd = new FormData();
    fd.set("logo", archivo);
    iniciar(async () => {
      const res = await subirLogoMiEquipo(fd);
      if (res.ok) {
        if (res.logoUrl) setLogoUrl(res.logoUrl);
        setMensaje({ tipo: "ok", texto: res.mensaje ?? "Logo actualizado." });
        router.refresh();
      } else {
        setMensaje({ tipo: "err", texto: res.mensaje ?? "No se pudo subir el logo." });
      }
    });
  }

  function guardarJugador(e: FormEvent) {
    e.preventDefault();
    if (!editorJugador) return;
    setMensaje(null);
    iniciar(async () => {
      const res = await guardarJugadorMiEquipo({
        id: editorJugador.id,
        nombre: editorJugador.nombre,
        apellido: editorJugador.apellido,
        cedula: editorJugador.cedula,
        fechaNacimiento: editorJugador.fechaNacimiento,
        celular: editorJugador.celular,
        instagram: editorJugador.instagram,
        categoriaFederacion: (editorJugador.categoriaFederacion || null) as NivelCategoriaPadelValor | null,
      });
      if (res.ok) {
        setEditorJugador(null);
        setMensaje({ tipo: "ok", texto: res.mensaje ?? "Jugador guardado." });
        router.refresh();
      } else {
        setMensaje({ tipo: "err", texto: res.mensaje ?? "No se pudo guardar el jugador." });
      }
    });
  }

  function borrarJugador(j: JugadorMiInscripcion) {
    setMensaje(null);
    iniciar(async () => {
      const res = await eliminarJugadorMiEquipo(j.id);
      if (res.ok) {
        setMensaje({ tipo: "ok", texto: res.mensaje ?? "Jugador eliminado." });
        router.refresh();
      } else {
        setMensaje({ tipo: "err", texto: res.mensaje ?? "No se pudo eliminar el jugador." });
      }
    });
  }

  function editarJugador(j: JugadorMiInscripcion) {
    setEditorJugador({
      id: j.id,
      nombre: j.nombre,
      apellido: j.apellido ?? "",
      cedula: j.cedula ?? "",
      fechaNacimiento: j.fechaNacimiento ?? "",
      celular: j.celular ?? "",
      instagram: j.instagram ?? "",
      categoriaFederacion: j.categoriaFederacion ?? "",
    });
  }

  const soloLectura = !datos.puedeEditar;

  return (
    <div className="space-y-5">
      {/* Banner de estado y aviso claro */}
      <section className="rounded-2xl border border-[#16296e]/15 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <span className="inline-flex rounded-full bg-[#c3e72e]/30 px-3 py-1 text-xs font-black uppercase tracking-wide text-[#0f2147]">
              {datos.equipoSituacion === "APROBADO"
                ? "Equipo aprobado · Pre-torneo"
                : datos.preinscripcionSituacion === "DEVUELTA"
                  ? "Requiere corrección"
                  : "Preinscripción recibida"}
            </span>
            <h1 className="mt-2 text-xl font-black text-[#0f2147]">
              Completa la información de tu equipo
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Aquí puedes cargar o actualizar los datos que te falten (logo, empresa, facturación, delegado, capitán y jugadores).{" "}
              <strong className="text-[#0f2147]">Es importante completar todos los datos antes de que inicie el torneo.</strong>{" "}
              Cuando el torneo pase a estar en juego verás automáticamente los grupos, calendario y rivales.
            </p>
          </div>
          <div className="w-full shrink-0 sm:w-52">
            <div className="flex items-center justify-between text-xs font-bold text-[#0f2147]">
              <span>Progreso</span>
              <span>{porcentaje}%</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-[#1e45ae] transition-all"
                style={{ width: `${porcentaje}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {checklist.completados} de {checklist.total} puntos completos
            </p>
          </div>
        </div>

        {datos.preinscripcionSituacion === "DEVUELTA" && datos.notaDevolucion ? (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950">
            <strong>Motivo de revisión:</strong> {datos.notaDevolucion}
          </div>
        ) : null}

        {checklist.faltantes.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {checklist.faltantes.map((f) => (
              <span
                key={f.clave}
                className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900"
              >
                Falta: {f.etiqueta}
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-900">
            Todos los datos principales de tu inscripción están completos.
          </p>
        )}
      </section>

      {mensaje ? (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
            mensaje.tipo === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {mensaje.texto}
        </div>
      ) : null}

      {/* Logo */}
      <section id="logo" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-black text-[#0f2147]">Logo del equipo o empresa</h2>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <div className="flex h-20 w-32 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt={`Logo de ${form.marca || form.empresa}`} className="max-h-full max-w-full object-contain" />
            ) : (
              <span className="text-center text-xs font-bold text-slate-400">
                {form.marca || form.empresa}
              </span>
            )}
          </div>
          {!soloLectura ? (
            <div className="space-y-1.5">
              <label className={BTN_OUTLINE}>
                {guardando ? "Subiendo…" : logoUrl ? "Cambiar logo" : "Subir logo"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  className="sr-only"
                  disabled={guardando}
                  onChange={(e) => subirLogo(e.target.files?.[0] ?? null)}
                />
              </label>
              <p className="text-xs text-slate-500">PNG, JPG, WebP o PDF (máximo 5 MB).</p>
            </div>
          ) : null}
        </div>
      </section>

      {/* Datos de empresa, delegado, capitán y facturación */}
      <form onSubmit={guardarDatos} className="space-y-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-black text-[#0f2147]">Empresa y equipo</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <label className={LABEL}>
              Empresa
              <input className={INPUT} disabled={soloLectura} value={form.empresa} onChange={(e) => setForm({ ...form, empresa: e.target.value })} />
            </label>
            <label className={LABEL}>
              Nombre del equipo / marca
              <input className={INPUT} disabled={soloLectura} value={form.marca} onChange={(e) => setForm({ ...form, marca: e.target.value })} />
            </label>
            <label className={LABEL}>
              Instagram de la empresa
              <input className={INPUT} disabled={soloLectura} placeholder="@tuempresa" value={form.instagramEmpresa} onChange={(e) => setForm({ ...form, instagramEmpresa: e.target.value })} />
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-black text-[#0f2147]">Delegado y capitán</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className={LABEL}>
              Nombre del delegado
              <input className={INPUT} disabled={soloLectura} value={form.delegadoNombre} onChange={(e) => setForm({ ...form, delegadoNombre: e.target.value })} />
            </label>
            <label className={LABEL}>
              Cargo del delegado
              <input className={INPUT} disabled={soloLectura} value={form.delegadoCargo} onChange={(e) => setForm({ ...form, delegadoCargo: e.target.value })} />
            </label>
            <label className={LABEL}>
              Correo del delegado
              <input className={INPUT} type="email" disabled={soloLectura} value={form.delegadoCorreo} onChange={(e) => setForm({ ...form, delegadoCorreo: e.target.value })} />
            </label>
            <label className={LABEL}>
              Teléfono del delegado
              <input className={INPUT} disabled={soloLectura} value={form.delegadoTelefono} onChange={(e) => setForm({ ...form, delegadoTelefono: e.target.value })} />
            </label>
            <label className={LABEL}>
              Nombre del capitán
              <input className={INPUT} disabled={soloLectura} value={form.capitanNombre} onChange={(e) => setForm({ ...form, capitanNombre: e.target.value })} />
            </label>
            <label className={LABEL}>
              Correo del capitán
              <input className={INPUT} type="email" disabled={soloLectura} value={form.capitanCorreo} onChange={(e) => setForm({ ...form, capitanCorreo: e.target.value })} />
            </label>
            <label className={LABEL}>
              Teléfono del capitán
              <input className={INPUT} disabled={soloLectura} value={form.capitanTelefono} onChange={(e) => setForm({ ...form, capitanTelefono: e.target.value })} />
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-black text-[#0f2147]">Datos de facturación</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className={LABEL}>
              Razón social
              <input className={INPUT} disabled={soloLectura} value={form.facturacionRazonSocial} onChange={(e) => setForm({ ...form, facturacionRazonSocial: e.target.value })} />
            </label>
            <label className={LABEL}>
              RIF
              <input className={INPUT} disabled={soloLectura} placeholder="J-12345678-9" value={form.facturacionRif} onChange={(e) => setForm({ ...form, facturacionRif: e.target.value })} />
            </label>
            <label className={`${LABEL} sm:col-span-2`}>
              Dirección fiscal
              <input className={INPUT} disabled={soloLectura} value={form.facturacionDireccion} onChange={(e) => setForm({ ...form, facturacionDireccion: e.target.value })} />
            </label>
            <label className={LABEL}>
              Persona de contacto
              <input className={INPUT} disabled={soloLectura} value={form.facturacionNombre} onChange={(e) => setForm({ ...form, facturacionNombre: e.target.value })} />
            </label>
            <label className={LABEL}>
              Teléfono de facturación
              <input className={INPUT} disabled={soloLectura} value={form.facturacionTelefono} onChange={(e) => setForm({ ...form, facturacionTelefono: e.target.value })} />
            </label>
          </div>

          {!soloLectura ? (
            <div className="mt-5 flex justify-end">
              <button type="submit" className={BTN_PRIMARY} disabled={guardando}>
                {guardando ? "Guardando…" : "Guardar cambios"}
              </button>
            </div>
          ) : null}
        </section>
      </form>

      {/* Nómina editable */}
      <section id="nomina" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-[#0f2147]">
              Jugadores ({datos.jugadores.length})
            </h2>
            <p className="text-xs text-slate-500">
              Categoría del equipo: {datos.categoriaNombre} · Mínimo recomendado: {datos.minimoJugadores}
            </p>
          </div>
          {!soloLectura ? (
            <button
              type="button"
              className={BTN_PRIMARY}
              onClick={() => setEditorJugador({ ...JUGADOR_VACIO })}
            >
              Agregar jugador
            </button>
          ) : null}
        </div>

        {editorJugador ? (
          <form onSubmit={guardarJugador} className="mt-4 rounded-xl border border-[#1e45ae]/25 bg-slate-50 p-4">
            <h3 className="text-sm font-black text-[#0f2147]">
              {editorJugador.id ? "Editar jugador" : "Nuevo jugador"}
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className={LABEL}>
                Nombre y apellido *
                <input
                  required
                  className={INPUT}
                  value={editorJugador.nombre}
                  onChange={(e) => setEditorJugador({ ...editorJugador, nombre: e.target.value })}
                />
              </label>
              <label className={LABEL}>
                Cédula
                <input
                  className={INPUT}
                  placeholder="V-12345678"
                  value={editorJugador.cedula}
                  onChange={(e) => setEditorJugador({ ...editorJugador, cedula: e.target.value })}
                />
              </label>
              <label className={LABEL}>
                Categoría Federación
                <select
                  className={INPUT}
                  value={editorJugador.categoriaFederacion}
                  onChange={(e) => setEditorJugador({ ...editorJugador, categoriaFederacion: e.target.value })}
                >
                  <option value="">Sin especificar</option>
                  {NIVELES_CATEGORIA_PADEL.map((n) => (
                    <option key={n.valor} value={n.valor}>
                      {n.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
              <label className={LABEL}>
                Fecha de nacimiento
                <input
                  type="date"
                  className={INPUT}
                  value={editorJugador.fechaNacimiento}
                  onChange={(e) => setEditorJugador({ ...editorJugador, fechaNacimiento: e.target.value })}
                />
              </label>
              <label className={LABEL}>
                Teléfono de contacto
                <input
                  className={INPUT}
                  placeholder="0414-1234567"
                  value={editorJugador.celular}
                  onChange={(e) => setEditorJugador({ ...editorJugador, celular: e.target.value })}
                />
              </label>
              <label className={LABEL}>
                Instagram
                <input
                  className={INPUT}
                  placeholder="@jugador"
                  value={editorJugador.instagram}
                  onChange={(e) => setEditorJugador({ ...editorJugador, instagram: e.target.value })}
                />
              </label>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="submit" className={BTN_PRIMARY} disabled={guardando}>
                {guardando ? "Guardando…" : "Guardar jugador"}
              </button>
              <button type="button" className={BTN_OUTLINE} onClick={() => setEditorJugador(null)}>
                Cancelar
              </button>
            </div>
          </form>
        ) : null}

        {datos.jugadores.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">
            Aún no has cargado jugadores en tu nómina.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-200">
            {datos.jugadores.map((j) => (
              <li key={j.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-black text-[#0f2147]">
                    {j.apellido ? `${j.nombre} ${j.apellido}` : j.nombre}
                  </p>
                  <p className="text-xs text-slate-600">
                    {j.cedula ?? "Cédula pendiente"} · Cat. Federación:{" "}
                    {etiquetaNivelPadel(j.categoriaFederacion) ?? "Pendiente"}
                    {j.celular ? ` · ${j.celular}` : " · Teléfono pendiente"}
                    {j.instagram ? ` · ${j.instagram}` : ""}
                  </p>
                  {j.estado === "RECHAZADO" && j.notaRechazo ? (
                    <p className="mt-0.5 text-xs font-semibold text-red-700">
                      Observación: {j.notaRechazo}
                    </p>
                  ) : null}
                </div>
                {!soloLectura ? (
                  <div className="flex gap-2">
                    <button type="button" className={BTN_OUTLINE} onClick={() => editarJugador(j)}>
                      Editar
                    </button>
                    <button
                      type="button"
                      className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700 hover:bg-red-100"
                      disabled={guardando}
                      onClick={() => borrarJugador(j)}
                    >
                      Quitar
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
