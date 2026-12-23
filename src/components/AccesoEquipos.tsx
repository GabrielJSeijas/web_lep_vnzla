import { Boton } from "./Boton";

/** Llamado a iniciar sesión como equipo. TODO(copy): confirmar con Andrea/Tony */
export function AccesoEquipos({ banda = false }: { banda?: boolean }) {
  const cuerpo = (
    <>
      <p className="t-subtitulo font-extrabold">¿Juegas con un equipo inscrito?</p>
      <p className="t-texto mx-auto mt-2">Entra con la clave de tu equipo y revisa tabla, calendario, canchas y marcadores.</p>
      <Boton href="/equipo/login" className="mt-5">Acceso para equipos</Boton>
    </>
  );
  if (!banda) return <div className="rounded-2xl bg-marino p-8 text-center text-blanco">{cuerpo}</div>;
  return (
    <section className="bg-marino py-12 text-center text-blanco">
      <div className="contenedor">{cuerpo}</div>
    </section>
  );
}
