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