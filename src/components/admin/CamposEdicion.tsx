"use client";

import { useState } from "react";
import { FORMATOS } from "@/lib/formatos";
import { PH } from "@/lib/placeholders";
import type { Resultado } from "@/lib/resultado";
import { Lista, Texto } from "@/components/formularios/campos";
import { FormAdmin } from "./FormAdmin";

type Opcion = { valor: string; etiqueta: string };
type Valores = {
  estadoId: string; sedeId: string; ciudad: string; numero: string; fechaInicio: string; fechaFin: string;
  cierreInscripciones: string; formato: "INTERIOR" | "CARACAS" | "";
  precioJugador: string; minimoEquipo: string; minimoJugadores: string;
  partidosGarantizados: string; partidosFinal: string; cupoEquipos: string; categorias: string[];
};

const numeros = ["precioJugador", "minimoEquipo", "minimoJugadores", "partidosGarantizados", "partidosFinal"] as const;

/**
 * Crear/editar edición. Al elegir el formato se precargan precio, mínimos y
 * partidos desde FORMATOS (única fuente: src/lib/formatos.ts); después se
 * pueden ajustar a mano.
 */
export function CamposEdicion({
  accion, inicial, estados, sedes, categorias, nueva,
}: {
  accion: (prev: Resultado | null, fd: FormData) => Promise<Resultado>;
  inicial: Valores;
  estados: Opcion[];
  sedes: Opcion[];
  categorias: Opcion[];
  nueva: boolean;
}) {
  const [v, setV] = useState(inicial);
  const set = (k: keyof Valores) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));

  function elegirFormato(formato: string) {
    if (formato !== "INTERIOR" && formato !== "CARACAS") return setV((p) => ({ ...p, formato: "" }));
    const f = FORMATOS[formato];
    setV((p) => ({ ...p, formato, ...Object.fromEntries(numeros.map((k) => [k, String(f[k])])) }));
  }

  return (
    <FormAdmin accion={accion} enviar={nueva ? "Crear edición" : "Guardar cambios"} validacion="edicion">
      <div className="grid gap-4 sm:grid-cols-2">
        <Lista etiqueta="Estado" nombre="estadoId" vacio="Elige el estado" opciones={estados} value={v.estadoId} onChange={set("estadoId")} />
        <Texto etiqueta="Ciudad" nombre="ciudad" placeholder={PH.ciudad} value={v.ciudad} onChange={set("ciudad")} />
        <Texto etiqueta="N.º de edición" nombre="numero" filtro="entero" maxLength={2} placeholder={PH.numeroEdicion} value={v.numero} onChange={set("numero")} ayuda="4 y 5 en Caracas; correlativo en el resto." />
        <Lista etiqueta="Sede" nombre="sedeId" opciones={sedes} vacio="Sede por confirmar" value={v.sedeId} onChange={set("sedeId")} ayuda="Al asignar una sede deja de decir «Sede por confirmar»." />
        <Texto etiqueta="Inicio" nombre="fechaInicio" type="date" value={v.fechaInicio} onChange={set("fechaInicio")} />
        <Texto etiqueta="Fin" nombre="fechaFin" type="date" value={v.fechaFin} onChange={set("fechaFin")} />
        <Texto etiqueta="Cierre de inscripciones" nombre="cierreInscripciones" type="date" value={v.cierreInscripciones} onChange={set("cierreInscripciones")} ayuda="Opcional. Se usa para vencer la bolsa de jugadores." />
        <Texto etiqueta="Cupo de equipos" nombre="cupoEquipos" filtro="entero" maxLength={3} placeholder={PH.cupo} value={v.cupoEquipos} onChange={set("cupoEquipos")} ayuda="Déjalo en blanco si no hay cupo." />
      </div>
      <Lista
        etiqueta="Formato"
        nombre="formato"
        opciones={[{ valor: "INTERIOR", etiqueta: "Interior" }, { valor: "CARACAS", etiqueta: "Caracas" }]}
        vacio="Elige el formato"
        value={v.formato}
        onChange={(e) => elegirFormato(e.target.value)}
        ayuda="Al elegirlo se cargan precio, mínimos y partidos del formato. Puedes ajustarlos."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Texto etiqueta="Precio por jugador (USD)" nombre="precioJugador" filtro="decimal" placeholder={PH.precio} value={v.precioJugador} onChange={set("precioJugador")} />
        <Texto etiqueta="Mínimo por equipo (USD)" nombre="minimoEquipo" filtro="decimal" placeholder={PH.minimoEquipo} value={v.minimoEquipo} onChange={set("minimoEquipo")} />
        <Texto etiqueta="Mínimo de jugadores" nombre="minimoJugadores" filtro="entero" maxLength={2} placeholder={PH.minimoJugadores} value={v.minimoJugadores} onChange={set("minimoJugadores")} />
        <Texto etiqueta="Partidos garantizados" nombre="partidosGarantizados" filtro="entero" maxLength={2} placeholder={PH.partidos} value={v.partidosGarantizados} onChange={set("partidosGarantizados")} />
        <Texto etiqueta="Partidos de final" nombre="partidosFinal" filtro="entero" maxLength={2} placeholder={PH.partidos} value={v.partidosFinal} onChange={set("partidosFinal")} />
      </div>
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

