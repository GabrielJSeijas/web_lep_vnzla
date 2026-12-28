"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { IconoAlerta, IconoCerrar, IconoCheck } from "./Iconos";

type ToastTipo = "ok" | "undo" | "error";

interface ToastItem {
  id: string;
  tipo: ToastTipo;
  mensaje: string;
  onUndo?: () => void;
}

interface ToastContextValue {
  ok: (mensaje: string) => void;
  undo: (mensaje: string, onUndo: () => void) => void;
  error: (mensaje: string) => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const MAX_TOASTS = 3;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const push = useCallback(
    (tipo: ToastTipo, mensaje: string, onUndo?: () => void) => {
      const id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;

      setItems((prev) => {
        const next = [...prev, { id, tipo, mensaje, onUndo }];
        if (next.length > MAX_TOASTS) {
          const removed = next.shift();
          if (removed) {
            const oldTimer = timersRef.current.get(removed.id);
            if (oldTimer) {
              clearTimeout(oldTimer);
              timersRef.current.delete(removed.id);
            }
          }
        }
        return next;
      });

      if (tipo === "ok" || tipo === "undo") {
        const delay = tipo === "undo" ? 5000 : 3500;
        const timer = setTimeout(() => dismiss(id), delay);
        timersRef.current.set(id, timer);
      }
    },
    [dismiss],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      ok: (mensaje) => push("ok", mensaje),
      undo: (mensaje, onUndo) => push("undo", mensaje, onUndo),
      error: (mensaje) => push("error", mensaje),
      dismiss,
    }),
    [push, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="region"
        aria-live="polite"
        aria-label="Notificaciones"
        className="pointer-events-none fixed inset-x-3 z-[80] flex flex-col gap-2 sm:inset-x-auto sm:right-[calc(20px+var(--lep-toast-offset-right,0px))] sm:w-[340px]"
        style={{
          bottom: "calc(16px + var(--lep-toast-offset-bottom, 0px))",
        }}
      >
        {items.map((item) => {
          const isOk = item.tipo === "ok";
          const isUndo = item.tipo === "undo";
          const isErr = item.tipo === "error";

          return (
            <div
              key={item.id}
              className="pointer-events-auto flex items-center justify-between gap-3 rounded-[10px] border px-3.5 py-2.5 text-[12px] font-bold shadow-[0_6px_18px_rgba(9,21,48,0.16)]"
              style={{
                background: isOk
                  ? "var(--lep-navy, #0f2147)"
                  : isErr
                    ? "var(--lep-danger-bg, #fef2f2)"
                    : "var(--lep-surface, #ffffff)",
                borderColor: isOk
                  ? "var(--lep-navy, #0f2147)"
                  : isErr
                    ? "var(--lep-danger-border, #f5c2c2)"
                    : "var(--lep-navy, #0f2147)",
                color: isOk
                  ? "#ffffff"
                  : isErr
                    ? "var(--lep-danger, #c81e1e)"
                    : "var(--lep-navy, #0f2147)",
              }}
            >
              <div className="flex min-w-0 items-center gap-2">
                {isOk && <IconoCheck size={15} className="shrink-0" />}
                {isErr && <IconoAlerta size={15} className="shrink-0" />}
                <span className="truncate">{item.mensaje}</span>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {isUndo && item.onUndo && (
                  <button
                    type="button"
                    onClick={() => {
                      item.onUndo?.();
                      dismiss(item.id);
                    }}
                    className="cursor-pointer underline underline-offset-2"
                    style={{ color: "var(--lep-navy, #0f2147)" }}
                  >
                    Deshacer
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  aria-label="Cerrar notificación"
                  className="cursor-pointer opacity-75 hover:opacity-100"
                >
                  <IconoCerrar size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast debe usarse dentro de <ToastProvider>");
  }
  return ctx;
}