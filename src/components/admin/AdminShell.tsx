"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from "react";
import type { SituacionEdicion } from "@prisma/client";
import { cerrarSesion } from "@/server/actions/admin/acceso";
import { cambiarFaseEdicion } from "@/server/actions/admin/fase2";
import { LogoPanelPlaceholder } from "@/components/Logo";
import {
  COOKIE_PARADA_ACTIVA,
  esRutaGlobal,
  rutaGrupos,
} from "@/lib/admin/rutas";
import { ConfirmDialog } from "./ConfirmDialog";
import { ModalCierreEdicion } from "./ModalCierreEdicion";
import {
  IconoAjustes,
  IconoBolsa,
  IconoJornadas,
  IconoCerrar,
  IconoChevronAbajo,
  IconoChevronDerecha,
  IconoColapsar,
  IconoComercial,
  IconoEdiciones,
  IconoEquipos,
  IconoExpandir,
  IconoHistorial,
  IconoMasPuntos,
  IconoMenu,
  IconoEmpresas,
  IconoPatrocinantes,
  IconoPreinscripciones,
  IconoResumen,
  IconoSedes,
  IconoGrupos,
  IconoSalir,
  IconoTorneo,
  IconoUsuarios,
  type IconoProps,
} from "./Iconos";
import {
  SelectorParada,
  etiquetaFase,
  tonoFase,
  type ParadaResumen,
} from "./SelectorParada";
import { useToast } from "./ToastProvider";
import { EmptyState, ProtectedBanner, StatusBadge } from "./ui";
import { useUnsavedChanges } from "./UnsavedChangesProvider";

export interface BadgesParada {
  preinscripcionesNuevas: number;
  jugadoresPendientes: number;
  bolsaPorRevisar: number;
}

export interface AdminShellProps {
  usuario: string;
  rol: "ADMIN" | "MESA_TECNICA";
  paradas: ParadaResumen[];
  paradaActiva: ParadaResumen | null;
  badges: BadgesParada;
  tieneGrillaOficial: boolean;
  children: ReactNode;
}

interface NavItemDef {
  id: string;
  label: string;
  href: string;
  icono: ComponentType<IconoProps>;
  badge?: number;
  badgeDestacado?: boolean;
  activo: (pathname: string) => boolean;
}

const STORAGE_COLLAPSED = "lep_sb_collapsed";
const collapsedListeners = new Set<() => void>();

function suscribirColapso(callback: () => void) {
  collapsedListeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_COLLAPSED) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    collapsedListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function leerColapso(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_COLLAPSED) === "1";
  } catch {
    return false;
  }
}

function escribirColapso(valor: boolean) {
  try {
    window.localStorage.setItem(STORAGE_COLLAPSED, valor ? "1" : "0");
  } catch {
    /* sin localStorage */
  }
  for (const listener of collapsedListeners) listener();
}

function vistaActualDesdeRuta(pathname: string): string {
  if (pathname === "/admin") return "Resumen";
  if (pathname.startsWith("/admin/preinscripciones")) return "Preinscripciones";
  if (pathname.startsWith("/admin/equipos")) return "Equipos";
  if (pathname.startsWith("/admin/jugadores")) return "Jugadores";
  if (pathname.startsWith("/admin/armar-torneo")) return "Armar torneo";
  if (pathname.startsWith("/admin/jornadas")) return "Jornadas";
  if (pathname.startsWith("/admin/fase2/grupos")) return "Grupos";
  if (pathname.startsWith("/admin/fase2/horarios")) return "Horarios y Resultados";
  if (pathname.startsWith("/admin/fase2/eliminatorias")) return "Eliminatorias";
  if (pathname.startsWith("/admin/resultados")) return "Grupos / Tablas de posiciones";
  if (pathname.startsWith("/admin/fase2")) return "Grupos";
  if (pathname.startsWith("/admin/refuerzos") || pathname.startsWith("/admin/bolsa")) return "Refuerzo de jugadores";
  if (pathname.startsWith("/admin/historial")) return "Historial de auditoría";
  if (pathname.startsWith("/admin/ediciones")) return "Ediciones";
  if (pathname.startsWith("/admin/sedes")) return "Sedes";
  if (pathname.startsWith("/admin/empresas")) return "Empresas";
  if (pathname.startsWith("/admin/carruseles")) return "Carruseles";
  if (pathname.startsWith("/admin/patrocinio")) return "Empresas";
  if (pathname.startsWith("/admin/avisos")) return "Avisos de apertura";
  if (pathname.startsWith("/admin/usuarios")) return "Usuarios y bitácora";
  if (pathname.startsWith("/admin/cifras") || pathname.startsWith("/admin/configuracion")) {
    return "Ajustes del sitio";
  }
  return "Panel";
}

interface TransicionFaseOpt {
  label: string;
  hacia: SituacionEdicion;
  titulo: string;
  descripcion: string;
  riesgo: boolean;
}

function transicionesPermitidas(
  rol: "ADMIN" | "MESA_TECNICA",
  parada: ParadaResumen | null,
): TransicionFaseOpt[] {
  if (!parada) return [];
  if (parada.fase === "PRE_TORNEO" && rol === "ADMIN") {
    return [
      {
        label: "Iniciar parada (En juego)…",
        hacia: "EN_JUEGO",
        titulo: `Iniciar parada: ${parada.ciudad}`,
        descripcion:
          "La parada pasará a fase EN JUEGO para operación deportiva activa. Se registrará un ticket inmutable en Historial.",
        riesgo: false,
      },
    ];
  }
  if (parada.fase === "EN_JUEGO") {
    return [
      {
        label: "Finalizar parada…",
        hacia: "FINALIZADA",
        titulo: `Finalizar parada: ${parada.ciudad}`,
        descripcion:
          "La parada pasará a SOLO LECTURA para Mesa Técnica. Se registrará un ticket inmutable en Historial.",
        riesgo: true,
      },
    ];
  }
  if (parada.fase === "FINALIZADA" && rol === "ADMIN") {
    return [
      {
        label: "Reabrir parada…",
        hacia: "EN_JUEGO",
        titulo: `Reabrir parada: ${parada.ciudad}`,
        descripcion:
          "Reapertura excepcional exclusiva de Administrador. La parada volverá a EN JUEGO y quedará ticket en Historial.",
        riesgo: true,
      },
    ];
  }
  return [];
}

export function AdminShell({
  usuario,
  rol,
  paradas,
  paradaActiva,
  badges,
  tieneGrillaOficial,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const { confirmIfDirty } = useUnsavedChanges();

  const colapsadaPref = useSyncExternalStore(
    suscribirColapso,
    leerColapso,
    () => false,
  );
  const [autoColapso, setAutoColapso] = useState(false);
  const [drawerMovil, setDrawerMovil] = useState(false);
  const [menuFaseAbierto, setMenuFaseAbierto] = useState(false);
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const [transicionPend, setTransicionPend] = useState<TransicionFaseOpt | null>(null);
  const [cambiandoFase, setCambiandoFase] = useState(false);
  const [confirmarSalida, setConfirmarSalida] = useState(false);
  const [saliendo, setSaliendo] = useState(false);

  const esRutaDensa =
    pathname.startsWith("/admin/fase2/horarios") ||
    pathname.startsWith("/admin/fase2/eliminatorias");

  useEffect(() => {
    function evaluarAncho() {
      const w = window.innerWidth;
      if (esRutaDensa && w > 1024 && w <= 1280) {
        setAutoColapso(true);
      } else {
        setAutoColapso(false);
      }
      if (w > 1024) setDrawerMovil(false);
    }
    evaluarAncho();
    window.addEventListener("resize", evaluarAncho);
    return () => window.removeEventListener("resize", evaluarAncho);
  }, [esRutaDensa]);

  const colapsada = colapsadaPref || autoColapso;

  const toggleColapsar = useCallback(() => {
    if (autoColapso) {
      setAutoColapso(false);
      escribirColapso(false);
      return;
    }
    escribirColapso(!colapsadaPref);
  }, [autoColapso, colapsadaPref]);

  const enGlobal = esRutaGlobal(pathname);
  const historialTodas =
    rol === "ADMIN" &&
    pathname.startsWith("/admin/historial") &&
    searchParams.get("parada") === "todas";
  const mostrarAlcanceGlobal = enGlobal || historialTodas;

  const opcionesFase = useMemo(
    () => (mostrarAlcanceGlobal ? [] : transicionesPermitidas(rol, paradaActiva)),
    [mostrarAlcanceGlobal, rol, paradaActiva],
  );

  const soloLecturaFinalizada =
    rol === "MESA_TECNICA" &&
    paradaActiva?.fase === "FINALIZADA" &&
    !enGlobal;

  const itemResumen = useMemo<NavItemDef>(
    () => ({
      id: "resumen",
      label: "Resumen",
      href: "/admin",
      icono: IconoResumen,
      activo: (p) => p === "/admin",
    }),
    [],
  );

  const navPreTorneo = useMemo<NavItemDef[]>(
    () => [
      {
        id: "preinscripciones",
        label: "Preinscripciones",
        href: "/admin/preinscripciones",
        icono: IconoPreinscripciones,
        badge: badges.preinscripcionesNuevas,
        badgeDestacado: true,
        activo: (p) => p.startsWith("/admin/preinscripciones"),
      },
      ...(rol === "ADMIN"
        ? [
            {
              id: "armar-torneo",
              label: "Armar torneo",
              href: "/admin/armar-torneo",
              icono: IconoAjustes,
              activo: (p: string) => p.startsWith("/admin/armar-torneo"),
            } satisfies NavItemDef,
          ]
        : []),
      {
        id: "bolsa",
        label: "Refuerzos",
        href: "/admin/refuerzos",
        icono: IconoBolsa,
        badge: badges.bolsaPorRevisar,
        activo: (p) => p.startsWith("/admin/refuerzos") || p.startsWith("/admin/bolsa"),
      },
    ],
    [badges.preinscripcionesNuevas, badges.bolsaPorRevisar, rol],
  );

  const navParticipantes = useMemo<NavItemDef[]>(
    () => [
      {
        id: "equipos",
        label: "Equipos",
        href: "/admin/equipos",
        icono: IconoEquipos,
        badge: badges.jugadoresPendientes,
        activo: (p) => p.startsWith("/admin/equipos"),
      },
      {
        id: "jugadores",
        label: "Jugadores",
        href: "/admin/jugadores",
        icono: IconoUsuarios,
        activo: (p) => p.startsWith("/admin/jugadores"),
      },
    ],
    [badges.jugadoresPendientes],
  );

  const navCompetencia = useMemo<NavItemDef[]>(
    () => [
      {
        id: "horarios",
        label: "Horarios y Resultados",
        href: "/admin/fase2/horarios",
        icono: IconoEdiciones,
        activo: (p) => p.startsWith("/admin/fase2/horarios"),
      },
      {
        id: "torneo",
        label: "Grupos",
        href: rutaGrupos(),
        icono: IconoGrupos,
        activo: (p) =>
          p.startsWith("/admin/fase2/grupos") ||
          p.startsWith("/admin/resultados"),
      },
      {
        id: "jornadas",
        label: "Jornadas",
        href: "/admin/jornadas",
        icono: IconoJornadas,
        activo: (p) => p.startsWith("/admin/jornadas"),
      },
      {
        id: "eliminatorias",
        label: "Eliminatorias",
        href: "/admin/fase2/eliminatorias",
        icono: IconoTorneo,
        activo: (p) => p.startsWith("/admin/fase2/eliminatorias"),
      },
    ],
    [],
  );

  const itemHistorial = useMemo<NavItemDef>(
    () => ({
      id: "historial",
      label: "Historial",
      href: "/admin/historial",
      icono: IconoHistorial,
      activo: (p) => p.startsWith("/admin/historial"),
    }),
    [],
  );

  const enPreTorneo = useMemo(
    () => navPreTorneo.some((i) => i.activo(pathname)),
    [navPreTorneo, pathname],
  );
  const badgePreTorneo = badges.preinscripcionesNuevas + badges.bolsaPorRevisar;
  const [preTorneoAbierto, setPreTorneoAbierto] = useState<boolean>(enPreTorneo);
  useEffect(() => {
    if (enPreTorneo) setPreTorneoAbierto(true);
  }, [enPreTorneo]);

  const navGlobal = useMemo<NavItemDef[]>(
    () => [
      {
        id: "ediciones",
        label: "Ediciones",
        href: "/admin/ediciones",
        icono: IconoEdiciones,
        activo: (p) => p.startsWith("/admin/ediciones"),
      },
      {
        id: "sedes",
        label: "Sedes",
        href: "/admin/sedes",
        icono: IconoSedes,
        activo: (p) => p.startsWith("/admin/sedes"),
      },
      {
        id: "empresas",
        label: "Empresas",
        href: "/admin/empresas",
        icono: IconoEmpresas,
        activo: (p) => p.startsWith("/admin/empresas") || p.startsWith("/admin/patrocinio"),
      },
      {
        id: "carruseles",
        label: "Carruseles",
        href: "/admin/carruseles",
        icono: IconoPatrocinantes,
        activo: (p) => p.startsWith("/admin/carruseles"),
      },
      {
        id: "comercial",
        label: "Avisos de apertura",
        href: "/admin/avisos",
        icono: IconoComercial,
        activo: (p) => p.startsWith("/admin/avisos"),
      },
      {
        id: "usuarios",
        label: "Usuarios",
        href: "/admin/usuarios",
        icono: IconoUsuarios,
        activo: (p) => p.startsWith("/admin/usuarios"),
      },
      {
        id: "ajustes",
        label: "Ajustes del sitio",
        href: "/admin/cifras",
        icono: IconoAjustes,
        activo: (p) =>
          p.startsWith("/admin/cifras") || p.startsWith("/admin/configuracion"),
      },
    ],
    [],
  );

  const seleccionarParada = useCallback(
    (edicionId: number) => {
      confirmIfDirty(() => {
        document.cookie = `${COOKIE_PARADA_ACTIVA}=${edicionId}; path=/; SameSite=Lax`;
        setDrawerMovil(false);
        if (esRutaGlobal(pathname)) {
          router.push("/admin");
        } else {
          router.push(pathname);
        }
        router.refresh();
      });
    },
    [confirmIfDirty, pathname, router],
  );

  async function confirmarTransicion(motivo: string) {
    if (!transicionPend || !paradaActiva) return;
    setCambiandoFase(true);
    try {
      const res = await cambiarFaseEdicion({
        edicionId: paradaActiva.id,
        hacia: transicionPend.hacia,
        motivo,
      });
      if (res.ok) {
        toast.ok(res.mensaje ?? "Fase de la parada actualizada.");
        setTransicionPend(null);
        router.refresh();
      } else {
        toast.error(res.mensaje ?? "No se pudo cambiar la fase de la parada.");
      }
    } catch {
      toast.error("No se pudo cambiar la fase de la parada.");
    } finally {
      setCambiandoFase(false);
    }
  }

  const vistaLabel = vistaActualDesdeRuta(pathname);
  const etiquetaEdicion = (p: ParadaResumen) => {
    if (!p.numero) return p.ciudad;
    const suf =
      p.numero === 1 ? "1era" : p.numero === 2 ? "2da" : p.numero === 3 ? "3era" : `${p.numero}ta`;
    return `${p.ciudad} ${suf} edición`;
  };
  const breadcrumbRaiz = enGlobal
    ? "Circuito Global"
    : historialTodas
      ? "Todas las paradas"
      : paradaActiva
        ? etiquetaEdicion(paradaActiva)
        : "Panel";
  const rolTexto = rol === "ADMIN" ? "Admin" : "Mesa";
  const rolSub = rol === "ADMIN" ? "Administrador" : "Mesa Técnica";

  function renderNavLink(item: NavItemDef, compacto: boolean) {
    const activo = item.activo(pathname);
    const Icono = item.icono;
    const tieneBadge = (item.badge ?? 0) > 0;

    return (
      <Link
        key={item.id}
        href={item.href}
        onClick={() => setDrawerMovil(false)}
        title={
          compacto
            ? tieneBadge
              ? `${item.label} (${item.badge})`
              : item.label
            : undefined
        }
        className={`group relative mb-0.5 flex items-center rounded-[8px] text-[13px] transition-colors ${compacto
          ? "mx-auto h-10 w-10 justify-center"
          : "justify-between gap-2 px-2.5 py-1.5"
          } ${activo
            ? "bg-white/[0.11] font-bold text-white"
            : "font-medium text-[#cbd5e1] hover:bg-white/[0.06] hover:text-white"
          }`}
        style={
          activo && !compacto
            ? { boxShadow: "inset 3px 0 0 var(--lep-lime, #c4f200)" }
            : undefined
        }
      >
        <span className={`flex min-w-0 items-center ${compacto ? "" : "flex-1 gap-2.5"}`}>
          <Icono
            size={17}
            className={
              activo
                ? "shrink-0 text-[#c4f200]"
                : "shrink-0 opacity-80 group-hover:opacity-100"
            }
          />
          {!compacto && <span className="truncate">{item.label}</span>}
        </span>

        {!compacto && tieneBadge && (
          <span
            className="shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-extrabold leading-none tabular-nums"
            style={
              item.badgeDestacado
                ? {
                  background: "var(--lep-lime, #c4f200)",
                  color: "var(--lep-navy, #0f2147)",
                }
                : {
                  background: "rgba(255,255,255,0.14)",
                  color: "#e2e8f0",
                }
            }
          >
            {item.badge}
          </span>
        )}

        {compacto && tieneBadge && (
          <span
            className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full"
            style={{
              background: item.badgeDestacado
                ? "var(--lep-lime, #c4f200)"
                : "#cbd5e1",
            }}
          />
        )}
      </Link>
    );
  }

  function renderNavParada(compacto: boolean) {
    return (
      <>
        {renderNavLink(itemResumen, compacto)}

        {compacto ? (
          <div className="my-1 border-y border-white/10 py-1">
            {navPreTorneo.map((item) => renderNavLink(item, true))}
          </div>
        ) : (
          <div className="my-1">
            <button
              type="button"
              aria-expanded={preTorneoAbierto}
              onClick={() => setPreTorneoAbierto((v) => !v)}
              className={`flex h-9 w-full cursor-pointer items-center gap-2 rounded-[9px] px-2.5 text-[12.5px] font-bold transition-colors ${
                enPreTorneo && !preTorneoAbierto
                  ? "bg-white/10 text-white"
                  : "text-[#cbd5e1] hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              {preTorneoAbierto ? (
                <IconoChevronAbajo
                  size={14}
                  className="shrink-0 text-[var(--lep-lime,#c4f200)]"
                />
              ) : (
                <IconoChevronDerecha
                  size={14}
                  className="shrink-0 text-[var(--lep-lime,#c4f200)]"
                />
              )}
              <span className="flex-1 truncate text-left">Pre-torneo</span>
              {!preTorneoAbierto && badgePreTorneo > 0 && (
                <span
                  className="rounded-full px-1.5 py-0.5 text-[11px] font-extrabold leading-none"
                  style={
                    badges.preinscripcionesNuevas > 0
                      ? {
                          background: "var(--lep-lime, #c4f200)",
                          color: "var(--lep-navy, #0f2147)",
                        }
                      : {
                          background: "rgba(255,255,255,0.14)",
                          color: "#e2e8f0",
                        }
                  }
                >
                  {badgePreTorneo}
                </span>
              )}
            </button>

            {preTorneoAbierto && (
              <div className="ml-3 mt-0.5 border-l border-white/12 pl-2">
                {navPreTorneo.map((item) => renderNavLink(item, false))}
              </div>
            )}
          </div>
        )}

        <div className="mt-1">
          {navCompetencia.map((item) => renderNavLink(item, compacto))}
        </div>

        <div className="mt-3 border-t border-white/10 pt-2">
          {navParticipantes.map((item) => renderNavLink(item, compacto))}
        </div>

        <div className="mt-3 border-t border-white/10 pt-2">
          {renderNavLink(itemHistorial, compacto)}
        </div>
      </>
    );
  }

  return (
    <div
      className="flex min-h-dvh w-full"
      style={{
        background: "var(--lep-bg, #f5f7fa)",
        color: "var(--lep-text, #0f172a)",
      }}
    >
      {/* Sidebar Desktop (>1024px) */}
      <aside
        className="sticky top-0 z-50 hidden h-dvh shrink-0 flex-col lg:flex"
        style={{
          width: colapsada ? "64px" : "240px",
          background: "var(--lep-navy, #0f2147)",
        }}
      >
        <div
          className={`flex h-[54px] shrink-0 items-center border-b border-white/[0.08] ${colapsada ? "justify-center px-2" : "gap-2.5 px-4"
            }`}
        >
          <LogoPanelPlaceholder compacto={colapsada} />
          {!colapsada && (
            <div className="min-w-0">
              <div className="truncate text-[14px] font-extrabold text-white">
                LEP Panel
              </div>
              <div className="-mt-0.5 truncate text-[11px] text-[#94a3b8]">
                {rolSub}
              </div>
            </div>
          )}
        </div>

        {mostrarAlcanceGlobal ? (
          <div className="border-b border-white/[0.08] px-3 py-2.5">
            {!colapsada ? (
              <div className="flex flex-col gap-1.5 rounded-[8px] border border-white/[0.12] bg-white/[0.06] px-2.5 py-2">
                <span className="text-[9.5px] font-extrabold uppercase tracking-[0.08em] text-[#94a3b8]">
                  Alcance
                </span>
                <span className="text-[12.5px] font-bold text-white">
                  Todo el circuito
                </span>
                {paradaActiva && (
                  <Link
                    href={`/admin/historial?edicion=${paradaActiva.id}`}
                    className="mt-0.5 text-[11px] font-semibold text-[#c4f200] hover:underline"
                  >
                    ← Volver a {paradaActiva.ciudad}
                  </Link>
                )}
              </div>
            ) : (
              <Link
                href={paradaActiva ? `/admin/historial?edicion=${paradaActiva.id}` : "/admin/historial"}
                title="Todo el circuito (volver a la parada)"
                className="mx-auto flex h-9 w-9 items-center justify-center rounded-[8px] border border-white/[0.12] bg-white/[0.06] text-[11px] font-extrabold text-[#c4f200]"
              >
                ALL
              </Link>
            )}
          </div>
        ) : (
          <SelectorParada
            paradas={paradas}
            paradaActiva={paradaActiva}
            enRutaGlobal={enGlobal}
            colapsada={colapsada}
            onSeleccionar={seleccionarParada}
          />
        )}

        {!mostrarAlcanceGlobal && !colapsada && paradaActiva && opcionesFase.length > 0 && (
          <div className="relative px-3 pb-2">
            <button
              type="button"
              onClick={() => setMenuFaseAbierto((v) => !v)}
              aria-expanded={menuFaseAbierto}
              className="flex w-full cursor-pointer items-center justify-between rounded-[8px] border border-white/[0.12] bg-white/[0.05] px-2.5 py-1.5 text-[11px] font-bold text-[#c9d6eb] transition hover:bg-white/[0.1]"
            >
              <span>Fase: {etiquetaFase(paradaActiva.fase)}</span>
              <IconoChevronAbajo size={12} />
            </button>
            {menuFaseAbierto && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setMenuFaseAbierto(false)}
                />
                <div
                  className="absolute inset-x-3 top-[calc(100%-2px)] z-50 overflow-hidden rounded-[10px] border p-1.5 shadow-[0_14px_30px_rgba(9,21,48,0.28)]"
                  style={{
                    background: "#ffffff",
                    borderColor: "var(--lep-border-strong, #cbd5e1)",
                  }}
                >
                  <div
                    className="border-b px-2.5 py-1.5 text-[11px] font-semibold"
                    style={{
                      borderBottomColor: "var(--lep-border, #e2e8f0)",
                      color: "var(--lep-text-muted, #5b677c)",
                    }}
                  >
                    Fase actual: {etiquetaFase(paradaActiva.fase)}
                  </div>
                  {opcionesFase.map((opt) => (
                    <button
                      key={opt.hacia}
                      type="button"
                      onClick={() => {
                        setMenuFaseAbierto(false);
                        setTransicionPend(opt);
                      }}
                      className="mt-1 flex w-full cursor-pointer items-center rounded-[7px] px-2.5 py-2 text-left text-[12.5px] font-bold hover:bg-[#f1f5f9]"
                      style={{
                        color: opt.riesgo
                          ? "var(--lep-danger, #c81e1e)"
                          : "var(--lep-navy, #0f2147)",
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        <nav
          aria-label="Navegación principal del panel"
          className={`flex-1 overflow-x-hidden overflow-y-auto py-1 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.2)_transparent] ${colapsada ? "px-2" : "px-2.5"}`}
        >
          {!mostrarAlcanceGlobal && renderNavParada(colapsada)}

          {rol === "ADMIN" && (
            <>
              {!mostrarAlcanceGlobal && <div className="mx-1.5 my-2 h-px bg-white/10" />}
              {!colapsada && (
                <div className="px-2 pb-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.09em] text-[#6f82a3]">
                  Circuito global
                </div>
              )}
              {navGlobal.map((item) => renderNavLink(item, colapsada))}
            </>
          )}
        </nav>

        <div className="shrink-0 border-t border-white/[0.08]">
          {!colapsada ? (
            <div className="flex items-center justify-between gap-2 px-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-[12px] font-bold text-white">{usuario}</p>
                <p className="truncate text-[10.5px] text-[#94a3b8]">{rolTexto}</p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmarSalida(true)}
                className="cursor-pointer rounded-md border border-white/[0.14] bg-white/[0.06] px-2.5 py-1 text-[11px] font-bold text-[#e2e8f0] transition hover:bg-white/[0.14] hover:text-white"
              >
                Salir
              </button>
            </div>
          ) : (
            <div className="flex justify-center py-2">
              <button
                type="button"
                onClick={() => setConfirmarSalida(true)}
                title={`Salir (${usuario})`}
                aria-label="Salir"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-white/[0.14] bg-white/[0.06] text-[#e2e8f0] transition hover:bg-white/[0.14] hover:text-white"
              >
                <IconoSalir size={16} />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={toggleColapsar}
            className={`flex h-11 w-full cursor-pointer items-center border-t border-white/[0.08] text-[12px] font-semibold text-[#94a3b8] hover:bg-white/[0.05] hover:text-white ${colapsada ? "justify-center px-2" : "gap-2 px-4"
              }`}
          >
            {colapsada ? <IconoExpandir size={16} /> : <IconoColapsar size={16} />}
            {!colapsada && <span>Colapsar menú</span>}
          </button>
        </div>
      </aside>

      {/* Drawer móvil / tablet (<=1024px) */}
      {drawerMovil && (
        <div
          className="fixed inset-0 z-[60] flex lg:hidden"
          style={{ background: "rgba(9, 21, 48, 0.54)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerMovil(false);
          }}
        >
          <aside
            className="flex h-full w-[276px] max-w-[85vw] flex-col"
            style={{ background: "var(--lep-navy, #0f2147)" }}
          >
            <div className="flex h-[56px] shrink-0 items-center justify-between border-b border-white/[0.08] px-4">
              <div className="flex items-center gap-2.5">
                <LogoPanelPlaceholder />
                <div>
                  <div className="text-[14px] font-extrabold text-white">
                    LEP Panel
                  </div>
                  <div className="-mt-0.5 text-[11px] text-[#94a3b8]">
                    {rolSub}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerMovil(false)}
                aria-label="Cerrar menú"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] text-[#cbd5e1] hover:bg-white/10"
              >
                <IconoCerrar size={18} />
              </button>
            </div>

            {mostrarAlcanceGlobal ? (
              <div className="border-b border-white/[0.08] px-3 py-2.5">
                <div className="flex flex-col gap-1.5 rounded-[8px] border border-white/[0.12] bg-white/[0.06] px-2.5 py-2">
                  <span className="text-[9.5px] font-extrabold uppercase tracking-[0.08em] text-[#94a3b8]">
                    Alcance
                  </span>
                  <span className="text-[12.5px] font-bold text-white">
                    Todo el circuito
                  </span>
                  {paradaActiva && (
                    <Link
                      href={`/admin/historial?edicion=${paradaActiva.id}`}
                      onClick={() => setDrawerMovil(false)}
                      className="mt-0.5 text-[11px] font-semibold text-[#c4f200] hover:underline"
                    >
                      ← Volver a {paradaActiva.ciudad}
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <SelectorParada
                paradas={paradas}
                paradaActiva={paradaActiva}
                enRutaGlobal={enGlobal}
                colapsada={false}
                onSeleccionar={seleccionarParada}
              />
            )}

            <nav
              aria-label="Menú móvil"
              className="flex-1 overflow-y-auto px-2.5 py-1 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.2)_transparent]"
            >
              {!mostrarAlcanceGlobal && renderNavParada(false)}
              {rol === "ADMIN" && (
                <>
                  {!mostrarAlcanceGlobal && <div className="mx-1.5 my-3 h-px bg-white/10" />}
                  <div className="px-2 pb-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.09em] text-[#6f82a3]">
                    Circuito global
                  </div>
                  {navGlobal.map((item) => renderNavLink(item, false))}
                </>
              )}
            </nav>

            <div className="flex flex-col gap-2.5 border-t border-white/[0.08] p-4">
              {!mostrarAlcanceGlobal && paradaActiva && (
                <div className="flex items-center justify-between text-[12px] text-[#cbd5e1]">
                  <span>Fase:</span>
                  {opcionesFase.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerMovil(false);
                        setTransicionPend(opcionesFase[0]);
                      }}
                      className="cursor-pointer"
                    >
                      <StatusBadge tono={tonoFase(paradaActiva.fase)}>
                        {etiquetaFase(paradaActiva.fase)} ▾
                      </StatusBadge>
                    </button>
                  ) : (
                    <StatusBadge tono={tonoFase(paradaActiva.fase)}>
                      {etiquetaFase(paradaActiva.fase)}
                    </StatusBadge>
                  )}
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-bold text-white">
                  {usuario} · {rolTexto}
                </span>
                <form action={cerrarSesion}>
                  <button
                    type="submit"
                    className="h-9 cursor-pointer rounded-[8px] border border-white/25 px-3 text-[12px] font-bold text-white hover:bg-white/10"
                  >
                    Salir
                  </button>
                </form>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Columna principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar fija */}
        <header
          className={`sticky top-0 z-40 flex items-center justify-between gap-3 border-b px-4 sm:px-5 ${esRutaDensa ? "h-[52px]" : "h-[58px]"
            }`}
          style={{
            background: "var(--lep-surface, #ffffff)",
            borderBottomColor: "var(--lep-border, #e2e8f0)",
          }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerMovil(true)}
              aria-label="Abrir menú"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[8px] border lg:hidden"
              style={{
                borderColor: "var(--lep-border, #e2e8f0)",
                color: "var(--lep-navy, #0f2147)",
              }}
            >
              <IconoMenu size={18} />
            </button>

            <div className="flex min-w-0 items-center gap-2 truncate text-[13px] sm:text-[13.5px]">
              <span
                className="hidden truncate sm:inline"
                style={{ color: "var(--lep-text-muted, #5b677c)" }}
              >
                {breadcrumbRaiz}
              </span>
              <span
                className="hidden sm:inline"
                style={{ color: "var(--lep-text-soft, #8592a6)" }}
              >
                /
              </span>
              <strong
                className="truncate font-extrabold"
                style={{ color: "var(--lep-navy, #0f2147)" }}
              >
                {vistaLabel}
              </strong>
            </div>
          </div>

          {/* Controles derecha integrados en el sidebar fijo */}

          {/* Botón compacto móvil 390px */}
          <div className="relative sm:hidden">
            <button
              type="button"
              onClick={() => setMenuMovilAbierto((v) => !v)}
              aria-label="Más opciones"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] border"
              style={{
                borderColor: "var(--lep-border, #e2e8f0)",
                color: "var(--lep-navy, #0f2147)",
              }}
            >
              <IconoMasPuntos size={18} />
            </button>
            {menuMovilAbierto && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setMenuMovilAbierto(false)}
                />
                <div
                  className="absolute right-0 top-[calc(100%+6px)] z-50 flex w-[220px] flex-col gap-2 rounded-[10px] border p-3 shadow-[0_14px_30px_rgba(9,21,48,0.18)]"
                  style={{
                    background: "#ffffff",
                    borderColor: "var(--lep-border-strong, #cbd5e1)",
                  }}
                >
                  <div
                    className="text-[12px] font-bold"
                    style={{ color: "var(--lep-navy, #0f2147)" }}
                  >
                    {usuario} · {rolTexto}
                  </div>
                  {mostrarAlcanceGlobal ? (
                    <StatusBadge tono="neutro">Todo el circuito</StatusBadge>
                  ) : (
                    paradaActiva && (
                      <div className="flex flex-col gap-1.5">
                        <StatusBadge tono={tonoFase(paradaActiva.fase)}>
                          {etiquetaFase(paradaActiva.fase)}
                        </StatusBadge>
                        {opcionesFase.map((opt) => (
                          <button
                            key={opt.hacia}
                            type="button"
                            onClick={() => {
                              setMenuMovilAbierto(false);
                              setTransicionPend(opt);
                            }}
                            className="h-9 cursor-pointer rounded-[7px] border text-[12px] font-bold"
                            style={{
                              borderColor: opt.riesgo
                                ? "var(--lep-danger-border, #f5c2c2)"
                                : "var(--lep-border-strong, #cbd5e1)",
                              color: opt.riesgo
                                ? "var(--lep-danger, #c81e1e)"
                                : "var(--lep-navy, #0f2147)",
                            }}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )
                  )}
                  <form action={cerrarSesion} className="border-t pt-2" style={{ borderTopColor: "var(--lep-border, #e2e8f0)" }}>
                    <button
                      type="submit"
                      className="h-9 w-full cursor-pointer rounded-[7px] border text-[12px] font-bold"
                      style={{
                        borderColor: "var(--lep-border-strong, #cbd5e1)",
                        color: "var(--lep-navy, #0f2147)",
                      }}
                    >
                      Salir
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        </header>

        {/* Banner persistente de solo lectura */}
        {soloLecturaFinalizada && (
          <ProtectedBanner variante="finalizada">
            Parada finalizada — Modo solo lectura. Puedes consultar datos, tablas e historial.
          </ProtectedBanner>
        )}

        {/* Lienzo principal */}
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-7 sm:py-6">
          {paradas.length === 0 && !enGlobal ? (
            <div className="mx-auto max-w-[680px] p-6 sm:p-10">
              <EmptyState
                icono={<IconoEdiciones size={22} />}
                titulo="Aún no hay paradas creadas"
                descripcion={
                  rol === "ADMIN"
                    ? "Crea la primera parada del circuito para empezar a gestionar inscripciones, equipos y torneo."
                    : "Aún no hay paradas creadas. Contacta al administrador del circuito."
                }
                accionPrincipal={
                  rol === "ADMIN" ? (
                    <Link
                      href="/admin/ediciones"
                      className="inline-flex h-10 items-center rounded-[8px] px-5 text-[12px] font-extrabold uppercase tracking-[0.03em]"
                      style={{
                        background: "var(--lep-lime, #c4f200)",
                        color: "var(--lep-navy, #0f2147)",
                      }}
                    >
                      + Crear primera edición
                    </Link>
                  ) : undefined
                }
              />
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Diálogo único para transiciones de fase */}
      {paradaActiva && (
        <ModalCierreEdicion
          abierto={transicionPend?.hacia === "FINALIZADA"}
          edicionId={paradaActiva.id}
          ciudad={paradaActiva.ciudad}
          cargando={cambiandoFase}
          onCancelar={() => setTransicionPend(null)}
          onConfirmar={(motivo) => void confirmarTransicion(motivo)}
        />
      )}
      <ConfirmDialog
        abierto={transicionPend !== null && transicionPend.hacia !== "FINALIZADA"}
        variante="motivo"
        titulo={transicionPend?.titulo ?? ""}
        descripcion={transicionPend?.descripcion}
        riesgo={transicionPend?.riesgo}
        textoConfirmar={transicionPend?.label.replace("…", "")}
        cargando={cambiandoFase}
        onCancelar={() => setTransicionPend(null)}
        onConfirmar={(motivo) => void confirmarTransicion(motivo)}
      />
      <ConfirmDialog
        abierto={confirmarSalida}
        variante="simple"
        titulo="Cerrar sesión"
        descripcion={`¿Estás seguro de que quieres salir del panel ${rol === "ADMIN" ? "administrador" : "de mesa técnica"}?`}
        textoConfirmar="Salir del panel"
        cargando={saliendo}
        onCancelar={() => setConfirmarSalida(false)}
        onConfirmar={() => {
          setSaliendo(true);
          void cerrarSesion();
        }}
      />
    </div>
  );
}