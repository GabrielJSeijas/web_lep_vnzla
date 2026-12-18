// Lo que devuelven las Server Actions a los formularios.
export type Resultado =
  | { ok: true; mensaje?: string }
  | {
      ok: false;
      errores?: Record<string, string>;
      mensaje?: string;
      /** CERRADA y CUPO hacen que la interfaz ofrezca «Notifícame cuando abran». */
      codigo?: "CERRADA" | "CUPO" | "LIMITE";
    };

export const ERROR_SERVIDOR =
  "No pudimos enviar tu formulario. Escríbenos por WhatsApp y lo resolvemos.";
