import { BotonAccion } from "@/components/admin/FormAdmin";
import { Etiqueta, Tarjeta, Titulo, Vacio } from "@/components/admin/ui";
import { moderarBolsa } from "@/server/actions/admin/bolsa";
import { requirePanel } from "@/server/auth/guardas";
import { bolsaParaModerar } from "@/server/queries/admin/panel";

export const metadata = { title: "Bolsa" };

export default async function Bolsa() {
  await requirePanel();
  const filas = await bolsaParaModerar();
  return (
    <>
      <Titulo sub="Nada se publica hasta que lo apruebas. Las publicaciones caducan solas.">Bolsa de jugadores</Titulo>
      {filas.length === 0 ? <Vacio>No hay publicaciones vigentes.</Vacio> : (
        <div className="grid gap-3">
          {filas.map((b) => (
            <Tarjeta key={b.id} className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Etiqueta tono={b.aprobada ? "lima" : "real"}>{b.aprobada ? "Publicada" : "Por revisar"}</Etiqueta>
                <Etiqueta>{b.tipo === "BUSCO_EQUIPO" ? "Busca equipo" : "Busca jugador"}</Etiqueta>
                <span className="text-sm">{b.estado.nombre}, {b.ciudad} · {b.categoria.nombre} · {b.posicion ?? "—"}</span>
              </div>
              <p className="font-extrabold text-marino">{b.nombre}</p>
              {b.nota && <p className="text-sm">{b.nota}</p>}
              <p className="text-sm"><b>Contacto (se publica):</b> {b.contacto}</p>
              <p className="text-xs text-texto/80">Caduca el {new Intl.DateTimeFormat("es-VE", { dateStyle: "medium", timeZone: "America/Caracas" }).format(b.caducaEn)}</p>
              <div className="flex flex-wrap gap-2">
                {b.aprobada ? (
                  <BotonAccion accion={moderarBolsa.bind(null, b.id, "despublicar")} variante="peligro" confirmar="¿Despublicar esta publicación?">Despublicar</BotonAccion>
                ) : (
                  <>
                    <BotonAccion accion={moderarBolsa.bind(null, b.id, "aprobar")} variante="principal">Aprobar</BotonAccion>
                    <BotonAccion accion={moderarBolsa.bind(null, b.id, "rechazar")} variante="peligro" confirmar="¿Rechazar esta publicación?">Rechazar</BotonAccion>
                  </>
                )}
              </div>
            </Tarjeta>
          ))}
        </div>
      )}
    </>
  );
}
