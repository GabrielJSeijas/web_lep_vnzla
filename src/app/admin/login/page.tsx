import type { Metadata } from "next";
import { FormAdmin } from "@/components/admin/FormAdmin";
import { PH } from "@/lib/placeholders";
import { Texto } from "@/components/formularios/campos";
import { iniciarSesion } from "@/server/actions/admin/acceso";

export const metadata: Metadata = { title: "Entrar" };

export default async function Entrar({ searchParams }: PageProps<"/admin/login">) {
  const { permiso } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center bg-marino px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl bg-blanco p-6 shadow-[0_10px_40px_rgb(0_0_0/0.25)]">
        <h1 className="mb-1 text-2xl font-extrabold text-marino">Panel de la liga</h1>
        <p className="mb-5 text-sm text-texto">Entra con tu usuario y tu clave.</p>
        {permiso && (
          <p role="alert" className="mb-4 rounded-lg bg-error/10 p-3 text-sm font-semibold text-error">
            Tu cuenta no tiene permiso para esta sección.
          </p>
        )}
        <FormAdmin accion={iniciarSesion} enviar="Entrar">
          <Texto etiqueta="Usuario" nombre="usuario" autoComplete="username" autoCapitalize="none" placeholder={PH.usuario} required />
          <Texto etiqueta="Clave" nombre="clave" type="password" autoComplete="current-password" placeholder={PH.clave} required />
        </FormAdmin>
      </div>
    </main>
  );
}
