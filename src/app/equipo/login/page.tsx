import type { Metadata } from "next";
import { PantallaLogin } from "@/components/auth/PantallaLogin";
import { PH } from "@/lib/placeholders";
import { iniciarSesion } from "@/server/actions/admin/acceso";

export const metadata: Metadata = { title: "Acceso para equipos" };

export default function EntrarEquipo() {
  return (
    <PantallaLogin
      accion={iniciarSesion}
      variante="equipo"
      etiquetaPanel="Portal de equipos"
      tituloPanel="Tu torneo en tiempo real"
      descripcionPanel="Consulta tu próximo rival, cancha asignada, marcadores por duelo y la tabla de posiciones actualizada al instante."
      puntosPanel={[
        "Próximo encuentro y cancha al entrar",
        "Detalle de duelos, sets y alineaciones",
        "Tablas de grupos y fixture de rivales",
      ]}
      antetituloForm="Acceso equipos"
      tituloForm="Inicia sesión"
      descripcionForm="Entra con el usuario y la clave que te entregó la liga."
      placeholderUsuario={PH.usuario}
      placeholderClave={PH.clave}
      ayudaInferior="¿Olvidaste tu clave? Pídela al administrador de tu parada."
      mostrarVolverInicio
    />
  );
}
