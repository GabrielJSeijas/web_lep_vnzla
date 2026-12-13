import type { ReactNode } from "react";
import { FotoFondo } from "./FotoFondo";

/** Cabecera de página interior: foto con velo y titular. */
export function Encabezado({
  antetitulo,
  titulo,
  subtitulo,
  foto,
  nivel: Titulo = "h1",
  preload = false,
  children,
}: {
  antetitulo?: string;
  titulo: string;
  subtitulo?: string;
  foto?: string | null;
  nivel?: "h1" | "h2";
  preload?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="relative isolate flex min-h-[353px] items-center text-blanco">
      <FotoFondo src={foto} preload={preload} />
      <div className="contenedor-estado py-16">
        {antetitulo && <p className="t-antetitulo text-lima">{antetitulo}</p>}
        <Titulo className="t-titular mt-4">{titulo}</Titulo>
        {subtitulo && <p className="t-subtitulo mt-4 text-blanco/85">{subtitulo}</p>}
        {children && <div className="mt-6">{children}</div>}
      </div>
    </header>
  );
}
