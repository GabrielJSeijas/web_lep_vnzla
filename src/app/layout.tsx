import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import { BarraSuperior } from "@/components/BarraSuperior";
import { Pie } from "@/components/Pie";
import "./globals.css";

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: ["400", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  title: {
    default: "LEP · Liga Empresarial de Pádel de Venezuela",
    template: "%s · LEP Venezuela",
  },
  description:
    "La liga empresarial de pádel de Venezuela, avalada por la Federación Venezolana de Pádel. Inscribe a tu equipo en la temporada 2027.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-VE" className={montserrat.variable} data-scroll-behavior="smooth">
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <BarraSuperior />
        <main className="flex-1">{children}</main>
        <Pie />
      </body>
    </html>
  );
}
