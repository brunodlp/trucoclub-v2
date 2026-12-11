import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { API_URL, obtenerUsuario, cerrarSesion as salir, esAdmin, pedirConSesion, WHATSAPP_SOPORTE, linkSoporte } from "../config";
import { LogoConNombre } from "./Logo";
import Campana from "./Notificaciones";
import { Hoja } from "./plata";
import { IconoPersona, pedirAbrirCuenta } from "./MiCuenta";
import { IconoChat, mensajeSoporte } from "./Soporte";
import { IconoCelu, HojaPasos } from "./AgregarAlInicio";
import { sePuedeAgregar, hayAgregadoDirecto, agregarDirecto } from "../anclarInicio";
import { cadaTanto } from "../cadaTanto";

// ------------------------------------------------------------------ íconos

const IconoInicio = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3.5 10.5 12 3.8l8.5 6.7V20a1 1 0 0 1-1 1h-4.8v-6.2H9.3V21H4.5a1 1 0 0 1-1-1z" />
  </svg>
);

const IconoMesas = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3.2" y="5.2" width="10" height="14" rx="1.8" transform="rotate(-10 8.2 12.2)" />
    <rect x="10.8" y="5" width="10" height="14" rx="1.8" transform="rotate(8 15.8 12)" />
  </svg>
);

const IconoMovimientos = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 4v15m0 0-3.5-3.5M7 19l3.5-3.5M17 20V5m0 0-3.5 3.5M17 5l3.5 3.5" />
  </svg>
);

const IconoRanking = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 4h8v5a4 4 0 0 1-8 0z" />
    <path d="M8 6H5.5v1.5A2.5 2.5 0 0 0 8 10M16 6h2.5v1.5A2.5 2.5 0 0 1 16 10" />
    <path d="M12 13v3.5M9 20.5h6M10 16.5h4l.5 4h-5z" />
  </svg>
);

const IconoAdmin = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3.5 5 6.2v5.3c0 4.4 3 7.9 7 9 4-1.1 7-4.6 7-9V6.2z" />
    <path d="m9 12 2.2 2.2L15.5 10" />
  </svg>
);

const SECCIONES = [
  { a: "/inicio", nombre: "Inicio", Icono: IconoInicio },
  { a: "/juego", nombre: "Mesas", Icono: IconoMesas },
  { a: "/premios", nombre: "Premios", Icono: IconoRanking },
  { a: "/movimientos", nombre: "Movimientos", Icono: IconoMovimientos },
];

/** Barra de navegación fija abajo. Los admins ven además la sección Admin. */
/**
 * Si el jugador tiene una partida en juego (o su mesa espera rival) y está en otra pantalla
 * (por ejemplo, recargó la página o volvió después de un corte), le mostramos cómo volver.
 */
function useMesaPendiente(activo) {
  const [estado, setEstado] = useState(null); // { jugando, esperando }
  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    const revisar = () =>
      pedirConSesion(`${API_URL}/api/truco/mesas/mi-estado`) // solo mi estado, no toda la sala
        .then((r) => (r.ok ? r.json() : null))
        .then((s) => vivo && s && setEstado({ jugando: s.jugando, esperando: s.esperando }))
        .catch(() => {});
    revisar();
    const frenar = cadaTanto(revisar, 8000);
    return () => {
      vivo = false;
      frenar();
    };
  }, [activo]);
  return estado;
}

function AvisoMesa({ estado }) {
  const navigate = useNavigate();
  if (!estado?.jugando && !estado?.esperando) return null;
  const jugando = !!estado.jugando;
  return (
    <button
      onClick={() => navigate("/juego")}
      className={`absolute -top-14 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-sm h-11 rounded-full px-4 flex items-center justify-center gap-2 text-sm font-bold shadow-xl shadow-black/40 active:scale-95 transition ${
        jugando ? "bg-amber-300 text-neutral-900" : "bg-neutral-800 text-white ring-1 ring-white/15"
      }`}
    >
      <span className={`w-2 h-2 rounded-full ${jugando ? "bg-rose-600 animate-pulse" : "bg-emerald-400"}`} />
      {jugando ? "Tenés una partida en juego · Volver" : "Tu mesa está esperando rival · Ver"}
    </button>
  );
}

export default function Navegacion() {
  const secciones = esAdmin() ? [...SECCIONES, { a: "/admin", nombre: "Admin", Icono: IconoAdmin }] : SECCIONES;
  const enMesas = useLocation().pathname.startsWith("/juego");
  const pendiente = useMesaPendiente(!enMesas);
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-neutral-950/90 backdrop-blur-md border-t border-white/10 pb-[env(safe-area-inset-bottom)]">
      {!enMesas && <AvisoMesa estado={pendiente} />}
      <div className={`max-w-md mx-auto grid ${secciones.length === 5 ? "grid-cols-5" : "grid-cols-4"}`}>
        {secciones.map(({ a, nombre, Icono }) => (
          <NavLink
            key={a}
            to={a}
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-semibold transition ${
                isActive ? "text-amber-300" : "text-white/50 hover:text-white/80"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className={`grid place-items-center w-12 h-7 rounded-full transition ${isActive ? "bg-amber-300/15" : ""}`}>
                  <Icono />
                </span>
                {nombre}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

/** Una opción del menú de cuenta: ícono, título, detalle y flechita. */
function OpcionMenu({ Icono, titulo, detalle, color = "text-white/80 bg-white/[.07]", peligro, ...props }) {
  const Tag = props.href ? "a" : "button";
  return (
    <Tag
      {...props}
      className="w-full flex items-center gap-3.5 py-3 text-left rounded-2xl -mx-2 px-2 hover:bg-white/[.05] active:bg-white/[.08] transition"
    >
      <span className={`w-11 h-11 shrink-0 rounded-2xl grid place-items-center ${color}`}>
        <Icono className="w-6 h-6" />
      </span>
      <span className="flex-1 min-w-0">
        <span className={`block font-semibold leading-tight ${peligro ? "text-rose-300" : ""}`}>{titulo}</span>
        {detalle && <span className="block text-xs text-white/55 mt-0.5">{detalle}</span>}
      </span>
      {!peligro && (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 text-white/35" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m9 6 6 6-6 6" />
        </svg>
      )}
    </Tag>
  );
}

const IconoSalir = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
    <path d="M10 16l-4-4 4-4M6 12h10" />
  </svg>
);

/** Encabezado de las pantallas de afuera del juego: logo, notificaciones y el menú de cuenta (tu inicial). */
export function Encabezado() {
  const navigate = useNavigate();
  const usuario = obtenerUsuario();
  const [menu, setMenu] = useState(false); // menú de cuenta
  const [confirmar, setConfirmar] = useState(false); // cartel "¿Cerrar sesión?"
  const [pasosInicio, setPasosInicio] = useState(false); // cómo agregar TrucoClub al inicio del celu
  const cerrarSesion = () => {
    salir();
    navigate("/");
  };
  return (
    <header className="flex items-center justify-between px-4 sm:px-6 pt-[max(env(safe-area-inset-top),16px)] pb-3">
      <LogoConNombre />
      <div className="flex items-center gap-1 text-sm">
        <Campana />
        <button
          onClick={() => setMenu(true)}
          aria-label="Tu cuenta"
          className="w-11 h-11 grid place-items-center rounded-full active:scale-95 transition"
        >
          <span className="w-8 h-8 rounded-full p-[1.5px] bg-gradient-to-br from-amber-200 via-amber-400 to-emerald-500">
            <span className="w-full h-full rounded-full bg-neutral-900 grid place-items-center text-sm font-extrabold uppercase text-amber-200">
              {usuario?.[0] ?? "?"}
            </span>
          </span>
        </button>
      </div>

      {menu && (
        <Hoja titulo={usuario ?? "Tu cuenta"} onCerrar={() => setMenu(false)}>
          <div className="-mt-1">
            <OpcionMenu
              Icono={IconoPersona}
              titulo="Mi cuenta"
              detalle="Tu email, tu DNI y tus datos"
              color="bg-sky-400/15 text-sky-300"
              onClick={() => {
                setMenu(false);
                pedirAbrirCuenta();
                navigate("/inicio");
              }}
            />
            {WHATSAPP_SOPORTE && (
              <OpcionMenu
                Icono={IconoChat}
                titulo="Ayuda por WhatsApp"
                detalle="Depósitos, retiros o cualquier duda"
                color="bg-emerald-500/15 text-emerald-300"
                href={linkSoporte(mensajeSoporte())}
                target="_blank"
                rel="noopener noreferrer"
              />
            )}
            {sePuedeAgregar() && (
              <OpcionMenu
                Icono={IconoCelu}
                titulo="Agregar a tu inicio"
                detalle="Un ícono en tu celu para entrar directo"
                color="bg-amber-300/15 text-amber-300"
                onClick={() => {
                  setMenu(false);
                  // Chrome de Android lo hace con un toque; si no, mostramos los pasos
                  if (hayAgregadoDirecto()) agregarDirecto();
                  else setPasosInicio(true);
                }}
              />
            )}
            <div className="my-2 h-px bg-white/[.08]" />
            <OpcionMenu
              Icono={IconoSalir}
              titulo="Cerrar sesión"
              color="bg-rose-500/10 text-rose-300"
              peligro
              onClick={() => {
                setMenu(false);
                setConfirmar(true);
              }}
            />
          </div>
        </Hoja>
      )}
      {pasosInicio && <HojaPasos onCerrar={() => setPasosInicio(false)} />}
      {confirmar && (
        <Hoja titulo="¿Cerrar sesión?" onCerrar={() => setConfirmar(false)}>
          <p className="text-sm text-white/60">Para volver a jugar vas a tener que entrar de nuevo con tu email y contraseña.</p>
          <div className="grid grid-cols-2 gap-3 mt-6">
            <button
              onClick={() => setConfirmar(false)}
              className="h-12 rounded-full font-semibold bg-white/10 hover:bg-white/15 active:scale-[.98] transition"
            >
              Cancelar
            </button>
            <button
              onClick={cerrarSesion}
              className="h-12 rounded-full font-semibold bg-rose-500 hover:bg-rose-400 active:scale-[.98] transition"
            >
              Cerrar sesión
            </button>
          </div>
        </Hoja>
      )}
    </header>
  );
}
