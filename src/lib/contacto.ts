export const WHATSAPP_NUMERO = "584227092066";

export function whatsappConMensaje(mensaje: string) {
  return `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(mensaje)}`;
}

export const WHATSAPP_URL = whatsappConMensaje("Hola, quiero información de la LEP");

export const CORREO = "atencion@lepve.com";

export function gmailConAsunto(asunto: string, cuerpo?: string) {
  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    to: CORREO,
    su: asunto,
    ...(cuerpo ? { body: cuerpo } : {}),
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export const TELEFONO = "0422-7092066";
export const INSTAGRAM_USUARIO = "@lep.ve";
export const INSTAGRAM_URL = "https://instagram.com/lep.ve";
