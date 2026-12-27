import { INSTAGRAM_URL, WHATSAPP_URL } from "@/lib/contacto";

const circulo =
  "grid size-9 place-items-center rounded-full bg-lima text-marino shadow-[0_6px_18px_rgb(22_41_110/0.3)] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-real";

/**
 * Botones flotantes de Instagram y WhatsApp. Van en el sitio público y en /equipo, no en /admin.
 * TODO(confirmar): número 0422-7092066 pendiente de confirmar por el cliente.
 */
export function BotonWhatsApp() {
  return (
    <div className="fixed right-3 bottom-3 z-40 flex gap-2 md:right-5 md:bottom-5">
      <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Síguenos en Instagram" className={circulo}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.2" cy="6.8" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      </a>
      <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" aria-label="Escríbenos por WhatsApp" className={circulo}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px] fill-current">
        <path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.27-1.38A9.9 9.9 0 1 0 12.04 2Zm0 1.8a8.1 8.1 0 1 1-4.2 15.03l-.3-.18-3.13.82.84-3.05-.2-.31A8.1 8.1 0 0 1 12.04 3.8Zm-3.3 4.2c-.17 0-.45.06-.69.32-.24.26-.9.88-.9 2.15s.93 2.5 1.06 2.67c.13.17 1.8 2.86 4.45 3.9 2.2.87 2.65.7 3.13.65.48-.04 1.54-.63 1.76-1.24.22-.6.22-1.13.15-1.24-.06-.1-.24-.17-.5-.3-.27-.13-1.54-.76-1.78-.85-.24-.09-.41-.13-.59.13-.17.26-.67.85-.82 1.02-.15.17-.3.2-.57.07-.26-.13-1.1-.4-2.1-1.3-.77-.69-1.3-1.55-1.45-1.8-.15-.27-.02-.4.11-.54.12-.12.26-.3.4-.45.13-.15.17-.26.26-.43.09-.17.04-.33-.02-.46-.07-.13-.59-1.43-.81-1.96-.21-.5-.43-.44-.59-.45h-.5Z" />
      </svg>
      </a>
    </div>
  );
}
