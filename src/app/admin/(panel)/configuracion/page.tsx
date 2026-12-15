import { FormAdmin } from "@/components/admin/FormAdmin";
import { Etiqueta, Subtitulo, Tarjeta, Titulo } from "@/components/admin/ui";
import { guardarEtapa, guardarVisibilidad } from "@/server/actions/admin/configuracion";
import { requirePanel } from "@/server/auth/guardas";
import { db } from "@/server/db";
import { CONFIG_POR_DEFECTO } from "@/server/queries/config";

export const metadata = { title: "Configuración" };

const ETAPAS = [
  ["PRE_LEP", "Pre-LEP", "Antes de la temporada: calendario, sedes, categorías, bases e inscripción."],
  ["IN_SEASON", "In-Season", "Temporada en juego: se destaca el acceso de los equipos."],
  ["POST_LEP", "Post-LEP", "Temporada terminada: Cuadro de Honor y agradecimiento a las marcas."],
] as const;

export default async function Configuracion() {
  const sesion = await requirePanel();
  const cfg = (await db.configuracionWeb.findUnique({ where: { id: 1 } })) ?? { ...CONFIG_POR_DEFECTO, actualizadoPor: null, actualizadoEn: null };
  const esAdmin = sesion.rol === "ADMIN";
  const radio = "flex min-h-13 items-start gap-3 rounded-lg border border-marino/15 p-4 text-sm has-checked:border-real has-checked:bg-gris";
  return (
    <>
      <Titulo sub="Lo que cambia aquí se refleja en la web pública al instante.">Configuración de la web</Titulo>
      <Tarjeta className="mb-6">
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
      </Tarjeta>
      <Tarjeta>
        <div className="mb-3 flex items-center gap-2">
          <Subtitulo>Visibilidad de tablas y resultados</Subtitulo>
          <Etiqueta tono={cfg.resultadosPublicos ? "lima" : "real"}>{cfg.resultadosPublicos ? "Públicos" : "Solo equipos"}</Etiqueta>
        </div>
        {esAdmin ? (
          <FormAdmin accion={guardarVisibilidad} enviar="Guardar visibilidad" confirmar="¿Cambiar quién puede ver tablas, calendarios y resultados?">
            <div className="grid gap-3">
              <label className={radio}>
                <input type="radio" name="visibilidad" value="privado" defaultChecked={!cfg.resultadosPublicos} className="mt-1 accent-real" />
                <span><b className="text-marino">Solo equipos con sesión</b><br />El público ve las empresas inscritas y la información general.</span>
              </label>
              <label className={radio}>
                <input type="radio" name="visibilidad" value="publico" defaultChecked={cfg.resultadosPublicos} className="mt-1 accent-real" />
                <span><b className="text-marino">Públicos</b><br />Cualquier visitante ve tablas, calendario, canchas y resultados.</span>
              </label>
            </div>
          </FormAdmin>
        ) : (
          <p className="text-sm">Solo el administrador puede cambiar esta opción.</p>
        )}
      </Tarjeta>
      {cfg.actualizadoPor && <p className="mt-4 text-xs text-texto/80">Último cambio: {cfg.actualizadoPor}.</p>}
    </>
  );
}
