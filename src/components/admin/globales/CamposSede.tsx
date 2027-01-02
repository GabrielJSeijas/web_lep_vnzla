import { Lista, Texto } from "@/components/formularios/campos";
import { PH } from "@/lib/placeholders";
import type { SedeVista } from "./PanelSedes";

export type OpcionEstado = { valor: string; etiqueta: string };

const ESTACIONAMIENTO = [
  { valor: "Sí", etiqueta: "Sí" },
  { valor: "No", etiqueta: "No" },
];

export function CamposSede({
  s,
  opcionesEstado,
}: {
  s?: SedeVista;
  opcionesEstado: OpcionEstado[];
}) {
  const opcionesEst = ESTACIONAMIENTO.concat(
    s?.estacionamiento && !ESTACIONAMIENTO.some((o) => o.valor === s.estacionamiento)
      ? [{ valor: s.estacionamiento, etiqueta: s.estacionamiento }]
      : [],
  );

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface-muted)]/45 p-4">
        <legend className="px-1 text-xs font-extrabold tracking-wide text-[var(--lep-navy)] uppercase">
          1. Identidad y ubicación
        </legend>
        <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {s && s.edicionesCount > 0 ? (
            <div className="flex flex-col gap-1 text-sm font-semibold">
              <span>Estado</span>
              <input type="hidden" name="estadoId" value={String(s.estadoId)} />
              <div className="flex min-h-11 items-center rounded-lg border border-[var(--lep-border)] bg-[var(--lep-surface-muted)] px-3 text-sm font-semibold text-[var(--lep-text)]">
                {s.estadoNombre}
              </div>
              <span className="text-xs font-normal text-[var(--lep-text-muted)]">
                Tiene {s.edicionesCount} {s.edicionesCount === 1 ? "parada asignada" : "paradas asignadas"}. Reasígnalas en Ediciones para cambiar el estado.
              </span>
            </div>
          ) : (
            <Lista
              etiqueta="Estado"
              nombre="estadoId"
              vacio="Elige el estado"
              opciones={opcionesEstado}
              defaultValue={s ? String(s.estadoId) : ""}
            />
          )}
          <Texto etiqueta="Nombre del club" nombre="nombre" placeholder={PH.club} defaultValue={s?.nombre} />
          <Texto etiqueta="Ciudad" nombre="ciudad" placeholder={PH.ciudad} defaultValue={s?.ciudad} />
          <Texto etiqueta="Dirección" nombre="direccion" placeholder={PH.direccion} defaultValue={s?.direccion ?? ""} />
          {!s && (
            <label className="flex flex-col gap-1 text-sm font-semibold sm:col-span-2">
              Logo de la sede (opcional)
              <input
                type="file"
                name="logo"
                accept="image/png,image/jpeg,image/webp"
                className="min-h-11 rounded-lg border border-[var(--lep-border-strong)] bg-white p-2 text-sm"
              />
              <span className="text-xs font-normal text-[var(--lep-text-muted)]">
                PNG, JPG o WebP (máx. 5 MB). Si falla otro campo al guardar, verifica que el logo siga seleccionado antes de reenviar.
              </span>
            </label>
          )}
        </div>
      </fieldset>

      <fieldset className="rounded-xl border border-[var(--lep-border)] bg-[var(--lep-surface-muted)]/45 p-4">
        <legend className="px-1 text-xs font-extrabold tracking-wide text-[var(--lep-navy)] uppercase">
          2. Operación y enlaces
        </legend>
        <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {s?.tieneEnJuego ? (
            <div className="flex flex-col gap-1 text-sm font-semibold">
              <span>Canchas disponibles</span>
              <input type="hidden" name="canchas" value={s.canchas ?? ""} />
              <div className="flex min-h-11 items-center rounded-lg border border-[var(--lep-border)] bg-[var(--lep-surface-muted)] px-3 text-sm font-semibold text-[var(--lep-text)]">
                {s.canchas ?? "Sin confirmar"}
              </div>
              <span className="text-xs font-normal text-[var(--lep-text-muted)]">
                Aún no puedes actualizar las canchas de esta sede, hay un torneo en juego.
              </span>
            </div>
          ) : (
            <Texto
              etiqueta="Canchas disponibles"
              nombre="canchas"
              filtro="entero"
              maxLength={2}
              placeholder={PH.canchas}
              defaultValue={s?.canchas ?? ""}
              ayuda="Cantidad de canchas que se usará cuando armes el torneo en esta sede."
            />
          )}
          <Lista
            etiqueta="Estacionamiento"
            nombre="estacionamiento"
            vacio="Sin confirmar"
            opciones={opcionesEst}
            defaultValue={s?.estacionamiento ?? ""}
          />
          <Texto etiqueta="Contacto" nombre="contacto" placeholder={PH.contactoSede} defaultValue={s?.contacto ?? ""} />
          <Texto
            etiqueta="Sitio web o Instagram"
            nombre="url"
            type="url"
            placeholder={PH.url}
            defaultValue={s?.url ?? ""}
            ayuda="Dirección completa, con https://"
          />
          <div className="sm:col-span-2">
            <Texto
              etiqueta="Enlace de Google Maps (opcional)"
              nombre="mapaUrl"
              type="url"
              placeholder={PH.mapaUrl}
              defaultValue={s?.mapaUrl ?? ""}
              ayuda="Si lo llenas, aparecerá el botón «Abrir en Google Maps» en la página del estado. Si queda vacío, no se muestra."
            />
          </div>
        </div>
      </fieldset>
    </div>
  );
}
