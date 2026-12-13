import Image from "next/image";

export function Logo({
  color = "blanco",
  className = "h-[46px] w-auto",
}: {
  color?: "blanco" | "marino";
  className?: string;
}) {
  const [width, height] = color === "blanco" ? [157, 110] : [225, 158];
  return (
    <Image
      src={`/brand/logo-lep-${color}.png`}
      alt="LEP, Liga Empresarial de Pádel de Venezuela"
      width={width}
      height={height}
      className={className}
    />
  );
}
