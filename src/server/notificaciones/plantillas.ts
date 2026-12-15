import { rangoFechas } from "@/lib/formato";

// Textos LITERALES de la guía (sección 20). No cambiar sin avisar al cliente.

export function correoPreinscripcion(p: { empresa: string; ciudad: string; inicio: Date; fin: Date }) {
  return {
    asunto: "Tu equipo quedó preinscrito en la LEP",
    texto:
      `Recibimos la preinscripción de ${p.empresa} para la LEP ${p.ciudad}, del ${rangoFechas(p.inicio, p.fin)}. ` +
      "Te escribimos por WhatsApp en menos de 24 horas para confirmar la categoría y coordinar el pago. " +
      "Cualquier cosa, respondes este correo.",
  };
}

export function correoAvisoApertura(ciudad: string) {
  return {
    asunto: `Ya abrieron las inscripciones de ${ciudad}`,
    texto: `Te avisamos apenas abran las inscripciones de ${ciudad}.`,
  };
}

export function avisoInterno(p: {
  empresa: string;
  ciudad: string;
  categorias: string[];
  contacto: string;
}) {
  return `Nueva preinscripción: ${p.empresa}, ${p.ciudad}, ${p.categorias.join(", ")}, ${p.contacto}. Responder antes de 24 horas`;
}
