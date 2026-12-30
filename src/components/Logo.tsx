import Image from "next/image";

/**
 * `color`: logo oficial vectorizado (letras blancas, puntos verdes y rayas amarilla, azul y roja) con fondo transparente, para fondos azules.
 * TODO(asset): logo definitivo de la LEP con los tres colores (D-12). Si no se lee bien contra
 * el banner azul, poner en true: lo envuelve en un recuadro blanco. Quitarlo es cambiar esta línea.
 */
export const LOGO_CON_RECUADRO = false;

export function Logo({
  color = "blanco",
  className = "h-[46px] w-auto",
}: {
  color?: "blanco" | "marino" | "color";
  className?: string;
}) {
  const [width, height] = color === "blanco" ? [157, 110] : color === "color" ? [293, 400] : [225, 158];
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

/**
 * Slot compacto reservado para el encabezado de la sidebar del panel /admin (W-02).
 * TODO(asset): reemplazar por la versión definitiva del logo oficial LEP cuando se guarde.
 */
export function LogoPanelPlaceholder({
  compacto = false,
}: {
  compacto?: boolean;
}) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-[8px] font-black tracking-tight select-none ${
        compacto ? "h-[34px] w-[34px] text-[12px]" : "h-[30px] w-[30px] text-[12px]"
      }`}
      style={{
        background: "var(--lep-lime, #c4f200)",
        color: "var(--lep-navy, #0f2147)",
      }}
      aria-label="LEP Panel"
    >
      LEP
    </div>
  );
}