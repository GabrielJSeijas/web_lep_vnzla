import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaLogin } from "@/components/auth/PantallaLogin";
import { PH } from "@/lib/placeholders";
import { iniciarSesion } from "@/server/actions/admin/acceso";

export const metadata: Metadata = { title: "Entrar" };

export default function Entrar({ searchParams }: PageProps<"/admin/login">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#071026]" />}>
      <EntrarContenido searchParams={searchParams} />
    </Suspense>
  );
}

async function EntrarContenido({
  searchParams,
}: {
  searchParams: PageProps<"/admin/login">["searchParams"];
}) {
  const { permiso } = await searchParams;
  return (
    <PantallaLogin
      accion={iniciarSesion}
      variante="interno"
      etiquetaPanel="Uso interno"
      tituloPanel="Panel de la liga"
      descripcionPanel="Gestión operativa de paradas, armado de torneos, canchas, carga de resultados e historial de auditoría."
      puntosPanel={[
        "Preinscripciones, equipos y bolsa",
        "Armado de grupos, horarios y canchas",
        "Carga de series e historial inmutable",
      ]}
      antetituloForm="Mesa y administración"
      tituloForm="Inicia sesión"
      descripcionForm="Entra con tu usuario y clave interna."
      placeholderUsuario={PH.usuario}
      placeholderClave={PH.clave}
      alertaSuperior={
        permiso ? "Tu cuenta no tiene permiso para esta sección." : undefined
      }
      mostrarVolverInicio
    />
  );
}
