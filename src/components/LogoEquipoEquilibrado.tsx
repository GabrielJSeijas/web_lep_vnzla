// Contenedor ópticamente equilibrado para logos de equipos con proporciones
// mixtas (horizontales y verticales/cuadrados). Usa caja fija con fondo blanco,
// padding interno uniforme y `object-contain` para que ningún logo se recorte,
// se deforme ni se sienta visualmente más pesado que otro.

function inicialesDe(nombre: string): string {
  const p = nombre.trim().split(/\s+/).filter(Boolean);
  if (p.length >= 2) return `${p[0]![0] ?? ""}${p[1]![0] ?? ""}`.toUpperCase();
  return nombre.slice(0, 2).toUpperCase();
}

const TAMANOS = {
  sm: "h-9 w-14 p-1",
  md: "h-12 w-20 p-1.5",
  lg: "h-11 w-24 p-1.5",
  cancha: "h-12 w-full max-w-[96px] p-1.5",
} as const;

const TAMANOS_SIN_BORDE = {
  sm: "h-9 w-14 p-0",
  md: "h-12 w-20 p-0.5",
  lg: "h-11 w-24 p-0.5",
  cancha: "h-12 w-full max-w-[96px] p-0.5",
} as const;

export function LogoEquipoEquilibrado({
  nombre,
  logoUrl,
  tamano = "lg",
  destacado = false,
  sinBorde = false,
  className = "",
}: {
  nombre: string;
  logoUrl: string | null;
  tamano?: keyof typeof TAMANOS;
  destacado?: boolean;
  sinBorde?: boolean;
  className?: string;
}) {
  const paddingClase = sinBorde ? TAMANOS_SIN_BORDE[tamano] : TAMANOS[tamano];
  return (
    <span
      title={nombre}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white ${
        sinBorde && !destacado ? "border border-transparent" : "border"
      } ${paddingClase} ${className}`}
      style={{
        borderColor: destacado
          ? "var(--lep-navy, #0f2147)"
          : sinBorde
            ? "transparent"
            : "var(--lep-border, #e2e8f0)",
        boxShadow: destacado ? "0 0 0 1px var(--lep-navy, #0f2147)" : undefined,
      }}
    >
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={nombre}
          className="h-full w-full object-contain"
          loading="lazy"
        />
      ) : (
        <span
          className="inline-flex h-full w-full items-center justify-center rounded text-[11px] font-black text-white"
          style={{ background: "var(--lep-navy, #0f2147)" }}
        >
          {inicialesDe(nombre)}
        </span>
      )}
    </span>
  );
}
