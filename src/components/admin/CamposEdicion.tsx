"use client";

import { useState } from "react";
import { FORMATOS } from "@/lib/formatos";
import { PH } from "@/lib/placeholders";
import type { Resultado } from "@/lib/resultado";
import { Lista, Texto } from "@/components/formularios/campos";
import { FormAdmin } from "./FormAdmin";

type Opcion = { valor: string; etiqueta: string };
type OpcionEstado = Opcion & { slug: string };
type OpcionSede = Opcion & { estadoId: string };
type Valores = {
  estadoId: string; sedeId: string; ciudad: string; numero: string; fechaInicio: string; fechaFin: string;
  formato: "INTERIOR" | "CARACAS" | ""; categorias: string[];
};

/**
 * Crear/editar edición. Al elegir el estado se sugieren el formato (Caracas o Regiones) y el siguiente número
 * de edición, y la lista de sedes se limita a las de ese estado. Precio, mínimos y partidos no se escriben:
 * salen del formato (única fuente: src/lib/formatos.ts) y el servidor los copia al guardar.
 */
export function CamposEdicion({
  accion, inicial, estados, sedes, categorias, siguientes, nueva,
}: {
  accion: (prev: Resultado | null, fd: FormData) => Promise<Resultado>;
  inicial: Valores;
  estados: OpcionEstado[];
  sedes: OpcionSede[];
  categorias: Opcion[];
  /** Siguiente número de edición libre por estado en la temporada. */
  siguientes: Record<number, number>;
  nueva: boolean;
}) {
  const [v, setV] = useState(inicial);
  const set = (k: keyof Valores) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));

  function elegirEstado(estadoId: string) {
    const estado = estados.find((s) => s.valor === estadoId);
    setV((p) => ({
      ...p,
      estadoId,
      // Caracas juega el formato de Caracas; el resto, el de Regiones. Se puede cambiar a mano.
      formato: estado ? (estado.slug === "caracas" ? "CARACAS" : "INTERIOR") : p.formato,
      numero: estadoId ? String(siguientes[Number(estadoId)] ?? 1) : p.numero,
      // Una sede de otro estado ya no sirve.
      sedeId: sedes.some((s) => s.valor === p.sedeId && s.estadoId === estadoId) ? p.sedeId : "",
    }));
  }

  const sedesDelEstado = sedes.filter((s) => s.estadoId === v.estadoId);
  const f = v.formato ? FORMATOS[v.formato] : null;

  return (
    <FormAdmin accion={accion} enviar={nueva ? "Crear edición" : "Guardar cambios"} validacion="edicion">
      <div className="grid gap-4 sm:grid-cols-2">
        <Lista etiqueta="Estado" nombre="estadoId" vacio="Elige el estado" opciones={estados} value={v.estadoId} onChange={(e) => elegirEstado(e.target.value)} />
        <Texto etiqueta="Ciudad" nombre="ciudad" placeholder={PH.ciudad} value={v.ciudad} onChange={set("ciudad")} />
        <Texto etiqueta="N.º de edición" nombre="numero" filtro="entero" maxLength={2} placeholder={PH.numeroEdicion} value={v.numero} onChange={set("numero")} ayuda="Se sugiere el siguiente número libre del estado. Puedes ajustarlo." />
        <Lista
          etiqueta="Sede" nombre="sedeId" opciones={sedesDelEstado} vacio="Sede por confirmar" value={v.sedeId} onChange={set("sedeId")}
          ayuda={v.estadoId && sedesDelEstado.length === 0 ? "Este estado aún no tiene sedes cargadas. Se pueden agregar en Sedes." : "Al asignar una sede deja de decir «Sede por confirmar»."}
        />
        <Texto etiqueta="Inicio" nombre="fechaInicio" type="date" value={v.fechaInicio} onChange={set("fechaInicio")} />
        <Texto etiqueta="Fin" nombre="fechaFin" type="date" value={v.fechaFin} onChange={set("fechaFin")} />
      </div>
      <Lista
        etiqueta="Formato"
        nombre="formato"
        opciones={[{ valor: "INTERIOR", etiqueta: "Regiones" }, { valor: "CARACAS", etiqueta: "Caracas" }]}
        vacio="Elige el formato"
        value={v.formato}
        onChange={(e) => setV((p) => ({ ...p, formato: e.target.value === "INTERIOR" || e.target.value === "CARACAS" ? e.target.value : "" }))}
        ayuda="Se elige solo según el estado; cámbialo si hace falta."
      />
      {f && (
        <p className="rounded-lg bg-gris p-3 text-sm font-semibold text-marino" aria-live="polite">
          {f.precioJugador}&nbsp;$ por jugador · mín. {f.minimoEquipo}&nbsp;$ por equipo · {f.minimoJugadores} jugadores mínimo · {f.partidosGarantizados} partidos garantizados (+{f.partidosFinal} si llegan a la final)
        </p>
      )}
      <CasillasControladas categorias={categorias} valor={v.categorias} onCambio={(c) => setV((p) => ({ ...p, categorias: c }))} />
    </FormAdmin>
  );
}

function CasillasControladas({ categorias, valor, onCambio }: { categorias: Opcion[]; valor: string[]; onCambio: (c: string[]) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-bold">Categorías</legend>
      <div className="flex flex-wrap gap-3">
        {categorias.map((c) => (
          <label key={c.valor} className="flex min-h-13 cursor-pointer items-center gap-3 rounded-lg border border-marino/15 px-5 text-sm font-bold has-checked:border-real has-checked:bg-gris">
            <input
              type="checkbox"
              name="categorias"
              value={c.valor}
              checked={valor.includes(c.valor)}
              onChange={(e) => onCambio(e.target.checked ? [...valor, c.valor] : valor.filter((x) => x !== c.valor))}
              className="size-4 accent-real"
            />
            {c.etiqueta}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
