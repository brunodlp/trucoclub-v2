import { obtenerUsuario } from "../config";

/** Globito de chat (genérico, no es el logo de WhatsApp). */
export function IconoChat({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4A8 8 0 1 1 20 11.5Z" />
      <path d="M8.5 10.5h7M8.5 13.5h4.5" />
    </svg>
  );
}

/** Mensaje con el que arranca la charla por WhatsApp, así soporte sabe quién escribe. */
export function mensajeSoporte(extra) {
  const usuario = obtenerUsuario();
  return `Hola! ${usuario ? `Soy ${usuario} en TrucoClub. ` : ""}${extra ?? "Necesito ayuda con "}`;
}
