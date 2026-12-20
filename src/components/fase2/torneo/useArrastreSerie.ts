"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import type { DragHandleProps } from "./SerieCard";

export interface UseArrastreSerieOptions {
  /** Deshabilita drag por completo (ej. modo soloLectura o móvil 390px). */
  deshabilitado?: boolean;
  /** Contenedor con scroll opcional para auto-scroll en bordes. */
  scrollContainerRef?: { current: HTMLElement | null };
  /** Callback para notificar una acción reversible (toast "Deshacer"). */
  onRegistrarUndo?: (mensaje: string, deshacer: () => void) => void;
}

const EDGE_THRESHOLD_PX = 56;
const SCROLL_STEP_PX = 16;

/**
 * Hook nativo HTML5 Drag API (sin dependencias externas) con:
 * - handle explícito `[⋮⋮]`
 * - auto-scroll en los bordes del contenedor o viewport
 * - estado limpio de `arrastrandoId` y `zonaActiva`
 * - helper de `Deshacer`
 */
export function useArrastreSerie(options: UseArrastreSerieOptions = {}) {
  const { deshabilitado = false, scrollContainerRef, onRegistrarUndo } = options;

  const [arrastrandoId, setArrastrandoId] = useState<string | null>(null);
  const [zonaActiva, setZonaActiva] = useState<string | null>(null);
  const dragIdRef = useRef<string | null>(null);
  const pointerPosRef = useRef<{ x: number; y: number } | null>(null);
  const rafRef = useRef<number | null>(null);

  const detenerAutoScroll = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    pointerPosRef.current = null;
  }, []);

  const iniciarAutoScroll = useCallback(() => {
    if (rafRef.current !== null) return;
    const paso = () => {
      const pos = pointerPosRef.current;
      if (!pos || !dragIdRef.current) {
        rafRef.current = null;
        return;
      }

      const cont = scrollContainerRef?.current;
      if (cont) {
        const rect = cont.getBoundingClientRect();
        let dy = 0;
        let dx = 0;
        if (pos.y < rect.top + EDGE_THRESHOLD_PX) dy = -SCROLL_STEP_PX;
        else if (pos.y > rect.bottom - EDGE_THRESHOLD_PX) dy = SCROLL_STEP_PX;
        if (pos.x < rect.left + EDGE_THRESHOLD_PX) dx = -SCROLL_STEP_PX;
        else if (pos.x > rect.right - EDGE_THRESHOLD_PX) dx = SCROLL_STEP_PX;
        if (dx !== 0 || dy !== 0) cont.scrollBy(dx, dy);
      } else {
        const vh = window.innerHeight;
        if (pos.y < EDGE_THRESHOLD_PX) window.scrollBy(0, -SCROLL_STEP_PX);
        else if (pos.y > vh - EDGE_THRESHOLD_PX) window.scrollBy(0, SCROLL_STEP_PX);
      }

      rafRef.current = window.requestAnimationFrame(paso);
    };
    rafRef.current = window.requestAnimationFrame(paso);
  }, [scrollContainerRef]);

  useEffect(() => {
    return () => detenerAutoScroll();
  }, [detenerAutoScroll]);

  const limpiar = useCallback(() => {
    dragIdRef.current = null;
    setArrastrandoId(null);
    setZonaActiva(null);
    detenerAutoScroll();
  }, [detenerAutoScroll]);

  const obtenerPropsArrastre = useCallback(
    (itemId: string): DragHandleProps | undefined => {
      if (deshabilitado) return undefined;
      return {
        draggable: true,
        onDragStart: (e: DragEvent<HTMLElement>) => {
          dragIdRef.current = itemId;
          setArrastrandoId(itemId);
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", itemId);
          pointerPosRef.current = { x: e.clientX, y: e.clientY };
          iniciarAutoScroll();
        },
        onDragEnd: () => {
          limpiar();
        },
      };
    },
    [deshabilitado, iniciarAutoScroll, limpiar],
  );

  const obtenerPropsDestino = useCallback(
    (zoneId: string, onDropItem: (itemId: string) => void) => {
      if (deshabilitado) return {};
      return {
        onDragOver: (e: DragEvent<HTMLElement>) => {
          if (!dragIdRef.current && !e.dataTransfer.types.includes("text/plain")) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          pointerPosRef.current = { x: e.clientX, y: e.clientY };
          if (zonaActiva !== zoneId) setZonaActiva(zoneId);
        },
        onDragLeave: (e: DragEvent<HTMLElement>) => {
          const related = e.relatedTarget as Node | null;
          if (related && e.currentTarget.contains(related)) return;
          if (zonaActiva === zoneId) setZonaActiva(null);
        },
        onDrop: (e: DragEvent<HTMLElement>) => {
          e.preventDefault();
          e.stopPropagation();
          const id = dragIdRef.current || e.dataTransfer.getData("text/plain");
          limpiar();
          if (id) onDropItem(id);
        },
      };
    },
    [deshabilitado, limpiar, zonaActiva],
  );

  const notificarConUndo = useCallback(
    (mensaje: string, deshacer: () => void) => {
      onRegistrarUndo?.(mensaje, deshacer);
    },
    [onRegistrarUndo],
  );

  return {
    arrastrandoId,
    zonaActiva,
    estaSobre: (zoneId: string) => zonaActiva === zoneId,
    obtenerPropsArrastre,
    obtenerPropsDestino,
    notificarConUndo,
    cancelarArrastre: limpiar,
  };
}
