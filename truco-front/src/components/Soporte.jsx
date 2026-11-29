import { WHATSAPP_SOPORTE, linkSoporte, obtenerUsuario } from "../config";

/** Globito de chat (genérico, no es el logo de WhatsApp). */
function IconoChat({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4A8 8 0 1 1 20 11.5Z" />
      <path d="M8.5 10.5h7M8.5 13.5h4.5" />
    </svg>
  );
}

/** Mensaje con el que arranca la charla, así soporte sabe quién escribe. */
export function mensajeSoporte(extra) {
  const usuario = obtenerUsuario();
  return `Hola! ${usuario ? `Soy ${usuario} en TrucoClub. ` : ""}${extra ?? "Necesito ayuda con "}`;
}

/** Tarjeta de soporte: un toque y abre nuestro WhatsApp con el mensaje ya escrito. */
export default function Soporte() {
  if (!WHATSAPP_SOPORTE) return null; // sin número cargado no mostramos nada

  return (
    <section className="mt-4 rounded-3xl bg-white/[.04] ring-1 ring-white/10 p-4 flex items-center gap-3.5">
      <div className="w-11 h-11 shrink-0 rounded-2xl bg-emerald-500/15 text-emerald-300 grid place-items-center">
        <IconoChat className="w-6 h-6" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-bold leading-tight">¿Necesitás ayuda?</p>
        <p className="text-xs text-white/55 mt-0.5">Depósitos, retiros o cualquier duda.</p>
      </div>
      <a
        href={linkSoporte(mensajeSoporte())}
        target="_blank"
        rel="noopener noreferrer"
        className="shrink-0 h-10 px-4 rounded-full bg-emerald-500 active:bg-emerald-600 sm:hover:bg-emerald-400 text-sm font-semibold flex items-center gap-1.5 transition active:scale-95"
      >
        WhatsApp
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 17 17 7M9 7h8v8" />
        </svg>
      </a>
    </section>
  );
}
