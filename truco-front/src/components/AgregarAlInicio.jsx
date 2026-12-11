import { useEffect, useState } from "react";
import { Hoja } from "./plata";
import { esIphone, convieneRecordar, dejarParaDespues, hayAgregadoDirecto, agregarDirecto, alCambiar } from "../anclarInicio";

export const IconoCelu = ({ className = "w-6 h-6" }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
    <path d="M10.5 18.5h3" />
    <path d="M12 7v6M9 10h6" />
  </svg>
);

// Íconos iguales a los que ve en el celu, para que los reconozca
const IconoCompartirIphone = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3v12M8 7l4-4 4 4" />
    <path d="M7 11H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1" />
  </svg>
);
const IconoAgregarIphone = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <rect x="4" y="4" width="16" height="16" rx="3.5" />
    <path d="M12 8.5v7M8.5 12h7" />
  </svg>
);
const IconoTresPuntos = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
    <circle cx="12" cy="5" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="12" cy="19" r="2" />
  </svg>
);

function Paso({ n, children }) {
  return (
    <li className="flex items-start gap-3">
      <span className="w-7 h-7 shrink-0 rounded-full bg-amber-300 text-neutral-900 text-sm font-extrabold grid place-items-center">{n}</span>
      <div className="pt-0.5 text-[15px] leading-snug">{children}</div>
    </li>
  );
}

const Boton = ({ children }) => (
  <span className="inline-flex items-center gap-1.5 align-middle mx-0.5 px-2 py-0.5 rounded-lg bg-white/10 ring-1 ring-white/15 font-semibold whitespace-nowrap">
    {children}
  </span>
);

/**
 * "Agregar a tu inicio" (opción del menú de cuenta): los pasos para hacerlo a mano.
 * En iPhone siempre; en Android cuando el navegador no ofrece hacerlo con un toque.
 */
export function HojaPasos({ onCerrar }) {
  const iphone = esIphone();
  return (
    <Hoja titulo="Agregar al inicio" onCerrar={onCerrar}>
      <ol className="space-y-4">
        {iphone ? (
          <>
            <Paso n={1}>
              Tocá <Boton><IconoCompartirIphone /> Compartir</Boton> en la barra de Safari.
            </Paso>
            <Paso n={2}>
              Bajá y elegí <Boton><IconoAgregarIphone /> Agregar a inicio</Boton>.
            </Paso>
            <Paso n={3}>
              Tocá <Boton>Agregar</Boton> arriba a la derecha.
            </Paso>
          </>
        ) : (
          <>
            <Paso n={1}>
              Tocá <Boton><IconoTresPuntos /></Boton> arriba a la derecha del navegador.
            </Paso>
            <Paso n={2}>
              Elegí <Boton>Agregar a la pantalla principal</Boton>.
            </Paso>
            <Paso n={3}>
              Tocá <Boton>Agregar</Boton>.
            </Paso>
          </>
        )}
      </ol>
      <p className="mt-5 text-xs text-white/60 text-center">
        No se descarga nada: es un ícono que abre TrucoClub directo, a pantalla completa.
      </p>
      <button onClick={onCerrar} className="mt-5 w-full h-12 rounded-full font-semibold bg-white/10 hover:bg-white/15">
        Listo
      </button>
    </Hoja>
  );
}

/**
 * Recordatorio en el inicio (de vez en cuando): una fila con "Agregar" y una cruz ("Ahora no").
 * Aparece en el celu, si todavía no la agregó y ya jugó al menos una partida. La cruz la esconde
 * 30 días; a la segunda vez, no aparece más (la opción sigue en el menú de cuenta).
 */
export default function RecordatorioInicio() {
  const [mostrar, setMostrar] = useState(() => convieneRecordar());
  const [pasos, setPasos] = useState(false);
  useEffect(() => alCambiar(() => setMostrar(convieneRecordar())), []);

  if (!mostrar && !pasos) return null;

  const agregar = () => {
    if (hayAgregadoDirecto()) agregarDirecto();
    else setPasos(true);
  };

  return (
    <>
      {mostrar && (
        <section className="mt-3 rounded-2xl bg-emerald-400/[.08] ring-1 ring-emerald-300/20 py-2.5 pl-3 pr-1.5 flex items-center gap-3">
          <div className="w-9 h-9 shrink-0 rounded-xl bg-emerald-400/15 text-emerald-300 grid place-items-center">
            <IconoCelu className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold leading-tight">Agregalo a tu inicio</p>
            <p className="text-[11px] text-white/60 mt-0.5 leading-tight">Un ícono en tu celu para entrar directo</p>
          </div>
          <button
            onClick={agregar}
            className="shrink-0 h-9 px-4 rounded-full text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 active:scale-95 transition"
          >
            Agregar
          </button>
          <button
            onClick={dejarParaDespues}
            aria-label="Ahora no"
            className="shrink-0 w-9 h-9 grid place-items-center rounded-full text-white/50 hover:text-white/80"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </section>
      )}
      {pasos && <HojaPasos onCerrar={() => setPasos(false)} />}
    </>
  );
}
