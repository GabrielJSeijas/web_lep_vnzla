"use client";

import { useState } from "react";
import { Texto } from "@/components/formularios/campos";
import { claveAleatoria } from "@/lib/admin/credenciales";
import { BOTON_CONTORNO } from "../preinscripciones/piezas";
import { useToast } from "../ToastProvider";

/** Campo de clave con «Generar» y «Copiar». La clave sale en claro solo aquí; el servidor la guarda cifrada. */
export function CampoClave({ etiqueta = "Clave" }: { etiqueta?: string }) {
  const [clave, setClave] = useState("");
  const [ver, setVer] = useState(false);
  const toast = useToast();
  return (
    <div className="flex flex-col gap-2">
      <Texto etiqueta={etiqueta} nombre="clave" type={ver ? "text" : "password"} autoComplete="new-password" placeholder="Mínimo 10 caracteres" ayuda="Mínimo 10 caracteres." value={clave} onChange={(e) => setClave(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BOTON_CONTORNO} onClick={() => { setClave(claveAleatoria()); setVer(true); }}>Generar</button>
        <button type="button" className={BOTON_CONTORNO} onClick={() => setVer((v) => !v)}>{ver ? "Ocultar" : "Mostrar"}</button>
        <button
          type="button" className={BOTON_CONTORNO} disabled={!clave}
          onClick={async () => { try { await navigator.clipboard.writeText(clave); toast.ok("Clave copiada."); } catch { toast.error("No pudimos copiar la clave."); } }}
        >Copiar clave</button>
      </div>
    </div>
  );
}
