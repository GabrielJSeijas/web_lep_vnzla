"use client";

import { createContext, useContext } from "react";

/**
 * Errores por campo del formulario del panel. Los campos (Texto, Lista…) leen
 * aquí el suyo, así las páginas del servidor no tienen que pasarlos.
 */
export const ErroresFormulario = createContext<Record<string, string>>({});

export const useError = (nombre: string, propio?: string) => {
  const delFormulario = useContext(ErroresFormulario);
  return propio ?? delFormulario[nombre];
};
