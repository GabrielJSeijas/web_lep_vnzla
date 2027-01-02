export function MiniLogoEmpresa({
  url,
  nombre,
  grande,
}: {
  url: string | null;
  nombre: string;
  grande?: boolean;
}) {
  const caja = grande ? "size-12" : "h-11 w-20";
  const marco = url ? "border-transparent p-0.5" : "border-dashed border-[var(--lep-border)] p-1";
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-md border bg-white ${caja} ${marco}`}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`Logo de ${nombre}`} className="h-full w-full object-contain" />
      ) : (
        <span className="text-center text-[9px] leading-tight font-extrabold text-[var(--lep-text-soft)]">
          SIN LOGO
        </span>
      )}
    </span>
  );
}
