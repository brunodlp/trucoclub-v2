/**
 * "Agregar TrucoClub al inicio del celu": un ícono en la pantalla de inicio que abre la página
 * directo, a pantalla completa. No se descarga nada (no es una app de tienda).
 *
 * Chrome de Android avisa que se puede agregar con el evento "beforeinstallprompt" apenas carga
 * la página; lo guardamos acá (se importa en main.jsx) para usarlo cuando el jugador toque la opción.
 */

let aviso = null; // el evento de Chrome, para abrir su ventanita "Agregar a la pantalla principal"
const CLAVE_AGREGADA = "trucoInicioCelu";
const CLAVE_JUGO = "trucoJugoPartida"; // ya terminó al menos una partida
const CLAVE_RECORDATORIO = "trucoInicioRecordatorio"; // { veces, hasta }: cuántas veces dijo "ahora no"
const DIAS_SIN_MOLESTAR = 30;
const escuchas = new Set();
const avisar = () => escuchas.forEach((f) => f());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // que no aparezca solo: lo mostramos cuando el jugador toca "Agregar"
    aviso = e;
    avisar();
  });
  window.addEventListener("appinstalled", () => {
    aviso = null;
    marcarAgregada();
  });
}

function marcarAgregada() {
  try {
    localStorage.setItem(CLAVE_AGREGADA, "1");
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
  avisar();
}

const leer = (clave) => {
  try {
    return JSON.parse(localStorage.getItem(clave)) ?? {};
  } catch {
    return {};
  }
};
const guardar = (clave, valor) => {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    /* sin almacenamiento */
  }
};

/** ¿La está usando desde el ícono del inicio? */
export const abiertaDesdeElInicio = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;

export const esIphone = () =>
  /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const esCelular = () => esIphone() || /Android/i.test(navigator.userAgent);

/** ¿Ofrecemos la opción? Solo en el celu y si todavía no la agregó. */
export function sePuedeAgregar() {
  if (!esCelular() || abiertaDesdeElInicio()) return false;
  try {
    if (localStorage.getItem(CLAVE_AGREGADA)) return false;
  } catch {
    /* sin almacenamiento */
  }
  return true;
}

/** Se llama cuando termina una partida: recién ahí el inicio le recuerda que puede agregarla. */
export function marcarQueJugo() {
  guardar(CLAVE_JUGO, { si: true });
}

/**
 * ¿Mostramos el recordatorio en el inicio? Además de poder agregarse: ya jugó al menos una partida
 * y no dijo "ahora no" hace poco (30 días; a la segunda vez, no lo mostramos más).
 * (En el menú de cuenta la opción está siempre.)
 */
export function convieneRecordar() {
  if (!sePuedeAgregar() || !leer(CLAVE_JUGO).si) return false;
  const r = leer(CLAVE_RECORDATORIO);
  if ((r.veces ?? 0) >= 2) return false;
  return !(r.hasta && Date.now() < r.hasta);
}

/** "Ahora no" en el recordatorio del inicio. */
export function dejarParaDespues() {
  const r = leer(CLAVE_RECORDATORIO);
  guardar(CLAVE_RECORDATORIO, { veces: (r.veces ?? 0) + 1, hasta: Date.now() + DIAS_SIN_MOLESTAR * 86400000 });
  avisar();
}

/** Para enterarse cuando Chrome avisa o cuando ya se agregó. */
export function alCambiar(f) {
  escuchas.add(f);
  return () => escuchas.delete(f);
}

/** ¿Chrome nos deja abrir su ventanita para agregarla con un toque? */
export const hayAgregadoDirecto = () => aviso !== null;

/** Abre la ventanita de Chrome. Devuelve true si el jugador aceptó. */
export async function agregarDirecto() {
  if (!aviso) return false;
  const e = aviso;
  aviso = null;
  e.prompt();
  const { outcome } = await e.userChoice;
  if (outcome === "accepted") marcarAgregada();
  return outcome === "accepted";
}
