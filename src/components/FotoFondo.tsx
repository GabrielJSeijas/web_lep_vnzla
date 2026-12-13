import Image from "next/image";

/**
 * Capas de una pantalla con foto: fondo provisional, foto a sangre y velo azul
 * en degradado. Sin `src` queda el fondo marino.
 */
export function FotoFondo({
  src,
  preload = false,
}: {
  src?: string | null;
  preload?: boolean;
}) {
  return (
    <div aria-hidden className="fondo-foto absolute inset-0 -z-10">
      {src && (
        <Image
          src={src}
          alt=""
          fill
          sizes="100vw"
          className="object-cover"
          preload={preload}
          fetchPriority={preload ? "high" : undefined}
        />
      )}
      <div className="velo absolute inset-0" />
    </div>
  );
}
