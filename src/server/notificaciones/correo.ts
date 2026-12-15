import "server-only";
import { Resend } from "resend";

export type Correo = { para: string; asunto: string; texto: string };

/** Cualquier proveedor de correo cumple esto; la app solo conoce esta interfaz. */
export interface ProveedorCorreo {
  enviar(correo: Correo): Promise<void>;
}

/** Desarrollo: escribe el correo en la consola del servidor. */
export const proveedorConsola: ProveedorCorreo = {
  async enviar({ para, asunto, texto }) {
    console.log(`\n[correo · consola] Para: ${para}\nAsunto: ${asunto}\n${texto}\n`);
  },
};

function proveedorResend(apiKey: string, remitente: string): ProveedorCorreo {
  const resend = new Resend(apiKey);
  return {
    async enviar({ para, asunto, texto }) {
      const { error } = await resend.emails.send({ from: remitente, to: para, subject: asunto, text: texto });
      if (error) throw new Error(`Resend: ${error.message}`);
    },
  };
}

/** Resend si hay RESEND_API_KEY y CORREO_REMITENTE; si no, la consola. */
export function elegirProveedor(): ProveedorCorreo {
  const key = process.env.RESEND_API_KEY;
  const remitente = process.env.CORREO_REMITENTE;
  return key && remitente ? proveedorResend(key, remitente) : proveedorConsola;
}

/**
 * Envía un correo sin tumbar a quien llama: si falla, se anota en el log y
 * devuelve false. Una preinscripción nunca se pierde por un correo caído.
 */
export async function enviarCorreo(correo: Correo) {
  try {
    await elegirProveedor().enviar(correo);
    return true;
  } catch (e) {
    console.error("[correo] no se pudo enviar:", e instanceof Error ? e.message : e);
    return false;
  }
}
