import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_URL, obtenerUsuario, pedirConSesion, guardarPerfil } from "../config";
import { Carta } from "./truco/Carta";
import Navegacion, { Encabezado } from "./Navegacion";
import { pesos, Aviso } from "./plata";
import { HojaDeposito, HojaRetiro, HojaNombre, HojaDni } from "./HojasPlata";
import { HojaCuenta, escucharAbrirCuenta } from "./MiCuenta";
import RecordatorioInicio from "./AgregarAlInicio";
import ObjetivoDiario, { useObjetivo } from "./Objetivo";
import { useSaldoOculto, saldoVisible, BotonOjo } from "./plata";

/** Foto de perfil circular. Si no tiene foto, muestra la inicial. */
function FotoPerfil({ nombre, url, size = 56 }) {
  return (
    <div
      className="shrink-0 rounded-full p-[2px] bg-gradient-to-br from-amber-200 via-amber-400 to-emerald-500"
      style={{ width: size, height: size }}
    >
      {url ? (
        <img src={url} alt={nombre} className="w-full h-full rounded-full object-cover bg-neutral-800" />
      ) : (
        <div className="w-full h-full rounded-full bg-neutral-900 grid place-items-center text-xl font-extrabold uppercase text-amber-200">
          {nombre?.[0] ?? "?"}
        </div>
      )}
    </div>
  );
}

/** Botón grande para ir a las mesas. */
/** Fila discreta que abre el reglamento. */
function ComoSeJuega({ onClick }) {
  return (
    <button
      onClick={onClick}
      className="mt-3 w-full flex items-center gap-3 rounded-2xl bg-white/[.04] ring-1 ring-white/10 py-2.5 pl-3 pr-3 text-left hover:bg-white/[.06] active:scale-[.99] transition"
    >
      <span className="w-9 h-9 shrink-0 rounded-xl bg-amber-300/15 text-amber-300 grid place-items-center">
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
          <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" />
          <path d="M9 8h7M9 11.5h5" />
        </svg>
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-bold leading-tight">¿Cómo se juega?</span>
        <span className="block text-[11px] text-white/60 mt-0.5 leading-tight">Envido, truco, flor y puntos</span>
      </span>
      <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 text-white/40" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m9 6 6 6-6 6" />
      </svg>
    </button>
  );
}

function BotonJugar({ onClick }) {
  return (
    <button
      onClick={onClick}
      className="group relative mt-4 w-full overflow-hidden rounded-3xl bg-gradient-to-br from-amber-200 via-amber-300 to-amber-500 text-neutral-900 px-5 py-4 flex items-center gap-4 text-left shadow-xl shadow-amber-500/20 active:scale-[.98] transition"
    >
      {/* brillo suave */}
      <span className="pointer-events-none absolute -top-10 -right-6 w-40 h-40 rounded-full bg-white/30 blur-2xl" />
      <span className="relative w-12 h-12 shrink-0 rounded-2xl bg-neutral-900/90 text-amber-300 grid place-items-center">
        <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <rect x="3.5" y="5" width="9" height="13.5" rx="1.8" transform="rotate(-10 8 11.75)" />
          <rect x="10.5" y="4.5" width="9" height="13.5" rx="1.8" transform="rotate(10 15 11.25)" fill="currentColor" fillOpacity=".18" />
        </svg>
      </span>
      <span className="relative flex-1 min-w-0">
        <span className="block text-2xl font-black tracking-tight leading-none">Jugar</span>
        <span className="block mt-1 text-xs font-semibold text-neutral-900/65">Desafiá a otros jugadores en vivo</span>
      </span>
      <span className="relative w-10 h-10 shrink-0 rounded-full bg-neutral-900/10 grid place-items-center transition group-hover:translate-x-0.5">
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
    </button>
  );
}

export default function Inicio() {
  const navigate = useNavigate();
  const [usuario, setUsuario] = useState(() => obtenerUsuario());
  const [perfil, setPerfil] = useState(null);
  const [error, setError] = useState(false);
  const [aviso, setAviso] = useState("");
  const [hoja, setHoja] = useState(null); // "deposito" | "retiro" | "nombre" | null
  const [datosPagos, setDatosPagos] = useState(null);
  const [oculto, alternarOculto] = useSaldoOculto();
  const [objetivo] = useObjetivo(!!usuario);

  const cargarPerfil = useCallback(() => {
    pedirConSesion(`${API_URL}/api/usuarios/yo`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((p) => {
        setPerfil(p);
        setError(false);
        guardarPerfil(p.username, p.rol);
        setUsuario(p.username);
      })
      .catch(() => setError(true));
  }, []);

  useEffect(() => {
    if (!usuario) {
      navigate("/");
      return;
    }
    cargarPerfil();
  }, [usuario, navigate, cargarPerfil]);

  const faltaDni = perfil && !perfil.dni;
  const faltaNacimiento = perfil && perfil.faltaNacimiento;
  const [despuesDelDni, setDespuesDelDni] = useState(null); // "deposito" | "retiro"
  // La fecha de nacimiento se pide recién al depositar o retirar (el aviso de arriba es solo por el DNI)
  const pideNacimiento = !!faltaNacimiento && !!despuesDelDni;

  const abrir = (cual) => {
    // Sin DNI o sin fecha de nacimiento no se puede depositar ni retirar.
    // Primero carga lo que falta y después sigue con lo que eligió.
    if (faltaDni || faltaNacimiento) {
      setDespuesDelDni(cual);
      setHoja("dni");
      return;
    }
    setHoja(cual);
    if (!datosPagos) {
      pedirConSesion(`${API_URL}/api/movimientos/datos`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then(setDatosPagos)
        .catch(() => {});
    }
  };

  const abrirSinDni = (cual) => {
    setHoja(cual);
    if (!datosPagos) {
      pedirConSesion(`${API_URL}/api/movimientos/datos`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then(setDatosPagos)
        .catch(() => {});
    }
  };

  const listo = (texto) => {
    setHoja(null);
    cargarPerfil();
    setAviso(texto);
    setTimeout(() => setAviso(""), 2600);
  };

  // El menú de cuenta (arriba a la derecha) pide abrir "Mi cuenta"
  useEffect(() => escucharAbrirCuenta(() => setHoja("cuenta")), []);

  // En el inicio no se muestra la barra de scroll (se puede seguir scrolleando igual)
  useEffect(() => {
    document.documentElement.classList.add("sin-barra-scroll");
    return () => document.documentElement.classList.remove("sin-barra-scroll");
  }, []);

  if (!usuario) return null;

  return (
    <div className="min-h-[100dvh] bg-app text-white pb-28">
      <Encabezado />

      <main className="max-w-md mx-auto px-4">
        {/* Las tres cartas y el nombre */}
        <div className="flex justify-center -space-x-6 mt-1 mb-3 scale-[.85] origin-bottom">
          <Carta carta={{ numero: 1, palo: "ESPADA" }} tam="md" className="-rotate-12 translate-y-2" />
          <Carta carta={{ numero: 7, palo: "ORO" }} tam="md" className="z-10" />
          <Carta carta={{ numero: 1, palo: "BASTO" }} tam="md" className="rotate-12 translate-y-2" />
        </div>
        <h1 className="text-center text-[2.6rem] sm:text-6xl font-black tracking-[-0.04em] leading-none mb-6">
          Truco
          <span className="bg-gradient-to-b from-amber-200 via-amber-300 to-amber-500 bg-clip-text text-transparent">Club</span>
        </h1>

        {/* Perfil y saldo */}
        <section className="rounded-3xl bg-gradient-to-br from-white/[.09] to-white/[.03] ring-1 ring-white/10 p-5 shadow-2xl shadow-black/40">
          <div className="flex items-center gap-3.5">
            {/* Tocar la foto abre "Mi cuenta" */}
            <button onClick={() => setHoja("cuenta")} aria-label="Mi cuenta" className="shrink-0 rounded-full active:scale-95 transition">
              <FotoPerfil nombre={usuario} url={perfil?.fotoUrl} />
            </button>
            <div className="min-w-0">
              <button
                onClick={() => setHoja("nombre")}
                className="group flex items-center gap-1.5 max-w-full min-w-11 h-11 -my-2 text-left"
                aria-label="Cambiar nombre de usuario"
              >
                <span className="text-lg font-bold truncate">{usuario}</span>
                <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 text-white/40 group-hover:text-white/80" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16z" />
                  <path d="m13.5 6.5 4 4" />
                </svg>
              </button>
              <p className="text-xs text-white/50 flex items-center gap-1.5">
                Saldo disponible
                <BotonOjo oculto={oculto} onClick={alternarOculto} className="-my-3.5 -ml-3" />
              </p>
            </div>
          </div>

          <p className="mt-4 text-4xl font-black tracking-tight tabular-nums">
            {perfil ? saldoVisible(perfil.saldo, oculto) : error ? "—" : <span className="inline-block w-40 h-9 rounded-lg bg-white/10 animate-pulse align-middle" />}
          </p>
          {error && <p className="text-xs text-rose-300 mt-1">No se pudo cargar el saldo. ¿Está prendido el servidor?</p>}

          {faltaDni && (
            <button
              onClick={() => setHoja("dni")}
              className="mt-4 w-full flex items-center gap-3 rounded-2xl bg-amber-300/10 ring-1 ring-amber-300/30 px-3.5 py-3 text-left"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 text-amber-200" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2.5" />
                <circle cx="9" cy="11" r="2" />
                <path d="M6.5 15.5c.6-1.2 1.5-1.8 2.5-1.8s1.9.6 2.5 1.8M14 10h4M14 13.5h3" />
              </svg>
              <span className="flex-1 text-sm">
                <b className="text-amber-100">Cargá tu DNI</b>
                <span className="block text-xs text-white/55">Lo necesitás para depositar y retirar.</span>
              </span>
              <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 text-white/40" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>
          )}

          <div className="grid grid-cols-2 gap-3 mt-5">
            <button
              onClick={() => abrir("deposito")}
              className="h-12 rounded-full bg-emerald-500 active:bg-emerald-600 sm:hover:bg-emerald-400 font-semibold flex items-center justify-center gap-2 transition active:scale-95"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
              Depositar
            </button>
            <button
              onClick={() => abrir("retiro")}
              className="h-12 rounded-full bg-white/10 ring-1 ring-white/15 active:bg-white/20 sm:hover:bg-white/15 font-semibold flex items-center justify-center gap-2 transition active:scale-95"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5m0 0-6 6m6-6 6 6" /></svg>
              Retirar
            </button>
          </div>
        </section>

        <BotonJugar onClick={() => navigate("/juego")} />

        {/* Objetivo de hoy: 5 partidas con plata → una victoria sin comisión */}
        <ObjetivoDiario objetivo={objetivo} onJugar={() => navigate("/juego")} />

        {/* De vez en cuando, en el celu: "Agregalo a tu inicio" (también está siempre en el menú de cuenta) */}
        <RecordatorioInicio />

        <ComoSeJuega onClick={() => navigate("/reglamento")} />
      </main>

      {hoja === "deposito" && <HojaDeposito datos={datosPagos} dni={perfil?.dni} onCerrar={() => setHoja(null)} onSaldo={cargarPerfil} />}
      {hoja === "retiro" && (
        <HojaRetiro datos={datosPagos} saldo={Number(perfil?.saldo ?? 0)} onCerrar={() => setHoja(null)} onListo={listo} />
      )}
      {hoja === "dni" && (
        <HojaDni
          pideDni={!!faltaDni}
          pideNacimiento={pideNacimiento}
          onCerrar={() => {
            setHoja(null);
            setDespuesDelDni(null);
          }}
          onListo={() => {
            const siguiente = despuesDelDni;
            setDespuesDelDni(null);
            const cargoNacimiento = pideNacimiento;
            setPerfil((p) => (p ? { ...p, dni: p.dni || "ok", faltaNacimiento: cargoNacimiento ? false : p.faltaNacimiento } : p)); // (el perfil se recarga igual)
            cargarPerfil();
            if (siguiente) {
              setHoja(null);
              setTimeout(() => abrirSinDni(siguiente), 0);
            } else listo("Datos guardados.");
          }}
        />
      )}
      {hoja === "nombre" && (
        <HojaNombre
          actual={usuario}
          onCerrar={() => setHoja(null)}
          onListo={(nuevo) => {
            setUsuario(nuevo);
            listo("Listo, ahora sos " + nuevo);
          }}
        />
      )}
      {hoja === "cuenta" && (
        <HojaCuenta
          perfil={perfil}
          usuario={usuario}
          onCerrar={() => setHoja(null)}
          onCambiarNombre={() => setHoja("nombre")}
          onCargarDni={() => setHoja("dni")}
        />
      )}
      <Aviso texto={aviso} />

      <Navegacion />
    </div>
  );
}
