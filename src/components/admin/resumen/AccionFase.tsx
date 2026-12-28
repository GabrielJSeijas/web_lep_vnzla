"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cambiarFaseEdicion } from "@/server/actions/fase2";
import { ConfirmDialog } from "../ConfirmDialog";
import { ModalCierreEdicion } from "../ModalCierreEdicion";
import { BOTON_CONTORNO, BOTON_PELIGRO } from "../preinscripciones/piezas";
import { useToast } from "../ToastProvider";

const CONFIG = {
  iniciar: { boton: "Iniciar parada", titulo: (c: string) => `Iniciar ${c}`, desc: "La parada pasa a En juego: se cierran las inscripciones y se habilitan grupos y horarios. Solo lo hace un administrador.", nueva: "EN_JUEGO", confirmar: "Iniciar parada", riesgo: false },
  finalizar: { boton: "Finalizar parada", titulo: (c: string) => `Finalizar ${c}`, desc: "Pasa de En juego a Finalizada. Mesa técnica queda en solo lectura. No se hace sola al cargar el último partido.", nueva: "FINALIZADA", confirmar: "Finalizar parada", riesgo: true },
  reabrir: { boton: "Reabrir parada", titulo: (c: string) => `Reabrir ${c}`, desc: "La parada vuelve a En juego y Mesa técnica recupera la edición. Solo lo hace un administrador.", nueva: "EN_JUEGO", confirmar: "Reabrir parada", riesgo: true },
} as const;

/** Botón de fase del Resumen: abre un diálogo con motivo obligatorio. El permiso lo valida el servidor. */
export function AccionFase({ edicionId, ciudad, accion }: { edicionId: number; ciudad: string; accion: keyof typeof CONFIG }) {
  const c = CONFIG[accion];
  const [abierto, setAbierto] = useState(false);
  const [pendiente, empezar] = useTransition();
  const toast = useToast();
  const router = useRouter();

  function confirmar(motivo: string) {
    empezar(async () => {
      const r = await cambiarFaseEdicion({ edicionId, nueva: c.nueva, motivo });
      if (r.ok) {
        toast.ok(r.mensaje ?? "Fase actualizada.");
        setAbierto(false);
        router.refresh();
      } else {
        toast.error((!r.ok && (r.errores?.motivo ?? r.mensaje)) || "No pudimos cambiar la fase.");
      }
    });
  }

  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className={c.riesgo ? BOTON_PELIGRO : BOTON_CONTORNO}>{c.boton}</button>
      {accion === "finalizar" ? (
        <ModalCierreEdicion abierto={abierto} edicionId={edicionId} ciudad={ciudad} cargando={pendiente} onCancelar={() => setAbierto(false)} onConfirmar={confirmar} />
      ) : (
      <ConfirmDialog abierto={abierto} variante="motivo" riesgo={c.riesgo} titulo={c.titulo(ciudad)} descripcion={c.desc} textoConfirmar={c.confirmar} cargando={pendiente} onCancelar={() => setAbierto(false)} onConfirmar={confirmar} />
      )}
    </>
  );
}
