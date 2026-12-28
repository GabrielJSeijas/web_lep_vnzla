"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Resultado } from "@/lib/resultado";
import { ConfirmDialog, type ConfirmDialogVariante } from "../ConfirmDialog";
import { BOTON_CONTORNO, BOTON_LIMA, BOTON_PELIGRO } from "../preinscripciones/piezas";
import { useToast } from "../ToastProvider";

type Estilo = "contorno" | "lima" | "peligro";
const ESTILOS: Record<Estilo, string> = { contorno: BOTON_CONTORNO, lima: BOTON_LIMA, peligro: BOTON_PELIGRO };

function mensajeDe(r: Resultado, porDefecto: string) {
  if (r.ok) return r.mensaje ?? porDefecto;
  return Object.values(r.errores ?? {})[0] ?? r.mensaje ?? "No pudimos completar la acción.";
}

/** Acción de un toque. Con `confirmar` abre el diálogo de LEP; sin él, actúa directo y avisa con un toast. */
export function AccionDirecta({
  accion, args = [], children, estilo = "contorno", okMensaje = "Listo.", confirmar, className = "", deshabilitado,
}: {
  /** Desde un Server Component pasa la acción y sus argumentos en `args` (no una función anónima). */
  accion: (...args: any[]) => Promise<Resultado>; // eslint-disable-line @typescript-eslint/no-explicit-any
  args?: unknown[];
  children: ReactNode;
  estilo?: Estilo;
  okMensaje?: string;
  confirmar?: { variante?: Extract<ConfirmDialogVariante, "simple" | "bloqueo">; titulo: string; descripcion?: ReactNode; textoConfirmar?: string; riesgo?: boolean };
  className?: string;
  deshabilitado?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [pendiente, empezar] = useTransition();
  const toast = useToast();
  const router = useRouter();

  function ejecutar() {
    empezar(async () => {
      const r = await accion(...args);
      if (r.ok) toast.ok(mensajeDe(r, okMensaje));
      else toast.error(mensajeDe(r, ""));
      setAbierto(false);
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        disabled={pendiente || deshabilitado}
        onClick={() => (confirmar ? setAbierto(true) : ejecutar())}
        className={`${ESTILOS[estilo]} disabled:opacity-60 ${className}`}
      >
        {children}
      </button>
      {confirmar && (
        <ConfirmDialog
          abierto={abierto}
          variante={confirmar.variante ?? "simple"}
          riesgo={confirmar.riesgo}
          titulo={confirmar.titulo}
          descripcion={confirmar.descripcion}
          textoConfirmar={confirmar.textoConfirmar}
          cargando={pendiente}
          onCancelar={() => setAbierto(false)}
          onConfirmar={ejecutar}
        />
      )}
    </>
  );
}

/** Copia texto y lo avisa con un toast. */
export function CopiarTexto({ texto, children = "Copiar", mensaje = "Copiado.", className = "" }: { texto: string; children?: ReactNode; mensaje?: string; className?: string }) {
  const toast = useToast();
  return (
    <button
      type="button"
      className={`${BOTON_CONTORNO} ${className}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          toast.ok(mensaje);
        } catch {
          toast.error("No pudimos copiar. Selecciona el texto y cópialo a mano.");
        }
      }}
    >
      {children}
    </button>
  );
}
