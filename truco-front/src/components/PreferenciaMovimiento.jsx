import { useState } from "react";
import { guardarMovimiento, movimientoReducido } from "../movimiento";

/** Interruptor para sacar las animaciones de toda la app (incluida la mesa). */
export default function PreferenciaMovimiento() {
  const [reducido, setReducido] = useState(movimientoReducido);
  const alternar = () => {
    guardarMovimiento(!reducido);
    setReducido(!reducido);
  };
  return (
    <button
      type="button"
      role="switch"
      aria-checked={reducido}
      onClick={alternar}
      className="mt-4 w-full min-h-14 rounded-3xl bg-white/[.04] ring-1 ring-white/10 px-4 py-3 flex items-center gap-3.5 text-left"
    >
      <span className="flex-1">
        <span className="block font-bold leading-tight">Reducir animaciones</span>
        <span className="block text-xs text-white/60 mt-0.5">Menos movimiento en la mesa y en los menús.</span>
      </span>
      <span className={`shrink-0 w-12 h-7 rounded-full p-1 transition ${reducido ? "bg-amber-300" : "bg-white/20"}`}>
        <span className={`block w-5 h-5 rounded-full bg-neutral-950 transition ${reducido ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}
