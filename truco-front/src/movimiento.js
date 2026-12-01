// Preferencia "Reducir animaciones": se guarda en el navegador y se aplica con una clase en <html> (ver index.css).
const CLAVE = "trucoReducirMovimiento";

export function movimientoReducido() {
  try {
    return localStorage.getItem(CLAVE) === "si";
  } catch {
    return false;
  }
}

export function aplicarMovimiento(reducido = movimientoReducido()) {
  document.documentElement.classList.toggle("sin-movimiento", reducido);
}

export function guardarMovimiento(reducido) {
  try {
    localStorage.setItem(CLAVE, reducido ? "si" : "no");
  } catch {
    /* sin almacenamiento: vale hasta recargar */
  }
  aplicarMovimiento(reducido);
}
