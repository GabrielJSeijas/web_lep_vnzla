import Image from "next/image";
import Link from "next/link";
import type { Situacion } from "@/lib/formato";
import { EtiquetaSituacion } from "./EtiquetaSituacion";

export function TarjetaEstado({
  href,
  estado,
  ciudad,
  fechas,
  situacion,
  fotoUrl,
}: {
  href: string;
  estado: string;
  ciudad: string;
  fechas: string;
  situacion: Situacion;
  fotoUrl?: string | null;
}) {
  return (
    <Link
      href={href}
      className="block overflow-hidden rounded-2xl bg-blanco shadow-[0_8px_30px_rgb(22_41_110/0.1)] transition hover:-translate-y-1"
    >
      <div className="fondo-foto relative h-36">
        {fotoUrl && (
          <Image src={fotoUrl} alt="" fill sizes="(min-width: 1024px) 380px, 100vw" className="object-cover" />
        )}
      </div>
      <div className="flex flex-col items-start gap-2 p-5">
        <h3 className="text-xl font-extrabold uppercase">{estado}</h3>
        <p className="text-[15px] text-texto">
          {ciudad} · {fechas}
        </p>
        <EtiquetaSituacion situacion={situacion} />
      </div>
    </Link>
  );
}
