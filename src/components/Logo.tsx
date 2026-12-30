import Image from "next/image";

/**
 * `color`: logo oficial vectorizado (letras blancas y rayas amarilla, azul y roja, sin la raqueta) con fondo transparente, para fondos azules.
 * TODO(asset): logo definitivo de la LEP con los tres colores (D-12). Si no se lee bien contra
 * el banner azul, poner en true: lo envuelve en un recuadro blanco. Quitarlo es cambiar esta línea.
 */
export const LOGO_CON_RECUADRO = false;

export function Logo({
  color = "color",
  className = "h-[46px] w-auto",
}: {
  color?: "blanco" | "marino" | "color";
  className?: string;
}) {
  const [width, height] = color === "blanco" ? [157, 110] : color === "color" ? [432, 300] : [225, 158];
  const imagen = (
    <Image
      src={`/brand/logo-lep-${color}.png`}
      alt="LEP, Liga Empresarial de Pádel de Venezuela"
      width={width}
      height={height}
      className={className}
    />
  );
  if (!LOGO_CON_RECUADRO) return imagen;
  return <span className="inline-block rounded-lg bg-blanco p-1.5">{imagen}</span>;
}

/** Logo del encabezado de la barra lateral del panel /admin: el oficial con los tres colores. */
export function LogoPanelPlaceholder({
  compacto = false,
}: {
  compacto?: boolean;
}) {
  return (
    <Image
      src="/brand/logo-lep-color.png"
      alt="LEP Panel"
      width={432}
      height={300}
      className={compacto ? "h-[34px] w-auto shrink-0" : "h-[36px] w-auto shrink-0"}
    />
  );
}
