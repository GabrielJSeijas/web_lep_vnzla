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

export function LogoEquipoEquilibrado({
  nombre,
  logoUrl,
  tamano = "lg",
  destacado = false,
  className = "",
}: {
  nombre: string;
  logoUrl: string | null;
  tamano?: keyof typeof TAMANOS;
  destacado?: boolean;
  className?: string;
}) {
  return (
    <span
      title={nombre}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-white ${TAMANOS[tamano]} ${className}`}
      style={{
        borderColor: destacado ? "#10b981" : "var(--lep-border, #e2e8f0)",
        boxShadow: destacado ? "0 0 0 1px #10b981" : undefined,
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
          style={{ background: destacado ? "#047857" : "var(--lep-navy, #0f2147)" }}
        >
          {inicialesDe(nombre)}
        </span>
      )}
    </span>
  );
}
