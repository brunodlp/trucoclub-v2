import { useEffect, useState } from "react";
import { supabase } from "../supabase";
import { Hoja, formatoDni } from "./plata";
import { linkSoporte } from "../config";
import { mensajeSoporte } from "./Soporte";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "1995-05-20" -> "20/05/1995" */
const fechaCorta = (f) => (f ? f.split("-").reverse().join("/") : "");
/** "2026-12-09" -> "diciembre de 2026" */
const mesYAnio = (f) => {
  if (!f) return "";
  const [a, m] = f.split("-").map(Number);
  return `${MESES[m - 1]} de ${a}`;
};

export const IconoPersona = ({ className = "w-6 h-6" }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
  </svg>
);

// "Mi cuenta" se abre desde el menú de cuenta del encabezado (o tocando la foto en el inicio).
// El menú está en todas las pantallas: si no estás en el inicio, te lleva y la abre ahí.
const CLAVE_ABRIR = "trucoAbrirCuenta";

/** La pide el menú de cuenta. */
export function pedirAbrirCuenta() {
  try {
    sessionStorage.setItem(CLAVE_ABRIR, "1");
  } catch {
    /* sin almacenamiento */
  }
  window.dispatchEvent(new Event(CLAVE_ABRIR));
}

/** La usa el inicio: abre la hoja si alguien la pidió (ahora o justo antes de llegar). */
export function escucharAbrirCuenta(abrir) {
  const revisar = () => {
    try {
      if (sessionStorage.getItem(CLAVE_ABRIR)) {
        sessionStorage.removeItem(CLAVE_ABRIR);
        abrir();
      }
    } catch {
      /* sin almacenamiento */
    }
  };
  revisar();
  window.addEventListener(CLAVE_ABRIR, revisar);
  return () => window.removeEventListener(CLAVE_ABRIR, revisar);
}

/** Una fila de datos: etiqueta chica arriba, valor abajo y una acción opcional a la derecha. */
function Fila({ etiqueta, valor, vacio, accion, onAccion }) {
  return (
    <div className="flex items-center gap-3 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold text-white/50">{etiqueta}</p>
        <p className={`mt-0.5 break-all ${vacio ? "text-white/55 italic" : "font-semibold"}`}>{valor}</p>
      </div>
      {accion && (
        <button
          onClick={onAccion}
          className="shrink-0 h-9 px-3.5 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/15 active:scale-95 transition"
        >
          {accion}
        </button>
      )}
    </div>
  );
}

/** Hoja "Mi cuenta": los datos de la cuenta. El nombre se puede cambiar; el DNI se carga si falta. */
export function HojaCuenta({ perfil, usuario, onCerrar, onCambiarNombre, onCargarDni }) {
  const [email, setEmail] = useState("");
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user?.email ?? ""));
  }, []);

  return (
    <Hoja titulo="Mi cuenta" onCerrar={onCerrar}>
      <div className="divide-y divide-white/[.08] -mt-2">
        <Fila etiqueta="Nombre de usuario" valor={perfil?.username ?? usuario} accion="Cambiar" onAccion={onCambiarNombre} />
        <Fila etiqueta="Email" valor={email || "—"} vacio={!email} />
        <Fila
          etiqueta="DNI"
          valor={perfil?.dni ? formatoDni(perfil.dni) : "Sin cargar"}
          vacio={!perfil?.dni}
          accion={perfil?.dni ? null : "Cargar"}
          onAccion={onCargarDni}
        />
        <Fila
          etiqueta="Fecha de nacimiento"
          valor={perfil?.fechaNacimiento ? fechaCorta(perfil.fechaNacimiento) : "Se pide la primera vez que depositás"}
          vacio={!perfil?.fechaNacimiento}
        />
        <Fila etiqueta="Jugando desde" valor={perfil?.miembroDesde ? mesYAnio(perfil.miembroDesde) : "—"} vacio={!perfil?.miembroDesde} />
      </div>
      <p className="mt-4 text-[11px] text-center text-white/50">
        El email, el DNI y la fecha de nacimiento no se cambian desde la app. Si hay un error,{" "}
        <a href={linkSoporte(mensajeSoporte("Quiero corregir un dato de mi cuenta: "))} target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-300">
          escribinos
        </a>
        .
      </p>
    </Hoja>
  );
}
