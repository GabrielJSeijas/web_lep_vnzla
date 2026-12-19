import type { Metadata } from "next";
import Link from "next/link";
import { FormAdmin } from "@/components/admin/FormAdmin";
import { PH } from "@/lib/placeholders";
import { Texto } from "@/components/formularios/campos";
import { iniciarSesion } from "@/server/actions/admin/acceso";

export const metadata: Metadata = { title: "Acceso para equipos" };

export default function EntrarEquipo() {
  return (
    <main className="grid min-h-dvh place-items-center bg-marino px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl bg-blanco p-6 shadow-[0_10px_40px_rgb(0_0_0/0.25)]">
        {/* TODO(copy): confirmar con Andrea/Tony */}
        <h1 className="mb-1 text-2xl font-extrabold text-marino">Acceso para equipos</h1>
        <p className="mb-5 text-sm text-texto">Entra con el usuario y la clave que te dio la liga.</p>
        <FormAdmin accion={iniciarSesion} enviar="Entrar">
          <Texto etiqueta="Usuario" nombre="usuario" autoComplete="username" autoCapitalize="none" placeholder={PH.usuario} required />
          <Texto etiqueta="Clave" nombre="clave" type="password" autoComplete="current-password" placeholder={PH.clave} required />
        </FormAdmin>
        <p className="mt-5 text-center text-sm">
          <Link href="/" className="font-bold text-real underline underline-offset-2">Volver al inicio</Link>
        </p>
      </div>
    </main>
  );
}
