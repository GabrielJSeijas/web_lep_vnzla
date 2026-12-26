import { Suspense } from "react";
import { SkeletonTabla, Tarjeta, Titulo } from "@/components/admin/ui";
import { AjustesTabs } from "@/components/admin/globales/Pestanas";
import { FormConfiguracion } from "@/components/admin/globales/FormConfiguracion";
import { minJugadoresParaAprobar } from "@/server/adapters/panel/preinscripciones";
import { requirePanel } from "@/server/auth/guardas";
import { db } from "@/server/db";
import { modoFase2 } from "@/server/fase2/implementacion";
import { CONFIG_POR_DEFECTO } from "@/server/queries/config";

export const metadata = { title: "Configuración global" };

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
  const cambio = cfg.actualizadoPor
    ? `${cfg.actualizadoPor}${cfg.actualizadoEn ? `, ${new Intl.DateTimeFormat("es-VE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Caracas" }).format(cfg.actualizadoEn)}` : ""}`
    : null;
  return (
    <div className="mx-auto max-w-[1020px]">
      <Titulo sub="Lo que cambia aquí se refleja en la web pública al instante.">Ajustes del sitio</Titulo>
      <AjustesTabs activa="configuracion" />
      <Tarjeta>
        <FormConfiguracion publicos={cfg.resultadosPublicos} minimoGuardado={minimo} minimoDisponible={modoFase2() === "mock" || modoFase2() === "real"} ultimoCambio={cambio} />
      </Tarjeta>
    </div>
  );
}
