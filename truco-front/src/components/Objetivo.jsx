import { useCallback, useEffect, useState } from "react";
import { API_URL, pedirConSesion } from "../config";

/**
 * Objetivo diario: "Jugá 5 partidos" (con plata) → premio: un partido sin comisión (vale solo ese día).
 *
 * El servidor (GET /api/usuarios/objetivo) devuelve:
 *   { jugadasHoy, meta, montosHoy, topeEnCurso, cumplidoHoy, beneficios: [{ tope, vence }], reinicio }
 * El premio vale para una mesa de hasta "tope" (el promedio de lo que pusiste en esas 5), se usa solo al ganar
 * y hay que usarlo ese mismo día: a las 00:00 se pierde y el objetivo arranca de nuevo.
 */

export const pesosSinCentavos = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });

/** Trae el objetivo del día. Devuelve [objetivo, recargar]. */
export function useObjetivo(activo = true) {
  const [objetivo, setObjetivo] = useState(null);
  const recargar = useCallback(
    () =>
      pedirConSesion(`${API_URL}/api/usuarios/objetivo`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((o) => {
          setObjetivo(o);
          return o;
        })
        .catch(() => null),
    []
  );
  useEffect(() => {
    if (activo) recargar();
  }, [activo, recargar]);
  return [objetivo, recargar];
}

/** El tope más alto entre los premios disponibles (0 si no tiene ninguno). */
export const mejorTope = (objetivo) => Math.max(0, ...(objetivo?.beneficios ?? []).map((b) => Number(b.tope)));

/** ¿Ganar una mesa de este monto sería sin comisión? */
export const cubreMonto = (objetivo, monto) => Number(monto) > 0 && Number(monto) <= mejorTope(objetivo);

export const IconoRegalo = ({ className = "w-5 h-5" }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3.5" y="8" width="17" height="4.5" rx="1" />
    <path d="M5 12.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7.5M12 8v13" />
    <path d="M12 8S10.5 3.5 8 4.2C6 4.8 7 8 12 8zM12 8s1.5-4.5 4-3.8C18 4.8 17 8 12 8z" />
  </svg>
);

const IconoCheck = ({ className = "w-6 h-6" }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12 5 5 9-10" />
  </svg>
);

/** "en 5 h", "en 40 min" hasta las 00:00. */
function faltaPara(iso) {
  const ms = new Date(iso).getTime() - Date.now();
  if (!(ms > 0)) return "pronto";
  const min = Math.round(ms / 60000);
  return min >= 60 ? `en ${Math.round(min / 60)} h` : `en ${Math.max(1, min)} min`;
}

/** Barra en partes: una por partida. */
export function Segmentos({ hechas, meta, cumplido, className = "h-2" }) {
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${meta}, 1fr)` }}>
      {Array.from({ length: meta }, (_, i) => (
        <span
          key={i}
          className={`${className} rounded-full transition-colors duration-500 ${
            i < hechas ? (cumplido ? "bg-emerald-400" : "bg-gradient-to-r from-amber-200 to-amber-400") : "bg-white/10"
          }`}
        />
      ))}
    </div>
  );
}

/** Premio guardado, listo para usar. */
function Ticket({ beneficio, onJugar }) {
  return (
    <div className="mt-3 flex items-center gap-3 rounded-2xl bg-emerald-400/[.08] ring-1 ring-emerald-300/25 pl-3 pr-2 py-2.5">
      <span className="w-9 h-9 shrink-0 rounded-xl bg-emerald-400/15 text-emerald-300 grid place-items-center">
        <IconoRegalo />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-bold leading-tight">Partido sin comisión</span>
        <span className="block text-[11px] text-white/60 mt-0.5 leading-snug">
          Ganá una mesa de hasta <b className="text-emerald-200">{pesosSinCentavos.format(beneficio.tope)}</b> y cobrás todo. Usalo antes de las 00:00.
        </span>
      </span>
      {onJugar && (
        <button
          onClick={onJugar}
          className="shrink-0 h-9 px-4 rounded-full text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 active:scale-95 transition"
        >
          Jugar
        </button>
      )}
    </div>
  );
}

/** Tarjeta del inicio. */
export default function ObjetivoDiario({ objetivo, onJugar }) {
  if (!objetivo) return <div className="mt-3 h-[124px] rounded-3xl bg-white/[.04] animate-pulse" />;
  const { jugadasHoy, meta, cumplidoHoy, topeEnCurso, beneficios = [], reinicio } = objetivo;
  const hechas = Math.min(jugadasHoy, meta);
  const faltan = meta - hechas;
  const tienePremio = beneficios.length > 0;
  const yaLoUso = cumplidoHoy && !tienePremio;

  return (
    <section
      className={`mt-3 rounded-3xl p-4 ring-1 transition-colors ${
        cumplidoHoy ? "bg-gradient-to-br from-emerald-400/[.14] to-emerald-400/[.03] ring-emerald-300/25" : "bg-white/[.04] ring-white/10"
      }`}
    >
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold uppercase tracking-wider text-white/50">Objetivo de hoy</p>
        <p className={`text-[11px] ${tienePremio ? "text-emerald-200/80 font-semibold" : "text-white/45"}`}>
          {tienePremio ? `Vence ${faltaPara(reinicio)}` : yaLoUso ? "Mañana hay otro" : `Se reinicia ${faltaPara(reinicio)}`}
        </p>
      </div>

      <div className="mt-2 flex items-center gap-3">
        <div
          className={`w-11 h-11 shrink-0 rounded-2xl grid place-items-center ${
            cumplidoHoy ? "bg-emerald-400/20 text-emerald-300" : "bg-amber-300/15 text-amber-300"
          }`}
        >
          {cumplidoHoy ? <IconoCheck /> : <IconoRegalo className="w-6 h-6" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold leading-tight">
            {cumplidoHoy ? "¡Objetivo cumplido!" : hechas === 0 ? `Jugá ${meta} partidos` : `¡Te ${faltan === 1 ? "falta 1" : `faltan ${faltan}`}!`}
          </p>
          <p className="text-xs text-white/60 mt-0.5 leading-snug">
            {yaLoUso ? "Ya usaste tu partido sin comisión de hoy." : cumplidoHoy ? "Ganaste un partido sin comisión." : "Premio: un partido sin comisión."}
          </p>
        </div>
        <p className={`text-lg font-black tabular-nums ${cumplidoHoy ? "text-emerald-300" : ""}`}>
          {hechas}
          <span className="text-white/40 text-sm font-bold">/{meta}</span>
        </p>
      </div>

      <div className="mt-3">
        <Segmentos hechas={hechas} meta={meta} cumplido={cumplidoHoy} />
      </div>

      {tienePremio && <Ticket beneficio={beneficios[0]} onJugar={onJugar} />}

      {/* Cómo se calcula hasta cuánto vale el premio */}
      {!cumplidoHoy && (
        <p className="mt-3 text-[11px] text-white/50 leading-snug">
          {hechas === 0 ? (
            <>
              El premio vale para una mesa de hasta lo que juegues <b className="text-white/75">en promedio</b> en esos {meta} partidos. Ejemplo: si
              jugás {meta} de $10.000, tu partido sin comisión puede ser de hasta $10.000.
            </>
          ) : (
            <>
              Por ahora jugaste <b className="text-white/75">{pesosSinCentavos.format(topeEnCurso)}</b> de promedio: si terminás así, tu partido sin
              comisión puede ser de hasta {pesosSinCentavos.format(topeEnCurso)}. Si jugás mesas más altas, sube.
            </>
          )}
        </p>
      )}
    </section>
  );
}

/** Franja finita arriba de las mesas: el progreso de hoy o el premio que tenés para usar. */
export function FranjaObjetivo({ objetivo }) {
  if (!objetivo) return null;
  const tope = mejorTope(objetivo);
  if (tope > 0) {
    return (
      <div className="mb-4 flex items-center gap-2.5 rounded-2xl bg-emerald-400/[.08] ring-1 ring-emerald-300/25 px-3.5 py-2.5">
        <span className="text-emerald-300">
          <IconoRegalo />
        </span>
        <p className="flex-1 text-xs text-white/80 leading-snug">
          Hoy, si ganás una mesa de hasta <b className="text-emerald-200">{pesosSinCentavos.format(tope)}</b>, cobrás <b className="text-white">sin comisión</b>. Vence a las 00:00.
        </p>
      </div>
    );
  }
  if (objetivo.cumplidoHoy) return null;
  const hechas = Math.min(objetivo.jugadasHoy, objetivo.meta);
  return (
    <div className="mb-4 rounded-2xl bg-white/[.04] ring-1 ring-white/10 px-3.5 py-2.5">
      <div className="flex items-center justify-between text-xs mb-2">
        <span className="flex items-center gap-1.5 text-white/70">
          <span className="text-amber-300">
            <IconoRegalo className="w-4 h-4" />
          </span>
          Objetivo de hoy: <b className="text-white">partido sin comisión</b>
        </span>
        <b className="tabular-nums">
          {hechas}
          <span className="text-white/40">/{objetivo.meta}</span>
        </b>
      </div>
      <Segmentos hechas={hechas} meta={objetivo.meta} className="h-1.5" />
    </div>
  );
}

/** Etiqueta para las mesas en las que ganar sería sin comisión. */
export function ChipSinComision() {
  return (
    <span className="inline-flex items-center gap-1 h-6 px-2.5 rounded-full bg-emerald-400/15 ring-1 ring-emerald-300/40 text-emerald-300 text-[11px] font-bold tracking-tight whitespace-nowrap">
      <IconoRegalo className="w-3.5 h-3.5" />
      Sin comisión
    </span>
  );
}

/**
 * Interruptor para elegir si esta mesa se juega con el partido sin comisión.
 * Aparece solo si tenés el premio y el monto entra en tu tope.
 */
export function ElegirPremio({ activo, onCambiar }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      onClick={() => onCambiar(!activo)}
      className={`w-full flex items-center gap-3 rounded-2xl px-3.5 py-3 text-left ring-1 transition ${
        activo ? "bg-emerald-400/[.10] ring-emerald-300/35" : "bg-white/[.04] ring-white/10"
      }`}
    >
      <span className={`w-9 h-9 shrink-0 rounded-xl grid place-items-center transition ${activo ? "bg-emerald-400/20 text-emerald-300" : "bg-white/[.06] text-white/45"}`}>
        <IconoRegalo />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-bold leading-tight">Usar mi partido sin comisión</span>
        <span className="block text-[11px] text-white/55 mt-0.5 leading-snug">
          {activo ? "Si ganás, cobrás todo. Si perdés, lo seguís teniendo." : "Esta mesa paga comisión y el premio te queda para otra."}
        </span>
      </span>
      <span className={`relative w-11 shrink-0 rounded-full transition-colors ${activo ? "bg-emerald-500" : "bg-white/15"}`} style={{ height: 26 }}>
        <span
          className={`absolute top-[3px] left-[3px] w-5 h-5 rounded-full bg-white shadow transition-transform ${activo ? "translate-x-[18px]" : ""}`}
        />
      </span>
    </button>
  );
}

/** Al terminar una partida con plata: cuánto falta, o el festejo si se acaba de cumplir. */
export function ProgresoFinal({ objetivo, recienCumplido }) {
  if (!objetivo) return null;
  const { jugadasHoy, meta, cumplidoHoy } = objetivo;
  if (recienCumplido) {
    const tope = mejorTope(objetivo);
    return (
      <div className="mt-4 rounded-2xl bg-emerald-400/[.12] ring-1 ring-emerald-300/30 px-3.5 py-3 text-left anim-pop">
        <p className="flex items-center gap-2 text-sm font-bold text-emerald-200">
          <IconoRegalo /> ¡Objetivo de hoy cumplido!
        </p>
        <p className="text-xs text-white/70 mt-1 leading-snug">
          Hoy, si ganás una mesa de hasta <b className="text-white">{pesosSinCentavos.format(tope)}</b> (lo que jugaste en promedio), cobrás sin
          comisión. Tenés tiempo hasta las 00:00.
        </p>
      </div>
    );
  }
  if (cumplidoHoy) return null;
  const hechas = Math.min(jugadasHoy, meta);
  const faltan = meta - hechas;
  return (
    <div className="mt-4 rounded-2xl bg-white/[.06] ring-1 ring-white/10 px-3.5 py-3 text-left">
      <div className="flex items-center justify-between text-xs mb-2">
        <span className="text-white/70">Objetivo de hoy</span>
        <b className="text-amber-200">{faltan === 1 ? "¡Te falta 1!" : `Te faltan ${faltan}`}</b>
      </div>
      <Segmentos hechas={hechas} meta={meta} className="h-1.5" />
      <p className="text-[11px] text-white/50 mt-2">Premio: un partido sin comisión</p>
    </div>
  );
}
