"use client";

import { useEffect } from "react";

/**
 * Aplica scroll suave únicamente al hacer clic en anclas de la misma página (#...).
 * Así la navegación entre rutas y el botón Atrás/Adelante no animan saltos de scroll.
 */
export function ScrollSuaveAnclas() {
  useEffect(() => {
    const manejarClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const enlace = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!enlace || enlace.target === "_blank") return;

      const url = new URL(enlace.href, window.location.href);
      if (
        url.origin !== window.location.origin ||
        url.pathname !== window.location.pathname ||
        !url.hash ||
        url.hash === "#"
      ) {
        return;
      }

      const id = decodeURIComponent(url.hash.slice(1));
      const destino = document.getElementById(id);
      if (!destino) return;

      e.preventDefault();
      window.history.pushState(null, "", url.hash);
      destino.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    document.addEventListener("click", manejarClick);
    return () => document.removeEventListener("click", manejarClick);
  }, []);

  return null;
}
