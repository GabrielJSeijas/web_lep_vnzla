import { FormAdmin } from "@/components/admin/FormAdmin";
import { PH } from "@/lib/placeholders";
import { StatusBadge, Subtitulo, Tarjeta, Titulo } from "@/components/admin/ui";
import { AccionDirecta } from "@/components/admin/globales/Acciones";
import { Pestanas } from "@/components/admin/globales/Pestanas";
import { Lista, Texto } from "@/components/formularios/campos";
import { NIVELES_PATROCINIO } from "@/lib/constantes";
import { alternarCarrusel, crearEmpresa, guardarPatrocinante, quitarPatrocinante } from "@/server/actions/admin/patrocinio";
import { requirePanel } from "@/server/auth/guardas";
import { listarEdiciones, listarEmpresas, listarPatrocinantes } from "@/server/queries/admin/panel";

export const metadata = { title: "Patrocinantes y logos" };

export default async function Patrocinantes({ searchParams }: PageProps<"/admin/patrocinio">) {
  await requirePanel(["ADMIN"]);
  const q = await searchParams;
  const tab = (Array.isArray(q.tab) ? q.tab[0] : q.tab) === "empresas" ? "empresas" : "patrocinantes";
  const [patrocinantes, empresas, ediciones] = await Promise.all([listarPatrocinantes(), listarEmpresas(), listarEdiciones()]);
  const opcionesEmpresa = empresas.map((e) => ({ valor: String(e.id), etiqueta: e.marca || e.nombre }));

  const camposEmpresa = (
    <div className="grid gap-4 sm:grid-cols-2">
      <Texto etiqueta="Nombre" nombre="nombre" placeholder={PH.nombreEmpresa} />
      <Texto etiqueta="Marca" nombre="marca" placeholder={PH.marca} />
      <Texto etiqueta="Sector" nombre="sector" placeholder={PH.sector} />
      <Texto etiqueta="Logo (URL o ruta en /public)" nombre="logoUrl" placeholder={PH.logo} />
    </div>
  );

  const campos = (p?: (typeof patrocinantes)[number]) => (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Lista etiqueta="Empresa" nombre="empresaId" vacio="Elige la empresa" opciones={opcionesEmpresa} defaultValue={p ? String(p.empresaId) : ""} />
        <Lista etiqueta="Nivel" nombre="nivel" vacio="Elige el nivel" opciones={[...NIVELES_PATROCINIO]} defaultValue={p?.nivel ?? ""} />
        {/* TODO Vercel Blob: subir el archivo del logo. Hoy: URL o ruta en /public. */}
        <Texto etiqueta="Logo (URL o ruta en /public)" nombre="logoUrl" defaultValue={p?.logoUrl ?? ""} placeholder={PH.logo} ayuda="Vacío: se usa el logo de la empresa." />
        <Texto etiqueta="Orden" nombre="orden" filtro="entero" maxLength={3} placeholder={PH.orden} defaultValue={p?.orden ?? 0} />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">Ediciones contratadas</legend>
        <div className="flex flex-wrap gap-2">
          {ediciones.map((e) => (
            <label key={e.id} className="flex min-h-11 items-center gap-2 rounded-lg border border-marino/15 px-3 text-sm font-semibold has-checked:border-real has-checked:bg-gris">
              <input type="checkbox" name="ediciones" value={e.id} defaultChecked={p?.ediciones.some((x) => x.edicionId === e.id)} className="accent-real" />
              {e.ciudad} · {e.numero}.ª
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );

  const Logo = ({ url, nombre }: { url: string | null; nombre: string }) => (
    <span className="grid h-14 w-24 shrink-0 place-items-center overflow-hidden rounded-lg border border-dashed border-[var(--lep-border-strong)] bg-[var(--lep-surface-muted)] p-1">
      {url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt={`Logo de ${nombre}`} className="max-h-full max-w-full object-contain" />
      ) : <span className="text-[10px] font-extrabold tracking-wide text-[var(--lep-text-soft)]">SIN LOGO</span>}
    </span>
  );

  return (
    <div className="mx-auto max-w-[1160px]">
      <Titulo sub="Sin cifras: el patrocinio no se publica con precios.">Patrocinantes y empresas</Titulo>
      <Pestanas
        etiqueta="Patrocinio" activa={tab}
        items={[
          { clave: "patrocinantes", etiqueta: "Patrocinantes", href: "/admin/patrocinio", contador: patrocinantes.length },
          { clave: "empresas", etiqueta: "Empresas participantes", href: "/admin/patrocinio?tab=empresas", contador: empresas.length },
        ]}
      />

      {tab === "patrocinantes" ? (
        <>
          <Tarjeta className="mb-6">
            <details>
              <summary className="min-h-11 cursor-pointer text-lg font-extrabold text-marino">+ Nuevo patrocinante</summary>
              <div className="mt-4 flex flex-col gap-4">
                <FormAdmin accion={guardarPatrocinante.bind(null, 0)} enviar="Agregar patrocinante" limpiar validacion="patrocinante">{campos()}</FormAdmin>
                <details className="rounded-lg border border-[var(--lep-border)] p-3">
                  <summary className="min-h-11 cursor-pointer text-sm font-bold text-marino">¿La empresa no está? + Crear empresa nueva</summary>
                  <div className="mt-3"><FormAdmin accion={crearEmpresa} enviar="Crear empresa" limpiar>{camposEmpresa}</FormAdmin></div>
                </details>
              </div>
            </details>
          </Tarjeta>
          <div className="grid gap-3">
            {patrocinantes.map((p) => (
              <Tarjeta key={p.id}>
                <details>
                  <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-3 text-lg font-extrabold text-marino">
                    <Logo url={p.logoUrl || p.empresa.logoUrl} nombre={p.empresa.marca || p.empresa.nombre} />
                    {p.empresa.marca || p.empresa.nombre}
                    <StatusBadge tono="neutro">{NIVELES_PATROCINIO.find((n) => n.valor === p.nivel)?.etiqueta.replace("Patrocinante ", "").replace("del ", "") ?? p.nivel}</StatusBadge>
                    <span className="text-sm font-semibold text-texto">Orden {p.orden} · {p.ediciones.length} {p.ediciones.length === 1 ? "edición" : "ediciones"}</span>
                  </summary>
                  <div className="mt-4 flex flex-col gap-4">
                    <FormAdmin accion={guardarPatrocinante.bind(null, p.id)} validacion="patrocinante">{campos(p)}</FormAdmin>
                    <div>
                      <AccionDirecta
                        estilo="peligro" accion={quitarPatrocinante} args={[p.id]} okMensaje="Patrocinante quitado."
                        confirmar={{ titulo: `Quitar a ${p.empresa.marca || p.empresa.nombre}`, descripcion: "Deja de aparecer como patrocinante. La empresa se conserva.", textoConfirmar: "Quitar patrocinante", riesgo: true }}
                      >Quitar patrocinante</AccionDirecta>
                    </div>
                  </div>
                </details>
              </Tarjeta>
            ))}
          </div>
        </>
      ) : (
        <>
          <Tarjeta className="mb-6">
            <details>
              <summary className="min-h-11 cursor-pointer text-lg font-extrabold text-marino">+ Nueva empresa</summary>
              <div className="mt-4"><FormAdmin accion={crearEmpresa} enviar="Crear empresa" limpiar>{camposEmpresa}</FormAdmin></div>
            </details>
          </Tarjeta>
          <Tarjeta>
            <Subtitulo>«Empresas que ya jugaron» en la portada</Subtitulo>
            <ul className="divide-y divide-gris">
              {empresas.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <span className="flex items-center gap-3 font-semibold"><Logo url={e.logoUrl} nombre={e.marca || e.nombre} />{e.marca || e.nombre}</span>
                  <AccionDirecta
                    estilo={e.mostrarEnCarrusel ? "lima" : "contorno"} accion={alternarCarrusel} args={[e.id]}
                  >Carrusel público: {e.mostrarEnCarrusel ? "ON" : "OFF"}</AccionDirecta>
                </li>
              ))}
            </ul>
          </Tarjeta>
        </>
      )}
    </div>
  );
}
