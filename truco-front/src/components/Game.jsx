import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import SockJS from "sockjs-client";
import { Client } from "@stomp/stompjs";
import { API_URL, WS_URL, obtenerUsuario, obtenerToken, pedirConSesion, cerrarSesion, leerError } from "../config";
import Mesa from "./truco/Mesa";
import Navegacion, { Encabezado } from "./Navegacion";
import PreferenciaMovimiento from "./PreferenciaMovimiento";
import { pesos, Hoja, BotonPrincipal, Aviso, useSaldoOculto, saldoVisible, BotonOjo } from "./plata";
import { cadaTanto } from "../cadaTanto";
import { marcarQueJugo } from "../anclarInicio";
import { useObjetivo, cubreMonto, FranjaObjetivo, ChipSinComision, ElegirPremio } from "./Objetivo";


async function pedir(url, opciones) {
  const res = await pedirConSesion(url, opciones);
  if (!res.ok) throw new Error(await leerError(res, `Error ${res.status}`));
  const texto = await res.text();
  return texto ? JSON.parse(texto) : null;
}

const mensajeDe = (e) => (e.message === "Failed to fetch" ? "No se pudo conectar con el servidor" : e.message);

/** "$5.000" o "Gratis" para las mesas sin plata. */
const textoMonto = (v) => (Number(v) === 0 ? "Gratis" : pesos.format(v).replace(",00", ""));

// ==========================================================================
// Hoja para armar una mesa: monto (o gratis) y a cuántos puntos
// ==========================================================================
/** Cartel mientras el admin está actualizando el sitio: no se pueden crear mesas ni entrar a una. */
function AvisoMantenimiento() {
  return (
    <div className="mb-5 rounded-3xl bg-amber-300/10 ring-1 ring-amber-300/30 p-5 flex gap-3.5">
      <div className="w-11 h-11 shrink-0 rounded-2xl bg-amber-300/15 text-amber-300 grid place-items-center">
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.6 17.2a1.4 1.4 0 0 0 2 2l5.7-5.7a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.1-.6-.6-2.1z" />
        </svg>
      </div>
      <div className="min-w-0">
        <p className="font-bold leading-tight">Estamos actualizando TrucoClub</p>
        <p className="text-sm text-white/65 mt-1">
          En unos minutos podés volver a jugar. Las partidas que ya empezaron terminan normal y tu saldo está a salvo.
        </p>
      </div>
    </div>
  );
}

function HojaCrear({ montos, comision, saldo, objetivo, onCerrar, onCreada }) {
  const [oculto] = useSaldoOculto();
  // Arranca en $1.000 si le alcanza; si no, en Gratis
  const [indice, setIndice] = useState(() => (saldo >= 1000 && montos.includes(1000) ? montos.indexOf(1000) : 0));
  const [puntos, setPuntos] = useState(30);
  const [conFlor, setConFlor] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const monto = montos[indice];
  const gratis = monto === 0;
  const premio = monto * 2 * (1 - comision / 100);
  const alcanza = saldo >= monto;
  const puedePremio = cubreMonto(objetivo, monto); // tiene el premio del objetivo diario y alcanza para este monto
  const [usarPremio, setUsarPremio] = useState(true); // si puede, por defecto lo usa (lo puede destildar)
  const sinComision = puedePremio && usarPremio;
  // "Todo": el monto más alto de la lista que entra en el saldo (los montos van por escalones)
  const indiceTodo = montos.reduce((mejor, v, i) => (v > 0 && v <= saldo ? i : mejor), 0);

  const crear = async () => {
    setCargando(true);
    setError("");
    try {
      await pedir(`${API_URL}/api/truco/mesas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monto, puntos, flor: conFlor, premio: sinComision }),
      });
      onCreada();
    } catch (e) {
      setError(mensajeDe(e));
      setCargando(false);
    }
  };

  const BotonPaso = ({ delta, children }) => (
    <button
      onClick={() => setIndice((i) => Math.min(montos.length - 1, Math.max(0, i + delta)))}
      disabled={(delta < 0 && indice === 0) || (delta > 0 && indice === montos.length - 1)}
      className="shrink-0 w-12 h-12 rounded-full bg-white/10 hover:bg-white/15 active:scale-90 disabled:opacity-30 grid place-items-center text-2xl font-light transition"
      aria-label={delta < 0 ? "Menos" : "Más"}
    >
      {children}
    </button>
  );

  // Atajos: Gratis, 1k, 5k, 10k y Todo (lo más alto que alcanza el saldo)
  const atajos = [
    ["Gratis", montos.indexOf(0)],
    ["1k", montos.indexOf(1000)],
    ["5k", montos.indexOf(5000)],
    ["10k", montos.indexOf(10000)],
    ["Todo", indiceTodo > 0 ? indiceTodo : -1],
  ];

  return (
    <Hoja titulo="Nueva mesa" onCerrar={onCerrar}>
      <div className="flex items-center gap-3 mt-2">
        <BotonPaso delta={-1}>−</BotonPaso>
        <div className="flex-1 text-center">
          <p className={`text-4xl font-black tracking-tight tabular-nums transition ${gratis ? "text-emerald-300" : alcanza ? "" : "text-white/30"}`}>
            {textoMonto(monto)}
          </p>
          <p className="text-xs text-white/45 mt-1.5 tabular-nums">Saldo {saldoVisible(saldo, oculto)}</p>
        </div>
        <BotonPaso delta={1}>+</BotonPaso>
      </div>

      <input
        type="range"
        min={0}
        max={montos.length - 1}
        value={indice}
        onChange={(e) => setIndice(Number(e.target.value))}
        className="w-full mt-7 accent-amber-300"
        aria-label="Monto"
      />

      <div className="grid grid-cols-5 gap-2 mt-5">
        {atajos.map(([texto, i]) => (
          <button
            key={texto}
            disabled={i < 0}
            onClick={() => setIndice(i)}
            className={`h-9 rounded-full text-xs font-semibold transition disabled:opacity-25 ${
              indice === i ? "bg-amber-300 text-neutral-900" : "bg-white/[.07] hover:bg-white/15"
            }`}
          >
            {texto}
          </button>
        ))}
      </div>

      {/* Opciones de la partida: puntos y flor, una al lado de la otra */}
      <div className={`grid grid-cols-2 gap-3 mt-8 transition ${alcanza ? "" : "opacity-30"}`}>
        {[
          ["¿A cuántos puntos?", puntos, setPuntos, [[15, "A 15"], [30, "A 30"]]],
          ["¿Con flor?", conFlor, setConFlor, [[false, "No"], [true, "Sí"]]],
        ].map(([titulo, actual, cambiar, opciones]) => (
          <div key={titulo}>
            <p className="text-xs font-semibold text-white/60 mb-2.5">{titulo}</p>
            <div className="grid grid-cols-2 p-1 rounded-full bg-white/[.06] ring-1 ring-white/10 text-sm font-bold">
              {opciones.map(([valor, texto]) => (
                <button
                  key={texto}
                  disabled={!alcanza}
                  onClick={() => cambiar(valor)}
                  aria-pressed={actual === valor}
                  className={`h-10 rounded-full transition disabled:cursor-not-allowed ${actual === valor && alcanza ? "bg-white text-neutral-900" : "text-white/60"}`}
                >
                  {texto}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Partido sin comisión del objetivo diario: elige si usarlo en esta mesa */}
      {puedePremio && alcanza && (
        <div className="mt-6">
          <ElegirPremio activo={usarPremio} onCambiar={setUsarPremio} />
        </div>
      )}

      {/* Lo que se gana (o que es para practicar) */}
      <p className={`mt-8 text-center text-sm text-white/60 min-h-5 transition ${alcanza ? "" : "opacity-30"}`}>
        {gratis ? (
          "Partida para practicar, sin plata"
        ) : sinComision ? (
          <>
            Si ganás te llevás <b className="text-emerald-300 text-base tabular-nums">{pesos.format(monto * 2).replace(",00", "")}</b>
            <span className="text-emerald-300/80"> · sin comisión</span>
          </>
        ) : (
          <>
            Si ganás te llevás <b className="text-emerald-300 text-base tabular-nums">{pesos.format(premio).replace(",00", "")}</b>
            <span className="text-white/55"> · comisión {comision}%</span>
          </>
        )}
      </p>

      {error && <p className="text-sm text-rose-300 mt-3 text-center">{error}</p>}

      <BotonPrincipal
        cargando={cargando}
        disabled={!alcanza}
        onClick={crear}
        className="mt-5 mb-2 bg-amber-300 text-neutral-900 hover:bg-amber-200"
      >
        Crear mesa
      </BotonPrincipal>
    </Hoja>
  );
}

// ==========================================================================
// Tarjetas de la sala
// ==========================================================================
/** Etiqueta fucsia para las mesas que se juegan con flor (mismo color que el botón Flor de la mesa). */
function ChipFlor() {
  return (
    <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-fuchsia-500/15 ring-1 ring-fuchsia-400/40 text-fuchsia-300 text-[11px] font-bold tracking-tight whitespace-nowrap">
      Con flor
    </span>
  );
}

/** Etiqueta con los puntos de la mesa: A 15 en celeste (partida corta), A 30 en ámbar (partida larga). */
function ChipPuntos({ puntos }) {
  const corta = Number(puntos) === 15;
  return (
    <span
      className={`inline-flex items-center h-6 px-2.5 rounded-full ring-1 text-[11px] font-bold tracking-tight whitespace-nowrap ${
        corta ? "bg-sky-400/15 ring-sky-400/40 text-sky-300" : "bg-amber-300/15 ring-amber-300/40 text-amber-200"
      }`}
    >
      A {puntos}
    </span>
  );
}

function TarjetaMesa({ m, onJugar, sinComision }) {
  return (
    <li className="rounded-3xl bg-white/[.05] ring-1 ring-white/10 p-4 flex items-center gap-4">
      <div className="min-w-0 flex-1">
        <p className={`text-2xl font-black tracking-tight tabular-nums ${Number(m.monto) === 0 ? "text-emerald-300" : ""}`}>{textoMonto(m.monto)}</p>
        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
          <ChipPuntos puntos={m.puntos} />
          {m.conFlor && <ChipFlor />}
          {sinComision && <ChipSinComision />}
        </div>
        <p className="text-xs text-white/50 mt-2 truncate">
          de <span className="text-white/80 font-semibold">{m.creador}</span>
        </p>
      </div>
      <button
        onClick={() => onJugar(m)}
        className="shrink-0 h-11 px-6 rounded-full font-semibold bg-emerald-500 hover:bg-emerald-400 active:scale-95 transition"
      >
        Jugar
      </button>
    </li>
  );
}

// Partidas en juego: cuántas se ven al principio y cuántas más suma cada "Ver más"
const EN_JUEGO_INICIAL = 5;
const EN_JUEGO_MAS = 10;

/**
 * Partida que ya está en juego: quiénes juegan, por cuánto y a cuánto. Tocando la tarjeta se despliega
 * el tanteo (se actualiza junto con la lista, cada 2 segundos).
 */
function TarjetaEnJuego({ m }) {
  const [verTanteo, setVerTanteo] = useState(false);
  return (
    <li>
      <button
        type="button"
        onClick={() => setVerTanteo((v) => !v)}
        aria-expanded={verTanteo}
        className={`w-full text-left rounded-3xl ring-1 px-4 py-3 transition active:scale-[.99] ${
          verTanteo ? "bg-white/[.06] ring-white/15" : "bg-white/[.03] ring-white/[.08] hover:bg-white/[.05]"
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-white/90 truncate">{m.jugador1}</span>
              <span className="shrink-0 text-[11px] font-bold text-white/55">VS</span>
              <span className="font-semibold text-white/90 truncate">{m.jugador2}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <span className={`text-lg font-black tracking-tight tabular-nums mr-1 ${Number(m.monto) === 0 ? "text-emerald-300" : ""}`}>{textoMonto(m.monto)}</span>
              <ChipPuntos puntos={m.puntos} />
              {m.conFlor && <ChipFlor />}
              {m.terminada && (
                <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-white/10 text-white/60 text-[11px] font-bold">Terminó</span>
              )}
            </div>
          </div>
          {/* Ojito con una flechita que gira al abrir */}
          <span
            aria-label={verTanteo ? "Ocultar cómo va" : "Ver cómo va"}
            className="shrink-0 inline-flex items-center justify-center gap-1 h-9 px-3 rounded-full bg-white/[.07] text-white/70"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 block" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <svg
              viewBox="0 0 24 24"
              className={`w-4 h-4 block transition-transform duration-200 ${verTanteo ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </span>
        </div>
        {verTanteo && (
          <div className="anim-fundido mt-3 flex items-center justify-center gap-3 rounded-2xl bg-black/25 px-3 py-2.5">
            <span className="min-w-0 flex-1 truncate text-right text-sm text-white/70">{m.jugador1}</span>
            <span className="shrink-0 font-black text-2xl tabular-nums tracking-tight">
              {m.puntos1}
              <span className="text-white/25 mx-2">-</span>
              {m.puntos2}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm text-white/70">{m.jugador2}</span>
          </div>
        )}
      </button>
    </li>
  );
}

/** Botón "Ordenar" que despliega las opciones de orden. */
const ORDENES = [
  ["desc", "Mayor a menor monto"],
  ["asc", "Menor a mayor monto"],
];

function MenuFiltro({ orden, onCambiar }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setAbierto((a) => !a)}
        className={`h-11 px-4 rounded-full text-xs font-semibold flex items-center gap-1.5 ring-1 transition ${
          abierto ? "bg-white text-neutral-900 ring-white" : "bg-white/[.06] text-white/80 ring-white/10 hover:bg-white/10"
        }`}
        aria-expanded={abierto}
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M4 7h16M7 12h10M10 17h4" />
        </svg>
        Ordenar
      </button>
      {abierto && (
        <>
          {/* tocar afuera cierra el menú */}
          <div className="fixed inset-0 z-30" onClick={() => setAbierto(false)} />
          <ul className="absolute right-0 top-[52px] z-40 w-56 rounded-2xl bg-neutral-900 ring-1 ring-white/15 shadow-2xl shadow-black/60 p-1.5">
            {ORDENES.map(([clave, texto]) => (
              <li key={clave}>
                <button
                  onClick={() => {
                    onCambiar(clave);
                    setAbierto(false);
                  }}
                  className={`w-full h-11 px-3 rounded-xl flex items-center justify-between text-sm font-semibold transition ${
                    orden === clave ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/5"
                  }`}
                >
                  {texto}
                  {orden === clave && (
                    <svg viewBox="0 0 24 24" className="w-4 h-4 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function MiMesa({ m, onCancelar, cancelando }) {
  return (
    <div className="rounded-3xl p-4 bg-gradient-to-br from-amber-300/15 to-amber-300/[.04] ring-1 ring-amber-300/30 mb-5">
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 shrink-0 rounded-full border-[3px] border-amber-300/25 border-t-amber-300 animate-spin" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-amber-200">Tu mesa · esperando rival</p>
          <p className="text-2xl font-black tracking-tight tabular-nums">
            {textoMonto(m.monto)}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            <ChipPuntos puntos={m.puntos} />
            {m.conFlor && <ChipFlor />}
          </div>
        </div>
        <button
          onClick={onCancelar}
          disabled={cancelando}
          className="shrink-0 h-10 px-4 rounded-full text-sm font-semibold bg-white/10 hover:bg-white/15 disabled:opacity-50 active:scale-95 transition"
        >
          {cancelando ? "…" : "Cancelar"}
        </button>
      </div>
      <p className="text-[11px] text-white/60 mt-3">
        Cuando alguien entre, arranca la partida. Si te gusta otra mesa, podés entrar: la tuya se cancela sola.
      </p>
    </div>
  );
}

// ==========================================================================
// Pantalla de Mesas + partida
// ==========================================================================
/** Un estado que llega tarde (por la resincronización o la red) no puede pisar a uno más nuevo. */
const masNueva = (previa, v) =>
  previa && previa.mesaId === v.mesaId && v.versionAccion < previa.versionAccion ? previa : v;

export default function Juego() {
  const navigate = useNavigate();
  // Se lee una sola vez: si en otra pestaña entra otra cuenta, esta pestaña sigue siendo la misma persona
  const [usuario] = useState(() => obtenerUsuario());

  const [sala, setSala] = useState(null); // { mesas, enJuego, esperando, jugando, saldo }
  const [opciones, setOpciones] = useState(null); // { montos, comision }
  const [errorSala, setErrorSala] = useState("");
  const [creando, setCreando] = useState(false);
  const [aJugar, setAJugar] = useState(null);
  const [usarPremioAlEntrar, setUsarPremioAlEntrar] = useState(true);
  const [entrando, setEntrando] = useState(false);
  const [errorEntrar, setErrorEntrar] = useState("");
  const [cancelando, setCancelando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [configurando, setConfigurando] = useState(false);
  const [oculto, alternarOculto] = useSaldoOculto();
  // Objetivo del día: se trae al entrar y al volver de una partida
  const [objetivo, recargarObjetivo] = useObjetivo(!!usuario);
  const [recienCumplido, setRecienCumplido] = useState(false);
  const [objetivoAlFinal, setObjetivoAlFinal] = useState(null); // el objetivo ya contando la partida que terminó

  const [mesa, setMesa] = useState(null); // { mesaId }
  const [vista, setVista] = useState(null);
  const [conectado, setConectado] = useState(false);
  const clienteRef = useRef(null);

  useEffect(() => {
    if (!usuario) navigate("/");
  }, [usuario, navigate]);

  const mostrarAviso = (t) => {
    setAviso(t);
    setTimeout(() => setAviso(""), 2400);
  };

  // ==========================================
  // 1. SALA: se actualiza cada 2 segundos (solo con la pestaña a la vista)
  // ==========================================
  const cargarSala = useCallback(async () => {
    try {
      const s = await pedir(`${API_URL}/api/truco/mesas`);
      setSala(s);
      setErrorSala("");
      // Si entró alguien a mi mesa (o recargué la página jugando), voy a la partida
      if (s.jugando) setMesa((actual) => actual ?? { mesaId: s.jugando });
    } catch (e) {
      setErrorSala(mensajeDe(e));
    }
  }, []);

  useEffect(() => {
    if (!usuario || mesa) return;
    cargarSala();
    return cadaTanto(cargarSala, 2000); // se pausa si la pestaña no está a la vista
  }, [usuario, mesa, cargarSala]);

  useEffect(() => {
    if (!usuario) return;
    pedir(`${API_URL}/api/truco/mesas/opciones`).then(setOpciones).catch(() => {});
  }, [usuario]);

  const miMesa = sala?.mesas.find((m) => m.mia);
  // Orden de las mesas: por defecto de mayor a menor monto (se recuerda la elección)
  const [orden, setOrden] = useState(() => {
    try {
      return localStorage.getItem("trucoOrdenMesas") === "asc" ? "asc" : "desc";
    } catch {
      return "desc";
    }
  });
  const cambiarOrden = (o) => {
    setOrden(o);
    try {
      localStorage.setItem("trucoOrdenMesas", o);
    } catch {
      /* sin almacenamiento */
    }
  };
  const otras = (sala?.mesas.filter((m) => !m.mia) ?? []).sort((a, b) =>
    orden === "asc" ? Number(a.monto) - Number(b.monto) : Number(b.monto) - Number(a.monto)
  );
  const saldo = Number(sala?.saldo ?? 0);
  const enMantenimiento = !!sala?.mantenimiento;
  // Partidas que ya arrancaron (la mía no: si estoy jugando ya estoy en la mesa).
  // Se muestran de a poco: primero 5 y "Ver más" suma 10 más cada vez.
  const enJuego = (sala?.enJuego ?? []).filter((m) => !m.mia);
  const [verEnJuego, setVerEnJuego] = useState(EN_JUEGO_INICIAL);

  const cancelarMiMesa = async () => {
    if (!miMesa) return;
    setCancelando(true);
    try {
      await pedir(`${API_URL}/api/truco/mesas/${miMesa.mesaId}/cancelar`, { method: "POST" });
      mostrarAviso("Mesa cancelada. Te devolvimos la plata.");
    } catch (e) {
      mostrarAviso(mensajeDe(e));
    } finally {
      setCancelando(false);
      cargarSala();
    }
  };

  const entrar = async () => {
    setEntrando(true);
    setErrorEntrar("");
    try {
      const premio = cubreMonto(objetivo, aJugar.monto) && usarPremioAlEntrar;
      const info = await pedir(`${API_URL}/api/truco/mesas/${aJugar.mesaId}/unirse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ premio }),
      });
      setAJugar(null);
      setMesa({ mesaId: info.mesaId });
    } catch (e) {
      setErrorEntrar(mensajeDe(e));
      cargarSala();
    } finally {
      setEntrando(false);
    }
  };

  // ==========================================
  // 2. PARTIDA EN TIEMPO REAL
  // ==========================================
  const terminado = vista?.estado === "TERMINADO";

  useEffect(() => {
    if (!mesa) return;
    let activo = true;

    const traerEstado = () =>
      pedir(`${API_URL}/api/truco/mesas/${mesa.mesaId}`)
        .then((v) => activo && setVista((previa) => masNueva(previa, v)))
        .catch(() => {});

    const client = new Client({
      webSocketFactory: () => new SockJS(WS_URL),
      // El token de Supabase va en el CONNECT: el servidor sabe quién sos y no te deja jugar como otro.
      // Se pide de nuevo en cada reconexión, así siempre va uno vigente.
      beforeConnect: async () => {
        client.connectHeaders = { Authorization: `Bearer ${await obtenerToken()}` };
      },
      reconnectDelay: 3000,
      onConnect: () => {
        setConectado(true);
        client.subscribe(`/user/queue/partida`, (msg) => {
          const v = JSON.parse(msg.body);
          if (v.mesaId === mesa.mesaId) setVista((previa) => masNueva(previa, v));
        });
        traerEstado();
      },
      onWebSocketClose: () => setConectado(false),
      onStompError: (frame) => {
        if ((frame.headers?.message ?? "").toLowerCase().includes("sesi")) {
          client.deactivate();
          cerrarSesion();
          navigate("/");
        }
      },
    });
    client.activate();
    clienteRef.current = client;

    return () => {
      activo = false;
      client.deactivate();
      clienteRef.current = null;
      setConectado(false);
    };
  }, [mesa, navigate]);

  // Resincroniza cada 5 segundos por si se perdió algún mensaje del WebSocket (hasta que termina)
  useEffect(() => {
    if (!mesa || terminado) return;
    let activo = true;
    const traer = () =>
      pedir(`${API_URL}/api/truco/mesas/${mesa.mesaId}`)
        .then((v) => activo && setVista((previa) => masNueva(previa, v)))
        .catch(() => {});
    traer();
    const frenar = cadaTanto(traer, 5000);
    return () => {
      activo = false;
      frenar();
    };
  }, [mesa, terminado]);

  // Terminó una partida: desde ahora el inicio puede recordarle que agregue TrucoClub a la pantalla del celu
  useEffect(() => {
    if (terminado) marcarQueJugo();
  }, [terminado]);

  // Terminó: un ratito después (cuando el servidor ya pagó) se pide el objetivo para mostrar cuánto falta,
  // y la mesa de nuevo por si cobró sin comisión (el premio cambia)
  useEffect(() => {
    if (!terminado || !mesa) return;
    const cumplidoAntes = !!objetivo?.cumplidoHoy;
    const id = setTimeout(() => {
      recargarObjetivo().then((o) => {
        setRecienCumplido(!!o?.cumplidoHoy && !cumplidoAntes);
        setObjetivoAlFinal(o);
      });
      pedir(`${API_URL}/api/truco/mesas/${mesa.mesaId}`)
        .then((v) => setVista((previa) => masNueva(previa, v)))
        .catch(() => {});
    }, 1200);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terminado, mesa]);

  // Cada acción lleva la versión de la mesa que se estaba viendo: si el servidor ya avanzó, la descarta.
  const enviar = (destino, cuerpo) => {
    const c = clienteRef.current;
    if (!c || !c.connected) return false;
    c.publish({ destination: destino, body: JSON.stringify({ ...cuerpo, version: vista?.versionAccion }) });
    return true;
  };

  const acciones = {
    jugar: (indice) => enviar("/app/jugar", { mesaId: mesa.mesaId, jugador: usuario, cartaIndice: indice }),
    cantar: (accion) => enviar("/app/cantar", { mesaId: mesa.mesaId, nombreJugador: usuario, accion }),
    responder: (accion) => enviar("/app/responder", { mesaId: mesa.mesaId, nombreJugador: usuario, accion }),
  };

  const salirDeLaMesa = () => {
    setMesa(null);
    setVista(null);
    setSala(null);
    setRecienCumplido(false);
    setObjetivoAlFinal(null);
    recargarObjetivo();
  };

  // Abandonar: el servidor termina la partida para los dos y gana el otro
  const abandonarMesa = async () => {
    const actual = mesa;
    if (actual) {
      try {
        await pedirConSesion(`${API_URL}/api/truco/mesas/${actual.mesaId}/abandonar`, { method: "POST" });
      } catch {
        /* si falla, el reloj del servidor termina la partida igual */
      }
    }
    salirDeLaMesa();
  };

  // ==========================================
  // 3. PANTALLAS
  // ==========================================
  if (!usuario) return null;

  if (mesa && vista) {
    return (
      <Mesa
        vista={vista}
        conectado={conectado}
        acciones={acciones}
        onSalir={salirDeLaMesa}
        onAbandonar={abandonarMesa}
        objetivo={objetivoAlFinal}
        recienCumplido={recienCumplido}
        comision={opciones?.comision ?? 5}
      />
    );
  }

  if (mesa) {
    return (
      <div className="min-h-[100dvh] bg-app grid place-items-center text-white/80">
        <div className="w-10 h-10 rounded-full border-4 border-amber-300/30 border-t-amber-300 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-app text-white pb-28">
      <Encabezado />

      <main className="max-w-md mx-auto px-4">
        <div className="flex items-end justify-between mt-4 mb-5">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Mesas</h1>
            <p className="text-xs text-white/50 mt-0.5 tabular-nums flex items-center gap-1.5">
              Saldo {sala ? saldoVisible(saldo, oculto) : "…"}
              <BotonOjo oculto={oculto} onClick={alternarOculto} className="-my-3.5 -ml-3" />
            </p>
          </div>
          <div className="flex items-center gap-2">
          <button
            onClick={() => setConfigurando(true)}
            aria-label="Configuración de mesa"
            className="w-11 h-11 rounded-full bg-white/[.06] ring-1 ring-white/10 hover:bg-white/10 text-white/70 grid place-items-center active:scale-95 transition"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="8" cy="17" r="2" />
            </svg>
          </button>
          <button
            onClick={() => setCreando(true)}
            disabled={!opciones || !!miMesa || enMantenimiento}
            className="h-11 px-5 rounded-full font-semibold bg-amber-300 text-neutral-900 hover:bg-amber-200 disabled:opacity-40 active:scale-95 transition flex items-center gap-1.5"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Crear mesa
          </button>
          </div>
        </div>

        {enMantenimiento && <AvisoMantenimiento />}

        {!enMantenimiento && <FranjaObjetivo objetivo={objetivo} />}

        {miMesa && <MiMesa m={miMesa} onCancelar={cancelarMiMesa} cancelando={cancelando} />}

        {errorSala && !sala && <p className="text-sm text-rose-300">{errorSala}</p>}

        {!sala && !errorSala && (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 rounded-3xl bg-white/5 animate-pulse" />
            ))}
          </div>
        )}

        {sala && otras.length === 0 && !enMantenimiento && (
          <div className="rounded-3xl bg-white/5 ring-1 ring-white/10 p-8 text-center">
            <p className="font-semibold">No hay mesas abiertas</p>
            <p className="text-sm text-white/50 mt-1">{miMesa ? "Esperá a que alguien entre a la tuya." : "Creá una y esperá a que alguien entre."}</p>
          </div>
        )}

        {otras.length > 1 && (
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold text-white/50">{otras.length} mesas</p>
            <MenuFiltro orden={orden} onCambiar={cambiarOrden} />
          </div>
        )}

        {otras.length > 0 && (
          <ul className="space-y-3">
            {otras.map((m) => (
              <TarjetaMesa
                key={m.mesaId}
                m={m}
                sinComision={cubreMonto(objetivo, m.monto)}
                onJugar={(x) => {
                  setErrorEntrar("");
                  setUsarPremioAlEntrar(true);
                  setAJugar(x);
                }}
              />
            ))}
          </ul>
        )}

        {/* EN JUEGO: las partidas que ya tienen sus dos jugadores */}
        {enJuego.length > 0 && (
          <section className="mt-8">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-rose-400" />
              <p className="text-xs font-semibold text-white/50">Jugando ahora</p>
            </div>
            <ul className="space-y-2">
              {enJuego.slice(0, verEnJuego).map((m) => (
                <TarjetaEnJuego key={m.mesaId} m={m} />
              ))}
            </ul>
            {enJuego.length > verEnJuego && (
              <button
                onClick={() => setVerEnJuego((n) => n + EN_JUEGO_MAS)}
                className="mt-3 w-full h-11 rounded-full text-sm font-semibold bg-white/[.06] ring-1 ring-white/10 text-white/80 hover:bg-white/10 active:scale-[.98] transition"
              >
                Ver más partidas en juego
              </button>
            )}
          </section>
        )}
      </main>

      {configurando && (
        <Hoja titulo="Configuración de mesa" onCerrar={() => setConfigurando(false)}>
          <div className="-mt-4 pb-2">
            <PreferenciaMovimiento />
          </div>
        </Hoja>
      )}

      {creando && opciones && (
        <HojaCrear
          montos={opciones.gratis ? [0, ...opciones.montos] : opciones.montos}
          comision={opciones.comision}
          saldo={saldo}
          objetivo={objetivo}
          onCerrar={() => setCreando(false)}
          onCreada={() => {
            setCreando(false);
            cargarSala();
          }}
        />
      )}

      {aJugar && (
        <Hoja titulo="¿Entrar a esta mesa?" onCerrar={() => setAJugar(null)}>
          <div className="rounded-2xl bg-white/[.06] ring-1 ring-white/10 px-4 divide-y divide-white/10 mb-4">
            {[
              ["Contra", aJugar.creador],
              ["A", `${aJugar.puntos} puntos`],
              ["Flor", aJugar.conFlor ? "Con flor" : "Sin flor"],
              ["Ponés", textoMonto(aJugar.monto)],
              [
                "Premio si ganás",
                Number(aJugar.monto) === 0 ? (
                  "Partida gratis"
                ) : cubreMonto(objetivo, aJugar.monto) && usarPremioAlEntrar ? (
                  <span className="flex items-center gap-2">
                    <s className="text-white/35 font-medium">{pesos.format(aJugar.premio)}</s>
                    {pesos.format(Number(aJugar.monto) * 2)}
                  </span>
                ) : (
                  pesos.format(aJugar.premio)
                ),
              ],
              ...(Number(aJugar.monto) > 0 ? [["Tu saldo", saldoVisible(saldo, oculto)]] : []),
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-2.5 text-sm">
                <span className="text-white/50">{k}</span>
                <span className={`font-semibold tabular-nums ${k === "Premio si ganás" ? "text-emerald-300" : k === "Flor" && aJugar.conFlor ? "text-fuchsia-300" : ""}`}>{v}</span>
              </div>
            ))}
          </div>
          {cubreMonto(objetivo, aJugar.monto) && (
            <div className="mb-4">
              <ElegirPremio activo={usarPremioAlEntrar} onCambiar={setUsarPremioAlEntrar} />
            </div>
          )}
          {miMesa && (
            <p className="text-xs text-amber-200/90 mb-3">
              {Number(miMesa.monto) === 0 ? "Tu mesa gratis se cancela." : `Tu mesa de ${pesos.format(miMesa.monto)} se cancela y te devolvemos la plata.`}
            </p>
          )}
          {errorEntrar && <p className="text-sm text-rose-300 mb-3">{errorEntrar}</p>}
          <div className="space-y-2.5">
            <BotonPrincipal
              cargando={entrando}
              disabled={saldo + (miMesa ? Number(miMesa.monto) : 0) < Number(aJugar.monto)}
              onClick={entrar}
              className="bg-emerald-500 hover:bg-emerald-400"
            >
              Sí, jugar
            </BotonPrincipal>
            <button onClick={() => setAJugar(null)} className="w-full h-12 rounded-full font-semibold bg-white/10 hover:bg-white/15">
              Volver
            </button>
          </div>
        </Hoja>
      )}

      <Aviso texto={aviso} />
      <Navegacion />
    </div>
  );
}
