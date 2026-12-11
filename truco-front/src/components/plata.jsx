import { useEffect, useId, useRef, useState } from "react";

// Piezas compartidas por Inicio, Movimientos y el panel de admin.

/** "30123456" -> "30.123.456" */
export const formatoDni = (dni) => (dni ? String(dni).replace(/\B(?=(\d{3})+(?!\d))/g, ".") : "");

/** Deja solo los números del DNI (acepta "30.123.456"). */
export const limpiarDni = (texto) => String(texto ?? "").replace(/\D/g, "");

export const pesos = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", minimumFractionDigits: 2 });

const fechaCorta = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** "26 nov, 21:15". El servidor manda la hora de Argentina sin zona. */
export const formatearFecha = (iso) => (iso ? fechaCorta.format(new Date(iso)) : "");

/** Convierte lo que escribe el usuario ("1.500,50" o "1500.5") a número. */
export function leerMonto(texto) {
  const limpio = String(texto).trim().replace(/\s|\$/g, "");
  if (!limpio) return NaN;
  // Formato argentino: punto de miles y coma decimal
  let normal = limpio;
  if (limpio.includes(",")) normal = limpio.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(limpio)) normal = limpio.replace(/\./g, ""); // "1.500" = mil quinientos
  return /^\d+(\.\d{1,2})?$/.test(normal) ? Number(normal) : NaN;
}

export const ESTADOS = {
  PENDIENTE: { texto: "Pendiente", clase: "bg-amber-300/15 text-amber-200 ring-amber-300/25" },
  APROBADO: { texto: "Aprobado", clase: "bg-emerald-400/15 text-emerald-300 ring-emerald-400/25" },
  RECHAZADO: { texto: "Rechazado", clase: "bg-rose-400/15 text-rose-300 ring-rose-400/25" },
  CANCELADO: { texto: "Cancelado", clase: "bg-white/10 text-white/50 ring-white/15" },
};

export function EstadoChip({ estado }) {
  const e = ESTADOS[estado] ?? ESTADOS.CANCELADO;
  return <span className={`text-[11px] font-semibold rounded-full px-2 py-0.5 ring-1 ${e.clase}`}>{e.texto}</span>;
}

/** Ícono redondo: flecha abajo verde (entra plata) o arriba (sale). */
/** Tipos de movimiento que suman plata al saldo. */
export const ENTRA = new Set(["DEPOSITO", "PREMIO", "DEVOLUCION"]);

export const NOMBRE_TIPO = {
  DEPOSITO: "Depósito",
  RETIRO: "Retiro",
  APUESTA: "Apuesta",
  PREMIO: "Premio",
  DEVOLUCION: "Devolución",
};

export function IconoTipo({ tipo }) {
  const deposito = ENTRA.has(tipo);
  return (
    <span
      className={`shrink-0 w-10 h-10 rounded-full grid place-items-center ${
        deposito ? "bg-emerald-400/15 text-emerald-300" : "bg-white/10 text-white/70"
      }`}
    >
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        {deposito ? <path d="M12 5v14m0 0-6-6m6 6 6-6" /> : <path d="M12 19V5m0 0-6 6m6-6 6 6" />}
      </svg>
    </span>
  );
}

/** Hoja que sube desde abajo (en compu queda como ventana centrada). */
let hojasAbiertas = 0; // puede haber una hoja arriba de otra: el fondo se libera cuando se cierra la última

export function Hoja({ titulo, onCerrar, children }) {
  const panel = useRef(null);
  const cerrar = useRef(onCerrar);
  useEffect(() => {
    cerrar.current = onCerrar;
  });
  const idTitulo = useId();

  useEffect(() => {
    // Mientras está abierta, la página de atrás no scrollea
    hojasAbiertas++;
    document.body.style.overflow = "hidden";
    // El foco entra a la hoja y vuelve adonde estaba al cerrarla. (A la hoja y no al primer campo:
    // en el celu, enfocar un campo abriría el teclado apenas se abre la hoja.)
    const antes = document.activeElement;
    panel.current?.focus({ preventScroll: true });
    // Escape la cierra; Tab no se escapa de la hoja
    const tecla = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        cerrar.current?.();
      } else if (e.key === "Tab" && panel.current) {
        const enfocables = [...panel.current.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
          (el) => !el.disabled && el.offsetParent !== null
        );
        if (enfocables.length === 0) return;
        const [a, z] = [enfocables[0], enfocables[enfocables.length - 1]];
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    const nodo = panel.current;
    nodo?.addEventListener("keydown", tecla);
    return () => {
      nodo?.removeEventListener("keydown", tecla);
      hojasAbiertas--;
      if (hojasAbiertas <= 0) {
        hojasAbiertas = 0;
        document.body.style.overflow = "";
      }
      if (antes && typeof antes.focus === "function") antes.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <button aria-label="Cerrar" tabIndex={-1} onClick={onCerrar} className="anim-fundido absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        className="anim-subir relative w-full sm:max-w-md bg-neutral-900 ring-1 ring-white/10 rounded-t-3xl sm:rounded-3xl px-5 pt-3 pb-[max(env(safe-area-inset-bottom),20px)] max-h-[92dvh] overflow-y-auto overscroll-contain outline-none"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20 sm:hidden" />
        <div className="flex items-center justify-between mb-4">
          <h2 id={idTitulo} className="text-xl font-extrabold tracking-tight">{titulo}</h2>
          <button onClick={onCerrar} aria-label="Cerrar" className="w-9 h-9 -mr-2 rounded-full grid place-items-center text-white/50 hover:text-white hover:bg-white/10">
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Campo de texto. Si tiene `error`, se marca en rojo y el error reemplaza a la ayuda. */
export function Campo({ etiqueta, ayuda, error, ...props }) {
  // Las contraseñas tienen un ojito para ver lo que se escribió
  const esClave = props.type === "password";
  const [verClave, setVerClave] = useState(false);
  return (
    <label className="block">
      <span className={`block text-xs font-semibold mb-1.5 ${error ? "text-rose-300" : "text-white/60"}`}>{etiqueta}</span>
      <span className="relative block">
        <input
          {...props}
          type={esClave && verClave ? "text" : props.type}
          aria-invalid={error ? true : undefined}
          className={`w-full h-12 rounded-2xl bg-white/[.06] outline-none px-4 text-base placeholder:text-white/50 ${esClave ? "pr-12" : ""} ${
            error ? "ring-2 ring-rose-400/80 focus:ring-rose-400" : "ring-1 ring-white/10 focus:ring-2 focus:ring-amber-300/70"
          }`}
        />
        {esClave && (
          <button
            type="button"
            onClick={() => setVerClave((v) => !v)}
            aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={verClave}
            className="absolute right-0.5 top-0.5 w-11 h-11 grid place-items-center rounded-xl text-white/55 hover:text-white/90 transition"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
              <circle cx="12" cy="12" r="2.8" />
              {verClave && <path d="M4 4l16 16" />}
            </svg>
          </button>
        )}
      </span>
      {error ? (
        <span className="block text-xs text-rose-300 mt-1.5">{error}</span>
      ) : (
        ayuda && <span className="block text-[11px] text-white/60 mt-1.5">{ayuda}</span>
      )}
    </label>
  );
}

// ------------------------------------------------------------------ nombre de usuario
// Misma regla que el backend (UsuarioService) y la base (trigger crear_perfil_de_usuario).
export const MIN_NOMBRE = 3;
export const MAX_NOMBRE = 16;
const NOMBRE_VALIDO = /^[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_.]+( [A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_.]+)*$/;

/** Saca los espacios de las puntas y deja uno solo entre palabras ("  Juan   Pérez " -> "Juan Pérez"). */
export function normalizarNombre(nombre) {
  return (nombre ?? "").replace(/\s+/g, " ").trim();
}

/** null si el nombre sirve, o el motivo por el que no (sin mirar si ya lo usa otro). */
export function problemaNombre(nombre) {
  const n = normalizarNombre(nombre);
  if (!n) return "Elegí un nombre.";
  if (n.length < MIN_NOMBRE || n.length > MAX_NOMBRE) return `Tiene que tener entre ${MIN_NOMBRE} y ${MAX_NOMBRE} caracteres.`;
  if (!NOMBRE_VALIDO.test(n)) return "Usá solo letras, números y espacios.";
  return null;
}

// ------------------------------------------------------------------ saldo oculto
// Como en las billeteras virtuales: un ojito para tapar el saldo. Se recuerda en este navegador
// y se aplica en todas las pantallas a la vez.
const CLAVE_OCULTO = "trucoSaldoOculto";
const EVENTO_OCULTO = "truco-saldo-oculto";

function leerOculto() {
  try {
    return localStorage.getItem(CLAVE_OCULTO) === "1";
  } catch {
    return false;
  }
}

/** [oculto, alternar]: si el saldo está tapado y la función para tapar/destapar. */
export function useSaldoOculto() {
  const [oculto, setOculto] = useState(leerOculto);
  useEffect(() => {
    const actualizar = () => setOculto(leerOculto());
    window.addEventListener(EVENTO_OCULTO, actualizar);
    return () => window.removeEventListener(EVENTO_OCULTO, actualizar);
  }, []);
  const alternar = () => {
    try {
      localStorage.setItem(CLAVE_OCULTO, leerOculto() ? "0" : "1");
    } catch {
      /* sin almacenamiento: queda solo en esta pantalla */
    }
    setOculto((o) => !o);
    window.dispatchEvent(new Event(EVENTO_OCULTO));
  };
  return [oculto, alternar];
}

/** El saldo formateado, o "$ •••••" si está oculto. */
export const saldoVisible = (valor, oculto) => (oculto ? "$ •••••" : pesos.format(valor ?? 0));

/** Botón del ojito. */
export function BotonOjo({ oculto, onClick, className = "" }) {
  return (
    <button type="button" onClick={onClick} aria-label={oculto ? "Mostrar saldo" : "Ocultar saldo"} className={`w-11 h-11 grid place-items-center text-white/60 hover:text-white/90 transition ${className}`}>
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
        <circle cx="12" cy="12" r="2.8" />
        {oculto && <path d="M4 4l16 16" />}
      </svg>
    </button>
  );
}

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/** "AAAA-MM-DD" a partir de día, mes y año (o "" si falta algo o la fecha no existe, ej. 31 de febrero). */
export function armarFecha(dia, mes, anio) {
  if (!dia || !mes || !anio) return "";
  const d = new Date(Number(anio), Number(mes) - 1, Number(dia));
  if (d.getMonth() !== Number(mes) - 1) return "";
  return `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

/** true si la fecha "AAAA-MM-DD" es de alguien con 18 años cumplidos. */
export function esMayorDeEdad(fecha) {
  if (!fecha) return false;
  const [a, m, d] = fecha.split("-").map(Number);
  const cumple18 = new Date(a + 18, m - 1, d);
  return cumple18 <= new Date();
}

/** Fecha de nacimiento con tres desplegables (día, mes, año): más cómodo en el celu que un calendario. */
export function CampoNacimiento({ onChange, error, ayuda = "Tenés que ser mayor de 18 años." }) {
  const [dia, setDia] = useState("");
  const [mes, setMes] = useState("");
  const [anio, setAnio] = useState("");
  const anioActual = new Date().getFullYear();
  const cambiar = (d, m, a) => onChange(armarFecha(d, m, a));
  const clase = `h-12 rounded-2xl bg-white/[.06] outline-none px-3 text-base [color-scheme:dark] ${
    error ? "ring-2 ring-rose-400/80 focus:ring-rose-400" : "ring-1 ring-white/10 focus:ring-2 focus:ring-amber-300/70"
  }`;
  return (
    <div>
      <span className={`block text-xs font-semibold mb-1.5 ${error ? "text-rose-300" : "text-white/60"}`}>Fecha de nacimiento</span>
      <div className="grid grid-cols-[1fr_1.6fr_1.2fr] gap-2">
        <select aria-label="Día" className={clase} value={dia} onChange={(e) => { setDia(e.target.value); cambiar(e.target.value, mes, anio); }} required>
          <option value="">Día</option>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <select aria-label="Mes" className={clase} value={mes} onChange={(e) => { setMes(e.target.value); cambiar(dia, e.target.value, anio); }} required>
          <option value="">Mes</option>
          {MESES.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
        </select>
        <select aria-label="Año" className={clase} value={anio} onChange={(e) => { setAnio(e.target.value); cambiar(dia, mes, e.target.value); }} required>
          <option value="">Año</option>
          {Array.from({ length: 100 }, (_, i) => anioActual - 18 - i).map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>
      {error ? (
        <span className="block text-xs text-rose-300 mt-1.5">{error}</span>
      ) : (
        ayuda && <span className="block text-[11px] text-white/60 mt-1.5">{ayuda}</span>
      )}
    </div>
  );
}

/** Texto con botón para copiarlo (alias, CBU, número de operación). */
export function Copiable({ etiqueta, valor }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1400);
    } catch {
      /* el navegador no dejó copiar: igual se puede seleccionar a mano */
    }
  };
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="text-[11px] text-white/60">{etiqueta}</p>
        <p className="font-semibold break-all select-all">{valor}</p>
      </div>
      <button onClick={copiar} className="shrink-0 h-8 px-3 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/15 active:scale-95 transition">
        {copiado ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}

export function BotonPrincipal({ cargando, children, className = "", ...props }) {
  return (
    <button
      {...props}
      disabled={cargando || props.disabled}
      className={`w-full h-12 rounded-full font-semibold transition active:scale-[.98] disabled:opacity-50 disabled:active:scale-100 ${className}`}
    >
      {cargando ? "Enviando…" : children}
    </button>
  );
}

/** Cartelito que aparece abajo unos segundos. */
export function Aviso({ texto }) {
  if (!texto) return null;
  return (
    <div className="fixed bottom-24 inset-x-0 flex justify-center z-[60] pointer-events-none px-4">
      <span className="anim-aparecer bg-white text-neutral-900 text-sm font-semibold rounded-full px-4 py-2 shadow-xl text-center">{texto}</span>
    </div>
  );
}
