"use client";

import { useState } from "react";
import { BotonAccion, FormAdmin } from "@/components/admin/FormAdmin";
import { Lista, Suelto, Texto } from "@/components/formularios/campos";
import { CLAVE_CONFLICTO } from "@/lib/fase2/contratos";
import type { BloqueHorario, PartidoFase2, RondaEliminatoria, SituacionEdicion } from "@/lib/fase2/tipos";
import { ETIQUETA_RONDA } from "@/lib/fase2/ui";
import { PH } from "@/lib/placeholders";
import type { Resultado } from "@/lib/resultado";
import {
  asignarBloqueYCancha, cambiarFaseEdicion, descartarBorrador, generarBorradorEliminatoria, generarBorradorGrupos,
  guardarBloqueHorario, guardarMarcador, publicarEliminatoria, publicarGrupos, reabrirLlaveEliminatoria,
  reasignarCruceBorrador, restaurarVersionLlave,
} from "@/server/actions/fase2";
import { DialogoMotivo } from "./DialogoMotivo";

const num = (fd: FormData, k: string) => {
  const t = String(fd.get(k) ?? "").trim();
  return t === "" ? NaN : Number(t);
};
const texto = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

// ───────────── Grupos

export function GenerarGrupos({ edicionId, categoriaId }: { edicionId: number; categoriaId: number }) {
  return (
    <FormAdmin
      enviar="Generar borrador"
      accion={async (_p, fd) => generarBorradorGrupos({ edicionId, categoriaId, jornadas: num(fd, "jornadas") })}
    >
      <Texto etiqueta="Jornadas" nombre="jornadas" filtro="entero" maxLength={2} placeholder={PH.jornadas} ayuda="Cuántas jornadas se juegan en la fase de grupos." />
    </FormAdmin>
  );
}

export function PublicarGrupos({ edicionId, categoriaId }: { edicionId: number; categoriaId: number }) {
  return (
    <BotonAccion variante="principal" confirmar="¿Publicar los grupos? Pasan de borrador a oficial." accion={() => publicarGrupos({ edicionId, categoriaId })}>
      Publicar grupos
    </BotonAccion>
  );
}

export function PublicarEliminatoria({ edicionId, categoriaId }: { edicionId: number; categoriaId: number }) {
  return (
    <BotonAccion variante="principal" confirmar="¿Publicar las eliminatorias? Pasan de borrador a oficial." accion={() => publicarEliminatoria({ edicionId, categoriaId })}>
      Publicar eliminatorias
    </BotonAccion>
  );
}

export function DescartarBorrador({ edicionId, categoriaId, fase }: { edicionId: number; categoriaId: number; fase: "GRUPOS" | "ELIMINATORIA" }) {
  return (
    <DialogoMotivo
      boton="Descartar borrador"
      tono="peligro"
      titulo="Descartar el borrador"
      confirmar="Descartar"
      descripcion="El borrador queda archivado, no se borra. Después puedes generar uno nuevo."
      ejecutar={(motivo) => descartarBorrador({ edicionId, categoriaId, fase, motivo })}
    />
  );
}

export function ReasignarCruce({
  partido, equipos,
}: {
  partido: PartidoFase2;
  equipos: { id: number; nombre: string }[];
}) {
  const opciones = equipos.map((e) => ({ valor: String(e.id), etiqueta: e.nombre }));
  return (
    <details className="text-sm">
      <summary className="inline-block min-h-11 cursor-pointer py-3 font-bold text-real underline underline-offset-2">Cambiar equipos</summary>
      <div className="mt-2 grid gap-4 rounded-lg bg-blanco p-3 sm:grid-cols-2">
        {(["LOCAL", "VISITANTE"] as const).map((lado) => (
          <FormAdmin
            key={lado}
            enviar={`Cambiar ${lado === "LOCAL" ? "local" : "visitante"}`}
            accion={async (_p, fd) => reasignarCruceBorrador({ partidoId: partido.id, lado, equipoId: num(fd, "equipoId") })}
          >
            <Lista
              etiqueta={lado === "LOCAL" ? "Equipo local" : "Equipo visitante"}
              nombre="equipoId"
              vacio="Elige el equipo"
              opciones={opciones}
              defaultValue={String((lado === "LOCAL" ? partido.local : partido.visitante)?.id ?? "")}
            />
          </FormAdmin>
        ))}
      </div>
    </details>
  );
}

// ───────────── Eliminatorias

export function GenerarEliminatoria({ edicionId, categoriaId }: { edicionId: number; categoriaId: number }) {
  return (
    <FormAdmin
      enviar="Generar borrador"
      accion={async (_p, fd) => generarBorradorEliminatoria({ edicionId, categoriaId, ronda: texto(fd, "ronda") as RondaEliminatoria })}
    >
      <Lista
        etiqueta="Empezar en"
        nombre="ronda"
        vacio="Elige la ronda inicial"
        opciones={(["CUARTOS", "SEMIFINAL", "FINAL"] as const).map((r) => ({ valor: r, etiqueta: ETIQUETA_RONDA[r] }))}
        ayuda="El sistema sugiere los cruces por ranking. Antes de publicar puedes cambiarlos a mano."
      />
    </FormAdmin>
  );
}

export function MarcadorLlave({ partido }: { partido: PartidoFase2 }) {
  const corrige = partido.situacion === "JUGADO";
  const set = (n: number) => partido.sets[n - 1];
  const campo = (nombre: string, lado: "local" | "visitante", n: number, etiqueta: string) => (
    <Suelto
      name={nombre}
      filtro="entero"
      maxLength={2}
      placeholder={PH.marcador}
      aria-label={etiqueta}
      defaultValue={set(n)?.[lado]}
      className="h-12 w-full rounded-lg border border-marino/20 bg-blanco text-center text-xl font-black text-marino"
    />
  );
  return (
    <FormAdmin
      enviar={corrige ? "Corregir marcador" : "Guardar marcador"}
      accion={async (_p, fd) => {
        const sets: { local: number; visitante: number }[] = [];
        for (const n of [1, 2, 3]) {
          const l = num(fd, `s${n}l`), v = num(fd, `s${n}v`);
          if (Number.isNaN(l) && Number.isNaN(v)) continue;
          sets.push({ local: Number.isNaN(l) ? -1 : l, visitante: Number.isNaN(v) ? -1 : v });
        }
        return guardarMarcador({ partidoId: partido.id, sets, motivo: texto(fd, "motivo") || undefined });
      }}
    >
      <div className="grid grid-cols-[1fr_3.5rem_3.5rem_3.5rem] items-center gap-2 text-sm">
        <span /> <b className="text-center">Set 1</b> <b className="text-center">Set 2</b> <b className="text-center">S. TB</b>
        <span className="font-bold">{partido.local?.nombre}</span>
        {campo("s1l", "local", 1, `${partido.local?.nombre}, set 1`)}{campo("s2l", "local", 2, `${partido.local?.nombre}, set 2`)}{campo("s3l", "local", 3, `${partido.local?.nombre}, super tie-break`)}
        <span className="font-bold">{partido.visitante?.nombre}</span>
        {campo("s1v", "visitante", 1, `${partido.visitante?.nombre}, set 1`)}{campo("s2v", "visitante", 2, `${partido.visitante?.nombre}, set 2`)}{campo("s3v", "visitante", 3, `${partido.visitante?.nombre}, super tie-break`)}
      </div>
      {corrige && <Texto etiqueta="Motivo de la corrección" nombre="motivo" placeholder={PH.motivo} ayuda="Queda en el historial." />}
    </FormAdmin>
  );
}

export function ReabrirLlave({ partido }: { partido: PartidoFase2 }) {
  return (
    <DialogoMotivo
      boton="Reabrir desde esta ronda"
      tono="peligro"
      titulo={`Reabrir desde ${partido.ronda ? ETIQUETA_RONDA[partido.ronda].toLowerCase() : "esta ronda"}`}
      confirmar="Reabrir llave"
      descripcion={
        <>
          <p>Se archivan este partido y los siguientes con todos sus marcadores, y se crea una versión nueva y limpia. Puedes volver a la anterior cuando quieras.</p>
          <p className="mt-2 font-bold">{partido.local?.nombre ?? "Por definir"} vs {partido.visitante?.nombre ?? "Por definir"}</p>
        </>
      }
      ejecutar={(motivo) => reabrirLlaveEliminatoria({ partidoId: partido.id, motivo })}
    />
  );
}

export function RestaurarVersion({ edicionId, categoriaId, version }: { edicionId: number; categoriaId: number; version: number }) {
  return (
    <DialogoMotivo
      boton={`Restaurar versión ${version}`}
      titulo={`Restaurar la versión ${version}`}
      confirmar="Restaurar"
      descripcion="La llave vuelve a esa versión. Las demás quedan archivadas y no se pierde ningún marcador."
      ejecutar={(motivo) => restaurarVersionLlave({ edicionId, categoriaId, version, motivo })}
    />
  );
}

// ───────────── Horarios

export function FormBloque({
  edicionId, sedes, bloque,
}: {
  edicionId: number;
  sedes: { valor: string; etiqueta: string }[];
  bloque?: BloqueHorario;
}) {
  return (
    <FormAdmin
      enviar={bloque ? "Guardar bloque" : "Crear bloque"}
      limpiar={!bloque}
      accion={async (_p, fd) =>
        guardarBloqueHorario({
          id: bloque?.id, edicionId, sedeId: num(fd, "sedeId"), jornada: num(fd, "jornada"), fecha: texto(fd, "fecha"),
          horaInicio: texto(fd, "horaInicio"), horaFin: texto(fd, "horaFin"), partidosPorBloque: num(fd, "partidosPorBloque"),
          orden: Number.isNaN(num(fd, "orden")) ? 0 : num(fd, "orden"),
        })
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Lista etiqueta="Sede" nombre="sedeId" vacio="Elige la sede" opciones={sedes} defaultValue={bloque ? String(bloque.sedeId) : ""} />
        <Texto etiqueta="Jornada" nombre="jornada" filtro="entero" maxLength={2} placeholder={PH.jornada} defaultValue={bloque?.jornada} />
        <Texto etiqueta="Fecha" nombre="fecha" type="date" defaultValue={bloque ? bloque.fecha.toISOString().slice(0, 10) : ""} />
        <Texto etiqueta="Desde" nombre="horaInicio" type="time" defaultValue={bloque?.horaInicio} />
        <Texto etiqueta="Hasta" nombre="horaFin" type="time" defaultValue={bloque?.horaFin} />
        <Texto etiqueta="Partidos por bloque" nombre="partidosPorBloque" filtro="entero" maxLength={2} placeholder={PH.partidosPorBloque} defaultValue={bloque?.partidosPorBloque} />
        <Texto etiqueta="Orden" nombre="orden" filtro="entero" maxLength={3} placeholder={PH.orden} defaultValue={bloque?.orden ?? 0} />
      </div>
    </FormAdmin>
  );
}

const etiquetaBloque = (b: BloqueHorario) =>
  `J${b.jornada} · ${new Intl.DateTimeFormat("es-VE", { day: "numeric", month: "short", timeZone: "UTC" }).format(b.fecha)} · ${b.horaInicio}–${b.horaFin} · ${b.sedeNombre}`;

/** Asigna un bloque y una cancha. Si hay conflicto, ofrece registrar una excepción con motivo. */
export function AsignarHorario({ partido, bloques }: { partido: PartidoFase2; bloques: BloqueHorario[] }) {
  const [res, setRes] = useState<Resultado | null>(null);
  const [pedido, setPedido] = useState<{ bloqueHorarioId: number; cancha: string } | null>(null);
  const conflicto = res && !res.ok ? res.errores?.[CLAVE_CONFLICTO] : undefined;

  return (
    <div className="flex flex-col gap-2">
      <FormAdmin
        enviar={partido.bloqueHorarioId ? "Mover partido" : "Asignar"}
        accion={async (_p, fd) => {
          const entrada = { bloqueHorarioId: num(fd, "bloqueHorarioId"), cancha: texto(fd, "cancha") };
          setPedido(entrada);
          const r = await asignarBloqueYCancha({ partidoId: partido.id, ...entrada });
          setRes(r);
          // El conflicto se atiende en el recuadro de abajo, no como error de un campo.
          return !r.ok && r.errores?.[CLAVE_CONFLICTO]
            ? { ok: false, mensaje: "Ese horario tiene un conflicto. Más abajo puedes registrar una excepción." }
            : r;
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Lista
            etiqueta="Bloque"
            nombre="bloqueHorarioId"
            vacio="Elige el bloque horario"
            opciones={bloques.map((b) => ({ valor: String(b.id), etiqueta: etiquetaBloque(b) }))}
            defaultValue={partido.bloqueHorarioId ? String(partido.bloqueHorarioId) : ""}
          />
          <Texto etiqueta="Cancha" nombre="cancha" placeholder={PH.cancha} defaultValue={partido.cancha ?? ""} />
        </div>
      </FormAdmin>
      {conflicto && pedido && (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-lg bg-error/10 p-3 text-sm">
          <p className="font-semibold text-error">Conflicto de horario: {conflicto}</p>
          <p>Puedes dejarlo así, con una excepción. Queda en el historial con tu motivo.</p>
          <DialogoMotivo
            boton="Registrar excepción"
            tono="peligro"
            titulo="Excepción de conflicto de horario"
            confirmar="Registrar excepción"
            descripcion={<p>{conflicto}</p>}
            ejecutar={async (motivo) => {
              const r = await asignarBloqueYCancha({ partidoId: partido.id, ...pedido, excepcion: { motivo } });
              if (r.ok) setRes(r);
              return r;
            }}
          />
        </div>
      )}
    </div>
  );
}

// ───────────── Fase de la edición

export function CambiarFase({ edicionId, ciudad, actual }: { edicionId: number; ciudad: string; actual: SituacionEdicion }) {
  if (actual === "FINALIZADA") {
    return <p className="text-sm">La edición está finalizada. Mesa técnica solo puede consultar.</p>;
  }
  if (actual === "EN_JUEGO") {
    return (
      <DialogoMotivo
        boton="Finalizar edición"
        tono="peligro"
        titulo={`Finalizar ${ciudad}`}
        confirmar="Finalizar edición"
        casilla="Entiendo que Mesa técnica ya no podrá editar resultados ni horarios de esta edición."
        descripcion={<p>Pasar de En juego a Finalizada es manual y queda en el historial. No se hace solo al cargar el último partido.</p>}
        ejecutar={(motivo) => cambiarFaseEdicion({ edicionId, nueva: "FINALIZADA", motivo })}
      />
    );
  }
  return (
    <DialogoMotivo
      boton="Pasar a En juego"
      tono="principal"
      titulo={`Pasar ${ciudad} a En juego`}
      confirmar="Pasar a En juego"
      casilla="Entiendo que se cierran las inscripciones de esta edición."
      descripcion={<p>Habilita los cruces y los horarios de esta edición. Las demás ediciones no cambian.</p>}
      ejecutar={(motivo) => cambiarFaseEdicion({ edicionId, nueva: "EN_JUEGO", motivo })}
    />
  );
}
