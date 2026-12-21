import { Suspense } from "react";
import { FormAdmin } from "@/components/admin/FormAdmin";
import { SkeletonTabla, Subtitulo, Tarjeta, Titulo } from "@/components/admin/ui";
import { AjustesTabs } from "@/components/admin/globales/Pestanas";
import { FormConfiguracion } from "@/components/admin/globales/FormConfiguracion";
import { guardarEtapa } from "@/server/actions/admin/configuracion";
import { minJugadoresParaAprobar } from "@/server/adapters/panel/preinscripciones";
import { requirePanel } from "@/server/auth/guardas";
import { db } from "@/server/db";
import { modoFase2 } from "@/server/fase2/implementacion";
import { CONFIG_POR_DEFECTO } from "@/server/queries/config";

export const metadata = { title: "Configuración global" };

const ETAPAS = [
  ["PRE_LEP", "Pre-LEP", "Antes de la temporada: calendario, sedes, categorías, bases e inscripción."],
  ["IN_SEASON", "In-Season", "Temporada en juego: se destaca el acceso de los equipos."],
  ["POST_LEP", "Post-LEP", "Temporada terminada: Cuadro de Honor y agradecimiento a las marcas."],
] as const;

export default function Configuracion() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1020px]">
          <SkeletonTabla filas={6} />
        </div>
      }
    >
      <ConfiguracionContenido />
    </Suspense>
  );
}

async function ConfiguracionContenido() {
  await requirePanel(["ADMIN"]);
  const cfg = (await db.configuracionWeb.findUnique({ where: { id: 1 } })) ?? { ...CONFIG_POR_DEFECTO, actualizadoPor: null, actualizadoEn: null };
  const minimo = await minJugadoresParaAprobar();
  const radio = "flex min-h-13 items-start gap-3 rounded-lg border border-marino/15 p-4 text-sm has-checked:border-real has-checked:bg-gris";
  const cambio = cfg.actualizadoPor
    ? `${cfg.actualizadoPor}${cfg.actualizadoEn ? `, ${new Intl.DateTimeFormat("es-VE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Caracas" }).format(cfg.actualizadoEn)}` : ""}`
    : null;
  return (
    <div className="mx-auto max-w-[1020px]">
      <Titulo sub="Lo que cambia aquí se refleja en la web pública al instante.">Ajustes del sitio</Titulo>
      <AjustesTabs activa="configuracion" />
      <Tarjeta className="mb-6">
        <FormConfiguracion publicos={cfg.resultadosPublicos} minimoGuardado={minimo} minimoDisponible={modoFase2() === "mock" || modoFase2() === "real"} ultimoCambio={cambio} />
      </Tarjeta>
      {/* TODO(back): la etapa global del sitio es heredada de Fase 1; cuando las etapas pasen a ser por parada este bloque se retira. */}
      <Tarjeta>
        <details>
          <summary className="min-h-11 cursor-pointer text-base font-extrabold text-marino">Etapa del sitio público (heredado)</summary>
          <div className="mt-4">
            <Subtitulo>Etapa de la web</Subtitulo>
            <FormAdmin accion={guardarEtapa} enviar="Cambiar etapa" confirmar="¿Cambiar la etapa de la web? Cambia lo que ve el público.">
              <div className="grid gap-3">
                {ETAPAS.map(([v, t, d]) => (
                  <label key={v} className={radio}>
                    <input type="radio" name="etapa" value={v} defaultChecked={cfg.etapa === v} className="mt-1 accent-real" />
                    <span><b className="text-marino">{t}</b><br />{d}</span>
                  </label>
                ))}
              </div>
            </FormAdmin>
          </div>
        </details>
      </Tarjeta>
    </div>
  );
}
