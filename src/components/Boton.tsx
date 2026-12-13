import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const base =
  "t-boton inline-flex min-h-13 items-center justify-center rounded-lg border-2 px-8 text-center transition";

const variantes = {
  /** Principal: fondo lima. Uno por sección. */
  principal: "border-lima bg-lima text-marino hover:brightness-95",
  /** Secundario sobre azul o foto. */
  secundario: "border-blanco text-blanco hover:bg-blanco/10",
  /** Secundario sobre fondo claro (bolsa). */
  contorno: "border-marino text-marino hover:bg-marino/5",
  /** Sobre la franja lima. */
  marino: "border-marino bg-marino text-blanco hover:bg-real",
} as const;

type Props = {
  variante?: keyof typeof variantes;
  className?: string;
  children: ReactNode;
} & (
  | ({ href: string } & Omit<ComponentProps<"a">, "href">)
  | ({ href?: undefined } & ComponentProps<"button">)
);

export function Boton({ variante = "principal", className = "", ...props }: Props) {
  const clases = `${base} ${variantes[variante]} ${className}`;
  if (props.href === undefined) {
    return <button type="button" {...props} className={clases} />;
  }
  const { href, ...resto } = props;
  if (href.startsWith("http")) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...resto} className={clases} />
    );
  }
  return <Link href={href} {...resto} className={clases} />;
}
