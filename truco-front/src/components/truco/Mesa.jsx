import { pesos } from "../plata";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Carta, Dorso, HuecoCarta } from "./Carta";
import Marcador from "./Marcador";
import { ProgresoFinal, IconoRegalo } from "../Objetivo";

const SEGUNDOS_TURNO = 15;

// Tiempos de los cantos. Los botones se habilitan antes (BLOQUEO_CANTO_MS = 600, BLOQUEO_RESPUESTA_MS = 300 y
// BLOQUEO_ENVIDO_MS = 700 + 1400 + 400 en Partida.java): el globo y las nubes se siguen viendo mientras jugás.
const DURACION_GLOBO_MS = 1100; // cuánto se ve un canto o una respuesta
const INICIO_TANTOS_MS = 700; // del "quiero" al primer tanto
const ENTRE_TANTOS_MS = 1400; // entre un tanto y el otro
const SUMAR_PUNTOS_MS = 300; // después del último tanto se suman los puntos
const OCULTAR_TANTOS_MS = 1500; // después del último tanto desaparecen las nubes
const MINIMO_ENTRE_ACCIONES_MS = 300; // un doble click no puede ser dos acciones
const ESPERA_RESPUESTA_MS = 2500; // si el servidor no contesta una acción, se vuelve a habilitar

const TONOS = {
  envido: "bg-sky-600 active:bg-sky-700 sm:hover:bg-sky-500",
  flor: "bg-fuchsia-600 active:bg-fuchsia-700 sm:hover:bg-fuchsia-500",
  truco: "bg-orange-500 active:bg-orange-600 sm:hover:bg-orange-400",
  quiero: "bg-emerald-500 active:bg-emerald-600 sm:hover:bg-emerald-400",
  noquiero: "bg-rose-600 active:bg-rose-700 sm:hover:bg-rose-500",
  neutro: "bg-white/10 active:bg-white/20 sm:hover:bg-white/15 text-white/90 ring-1 ring-white/15",
};

function Boton({ children, onClick, tono = "neutro", disabled = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${TONOS[tono]} grow basis-[22%] sm:basis-auto sm:grow-0 min-w-[70px] h-11 sm:h-10 [@media(max-height:700px)]:h-10 px-2 sm:px-4 rounded-full
        text-white text-[13px] sm:text-sm font-semibold tracking-tight leading-tight shadow-lg shadow-black/30 transition active:scale-95 disabled:opacity-40 disabled:pointer-events-none`}
    >
      {children}
    </button>
  );
}

/** Cuenta regresiva local a partir de los milisegundos que manda el servidor. */
function useCuentaRegresiva(msRestantes, version) {
  const [fin, setFin] = useState(null);
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    setFin(msRestantes >= 0 ? Date.now() + msRestantes : null);
    setAhora(Date.now());
  }, [msRestantes, version]);

  useEffect(() => {
    if (fin === null) return;
    const id = setInterval(() => setAhora(Date.now()), 200);
    return () => clearInterval(id);
  }, [fin]);

  if (fin === null) return null;
  // Si hay tiempo extra (ej. después del envido) se queda en 15 hasta que empieza a correr
  return Math.max(0, Math.min(SEGUNDOS_TURNO, Math.ceil((fin - ahora) / 1000)));
}

/**
 * Frena las acciones mientras se canta algo (lo dice el servidor en msBloqueo) y desde que se manda una acción
 * hasta que el servidor contesta. El permiso se mira en el momento del click, no en el último dibujo.
 */
function useBloqueo(msBloqueo, vista) {
  const hasta = useRef(0);
  const enviada = useRef({ version: null, hasta: 0, minimo: 0 });
  const [bloqueado, setBloqueado] = useState(false);
  const [envios, setEnvios] = useState(0);

  // useLayoutEffect: se bloquea antes de que se dibujen los botones nuevos
  useLayoutEffect(() => {
    hasta.current = Date.now() + (msBloqueo ?? 0);
    let t;
    const revisar = () => {
      const esperando = enviada.current.version === vista.versionAccion ? enviada.current.hasta : 0;
      const falta = Math.max(hasta.current, enviada.current.minimo, esperando) - Date.now();
      setBloqueado(falta > 0);
      if (falta > 0) t = setTimeout(revisar, falta + 5);
    };
    revisar();
    return () => clearTimeout(t);
  }, [msBloqueo, vista, envios]);

  const intentar = (accion) => {
    const ahora = Date.now();
    if (ahora < hasta.current || ahora < enviada.current.minimo) return;
    if (enviada.current.version === vista.versionAccion && ahora < enviada.current.hasta) return;
    if (!accion()) return; // no había conexión: no se mandó nada
    enviada.current = { version: vista.versionAccion, hasta: ahora + ESPERA_RESPUESTA_MS, minimo: ahora + MINIMO_ENTRE_ACCIONES_MS };
    setEnvios((n) => n + 1);
  };
  return [bloqueado, intentar];
}

/** Avatar con un anillo que se va vaciando mientras le corre el tiempo. */
function Avatar({ nombre, segundos }) {
  const corre = segundos !== null && segundos !== undefined;
  const radio = 26;
  const largo = 2 * Math.PI * radio;
  const fraccion = corre ? segundos / SEGUNDOS_TURNO : 0;
  const urgente = corre && segundos <= 5;
  const color = urgente ? "#fb7185" : "#fcd34d";
  return (
    <div className="relative w-12 h-12 sm:w-14 sm:h-14 grid place-items-center shrink-0">
      {corre && (
        // Anillo grueso que se va vaciando, con un brillo del mismo color (rojo en los últimos 5 segundos)
        <svg
          viewBox="0 0 60 60"
          className={`absolute -inset-2 w-[calc(100%+16px)] h-[calc(100%+16px)] -rotate-90 ${urgente ? "animate-pulse" : ""}`}
          style={{ filter: `drop-shadow(0 0 5px ${color})` }}
        >
          <circle cx="30" cy="30" r={radio} fill="none" stroke="rgba(0,0,0,.4)" strokeWidth="5.5" />
          <circle
            cx="30" cy="30" r={radio} fill="none"
            stroke={color} strokeWidth="5.5" strokeLinecap="round"
            strokeDasharray={largo} strokeDashoffset={largo * (1 - fraccion)}
            style={{ transition: "stroke-dashoffset .25s linear" }}
          />
        </svg>
      )}
      <div className="w-full h-full rounded-full grid place-items-center text-lg sm:text-xl font-bold uppercase bg-gradient-to-br from-amber-200 to-amber-500 text-neutral-900">
        {nombre?.[0] ?? "?"}
      </div>
      {corre && (
        <span className={`absolute -bottom-2 -right-2 min-w-6 h-6 px-1 rounded-full grid place-items-center text-xs font-extrabold tabular-nums shadow ring-2 ring-black/20
          ${urgente ? "bg-rose-500 text-white" : "bg-amber-300 text-neutral-900"}`}>
          {segundos}
        </span>
      )}
    </div>
  );
}


/**
 * Globo de los cantos (TRUCO, QUIERO...).
 * lado="abajo": sale debajo del jugador (rival) · lado="arriba": sale arriba, alineado a la izquierda (yo).
 */
function Globo({ texto, lado = "arriba" }) {
  const pos =
    lado === "abajo"
      ? "left-1/2 -translate-x-1/2 top-full mt-1.5 sm:left-full sm:translate-x-0 sm:top-1/2 sm:-translate-y-1/2 sm:mt-0 sm:ml-3"
      : "left-0 bottom-full mb-2";
  return (
    <div className={`absolute z-30 pointer-events-none ${pos}`}>
      <div className="anim-pop bg-white text-neutral-900 text-sm sm:text-base font-extrabold uppercase tracking-tight px-3.5 py-1.5 rounded-full shadow-xl whitespace-nowrap">
        {texto}
      </div>
    </div>
  );
}

/** Nube con los tantos del envido (o de la flor). */
function Nube({ texto, lado = "arriba", tipo = "ENVIDO" }) {
  const esNumero = /^\d+$/.test(texto);
  const pos =
    lado === "abajo"
      ? "left-1/2 -translate-x-1/2 top-full mt-1.5 sm:left-auto sm:right-full sm:translate-x-0 sm:top-1/2 sm:-translate-y-1/2 sm:mt-0 sm:mr-4"
      : "left-0 bottom-full mb-2";
  return (
    <div className={`absolute z-30 pointer-events-none ${pos}`}>
      <div className="anim-pop bg-white text-neutral-900 rounded-[1.4rem] px-4 py-1.5 shadow-xl whitespace-nowrap text-center">
        {esNumero ? (
          <span className="flex items-baseline gap-1">
            <span className="text-2xl font-black tabular-nums leading-none">{texto}</span>
            <span className="text-[10px] font-semibold uppercase text-neutral-500">{tipo === "FLOR" ? "de flor" : "de envido"}</span>
          </span>
        ) : (
          <span className="text-sm font-extrabold">Son buenas</span>
        )}
      </div>
    </div>
  );
}

/**
 * Una baza: la carta del rival va arriba (de su lado) y la mía abajo (del mío), encimadas,
 * así se ve quién tiró cada una. La carta que MATA queda por encima de la que pierde
 * (en parda, queda encima la que se tiró segunda).
 */
function Baza({ suya, mia, abrioYo }) {
  let mataLaMia = true;
  if (suya && mia) {
    const empate = mia.jerarquiaTruco === suya.jerarquiaTruco;
    mataLaMia = empate ? !abrioYo : mia.jerarquiaTruco > suya.jerarquiaTruco;
  }
  return (
    <div className="relative w-[var(--carta-mesa)] h-[calc(var(--carta-mesa)*2.62)]">
      {suya && (
        <div className={`absolute left-0 top-0 ${mataLaMia ? "z-0" : "z-20"}`}>
          <Carta key={suya.id} carta={suya} tam="mesa" className="anim-tirar-arriba" />
        </div>
      )}
      {mia && (
        <div className={`absolute left-0 top-[calc(var(--carta-mesa)*1.07)] ${mataLaMia ? "z-20" : "z-0"}`}>
          <Carta key={mia.id} carta={mia} tam="mesa" className="anim-tirar-abajo" />
        </div>
      )}
    </div>
  );
}

export default function Mesa({ vista, conectado, acciones: enviar, onSalir, onAbandonar, objetivo, recienCumplido, comision = 5 }) {
  const { yo, rival } = vista;
  const [bloqueado, intentar] = useBloqueo(vista.msBloqueo, vista);
  const acciones = {
    // Si tenés flor y todavía no la cantaste, tocar una carta canta la flor (es obligatoria)
    jugar: (i) => intentar(() => (vista.puedoCantarFlor && vista.turno === vista.yo.nombre ? enviar.cantar("flor") : enviar.jugar(i))),
    cantar: (a) => intentar(() => enviar.cantar(a)),
    responder: (a) => intentar(() => enviar.responder(a)),
  };
  const [globo, setGlobo] = useState(null);
  const [nubes, setNubes] = useState([]); // tantos del envido que se están mostrando
  const [copiado, setCopiado] = useState(false);
  const [mostrarFin, setMostrarFin] = useState(false);
  const [confirmarSalida, setConfirmarSalida] = useState(false);
  const nubesHasta = useRef(0); // hasta cuándo se están mostrando los tantos del envido
  // Los puntos del envido se anotan recién cuando terminan de cantarse los tantos
  const [puntosCongelados, setPuntosCongelados] = useState(null);
  const puntosAntes = useRef({ yo: yo.puntos, rival: rival.puntos });
  const seqVisto = useRef(vista.cantoSeq);
  const envidoVisto = useRef(vista.envidoSeq);
  const cantosRef = useRef(vista.envidoCantos);
  cantosRef.current = vista.envidoCantos;

  // Globo cada vez que alguien canta o responde
  useEffect(() => {
    if (vista.cantoSeq === seqVisto.current) return;
    seqVisto.current = vista.cantoSeq;
    if (!vista.cantoTexto) return;
    setGlobo({ texto: vista.cantoTexto, de: vista.cantoDe });
    const t = setTimeout(() => setGlobo(null), DURACION_GLOBO_MS);
    return () => clearTimeout(t);
  }, [vista.cantoSeq, vista.cantoTexto, vista.cantoDe]);

  // Nubes del envido: primero el mano, después el pie ("son buenas" si pierde)
  useEffect(() => {
    if (vista.envidoSeq === envidoVisto.current) return;
    envidoVisto.current = vista.envidoSeq;
    const cantos = cantosRef.current ?? [];
    const finCantos = INICIO_TANTOS_MS + cantos.length * ENTRE_TANTOS_MS;
    const total = finCantos + OCULTAR_TANTOS_MS;
    nubesHasta.current = Date.now() + total;
    setPuntosCongelados(puntosAntes.current); // seguimos mostrando los puntos de antes del envido
    const timers = cantos.map((c, i) => setTimeout(() => setNubes((prev) => [...prev, c]), INICIO_TANTOS_MS + i * ENTRE_TANTOS_MS));
    timers.push(setTimeout(() => setNubes([]), total));
    timers.push(setTimeout(() => setPuntosCongelados(null), finCantos + SUMAR_PUNTOS_MS));
    return () => timers.forEach(clearTimeout);
  }, [vista.envidoSeq]);

  // Guardamos los puntos de cada actualización (va después del efecto de las nubes a propósito)
  useEffect(() => {
    puntosAntes.current = { yo: yo.puntos, rival: rival.puntos };
  }, [yo.puntos, rival.puntos]);

  // El cartel de "partido terminado" aparece después de que se cantaron los tantos
  // (si se ganó con el envido) o un momento después de la última jugada.
  useEffect(() => {
    if (vista.estado !== "TERMINADO") {
      setMostrarFin(false);
      return;
    }
    // Si el rival abandonó, el cartel sale enseguida
    const espera = vista.abandonoDe ? 0 : Math.max(1200, nubesHasta.current - Date.now() + 300);
    const t = setTimeout(() => setMostrarFin(true), espera);
    return () => clearTimeout(t);
  }, [vista.estado, vista.abandonoDe]);

  const estado = vista.estado;
  const esperandoRival = estado === "ESPERANDO_JUGADORES";
  const esMiTurno = estado === "ESPERANDO_CARTA" && vista.turno === yo.nombre;
  const meTocaResponder = vista.debeResponder === yo.nombre;
  const bloqueadoPorCuatro = esMiTurno && vista.cartaEnMesaEsCuatro;
  const linkInvitacion = `${window.location.origin}/juego?mesa=${vista.mesaId}`;

  // Reloj: ¿a quién le corre el tiempo?
  const segundos = useCuentaRegresiva(vista.msRestantes, vista.versionAccion);
  const quienCorre =
    estado === "ESPERANDO_CARTA" ? vista.turno : estado.startsWith("ESPERANDO_RESPUESTA") ? vista.debeResponder : null;
  const segundosDe = (nombre) => (quienCorre === nombre ? segundos : null);
  const nubeDe = (nombre) => nubes.find((n) => n.jugador === nombre);

  // El canto (truco, envido...) queda a la vista hasta que el otro responda.
  // Las respuestas (quiero, no quiero, al mazo) se ven un ratito y desaparecen.
  const cantoPendiente =
    estado.startsWith("ESPERANDO_RESPUESTA") && vista.debeResponder
      ? { texto: vista.ultimoGrito, de: vista.debeResponder === yo.nombre ? rival.nombre : yo.nombre }
      : null;
  const globoDe = (nombre) => {
    if (nubeDe(nombre)) return null; // el tanto ocupa el mismo lugar que el globo
    if (globo && globo.de === nombre) return globo.texto;
    if (cantoPendiente && cantoPendiente.de === nombre) return cantoPendiente.texto;
    return null;
  };

  const copiarLink = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: "Truco Club", text: "¿Echamos un truco?", url: linkInvitacion });
        return;
      }
      await navigator.clipboard.writeText(linkInvitacion);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch {
      /* el usuario canceló el menú de compartir */
    }
  };

  // Mismos colores que las etiquetas de las mesas: A 15 celeste, A 30 ámbar
  const colorPuntos = Number(vista.puntosPartido) === 15 ? "bg-sky-300 text-sky-950" : "bg-amber-300 text-amber-950";

  // ---------------------------------------------- botones según el momento
  const botones = [];
  // Con flor podés cantar flor (anula el envido) o jugártela al envido (y perdés la flor en esta mano)
  const tengoFlor = !!vista.puedoCantarFlor;
  const botonFlor = (onClick) => (
    <Boton key="flor" disabled={bloqueado} tono="flor" onClick={onClick}>
      Flor
    </Boton>
  );

  if (esMiTurno && !bloqueadoPorCuatro) {
    if (tengoFlor) botones.push(botonFlor(() => acciones.cantar("flor")));
    if (vista.manoActual === 1 && !vista.envidoCerrado && vista.puntosEnJuegoTruco === 1) {
      botones.push(
        <Boton key="e" disabled={bloqueado} tono="envido" onClick={() => acciones.cantar("envido")}>Envido</Boton>,
        <Boton key="re" disabled={bloqueado} tono="envido" onClick={() => acciones.cantar("real envido")}>Real envido</Boton>,
        <Boton key="fe" disabled={bloqueado} tono="envido" onClick={() => acciones.cantar("falta envido")}>Falta envido</Boton>,
      );
    }
    const nivel = vista.puntosEnJuegoTruco;
    if (nivel === 1) {
      botones.push(<Boton key="t" disabled={bloqueado} tono="truco" onClick={() => acciones.cantar("truco")}>Truco</Boton>);
    } else if (vista.quienTieneElQuieroTruco === yo.nombre && nivel < 4) {
      const siguiente = nivel === 2 ? "retruco" : "vale cuatro";
      botones.push(
        <Boton key="t" disabled={bloqueado} tono="truco" onClick={() => acciones.cantar(siguiente)}>
          {nivel === 2 ? "Retruco" : "Vale cuatro"}
        </Boton>,
      );
    }
    botones.push(<Boton key="m" disabled={bloqueado} onClick={() => acciones.cantar("irse_al_mazo")}>Al mazo</Boton>);
  }

  if (meTocaResponder && estado === "ESPERANDO_RESPUESTA_ENVIDO") {
    const g = vista.ultimoGrito;
    // Te cantaron envido y tenés flor: cantar flor anula el envido
    if (tengoFlor) botones.push(botonFlor(() => acciones.responder("flor")));
    botones.push(
      <Boton key="q" disabled={bloqueado} tono="quiero" onClick={() => acciones.responder("quiero")}>Quiero</Boton>,
      <Boton key="nq" disabled={bloqueado} tono="noquiero" onClick={() => acciones.responder("no quiero")}>No quiero</Boton>,
    );
    if (g === "ENVIDO" && vista.puntosEnJuegoEnvido === 2)
      botones.push(<Boton key="e" disabled={bloqueado} tono="envido" onClick={() => acciones.responder("envido")}>Envido</Boton>);
    if (g === "ENVIDO")
      botones.push(<Boton key="re" disabled={bloqueado} tono="envido" onClick={() => acciones.responder("real envido")}>Real envido</Boton>);
    if (g !== "FALTA ENVIDO")
      botones.push(<Boton key="fe" disabled={bloqueado} tono="envido" onClick={() => acciones.responder("falta envido")}>Falta envido</Boton>);
  }

  // Contra un truco no hay "No quiero": irse al mazo vale lo mismo
  if (meTocaResponder && estado === "ESPERANDO_RESPUESTA_TRUCO") {
    const g = vista.ultimoGrito;
    botones.push(<Boton key="q" disabled={bloqueado} tono="quiero" onClick={() => acciones.responder("quiero")}>Quiero</Boton>);
    if (g === "TRUCO")
      botones.push(<Boton key="rt" disabled={bloqueado} tono="truco" onClick={() => acciones.responder("retruco")}>Retruco</Boton>);
    if (g === "RETRUCO")
      botones.push(<Boton key="v4" disabled={bloqueado} tono="truco" onClick={() => acciones.responder("vale cuatro")}>Vale cuatro</Boton>);
    // "La flor está primero" / "el envido está primero": se puede contestar el truco con flor o envido
    if (tengoFlor) botones.push(botonFlor(() => acciones.responder("flor")));
    if (g === "TRUCO" && vista.manoActual === 1 && !vista.envidoCerrado && vista.puntosEnJuegoEnvido === 0 && !vista.trucoPendiente) {
      botones.push(
        <Boton key="e" disabled={bloqueado} tono="envido" onClick={() => acciones.responder("envido")}>Envido</Boton>,
        <Boton key="re" disabled={bloqueado} tono="envido" onClick={() => acciones.responder("real envido")}>Real envido</Boton>,
        <Boton key="fe" disabled={bloqueado} tono="envido" onClick={() => acciones.responder("falta envido")}>Falta envido</Boton>,
      );
    }
    botones.push(<Boton key="m" disabled={bloqueado} onClick={() => acciones.cantar("irse_al_mazo")}>Al mazo</Boton>);
  }

  // Los dos tienen flor: con flor me achico, contraflor o contraflor al resto.
  // A la contraflor: quiero, no quiero o al resto. Al resto: quiero o no quiero.
  if (meTocaResponder && estado === "ESPERANDO_RESPUESTA_FLOR") {
    const nivel = vista.florNivel;
    if (nivel === "FLOR") {
      botones.push(
        <Boton key="ach" disabled={bloqueado} tono="noquiero" onClick={() => acciones.responder("con flor me achico")}>Con flor me achico</Boton>,
        <Boton key="cf" disabled={bloqueado} tono="flor" onClick={() => acciones.responder("contraflor")}>Contraflor</Boton>,
        <Boton key="cfr" disabled={bloqueado} tono="flor" onClick={() => acciones.responder("contraflor al resto")}>Contraflor al resto</Boton>,
      );
    } else if (nivel === "CONTRAFLOR") {
      botones.push(
        <Boton key="q" disabled={bloqueado} tono="quiero" onClick={() => acciones.responder("quiero")}>Quiero</Boton>,
        <Boton key="nq" disabled={bloqueado} tono="noquiero" onClick={() => acciones.responder("no quiero")}>No quiero</Boton>,
        <Boton key="cfr" disabled={bloqueado} tono="flor" onClick={() => acciones.responder("contraflor al resto")}>Contraflor al resto</Boton>,
      );
    } else {
      botones.push(
        <Boton key="q" disabled={bloqueado} tono="quiero" onClick={() => acciones.responder("quiero")}>Quiero</Boton>,
        <Boton key="nq" disabled={bloqueado} tono="noquiero" onClick={() => acciones.responder("no quiero")}>No quiero</Boton>,
      );
    }
  }

  // Para lectores de pantalla: el último tanto que se cantó o, si no, el último canto
  const ultimaNube = nubes[nubes.length - 1];
  const anuncio = ultimaNube
    ? `${ultimaNube.jugador}: ${ultimaNube.texto}`
    : globo
      ? `${globo.de}: ${globo.texto}`
      : cantoPendiente
        ? `${cantoPendiente.de}: ${cantoPendiente.texto}`
        : "";

  const yoVisible = puntosCongelados ? { ...yo, puntos: puntosCongelados.yo } : yo;
  const rivalVisible = puntosCongelados ? { ...rival, puntos: puntosCongelados.rival } : rival;

  return (
    <div className="h-[100dvh] w-full bg-app text-white flex flex-col overflow-hidden select-none">
      <p role="status" aria-live="assertive" className="sr-only">{anuncio}</p>
      {/* En el celular el paño ocupa toda la pantalla; en la compu queda como una mesa centrada */}
      <main className="flex-1 min-h-0 flex justify-center sm:p-3">
        <section className="relative w-full max-w-4xl h-full pano sm:rounded-[1.75rem] flex flex-col items-center pt-[max(env(safe-area-inset-top),8px)] pb-[max(env(safe-area-inset-bottom),8px)] px-2">
          {/* Arriba: salir · tanteador · a cuántos puntos */}
          <div className="w-full flex items-center justify-between gap-2 px-1 shrink-0">
            <button
              onClick={() => (estado === "TERMINADO" ? onSalir() : setConfirmarSalida(true))}
              title="Abandonar la partida"
              className="w-9 h-9 grid place-items-center rounded-full bg-black/25 text-white/70 active:bg-black/45 sm:hover:bg-black/35"
            >
              ✕
            </button>
            <Marcador yo={yoVisible} rival={rivalVisible} />
            <span title="Puntos del partido" className={`min-w-9 h-9 px-2 grid place-items-center rounded-xl text-sm font-extrabold tabular-nums shadow ${colorPuntos}`}>
              {vista.puntosPartido}
            </span>
          </div>
          {!conectado && (
            <span className="absolute top-14 left-1/2 -translate-x-1/2 z-30 text-xs bg-rose-500/90 rounded-full px-3 py-1">Reconectando...</span>
          )}

          {/* RIVAL */}
          <div className="relative flex items-center gap-2.5 mt-2 shrink-0">
            {globoDe(rival.nombre) && <Globo key={globoDe(rival.nombre)} texto={globoDe(rival.nombre)} lado="abajo" />}
            {nubeDe(rival.nombre) && <Nube texto={nubeDe(rival.nombre).texto} lado="abajo" tipo={vista.tantosTipo} />}
            <Avatar nombre={rival.nombre} segundos={segundosDe(rival.nombre)} />
            <span className="text-sm font-semibold text-white/90 max-w-[110px] truncate">{rival.nombre ?? "Rival"}</span>
            {/* Ancho fijo de 3 cartas: cuando el rival tira, su avatar y su nombre no se corren */}
            <div className="flex -space-x-3 ml-1 w-[calc(var(--carta-chica)*3-24px)]">
              {Array.from({ length: rival.cartasEnMano }, (_, i) => (
                <Dorso key={i} tam="chica" className={["-rotate-6", "rotate-0", "rotate-6"][i]} />
              ))}
              {/* Sin cartas igual guarda el lugar, para que la mesa no se mueva */}
              {rival.cartasEnMano === 0 && <HuecoCarta tam="chica" />}
            </div>
          </div>

          {/* CENTRO: las cartas tiradas */}
          <div className="relative flex-1 min-h-0 w-full grid place-items-center">
            <div className="flex items-start justify-center gap-3.5 sm:gap-8">
              {[0, 1, 2].map((i) => (
                <Baza
                  key={i}
                  suya={rival.cartasJugadas[i]}
                  mia={yo.cartasJugadas[i]}
                  abrioYo={vista.abreBazas ? vista.abreBazas[i] === yo.nombre : false}
                />
              ))}
            </div>

            {/* Al terminar la ronda, el que ganó el envido muestra sus cartas */}
            {vista.envidoMostrado && (
              <div className="absolute inset-0 z-20 grid place-items-center">
                <div className="anim-pop flex flex-col items-center gap-2 bg-black/55 backdrop-blur-sm ring-1 ring-white/15 rounded-2xl px-4 py-3 shadow-2xl">
                  <span className="text-xs sm:text-sm text-white/80">
                    <b className="text-white">
                      {vista.envidoMostrado.jugador === yo.nombre ? (vista.tantosTipo === "FLOR" ? "Tu flor" : "Tus tantos") : vista.envidoMostrado.jugador}
                    </b>
                    {vista.envidoMostrado.jugador !== yo.nombre && vista.tantosTipo === "FLOR" ? " · flor" : ""} ·{" "}
                    <b className="text-amber-300 tabular-nums">{vista.envidoMostrado.tantos}</b>
                    {vista.tantosTipo === "FLOR" && vista.florPuntos > 0 && (
                      <b className="text-emerald-300 tabular-nums"> · +{vista.florPuntos}</b>
                    )}
                  </span>
                  <div className="flex gap-2">
                    {vista.envidoMostrado.cartas.map((c) => (
                      <Carta key={c.id} carta={c} tam="md" />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* MI MANO, con mi avatar al costado */}
          <div className="relative w-full flex justify-center items-end shrink-0 pt-2 pb-4">
            <div className="absolute left-1 sm:left-4 bottom-0 z-20 flex flex-col items-center gap-0.5">
              <div className="relative">
                {globoDe(yo.nombre) && <Globo key={globoDe(yo.nombre)} texto={globoDe(yo.nombre)} />}
                {nubeDe(yo.nombre) && <Nube texto={nubeDe(yo.nombre).texto} tipo={vista.tantosTipo} />}
                <Avatar nombre={yo.nombre} segundos={segundosDe(yo.nombre)} />
              </div>
              <span className="text-[11px] font-semibold text-white/80 max-w-[64px] truncate">{yo.nombre}</span>
            </div>
            <div className="flex justify-center -space-x-5 sm:-space-x-6 items-end">
              {/* Sin cartas igual guarda el lugar, para que la mesa no se mueva al tirar la última */}
              {yo.mano.length === 0 && <HuecoCarta tam="lg" />}
              {yo.mano.map((carta, i) => (
                <Carta
                  key={carta.id}
                  carta={carta}
                  tam="lg"
                  activa={esMiTurno && !bloqueado}
                  apagada={!esMiTurno && !esperandoRival}
                  onClick={() => acciones.jugar(i)}
                  className={`anim-repartir ${
                    yo.mano.length === 3
                      ? ["-rotate-[10deg] translate-y-3", "-translate-y-1", "rotate-[10deg] translate-y-3"][i]
                      : yo.mano.length === 2
                        ? ["-rotate-[6deg]", "rotate-[6deg]"][i]
                        : ""
                  }`}
                />
              ))}
            </div>
          </div>

          {/* BOTONES (adentro del paño, con lugar fijo para que nada salte) */}
          <div className="w-full max-w-2xl h-[92px] sm:h-12 mt-3 shrink-0 flex flex-wrap content-center items-center justify-center gap-2">
            {botones}
          </div>

          {/* SALA DE ESPERA (solo mientras falta el rival) */}
          {esperandoRival && (
            <div className="absolute inset-0 z-40 grid place-items-center bg-black/60 sm:rounded-[1.75rem] backdrop-blur-sm p-4">
              <div className="w-full max-w-xs text-center anim-pop">
                <p className="text-white/60 text-xs font-medium uppercase tracking-[.2em]">Código de la mesa</p>
                <p className="font-mono text-5xl font-bold text-white tracking-[.25em] my-3 select-all">{vista.mesaId}</p>
                <p className={`inline-block text-sm font-semibold rounded-full px-3 py-1 mb-5 ${colorPuntos}`}>
                  Partido a {vista.puntosPartido}
                  {vista.conFlor ? " · con flor" : ""}
                </p>
                <button
                  onClick={copiarLink}
                  className="w-full h-12 bg-white text-neutral-900 font-semibold rounded-full active:scale-95 transition"
                >
                  {copiado ? "¡Link copiado!" : "Invitar rival"}
                </button>
                <p className="flex items-center justify-center gap-2 mt-5 text-white/60 text-sm">
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" /> Esperando rival
                </p>
                <button onClick={onAbandonar} className="mt-6 text-sm text-white/50 underline-offset-4 hover:underline">
                  Cerrar la mesa
                </button>
              </div>
            </div>
          )}

          {/* FIN DEL PARTIDO */}
          {estado === "TERMINADO" && mostrarFin && (
            <div className="absolute inset-0 z-40 grid place-items-center bg-black/65 sm:rounded-[1.75rem] backdrop-blur-sm p-4">
              <div className="w-full max-w-xs text-center anim-pop">
                <div className="text-6xl mb-3">{vista.ganadorPartido === yo.nombre ? "🏆" : "🧉"}</div>
                {vista.abandonoDe && vista.abandonoDe !== yo.nombre && (
                  <p className="text-white/70 mb-1">{vista.abandonoDe} abandonó la partida</p>
                )}
                <p className="text-3xl font-extrabold tracking-tight">
                  {vista.ganadorPartido === yo.nombre ? "¡Ganaste!" : `Ganó ${vista.ganadorPartido}`}
                </p>
                <p className="text-white/60 mt-1 tabular-nums">
                  {yo.puntos} a {rival.puntos}
                </p>
                {Number(vista.monto) > 0 && (
                  <p
                    className={`mt-4 text-2xl font-black tabular-nums ${
                      vista.ganadorPartido === yo.nombre ? "text-emerald-300" : "text-white/50"
                    }`}
                  >
                    {vista.ganadorPartido === yo.nombre ? `+${pesos.format(vista.premio)}` : `−${pesos.format(vista.monto)}`}
                  </p>
                )}
                {/* Cobró sin comisión (premio del objetivo diario) */}
                {Number(vista.monto) > 0 && vista.ganadorPartido === yo.nombre && Number(vista.premio) >= Number(vista.monto) * 2 && (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 ring-1 ring-emerald-300/40 px-3 py-1 text-xs font-semibold text-emerald-200">
                    <IconoRegalo className="w-4 h-4" />
                    Sin comisión · te ahorraste {pesos.format((Number(vista.monto) * 2 * comision) / 100).replace(",00", "")}
                  </p>
                )}
                {Number(vista.monto) > 0 && <ProgresoFinal objetivo={objetivo} recienCumplido={recienCumplido} />}
                <button onClick={onSalir} className="mt-6 w-full h-12 bg-white text-neutral-900 font-semibold rounded-full active:scale-95 transition">
                  Volver a Mesas
                </button>
              </div>
            </div>
          )}
          {/* CONFIRMAR ABANDONO */}
          {confirmarSalida && estado !== "TERMINADO" && (
            <div className="absolute inset-0 z-50 grid place-items-center bg-black/60 sm:rounded-[1.75rem] backdrop-blur-sm p-6" onClick={() => setConfirmarSalida(false)}>
              <div className="w-full max-w-xs rounded-3xl bg-neutral-900 ring-1 ring-white/10 p-6 text-center shadow-2xl anim-pop" onClick={(e) => e.stopPropagation()}>
                <p className="text-xl font-extrabold tracking-tight">¿Seguro que querés abandonar?</p>
                <p className="text-sm text-white/60 mt-2">La partida se termina para los dos y la gana tu rival.</p>
                <div className="flex flex-col gap-2 mt-6">
                  <button
                    onClick={() => {
                      setConfirmarSalida(false);
                      onAbandonar();
                    }}
                    className="h-12 rounded-full bg-rose-600 active:bg-rose-700 sm:hover:bg-rose-500 font-semibold transition active:scale-95"
                  >
                    Sí, abandonar
                  </button>
                  <button
                    onClick={() => setConfirmarSalida(false)}
                    className="h-12 rounded-full bg-white text-neutral-900 font-semibold transition active:scale-95"
                  >
                    Seguir jugando
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
