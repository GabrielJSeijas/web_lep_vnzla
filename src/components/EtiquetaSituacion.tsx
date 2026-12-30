import { etiquetaSituacion, type Situacion } from "@/lib/formato";

const variantes: Record<Situacion, string> = {
  INSCRIPCIONES_ABIERTAS: "bg-lima text-marino",
  INSCRIPCIONES_CERRADAS: "bg-gris text-texto",
  PROXIMAMENTE: "bg-real text-blanco",
  EN_JUEGO: "bg-marino text-blanco ring-1 ring-blanco/60",
  FINALIZADA: "bg-gris text-texto",
};

export function EtiquetaSituacion({ situacion }: { situacion: Situacion }) {
  return (
    <span
      className={`inline-block rounded-full px-4 py-2 text-xs font-bold tracking-[2px] uppercase ${variantes[situacion]}`}
    >
      {etiquetaSituacion(situacion)}
    </span>
  );
}
