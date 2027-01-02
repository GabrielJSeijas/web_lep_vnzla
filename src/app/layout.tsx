import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import { ScrollSuaveAnclas } from "@/components/ScrollSuaveAnclas";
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
    <html lang="es-VE" className={montserrat.variable}>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <ScrollSuaveAnclas />
        {children}
      </body>
    </html>
  );
}
