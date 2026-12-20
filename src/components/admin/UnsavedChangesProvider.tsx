"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ConfirmDialog } from "./ConfirmDialog";

interface UnsavedChangesContextValue {
  hasUnsavedChanges: boolean;
  setHasUnsavedChanges: (dirty: boolean) => void;
  confirmIfDirty: (onProceed: () => void, mensaje?: string) => void;
}

const UnsavedChangesContext = createContext<UnsavedChangesContextValue | null>(
  null,
);

export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [pendingMsg, setPendingMsg] = useState<string | null>(null);
  const pendingActionRef = useRef<(() => void) | null>(null);

  const confirmIfDirty = useCallback(
    (onProceed: () => void, mensaje?: string) => {
      if (!hasUnsavedChanges) {
        onProceed();
        return;
      }
      pendingActionRef.current = onProceed;
      setPendingMsg(
        mensaje ??
          "Tienes cambios sin guardar en esta pantalla. ¿Deseas descartarlos y continuar?",
      );
    },
    [hasUnsavedChanges],
  );

  const handleCancel = useCallback(() => {
    pendingActionRef.current = null;
    setPendingMsg(null);
  }, []);

  const handleConfirm = useCallback(() => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    setPendingMsg(null);
    setHasUnsavedChanges(false);
    action?.();
  }, []);

  return (
    <UnsavedChangesContext.Provider
      value={{ hasUnsavedChanges, setHasUnsavedChanges, confirmIfDirty }}
    >
      {children}
      <ConfirmDialog
        abierto={pendingMsg !== null}
        variante="simple"
        titulo="Cambios sin guardar"
        descripcion={pendingMsg ?? ""}
        textoConfirmar="Descartar y continuar"
        textoCancelar="Seguir editando"
        riesgo
        onCancelar={handleCancel}
        onConfirmar={handleConfirm}
      />
    </UnsavedChangesContext.Provider>
  );
}

export function useUnsavedChanges(): UnsavedChangesContextValue {
  const ctx = useContext(UnsavedChangesContext);
  if (!ctx) {
    throw new Error(
      "useUnsavedChanges debe usarse dentro de <UnsavedChangesProvider>",
    );
  }
  return ctx;
}