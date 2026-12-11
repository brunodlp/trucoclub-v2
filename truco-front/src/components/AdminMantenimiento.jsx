import { useCallback, useEffect, useState } from "react";
import { API_URL, pedirConSesion, leerError } from "../config";
import { Hoja, BotonPrincipal } from "./plata";
import { cadaTanto } from "../cadaTanto";

/**
 * Tarjeta del panel de admin para actualizar el sitio sin cortar partidas:
 * 1) prendés el mantenimiento, 2) esperás a que no quede ninguna partida en juego,
 * 3) hacés push (Render deploya solo), 4) cuando terminó el deploy, lo apagás.
 */
export default function AdminMantenimiento({ onAviso }) {
  const [estado, setEstado] = useState(null); // { activo, enJuego, esperando }
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(() => {
    pedirConSesion(`${API_URL}/api/admin/mantenimiento`)
      .then((r) => (r.ok ? r.json() : null))
      .then((e) => e && setEstado(e))
      .catch(() => {});
  }, []);

  useEffect(() => {
    cargar();
    return cadaTanto(cargar, 3000);
  }, [cargar]);

  const cambiar = async (activo) => {
    setEnviando(true);
    try {
      const res = await pedirConSesion(`${API_URL}/api/admin/mantenimiento`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activo }),
      });
      if (res.ok) {
        setEstado(await res.json());
        onAviso?.(activo ? "Mantenimiento prendido" : "Listo, ya se puede jugar");
      } else {
        onAviso?.(await leerError(res));
      }
    } catch (e) {
      onAviso?.(e.message);
    } finally {
      setEnviando(false);
      setConfirmando(false);
    }
  };

  if (!estado) return <div className="h-24 mb-4 rounded-3xl bg-white/5 animate-pulse" />;

  const { activo, enJuego, esperando } = estado;
  const listo = activo && enJuego === 0;

  return (
    <section
      className={`mb-4 rounded-3xl p-4 ring-1 ${activo ? "bg-amber-300/10 ring-amber-300/30" : "bg-white/[.04] ring-white/10"}`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`w-11 h-11 shrink-0 rounded-2xl grid place-items-center ${
            activo ? "bg-amber-300/15 text-amber-300" : "bg-white/[.07] text-white/60"
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.6 17.2a1.4 1.4 0 0 0 2 2l5.7-5.7a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.1-.6-.6-2.1z" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold leading-tight">Mantenimiento</p>
          <p className="text-xs text-white/60 mt-0.5">
            {activo ? "Prendido: nadie puede crear mesas" : "Apagado: se juega normal"}
          </p>
        </div>
        {/* Interruptor */}
        <button
          role="switch"
          aria-checked={activo}
          aria-label="Modo mantenimiento"
          disabled={enviando}
          onClick={() => (activo ? cambiar(false) : setConfirmando(true))}
          className={`relative shrink-0 w-14 h-8 rounded-full transition disabled:opacity-50 ${activo ? "bg-amber-300" : "bg-white/15"}`}
        >
          <span
            className={`absolute top-1 left-1 w-6 h-6 rounded-full bg-white shadow transition-transform ${activo ? "translate-x-6" : ""}`}
          />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl bg-black/20 py-2.5">
          <p className="text-2xl font-extrabold tabular-nums leading-none">{enJuego}</p>
          <p className="text-[11px] text-white/60 mt-1">Partidas en juego</p>
        </div>
        <div className="rounded-2xl bg-black/20 py-2.5">
          <p className="text-2xl font-extrabold tabular-nums leading-none">{esperando}</p>
          <p className="text-[11px] text-white/60 mt-1">Mesas esperando</p>
        </div>
      </div>

      {activo && (
        <p
          className={`mt-3 text-sm font-semibold flex items-center gap-2 ${listo ? "text-emerald-300" : "text-amber-200"}`}
        >
          {listo ? (
            <>
              <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12 5 5 9-10" />
              </svg>
              Listo, podés hacer el push. Cuando termine el deploy, apagalo.
            </>
          ) : (
            <>
              <span className="w-4 h-4 shrink-0 rounded-full border-2 border-amber-200/40 border-t-amber-200 animate-spin" />
              Esperando que terminen las partidas…
            </>
          )}
        </p>
      )}

      {confirmando && (
        <Hoja titulo="¿Prender mantenimiento?" onCerrar={() => setConfirmando(false)}>
          <ul className="text-sm text-white/70 space-y-2 mb-5 list-disc pl-5">
            <li>Nadie va a poder crear mesas ni entrar a una.</li>
            <li>
              {esperando === 0
                ? "No hay mesas esperando rival."
                : esperando === 1
                  ? "Se cierra la mesa que espera rival y se le devuelve la plata."
                  : `Se cierran las ${esperando} mesas que esperan rival y se les devuelve la plata.`}
            </li>
            <li>
              {enJuego === 0
                ? "No hay partidas en juego: podés hacer el push enseguida."
                : enJuego === 1
                  ? "La partida que se está jugando termina normal."
                  : `Las ${enJuego} partidas que se están jugando terminan normal.`}
            </li>
          </ul>
          <div className="space-y-2.5">
            <BotonPrincipal cargando={enviando} onClick={() => cambiar(true)} className="bg-amber-300 hover:bg-amber-200 text-neutral-900">
              Sí, prender
            </BotonPrincipal>
            <button onClick={() => setConfirmando(false)} className="w-full h-12 rounded-full font-semibold bg-white/10 hover:bg-white/15">
              Volver
            </button>
          </div>
        </Hoja>
      )}
    </section>
  );
}
