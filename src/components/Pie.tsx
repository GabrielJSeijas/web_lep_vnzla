import Link from "next/link";
import { NAVEGACION, RIF } from "@/lib/constantes";
import {
  CORREO,
  INSTAGRAM_URL,
  INSTAGRAM_USUARIO,
  TELEFONO,
  WHATSAPP_URL,
} from "@/lib/contacto";
import { Boton } from "./Boton";
import { Logo } from "./Logo";

// Dos columnas como en el mockup: se reparten alternando.
const enlaces = [...NAVEGACION, { href: "/#como-funciona", texto: "Cómo funciona" }, { href: "/equipo/login", texto: "Acceso equipos" }];
const columnas = [0, 1].map((c) => enlaces.filter((_, i) => i % 2 === c));

export function Pie() {
  return (
    <footer className="bg-pie text-blanco/70">
      <div className="contenedor pt-16 pb-12">
        <div className="grid gap-12 lg:grid-cols-[1fr_587px]">
          <div className="flex flex-col items-start gap-3 text-[15px]">
            <Logo className="mb-4 h-[54px] w-auto" />
            <p className="font-bold text-blanco">Liga Empresarial de Pádel de Venezuela</p>
            <p>Avalada por la Federación Venezolana de Pádel</p>
            <p>
              <a href={`mailto:${CORREO}`} className="hover:text-blanco">{CORREO}</a>
              {" · "}
              <a href={`tel:+58${TELEFONO.replace(/\D/g, "").slice(1)}`} className="hover:text-blanco">{TELEFONO}</a>
            </p>
            <p>
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="hover:text-blanco">
                Síguenos en Instagram: {INSTAGRAM_USUARIO}
              </a>
            </p>
            <Boton href={WHATSAPP_URL} className="mt-4">Escríbenos por WhatsApp</Boton>
          </div>

          <nav aria-label="Secciones" className="grid grid-cols-2 content-start gap-x-8 text-[15px]">
            {columnas.map((col, i) => (
              <ul key={i} className="flex flex-col gap-3">
                {col.map((e) => (
                  <li key={e.href}>
                    <Link href={e.href} className="hover:text-blanco">{e.texto}</Link>
                  </li>
                ))}
              </ul>
            ))}
          </nav>
        </div>

        <p className="mt-12 text-right text-xs text-blanco/50">RIF: {RIF}</p>
      </div>
    </footer>
  );
}
