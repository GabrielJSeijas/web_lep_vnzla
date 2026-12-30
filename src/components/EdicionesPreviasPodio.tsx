"use client";

import { useRef, useState } from "react";
import type { PuestoPodio } from "@/lib/fase3/contratos";
import type { EdicionPrevia } from "@/server/adapters/publico/ediciones-previas";

const LOGOS_EQUIPOS_EDICIONES: Record<string, string> = {
  "Perfect Smile": "/logos/ediciones/perfect-smile.webp",
  "Banco Plaza": "/logos/ediciones/banco-plaza.webp",
  "Automercado Santa Rosa": "/logos/ediciones/automercado-santa-rosa.webp",
  "Agua Vip": "/logos/ediciones/agua-vip.webp",
  "La Parada": "/logos/ediciones/la-parada.webp",
  "Raabta": "/logos/ediciones/raabta.webp",
  "Megalicor": "/logos/ediciones/mega-licor.webp",
  "Abside": "/logos/ediciones/abside.webp",
  "Purolomo": "/logos/ediciones/purolomo.webp",
  "Lubvenca": "/logos/ediciones/lubvenca.webp",
  "DeyDonuts": "/logos/ediciones/dey-donuts.webp",
  "Replay": "/logos/ediciones/replay.webp",
  "SPS": "/logos/ediciones/sps.webp",
  "Maxiautos": "/logos/ediciones/maxi-autos.webp",
  "Cima Constructora": "/logos/ediciones/cima.webp",
  "G-Network": "/logos/ediciones/g-network.webp",
  "Apuestas 07": "/logos/ediciones/a07-padel.webp",
  "SkyClean": "/logos/ediciones/skyclean.webp",
  "BAIC": "/logos/ediciones/baic.webp",
};

function LogoPuesto({ puesto, grande }: { puesto: PuestoPodio; grande?: boolean }) {
  const src = puesto.logoUrl || LOGOS_EQUIPOS_EDICIONES[puesto.equipo];
  if (src) {
    return (
      <img
        src={src}
        alt={puesto.equipo}
        title={puesto.equipo}
        className={`${grande ? "max-h-11 sm:max-h-12" : "max-h-8 sm:max-h-9"} w-auto max-w-full object-contain drop-shadow-[0_2px_6px_rgba(15,33,71,0.12)]`}
        loading="lazy"
      />
    );
  }
  return (
    <span className={`text-center ${grande ? "text-xs" : "text-[11px]"} leading-tight font-bold text-[#0f2147]`}>
      {puesto.equipo}
    </span>
  );
}

// Confeti determinista (sin Math.random) en paleta LEP: marino, azul real, lima y blanco.
const CONFETI: { x: number; y: number; w: number; h: number; r: number; fill: string; o: number }[] = [
  { x: 26, y: 24, w: 6, h: 6, r: 22, fill: "#c3e72e", o: 0.9 },
  { x: 54, y: 12, w: 5, h: 5, r: 45, fill: "#1e45ae", o: 0.7 },
  { x: 84, y: 34, w: 7, h: 4, r: -18, fill: "#0f2147", o: 0.55 },
  { x: 112, y: 18, w: 5, h: 5, r: 30, fill: "#c3e72e", o: 0.85 },
  { x: 142, y: 10, w: 6, h: 6, r: 45, fill: "#1e45ae", o: 0.75 },
  { x: 178, y: 22, w: 7, h: 4, r: 12, fill: "#c3e72e", o: 0.95 },
  { x: 214, y: 12, w: 5, h: 5, r: -35, fill: "#0f2147", o: 0.65 },
  { x: 246, y: 28, w: 6, h: 6, r: 18, fill: "#c3e72e", o: 0.85 },
  { x: 274, y: 14, w: 5, h: 4, r: 40, fill: "#1e45ae", o: 0.7 },
  { x: 306, y: 26, w: 6, h: 6, r: -25, fill: "#0f2147", o: 0.55 },
  { x: 334, y: 18, w: 5, h: 5, r: 35, fill: "#c3e72e", o: 0.85 },
  { x: 38, y: 54, w: 5, h: 5, r: 45, fill: "#ffffff", o: 0.85 },
  { x: 96, y: 60, w: 6, h: 4, r: -30, fill: "#1e45ae", o: 0.5 },
  { x: 132, y: 42, w: 4, h: 4, r: 45, fill: "#c3e72e", o: 0.8 },
  { x: 228, y: 40, w: 5, h: 5, r: 25, fill: "#1e45ae", o: 0.6 },
  { x: 264, y: 58, w: 6, h: 4, r: -15, fill: "#c3e72e", o: 0.8 },
  { x: 320, y: 52, w: 5, h: 5, r: 45, fill: "#ffffff", o: 0.8 },
  { x: 18, y: 86, w: 5, h: 4, r: 16, fill: "#1e45ae", o: 0.55 },
  { x: 158, y: 34, w: 4, h: 4, r: 45, fill: "#ffffff", o: 0.9 },
  { x: 198, y: 36, w: 4, h: 4, r: 20, fill: "#c3e72e", o: 0.85 },
  { x: 342, y: 82, w: 5, h: 4, r: -28, fill: "#1e45ae", o: 0.55 },
  { x: 68, y: 44, w: 4, h: 4, r: 45, fill: "#0f2147", o: 0.4 },
  { x: 292, y: 44, w: 4, h: 4, r: 12, fill: "#0f2147", o: 0.45 },
  { x: 124, y: 74, w: 5, h: 4, r: -20, fill: "#c3e72e", o: 0.7 },
  { x: 238, y: 72, w: 5, h: 4, r: 24, fill: "#c3e72e", o: 0.7 },
];

function EscenarioPodio({
  primero,
  segundo,
  tercero,
  categoriaId,
}: {
  primero?: PuestoPodio;
  segundo?: PuestoPodio;
  tercero?: PuestoPodio;
  categoriaId: string;
}) {
  const gradCentro = `luz-1-${categoriaId}`;
  const gradIzq = `luz-2-${categoriaId}`;
  const gradDer = `luz-3-${categoriaId}`;
  return (
    <div className="relative mx-auto mt-2 aspect-[360/260] w-full max-w-[380px] select-none">
      {/* SVG transparente: focos, confeti LEP y podio 3D con alfombras */}
      <svg
        viewBox="0 0 360 260"
        className="size-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradCentro} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c3e72e" stopOpacity="0" />
            <stop offset="18%" stopColor="#c3e72e" stopOpacity="0.2" />
            <stop offset="55%" stopColor="#ffffff" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={gradIzq} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e45ae" stopOpacity="0" />
            <stop offset="22%" stopColor="#1e45ae" stopOpacity="0.12" />
            <stop offset="60%" stopColor="#ffffff" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={gradDer} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f2147" stopOpacity="0" />
            <stop offset="22%" stopColor="#0f2147" stopOpacity="0.1" />
            <stop offset="60%" stopColor="#ffffff" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Haces de luz suaves sin borde superior cortado */}
        <polygon points="140,0 220,0 250,145 110,145" fill={`url(#${gradCentro})`} />
        <polygon points="38,8 102,8 122,158 18,158" fill={`url(#${gradIzq})`} />
        <polygon points="258,8 322,8 342,162 238,162" fill={`url(#${gradDer})`} />

        {/* Confeti en los colores de la web */}
        {CONFETI.map((c, idx) => (
          <rect
            key={idx}
            x={c.x}
            y={c.y}
            width={c.w}
            height={c.h}
            rx={0.8}
            fill={c.fill}
            fillOpacity={c.o}
            transform={`rotate(${c.r} ${c.x + c.w / 2} ${c.y + c.h / 2})`}
          />
        ))}

        {/* Sombra de apoyo del podio sobre el fondo actual */}
        <ellipse cx="180" cy="227" rx="164" ry="8" fill="#0f2147" fillOpacity="0.1" />

        {/* ── 2.º LUGAR (IZQUIERDA · AZUL REAL) ── */}
        <g>
          {/* Base blanca escalonada */}
          <rect x="10" y="212" width="108" height="8" rx="1" fill="#d7dee8" />
          <polygon points="10,212 20,206 118,206 118,212" fill="#eef2f6" />
          {/* Lateral izquierdo y derecho blancos */}
          <rect x="20" y="158" width="16" height="54" fill="#e2e8f0" />
          <rect x="104" y="158" width="14" height="54" fill="#cbd5e1" />
          {/* Cara superior blanca en perspectiva */}
          <polygon points="20,158 34,148 118,148 118,158" fill="#f8fafc" />
          {/* Alfombra superior */}
          <polygon points="36,158 42,148 106,148 104,158" fill="#325fd1" />
          {/* Frente alfombra azul real */}
          <rect x="36" y="158" width="68" height="54" fill="#1e45ae" />
          {/* Pliegue del escalón */}
          <polygon points="36,212 104,212 104,220 32,220" fill="#163587" />
          {/* Alfombra corriendo hacia adelante */}
          <polygon points="32,220 104,220 74,260 0,260" fill="#1e45ae" />
        </g>

        {/* ── 3.º LUGAR (DERECHA · MARINO SUAVE) ── */}
        <g>
          <rect x="242" y="212" width="108" height="8" rx="1" fill="#d7dee8" />
          <polygon points="242,212 242,206 340,206 350,212" fill="#eef2f6" />
          <rect x="242" y="164" width="14" height="48" fill="#cbd5e1" />
          <rect x="324" y="164" width="16" height="48" fill="#e2e8f0" />
          <polygon points="242,164 242,154 326,154 340,164" fill="#f8fafc" />
          {/* Alfombra superior */}
          <polygon points="256,164 254,154 318,154 324,164" fill="#344a82" />
          {/* Frente alfombra marino suave */}
          <rect x="256" y="164" width="68" height="48" fill="#213569" />
          {/* Pliegue del escalón */}
          <polygon points="256,212 324,212 328,220 256,220" fill="#18274d" />
          {/* Alfombra corriendo hacia adelante */}
          <polygon points="256,220 328,220 360,260 286,260" fill="#213569" />
        </g>

        {/* ── 1.º LUGAR (CENTRO · MARINO LEP + LIMA) ── */}
        <g>
          {/* Base blanca escalonada */}
          <rect x="104" y="216" width="152" height="10" rx="1" fill="#d7dee8" />
          <polygon points="104,216 114,210 246,210 256,216" fill="#eef2f6" />
          {/* Laterales blancos 3D */}
          <rect x="114" y="130" width="18" height="86" fill="#e2e8f0" />
          <rect x="228" y="130" width="18" height="86" fill="#cbd5e1" />
          {/* Cara superior blanca en perspectiva */}
          <polygon points="114,130 126,118 234,118 246,130" fill="#ffffff" />
          {/* Alfombra superior */}
          <polygon points="132,130 138,118 222,118 228,130" fill="#1b3470" />
          {/* Frente alfombra azul marino */}
          <rect x="132" y="130" width="96" height="86" fill="#0f2147" />
          {/* Filo lima característico */}
          <rect x="132" y="130" width="96" height="3.5" fill="#c3e72e" />
          {/* Pliegue del escalón */}
          <polygon points="132,216 228,216 232,226 128,226" fill="#09152e" />
          {/* Alfombra corriendo hacia adelante */}
          <polygon points="128,226 232,226 262,260 98,260" fill="#0f2147" />
        </g>
      </svg>

      {/* Logos de los equipos flotando con aire sobre cada escalón */}
      <div className="pointer-events-auto absolute top-[24%] left-[4%] flex h-[28%] w-[28%] items-end justify-center px-1">
        {segundo && <LogoPuesto puesto={segundo} />}
      </div>
      <div className="pointer-events-auto absolute top-[9%] left-[32%] flex h-[31%] w-[36%] items-end justify-center px-1">
        {primero && <LogoPuesto puesto={primero} grande />}
      </div>
      <div className="pointer-events-auto absolute top-[26%] left-[68%] flex h-[28%] w-[28%] items-end justify-center px-1">
        {tercero ? (
          <LogoPuesto puesto={tercero} />
        ) : (
          <span className="text-center text-[10px] font-semibold text-slate-500">
            Por confirmar
          </span>
        )}
      </div>

      {/* Números 2, 1, 3 en la fuente oficial display de la web */}
      <span
        aria-hidden
        className="pointer-events-none absolute top-[60.8%] left-[10%] flex h-[20.7%] w-[18.9%] items-center justify-center font-display text-[32px] leading-none font-black text-white sm:text-[36px] md:text-[30px] lg:text-[36px]"
      >
        2
      </span>
      <span
        aria-hidden
        className="pointer-events-none absolute top-[50%] left-[36.67%] flex h-[33%] w-[26.66%] items-center justify-center font-display text-[48px] leading-none font-black text-[#c3e72e] sm:text-[54px] md:text-[44px] lg:text-[56px]"
      >
        1
      </span>
      <span
        aria-hidden
        className="pointer-events-none absolute top-[63.1%] left-[71.11%] flex h-[18.5%] w-[18.9%] items-center justify-center font-display text-[30px] leading-none font-black text-[#c3e72e] sm:text-[34px] md:text-[28px] lg:text-[34px]"
      >
        3
      </span>
    </div>
  );
}

export function EdicionesPreviasPodio({ lista }: { lista: EdicionPrevia[] }) {
  // Por defecto mostramos la edición más reciente (la última del arreglo).
  const [indice, setIndice] = useState(lista.length - 1);
  const touchStartX = useRef<number | null>(null);
  const actual = lista[indice];

  const puedeAnterior = indice > 0;
  const puedeSiguiente = indice < lista.length - 1;
  const fechasLimpias = (actual.fechas ?? "Jugada").replace(/\s*\(solo sábados\)/i, "");

  function mover(delta: 1 | -1) {
    setIndice((i) => Math.max(0, Math.min(lista.length - 1, i + delta)));
  }

  function onTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null || lista.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const dx = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) >= 40) {
      mover(dx < 0 ? 1 : -1);
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (lista.length <= 1) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      mover(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      mover(1);
    }
  }

  return (
    <div
      role="region"
      aria-roledescription="carrusel"
      aria-label="Cuadro de honor de ediciones previas"
      tabIndex={lista.length > 1 ? 0 : undefined}
      onKeyDown={onKeyDown}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className="mx-auto mt-6 max-w-5xl touch-pan-y rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c3e72e]"
    >
      {/* Selector limpio y ligero (sin barra pesada) para que los podios sean protagonistas */}
      <div className="mx-auto flex max-w-2xl items-center justify-center gap-4 sm:gap-6">
        <button
          type="button"
          onClick={() => mover(-1)}
          disabled={!puedeAnterior}
          aria-label="Ver edición anterior"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#0f2147]/25 text-base font-black text-[#0f2147] transition hover:border-[#0f2147] hover:bg-[#0f2147] hover:text-[#c3e72e] disabled:cursor-not-allowed disabled:opacity-25"
        >
          ←
        </button>

        <div className="min-w-0 text-center">
          <p className="font-display text-lg font-black tracking-tight text-[#0f2147] sm:text-xl">
            {actual.titulo}
          </p>
          <p className="mt-0.5 text-xs font-medium text-[#0f2147]/65 sm:text-[13px]">
            {actual.lugar ? `${fechasLimpias} · ${actual.lugar}` : fechasLimpias}
          </p>
        </div>

        <button
          type="button"
          onClick={() => mover(1)}
          disabled={!puedeSiguiente}
          aria-label="Ver edición más reciente"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#0f2147]/25 text-base font-black text-[#0f2147] transition hover:border-[#0f2147] hover:bg-[#0f2147] hover:text-[#c3e72e] disabled:cursor-not-allowed disabled:opacity-25"
        >
          →
        </button>
      </div>

      {/* Podio 3D sin fondo (se adapta al color de la franja) */}
      {actual.podio.length > 0 && (
        <div
          className="mt-8 grid gap-10 md:grid-cols-3 md:gap-7"
          aria-label={`Cuadro de honor de ${actual.titulo}`}
        >
          {actual.podio.map((cat, idx) => {
            const primero = cat.puestos.find((p) => p.puesto === 1);
            const segundo = cat.puestos.find((p) => p.puesto === 2);
            const tercero = cat.puestos.find((p) => p.puesto === 3);
            return (
              <div key={cat.categoria} className="flex flex-col items-center">
                <p className="border-b-2 border-[#c3e72e] pb-1.5 text-center font-display text-lg font-black tracking-tight text-[#0f2147] uppercase">
                  {cat.categoria}
                </p>

                <EscenarioPodio
                  primero={primero}
                  segundo={segundo}
                  tercero={tercero}
                  categoriaId={`${actual.clave}-${idx}`}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
