import { Component } from "react";
import { linkSoporte } from "../config";

/**
 * Si alguna pantalla falla al dibujarse (por ejemplo, llega un dato raro del servidor), React desarma
 * todo y quedaría la pantalla en negro. Esto la atrapa y muestra un mensaje con cómo seguir.
 */
export default class PantallaError extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Error en la pantalla:", error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    const detalle = String(this.state.error?.message ?? this.state.error).slice(0, 120);
    const textoSoporte = `Hola, se me rompió la pantalla en ${window.location.pathname}. Error: ${detalle}`;

    return (
      <div className="min-h-[100dvh] bg-app text-white grid place-items-center px-6">
        <div className="max-w-sm w-full text-center">
          <div className="mx-auto w-16 h-16 rounded-3xl bg-amber-300/15 text-amber-300 grid place-items-center mb-5">
            <svg viewBox="0 0 24 24" className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 9v4M12 17h.01" />
              <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
            </svg>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">Algo salió mal</h1>
          <p className="text-sm text-white/65 mt-2">
            La pantalla tuvo un problema. Tu saldo y tus partidas están a salvo: recargá y seguí jugando.
          </p>
          <div className="mt-7 space-y-2.5">
            <button
              onClick={() => window.location.reload()}
              className="w-full h-12 rounded-full font-semibold bg-amber-300 text-neutral-900 hover:bg-amber-200 active:scale-[.98] transition"
            >
              Recargar
            </button>
            <button
              onClick={() => window.location.assign("/inicio")}
              className="w-full h-12 rounded-full font-semibold bg-white/10 hover:bg-white/15 active:scale-[.98] transition"
            >
              Ir al inicio
            </button>
          </div>
          <a
            href={linkSoporte(textoSoporte)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block mt-5 text-sm font-semibold text-emerald-300"
          >
            Si sigue pasando, escribinos por WhatsApp
          </a>
        </div>
      </div>
    );
  }
}
